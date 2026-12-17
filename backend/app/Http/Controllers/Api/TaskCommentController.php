<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTaskCommentRequest;
use App\Models\Task;
use App\Models\TaskComment;
use App\Models\TaskCommentNotification;
use App\Models\Workspace;
use App\Support\WorkspaceActivityRecorder;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class TaskCommentController extends Controller
{
    public function index(Workspace $workspace, Task $task): JsonResponse
    {
        $task = $workspace->tasks()->findOrFail($task->id);
        $comments = $task->comments()->with('author:id,name')->orderByDesc('id')->paginate(20);

        return response()->json([
            'data' => $comments->getCollection()->map(fn (TaskComment $comment): array => $this->serialize($comment))->all(),
            'current_page' => $comments->currentPage(),
            'last_page' => $comments->lastPage(),
        ]);
    }

    public function store(StoreTaskCommentRequest $request, Workspace $workspace, Task $task): JsonResponse
    {
        $task = $workspace->tasks()->findOrFail($task->id);
        $comment = DB::transaction(function () use ($task, $workspace, $request): TaskComment {
            $comment = $task->comments()->create([
                'user_id' => $request->user()->id,
                'body' => trim($request->validated('body')),
            ]);
            WorkspaceActivityRecorder::record($workspace, $request->user(), 'task.commented', 'task', $task->id, ['title' => $task->title]);
            $recipientIds = array_unique(array_filter(
                [$task->creator_id, $task->assignee_id],
                fn (?int $id): bool => $id !== null && $id !== $request->user()->id
            ));
            $members = $workspace->members()->whereIn('users.id', $recipientIds)->pluck('users.id');
            foreach ($members as $recipientId) {
                TaskCommentNotification::query()->create([
                    'workspace_id' => $workspace->id,
                    'task_id' => $task->id,
                    'comment_id' => $comment->id,
                    'recipient_id' => $recipientId,
                ]);
            }

            return $comment;
        });

        return response()->json(['data' => $this->serialize($comment->load('author:id,name'))], 201);
    }

    /** @return array{id: int, body: string, author: array{id: int, name: string}|null, created_at: string} */
    private function serialize(TaskComment $comment): array
    {
        return [
            'id' => $comment->id,
            'body' => $comment->body,
            'author' => $comment->author === null ? null : [
                'id' => $comment->author->id,
                'name' => $comment->author->name,
            ],
            'created_at' => $comment->created_at->toIso8601String(),
        ];
    }
}
