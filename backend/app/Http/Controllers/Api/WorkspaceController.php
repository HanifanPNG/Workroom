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
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class WorkspaceController extends Controller
{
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
