<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class TaskIndexTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_member_only_sees_tasks_from_the_selected_workspace(): void
    {
        $workspace = Workspace::factory()->create();
        $project = Project::factory()->for($workspace)->create();
        $visibleTask = Task::factory()->for($project)->create();
        $hiddenTask = Task::factory()->create();

        $this->actingAs($workspace->owner)
            ->getJson("/api/workspaces/{$workspace->id}/tasks")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $visibleTask->id)
            ->assertJsonMissing(['id' => $hiddenTask->id]);
    }

    public function test_empty_workspace_returns_an_empty_task_list(): void
    {
        $workspace = Workspace::factory()->create();

        $this->actingAs($workspace->owner)
            ->getJson("/api/workspaces/{$workspace->id}/tasks")
            ->assertOk()
            ->assertExactJson(['data' => []]);
    }

    public function test_guest_and_non_member_cannot_read_workspace_tasks(): void
    {
        $workspace = Workspace::factory()->create();
        $outsider = User::factory()->create();

        $this->getJson("/api/workspaces/{$workspace->id}/tasks")
            ->assertUnauthorized();

        $this->actingAs($outsider)
            ->getJson("/api/workspaces/{$workspace->id}/tasks")
            ->assertForbidden();
    }
}
