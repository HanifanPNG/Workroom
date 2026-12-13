<?php

namespace Database\Factories;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Models\Workspace;
use App\TaskStatus;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Task>
 */
class TaskFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'project_id' => Project::factory(),
            'workspace_id' => fn (array $attributes): int => Project::findOrFail($attributes['project_id'])->workspace_id,
            'creator_id' => fn (array $attributes): int => Workspace::findOrFail($attributes['workspace_id'])->owner_id,
            'assignee_id' => null,
            'title' => fake()->sentence(5),
            'description' => fake()->paragraph(),
            'status' => TaskStatus::Todo,
            'due_date' => null,
            'completed_at' => null,
        ];
    }

    public function assignedTo(User $user): static
    {
        return $this->state(fn (array $attributes): array => [
            'assignee_id' => $user->getKey(),
        ]);
    }

    public function inProgress(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => TaskStatus::InProgress,
            'completed_at' => null,
        ]);
    }

    public function done(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => TaskStatus::Done,
            'completed_at' => now(),
        ]);
    }

    public function overdue(): static
    {
        return $this->state(fn (array $attributes): array => [
            'due_date' => now()->subDay(),
        ]);
    }

    public function dueSoon(): static
    {
        return $this->state(fn (array $attributes): array => [
            'due_date' => now()->addDay(),
        ]);
    }
}
