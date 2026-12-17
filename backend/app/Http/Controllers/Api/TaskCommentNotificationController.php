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
        $notifications = $this->visibleNotifications($request)
            ->with(['workspace:id,name', 'task:id,title', 'comment.author:id,name'])
            ->orderByDesc('id')
            ->paginate(20);

        return response()->json([
            'data' => $notifications->getCollection()->map(fn (TaskCommentNotification $notification): array => [
                'id' => $notification->id,
                'workspace' => ['id' => $notification->workspace->id, 'name' => $notification->workspace->name],
                'task' => ['id' => $notification->task->id, 'title' => $notification->task->title],
                'actor' => $notification->comment->author?->name ?? 'Pengguna',
                'read_at' => $notification->read_at?->toIso8601String(),
                'created_at' => $notification->created_at->toIso8601String(),
            ])->all(),
            'last_page' => $notifications->lastPage(),
            'unread_count' => $this->visibleNotifications($request)->whereNull('read_at')->count(),
        ]);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return response()->json(['unread_count' => $this->visibleNotifications($request)->whereNull('read_at')->count()]);
    }

    public function markRead(Request $request, TaskCommentNotification $notification): JsonResponse
    {
        $notification = $this->visibleNotifications($request)->findOrFail($notification->id);
        if ($notification->read_at === null) {
            $notification->update(['read_at' => now()]);
        }

        return response()->json([
            'read_at' => $notification->read_at->toIso8601String(),
            'unread_count' => $this->visibleNotifications($request)->whereNull('read_at')->count(),
        ]);
    }

    /** @return Builder<TaskCommentNotification> */
    private function visibleNotifications(Request $request): Builder
    {
        return TaskCommentNotification::query()
            ->where('recipient_id', $request->user()->id)
            ->whereHas('workspace.members', fn (Builder $members): Builder => $members->whereKey($request->user()->id));
    }
}
