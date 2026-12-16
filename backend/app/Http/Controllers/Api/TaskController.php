<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTaskRequest;
use App\Http\Requests\UpdateTaskAssigneeRequest;
use App\Http\Requests\UpdateTaskDetailsRequest;
use App\Http\Requests\UpdateTaskStatusRequest;
use App\Http\Resources\TaskResource;
use App\Models\Project;
use App\Models\Task;
use App\Models\Workspace;
use App\TaskStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class TaskController extends Controller
{
    public function index(Workspace $workspace): AnonymousResourceCollection
    {
        // Query dimulai dari workspace aktif agar task perusahaan lain tidak ikut terbaca.
        $tasks = $workspace->tasks()
            ->with(['project', 'creator', 'assignee'])
            ->latest()
            ->get();

        return TaskResource::collection($tasks);
    }

    public function store(
        StoreTaskRequest $request,
        Workspace $workspace,
        Project $project,
    ): JsonResponse {
        // Jangan percaya project dari URL begitu saja. Cari ulang melalui workspace aktif.
        // Jika project milik workspace lain, hasilnya 404 dan tidak ada data yang bocor.
        $project = $workspace->projects()->findOrFail($project->id);

        $task = DB::transaction(function () use ($request, $workspace, $project): Task {
            return $project->tasks()->create([
                // Nilai sensitif ini ditentukan server, bukan diambil dari browser.
                'workspace_id' => $workspace->id,
                'creator_id' => $request->user()->id,
                'assignee_id' => $request->validated('assignee_id'),
                'title' => $request->validated('title'),
                'description' => $request->validated('description'),
                'status' => TaskStatus::Todo,
                'due_date' => $request->validated('due_date'),
            ]);
        });

        return (new TaskResource(
            $task->load(['project', 'creator', 'assignee'])
        ))->response()->setStatusCode(201);
    }

    public function updateStatus(UpdateTaskStatusRequest $request, Workspace $workspace, Task $task): TaskResource
    {
        $task = $workspace->tasks()->findOrFail($task->id);
        abort_unless(
            $task->assignee_id === $request->user()->id,
            403,
            'Hanya penanggung jawab task yang dapat mengubah status.'
        );

        $task->status = TaskStatus::from($request->validated('status'));
        $task->save();

        return new TaskResource($task->load(['project', 'creator', 'assignee']));
    }

    public function updateAssignee(UpdateTaskAssigneeRequest $request, Workspace $workspace, Task $task): TaskResource
    {
        $task = $workspace->tasks()->findOrFail($task->id);
        $task->assignee_id = $request->validated('assignee_id');
        $task->save();

        return new TaskResource($task->load(['project', 'creator', 'assignee']));
    }

    public function updateDetails(UpdateTaskDetailsRequest $request, Workspace $workspace, Task $task): TaskResource
    {
        $task = $workspace->tasks()->findOrFail($task->id);
        $task->fill($request->safe()->only(['title', 'description', 'due_date']));
        $task->save();

        return new TaskResource($task->load(['project', 'creator', 'assignee']));
    }
}
