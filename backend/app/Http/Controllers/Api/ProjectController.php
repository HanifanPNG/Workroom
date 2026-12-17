<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreProjectRequest;
use App\Http\Resources\ProjectResource;
use App\Models\Project;
use App\Models\Workspace;
use App\Support\WorkspaceLimits;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class ProjectController extends Controller
{
    public function index(Workspace $workspace): AnonymousResourceCollection
    {
        return ProjectResource::collection(
            $workspace->projects()->latest()->get()
        );
    }

    public function store(StoreProjectRequest $request, Workspace $workspace): JsonResponse
    {
        $result = DB::transaction(function () use ($workspace, $request): Project|JsonResponse {
            $workspace = Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            $used = $workspace->projects()->count();
            $limit = WorkspaceLimits::projects($workspace->plan);

            if ($used >= $limit) {
                return WorkspaceLimits::exceeded('projects', $used, $limit);
            }

            return $workspace->projects()->create($request->safe()->only(['name', 'description']));
        });

        if ($result instanceof JsonResponse) {
            return $result;
        }

        return (new ProjectResource($result))->response()->setStatusCode(201);
    }
}
