<?php

namespace Database\Factories;

use App\Enums\WorkspacePlan;
use App\Enums\WorkspaceRole;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Workspace>
 */
class WorkspaceFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->company();

        return [
            'owner_id' => User::factory(),
            'name' => $name,
            'slug' => Str::slug($name).'-'.Str::lower(Str::random(8)),
            'plan' => WorkspacePlan::Free,
        ];
    }

    public function configure(): static
    {
        return $this->afterCreating(function (Workspace $workspace): void {
            $workspace->memberships()->firstOrCreate(
                ['user_id' => $workspace->owner_id],
                ['role' => WorkspaceRole::Owner, 'joined_at' => now()],
            );
        });
    }

    public function pro(): static
    {
        return $this->state(fn (array $attributes): array => [
            'plan' => WorkspacePlan::Pro,
        ]);
    }
}
