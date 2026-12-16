<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class ProjectIndexTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_member_sees_projects_with_and_without_tasks_from_the_selected_workspace(): void
    {
        $workspace = Workspace::factory()->create();
        $emptyProject = Project::factory()->for($workspace)->create(['name' => 'Project kosong']);
        $activeProject = Project::factory()->for($workspace)->create(['name' => 'Project aktif']);
        Task::factory()->for($activeProject)->create();
        $otherProject = Project::factory()->create();

        $this->actingAs($workspace->owner)
            ->getJson("/api/workspaces/{$workspace->id}/projects")
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['id' => $emptyProject->id, 'name' => 'Project kosong', 'description' => $emptyProject->description])
            ->assertJsonFragment(['id' => $activeProject->id, 'name' => 'Project aktif', 'description' => $activeProject->description])
            ->assertJsonMissing(['id' => $otherProject->id]);
    }

    public function test_empty_workspace_has_no_projects(): void
    {
        $workspace = Workspace::factory()->create();

        $this->actingAs($workspace->owner)
            ->getJson("/api/workspaces/{$workspace->id}/projects")
            ->assertOk()
            ->assertExactJson(['data' => []]);
    }

    public function test_guest_and_non_member_cannot_read_workspace_projects(): void
    {
        $workspace = Workspace::factory()->create();
        $outsider = User::factory()->create();

        $this->getJson("/api/workspaces/{$workspace->id}/projects")->assertUnauthorized();
        $this->actingAs($outsider)
            ->getJson("/api/workspaces/{$workspace->id}/projects")
            ->assertForbidden();
    }
}
