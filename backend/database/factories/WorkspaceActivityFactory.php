<?php

namespace Database\Factories;

use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceActivity;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<WorkspaceActivity>
 */
class WorkspaceActivityFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'workspace_id' => Workspace::factory(),
            'actor_id' => User::factory(),
            'action' => 'project.created',
            'subject_type' => 'project',
            'subject_id' => 1,
            'metadata' => ['name' => fake()->words(2, true)],
        ];
    }
}
