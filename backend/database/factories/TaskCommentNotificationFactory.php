<?php

namespace Database\Factories;

use App\Models\Task;
use App\Models\TaskComment;
use App\Models\TaskCommentNotification;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TaskCommentNotification>
 */
class TaskCommentNotificationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'comment_id' => TaskComment::factory(),
            'task_id' => fn (array $attributes): int => TaskComment::findOrFail($attributes['comment_id'])->task_id,
            'workspace_id' => fn (array $attributes): int => Task::findOrFail($attributes['task_id'])->workspace_id,
            'recipient_id' => User::factory(),
            'read_at' => null,
        ];
    }
}
