<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreProjectRequest;
use App\Http\Resources\ProjectResource;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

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
        $project = $workspace->projects()->create($request->safe()->only(['name', 'description']));

        return (new ProjectResource($project))->response()->setStatusCode(201);
    }
}
