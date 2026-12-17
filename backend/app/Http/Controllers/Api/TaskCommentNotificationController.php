<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TaskCommentNotification;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskCommentNotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $notifications = TaskCommentNotification::query()
            ->where('recipient_id', $request->user()->id)
            ->whereHas('workspace.members', fn (Builder $members): Builder => $members->whereKey($request->user()->id))
            ->with(['workspace:id,name', 'task:id,title', 'comment.author:id,name'])
            ->orderByDesc('id')
            ->paginate(20);

        return response()->json([
            'data' => $notifications->getCollection()->map(fn (TaskCommentNotification $notification): array => [
                'id' => $notification->id,
                'workspace' => ['id' => $notification->workspace->id, 'name' => $notification->workspace->name],
                'task' => ['id' => $notification->task->id, 'title' => $notification->task->title],
                'actor' => $notification->comment->author?->name ?? 'Pengguna',
                'created_at' => $notification->created_at->toIso8601String(),
            ])->all(),
            'last_page' => $notifications->lastPage(),
        ]);
    }
}
