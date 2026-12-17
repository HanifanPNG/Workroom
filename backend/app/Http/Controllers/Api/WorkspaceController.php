<?php

namespace App\Http\Controllers\Api;

use App\Enums\WorkspacePlan;
use App\Enums\WorkspaceRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreWorkspaceRequest;
use App\Http\Resources\WorkspaceResource;
use App\Models\User;
use App\Models\Workspace;
use App\Support\WorkspaceActivityRecorder;
use App\Support\WorkspaceLimits;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class WorkspaceController extends Controller
{
    public function destroy(Request $request, Workspace $workspace): JsonResponse
    {
        abort_unless($workspace->owner_id === $request->user()->id, 403);
        $validated = $request->validate(['name' => ['required', 'string']]);

        DB::transaction(function () use ($workspace, $request, $validated): void {
            $workspace = Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            abort_unless($workspace->owner_id === $request->user()->id, 403);
            abort_unless($validated['name'] === $workspace->name, 422, 'Nama workspace tidak cocok.');
            $workspace->delete();
        });

        return response()->json(['message' => 'Workspace dihapus.']);
    }

    public function transferOwnership(Request $request, Workspace $workspace): JsonResponse
    {
        abort_unless($workspace->isOwner($request->user()), 403);
        $validated = $request->validate(['user_id' => ['required', 'integer', 'exists:users,id']]);

        DB::transaction(function () use ($workspace, $request, $validated): void {
            $workspace = Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            abort_unless($workspace->owner_id === $request->user()->id, 403);
            $recipientId = (int) $validated['user_id'];
            abort_if($recipientId === $workspace->owner_id, 409, 'Pilih anggota lain untuk menjadi owner.');
            $users = User::query()->whereIn('id', [$workspace->owner_id, $recipientId])->orderBy('id')->lockForUpdate()->get();
            $recipient = $users->firstWhere('id', $recipientId);
            abort_unless($recipient !== null && $workspace->hasMember($recipient), 422, 'Penerima harus menjadi anggota workspace.');

            $owned = Workspace::query()->where('owner_id', $recipientId);
            abort_if((clone $owned)->count() >= WorkspaceLimits::WORKSPACES_PER_OWNER, 409, 'Penerima sudah memiliki 10 workspace.');
            if ($workspace->plan === WorkspacePlan::Free) {
                abort_if((clone $owned)->where('plan', WorkspacePlan::Free->value)->exists(), 409, 'Penerima sudah memiliki workspace Free.');
            }

            $previousOwnerId = $workspace->owner_id;
            $workspace->owner_id = $recipientId;
            $workspace->save();
            $workspace->members()->updateExistingPivot($previousOwnerId, ['role' => WorkspaceRole::Member->value]);
            $workspace->members()->updateExistingPivot($recipientId, ['role' => WorkspaceRole::Owner->value]);
            WorkspaceActivityRecorder::record($workspace, $request->user(), 'workspace.owner_transferred', 'member', $recipientId, ['name' => $recipient->name]);
        });

        return response()->json(['message' => 'Kepemilikan workspace dipindahkan.']);
    }

    public function show(Workspace $workspace): WorkspaceResource
    {
        // Middleware sudah memastikan user adalah anggota; cukup siapkan data respons.
        return new WorkspaceResource($workspace->load('owner'));
    }

    public function store(StoreWorkspaceRequest $request): JsonResponse
    {
        $result = DB::transaction(function () use ($request): Workspace|JsonResponse {
            $user = User::query()->whereKey($request->user()->id)->lockForUpdate()->firstOrFail();
            $name = $request->validated('name');

            $owned = Workspace::query()->where('owner_id', $user->id);
            $total = (clone $owned)->count();
            if ($total >= WorkspaceLimits::WORKSPACES_PER_OWNER) {
                return WorkspaceLimits::exceeded('workspaces', $total, WorkspaceLimits::WORKSPACES_PER_OWNER);
            }

            $free = (clone $owned)->where('plan', WorkspacePlan::Free->value)->count();
            if ($free >= WorkspaceLimits::FREE_WORKSPACES_PER_OWNER) {
                return WorkspaceLimits::exceeded('free_workspaces', $free, WorkspaceLimits::FREE_WORKSPACES_PER_OWNER);
            }

            $workspace = new Workspace([
                'name' => $name,
                'slug' => Str::slug($name).'-'.Str::lower(Str::random(8)),
                'plan' => WorkspacePlan::Free,
            ]);

            $workspace->owner()->associate($user);
            $workspace->save();

            $workspace->members()->attach($user->id, [
                'role' => WorkspaceRole::Owner->value,
                'joined_at' => now(),
            ]);
            WorkspaceActivityRecorder::record($workspace, $user, 'workspace.created', 'workspace', $workspace->id, ['name' => $workspace->name]);

            return $workspace->load('owner');
        });

        if ($result instanceof JsonResponse) {
            return $result;
        }

        return (new WorkspaceResource($result))->response()->setStatusCode(201);
    }
}
