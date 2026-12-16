<?php

namespace App\Http\Controllers\Api;

use App\Enums\WorkspaceRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreInvitationRequest;
use App\Models\Invitation;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
                ->where('expires_at', '>', now())
                ->latest()
                ->get()
                ->map(fn (Invitation $invitation): array => [
                    'id' => $invitation->id,
                    'email' => $invitation->email,
                    'expires_at' => $invitation->expires_at->toIso8601String(),
                ])->all()
            : [];

        return response()->json(['data' => ['members' => $members, 'invitations' => $invitations]]);
    }

    public function store(StoreInvitationRequest $request, Workspace $workspace): JsonResponse
    {
        abort_unless($workspace->isOwner($request->user()), 403, 'Hanya owner workspace yang dapat mengundang anggota.');

        $email = $request->validated('email');
        $invitee = User::query()->whereRaw('LOWER(email) = ?', [$email])->first();

        if ($invitee === null) {
            return response()->json(['message' => 'Akun Workroom dengan email ini belum terdaftar.'], 422);
        }

        if ($workspace->hasMember($invitee)) {
            return response()->json(['message' => 'Pengguna ini sudah menjadi anggota workspace.'], 409);
        }

        $pending = $workspace->invitations()
            ->whereRaw('LOWER(email) = ?', [$email])
            ->whereNull('accepted_at')
            ->latest()
            ->first();

        if ($pending !== null && ! $pending->isExpired()) {
            return response()->json(['message' => 'Undangan untuk email ini masih menunggu jawaban.'], 409);
        }

        $invitation = $workspace->invitations()->create([
            'email' => $email,
            'role' => WorkspaceRole::Member,
            'token_hash' => hash('sha256', Str::random(40)),
            'expires_at' => now()->addDays(7),
        ]);

        return response()->json(['data' => [
            'id' => $invitation->id,
            'email' => $invitation->email,
            'expires_at' => $invitation->expires_at->toIso8601String(),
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
            $invitation = Invitation::query()->whereKey($invitation->id)->lockForUpdate()->firstOrFail();
            abort_if($invitation->isAccepted(), 409, 'Undangan ini sudah diterima.');
            abort_if($invitation->isExpired(), 410, 'Undangan ini sudah kedaluwarsa.');

            $workspace = Workspace::query()->findOrFail($invitation->workspace_id);
            abort_if($workspace->hasMember($user), 409, 'Kamu sudah menjadi anggota workspace ini.');

            $workspace->members()->attach($user->id, [
                'role' => WorkspaceRole::Member->value,
                'joined_at' => now(),
            ]);
            $invitation->update(['accepted_at' => now()]);

            return $workspace;
        });

        return response()->json(['data' => ['workspace_id' => $workspace->id]]);
    }
}
