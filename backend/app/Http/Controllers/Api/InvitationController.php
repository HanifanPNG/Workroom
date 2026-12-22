<?php

namespace App\Http\Controllers\Api;

use App\Enums\WorkspaceRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreInvitationRequest;
use App\Models\Invitation;
use App\Models\User;
use App\Models\Workspace;
use App\Notifications\WorkspaceInvitationNotification;
use App\Support\WorkspaceActivityRecorder;
use App\Support\WorkspaceLimits;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

class InvitationController extends Controller
{
    public function team(Request $request, Workspace $workspace): JsonResponse
    {
        $members = $workspace->members()->get()
            ->map(fn (User $member): array => [
                'id' => $member->id,
                'name' => $member->name,
                'email' => $member->email,
                'role' => $member->membership->role->value,
            ])->all();

        $invitations = $workspace->isOwner($request->user())
            ? $workspace->invitations()
                ->whereNull('accepted_at')
                ->whereNull('cancelled_at')
                ->where('expires_at', '>', now())
                ->latest()
                ->get()
                ->map(fn (Invitation $invitation): array => [
                    'id' => $invitation->id,
                    'email' => $invitation->email,
                    'expires_at' => $invitation->expires_at->toIso8601String(),
                    'created_at' => $invitation->created_at->toIso8601String(),
                ])->all()
            : [];

        return response()->json(['data' => [
            'members' => $members,
            'invitations' => $invitations,
            'quota' => [
                'used' => WorkspaceLimits::occupiedSeats($workspace),
                'limit' => WorkspaceLimits::members($workspace->effectivePlan()),
            ],
        ]]);
    }

    public function store(StoreInvitationRequest $request, Workspace $workspace): JsonResponse
    {
        abort_unless($workspace->isOwner($request->user()), 403, 'Hanya owner workspace yang dapat mengundang anggota.');

        $email = $request->validated('email');

        $result = DB::transaction(function () use ($workspace, $email, $request): JsonResponse|Invitation {
            $workspace = Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            $invitee = User::query()->whereRaw('LOWER(email) = ?', [$email])->first();

            if ($invitee !== null && $workspace->hasMember($invitee)) {
                return response()->json(['message' => 'Pengguna ini sudah menjadi anggota workspace.'], 409);
            }

            $pending = $workspace->invitations()
                ->whereRaw('LOWER(email) = ?', [$email])
                ->whereNull('accepted_at')
                ->whereNull('cancelled_at')
                ->latest()
                ->first();

            if ($pending !== null && ! $pending->isExpired()) {
                return response()->json(['message' => 'Undangan untuk email ini masih menunggu jawaban.'], 409);
            }

            $used = WorkspaceLimits::occupiedSeats($workspace);
            $limit = WorkspaceLimits::members($workspace->effectivePlan());
            if ($used >= $limit) {
                return WorkspaceLimits::exceeded('members', $used, $limit);
            }

            $invitation = $workspace->invitations()->create([
                'email' => $email,
                'role' => WorkspaceRole::Member,
                'token_hash' => hash('sha256', Str::random(40)),
                'expires_at' => now()->addDays(7),
            ]);
            WorkspaceActivityRecorder::record($workspace, $request->user(), 'invitation.created', 'invitation', $invitation->id, ['email' => $email]);

            return $invitation->load('workspace');
        });

        if ($result instanceof JsonResponse) {
            return $result;
        }

        $emailSent = true;
        try {
            $invitee = User::query()->whereRaw('LOWER(email) = ?', [$email])->first();
            $url = rtrim((string) config('cors.allowed_origins.0'), '/').'/?'.http_build_query([
                'invitation' => $result->id,
                'email' => $email,
                'register' => $invitee === null ? '1' : null,
            ]);
            $notification = new WorkspaceInvitationNotification(
                $result->workspace->name,
                $request->user()->name,
                $url,
                $result->expires_at->format('d M Y H:i'),
            );
            if ($invitee !== null) {
                $invitee->notify($notification);
            } else {
                Notification::route('mail', $email)->notify($notification);
            }
        } catch (\Throwable $exception) {
            report($exception);
            $emailSent = false;
        }

        return response()->json(['data' => [
            'id' => $result->id,
            'email' => $result->email,
            'expires_at' => $result->expires_at->toIso8601String(),
            'email_sent' => $emailSent,
        ]], 201);
    }

    public function pending(Request $request): JsonResponse
    {
        if (! $request->user()->hasVerifiedEmail()) {
            return response()->json(['data' => []]);
        }

        $email = Str::lower($request->user()->email);
        $invitations = Invitation::query()
            ->whereRaw('LOWER(email) = ?', [$email])
            ->whereNull('accepted_at')
            ->whereNull('cancelled_at')
            ->where('expires_at', '>', now())
            ->whereHas('workspace')
            ->with('workspace')
            ->latest()
            ->get()
            ->map(fn (Invitation $invitation): array => [
                'id' => $invitation->id,
                'workspace' => [
                    'id' => $invitation->workspace->id,
                    'name' => $invitation->workspace->name,
                ],
                'expires_at' => $invitation->expires_at->toIso8601String(),
            ])->all();

        return response()->json(['data' => $invitations]);
    }

