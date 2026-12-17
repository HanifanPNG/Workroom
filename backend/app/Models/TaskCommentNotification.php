<?php

namespace App\Models;

use Database\Factories\TaskCommentNotificationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TaskCommentNotification extends Model
{
    /** @use HasFactory<TaskCommentNotificationFactory> */
    use HasFactory;

    protected $fillable = ['workspace_id', 'task_id', 'comment_id', 'recipient_id', 'read_at'];

    protected $casts = ['read_at' => 'datetime'];

    /** @return BelongsTo<Workspace, $this> */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    /** @return BelongsTo<Task, $this> */
    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    /** @return BelongsTo<TaskComment, $this> */
    public function comment(): BelongsTo
    {
        return $this->belongsTo(TaskComment::class);
    }
}