    public function accept(Request $request, Invitation $invitation): JsonResponse
    {
        $user = $request->user();
        abort_unless(Str::lower($invitation->email) === Str::lower($user->email), 404);
        abort_unless($user->hasVerifiedEmail(), 403, 'Verifikasi email sebelum menerima undangan.');

        $workspace = DB::transaction(function () use ($invitation, $user): Workspace {
            $workspace = Workspace::query()->whereKey($invitation->workspace_id)->lockForUpdate()->firstOrFail();
            $invitation = Invitation::query()->whereKey($invitation->id)->lockForUpdate()->firstOrFail();
            abort_if($invitation->isAccepted(), 409, 'Undangan ini sudah diterima.');
            abort_if($invitation->cancelled_at !== null, 410, 'Undangan ini telah dibatalkan.');
            abort_if($invitation->isExpired(), 410, 'Undangan ini sudah kedaluwarsa.');

            abort_if($workspace->hasMember($user), 409, 'Kamu sudah menjadi anggota workspace ini.');

            $limit = WorkspaceLimits::members($workspace->effectivePlan());
            $members = $workspace->memberships()->count();
            $occupied = WorkspaceLimits::occupiedSeats($workspace);
            if ($members >= $limit || $occupied > $limit) {
                abort(409, 'Batas anggota workspace tercapai. Hubungi owner workspace.');
            }

            $workspace->members()->attach($user->id, [
                'role' => WorkspaceRole::Member->value,
                'joined_at' => now(),
            ]);
            $invitation->update(['accepted_at' => now()]);
            WorkspaceActivityRecorder::record($workspace, $user, 'member.joined', 'member', $user->id, ['name' => $user->name]);

            return $workspace;
        });

        return response()->json(['data' => ['workspace_id' => $workspace->id]]);
    }

    public function resend(Request $request, Workspace $workspace, Invitation $invitation): JsonResponse
    {
        abort_unless($workspace->isOwner($request->user()), 403);
        $result = DB::transaction(function () use ($workspace, $invitation, $request): Invitation {
            $workspace = Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            $invitation = $workspace->invitations()->whereKey($invitation->id)->lockForUpdate()->firstOrFail();
            abort_if($invitation->isAccepted() || $invitation->isExpired() || $invitation->cancelled_at !== null, 409, 'Undangan tidak aktif.');
            abort_if($invitation->updated_at->greaterThan(now()->subMinute()), 429, 'Tunggu satu menit sebelum mengirim ulang.');
            $invitation->touch();
            WorkspaceActivityRecorder::record($workspace, $request->user(), 'invitation.resent', 'invitation', $invitation->id, ['email' => $invitation->email]);

            return $invitation->load('workspace');
        });

        $invitee = User::query()->whereRaw('LOWER(email) = ?', [$result->email])->first();
        $url = rtrim((string) config('cors.allowed_origins.0'), '/').'/?'.http_build_query([
            'invitation' => $result->id, 'email' => $result->email, 'register' => $invitee === null ? '1' : null,
        ]);
        try {
            $notification = new WorkspaceInvitationNotification($result->workspace->name, $request->user()->name, $url, $result->expires_at->format('d M Y H:i'));
            if ($invitee !== null) {
                $invitee->notify($notification);
            } else {
                Notification::route('mail', $result->email)->notify($notification);
            }
        } catch (\Throwable $exception) {
            report($exception);

            return response()->json(['message' => 'Email belum berhasil dikirim. Silakan coba lagi nanti.'], 503);
        }

        return response()->json(['message' => 'Email undangan dikirim ulang.']);
    }

    public function cancel(Request $request, Workspace $workspace, Invitation $invitation): JsonResponse
    {
        abort_unless($workspace->isOwner($request->user()), 403);
        DB::transaction(function () use ($workspace, $invitation, $request): void {
            $workspace = Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            $invitation = $workspace->invitations()->whereKey($invitation->id)->lockForUpdate()->firstOrFail();
            abort_if($invitation->isAccepted() || $invitation->cancelled_at !== null, 409, 'Undangan tidak aktif.');
            $invitation->update(['cancelled_at' => now()]);
            WorkspaceActivityRecorder::record($workspace, $request->user(), 'invitation.cancelled', 'invitation', $invitation->id, ['email' => $invitation->email]);
        });

        return response()->json(['message' => 'Undangan dibatalkan.']);
    }

    public function removeMember(Request $request, Workspace $workspace, User $member): JsonResponse
    {
        abort_unless($workspace->isOwner($request->user()), 403);
        abort_if($workspace->owner_id === $member->id, 409, 'Transfer kepemilikan sebelum menghapus owner.');
        DB::transaction(function () use ($workspace, $member, $request): void {
            $workspace = Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            abort_if($workspace->owner_id === $member->id, 409, 'Transfer kepemilikan sebelum menghapus owner.');
            abort_unless($workspace->hasMember($member), 404);
            $workspace->members()->detach($member->id);
            WorkspaceActivityRecorder::record($workspace, $request->user(), 'member.removed', 'member', $member->id, ['name' => $member->name]);
        });

        return response()->json(['message' => 'Anggota dihapus dari workspace.']);
    }

    public function leave(Request $request, Workspace $workspace): JsonResponse
    {
        abort_if($workspace->owner_id === $request->user()->id, 409, 'Owner harus mentransfer kepemilikan terlebih dahulu.');
        DB::transaction(function () use ($workspace, $request): void {
            $workspace = Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            abort_if($workspace->owner_id === $request->user()->id, 409, 'Owner harus mentransfer kepemilikan terlebih dahulu.');
            abort_unless($workspace->hasMember($request->user()), 404);
            $workspace->members()->detach($request->user()->id);
            WorkspaceActivityRecorder::record($workspace, $request->user(), 'member.left', 'member', $request->user()->id, ['name' => $request->user()->name]);
        });

        return response()->json(['message' => 'Kamu sudah keluar dari workspace.']);
    }
}
