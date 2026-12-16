<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\TaskStatus;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class TaskAssigneeUpdateTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_owner_assigns_an_unassigned_task_and_new_assignee_can_update_its_status(): void
    {
        $workspace = Workspace::factory()->create();
        $member = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($member)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();

        $this->actingAs($workspace->owner)
            ->patchJson($this->url($workspace, $task), ['assignee_id' => $member->id])
            ->assertOk()
            ->assertJsonPath('data.assignee.id', $member->id)
            ->assertJsonPath('data.status', TaskStatus::Todo->value);

        $this->assertSame($member->id, $task->fresh()->assignee_id);

        $this->actingAs($member)
            ->patchJson("/api/workspaces/{$workspace->id}/tasks/{$task->id}/status", [
                'status' => TaskStatus::InProgress->value,
            ])
            ->assertOk();
    }

    public function test_owner_can_replace_the_assignee_without_changing_task_status(): void
    {
        $workspace = Workspace::factory()->create();
        $first = User::factory()->create();
        $second = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($first)->create();
        WorkspaceMember::factory()->for($workspace)->for($second)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))
            ->assignedTo($first)->inProgress()->create();

        $this->actingAs($workspace->owner)
            ->patchJson($this->url($workspace, $task), ['assignee_id' => $second->id])
            ->assertOk()
            ->assertJsonPath('data.assignee.id', $second->id)
            ->assertJsonPath('data.status', TaskStatus::InProgress->value);

        $this->actingAs($first)
            ->patchJson("/api/workspaces/{$workspace->id}/tasks/{$task->id}/status", [
                'status' => TaskStatus::Done->value,
            ])
            ->assertForbidden();
        $this->actingAs($second)
            ->patchJson("/api/workspaces/{$workspace->id}/tasks/{$task->id}/status", [
                'status' => TaskStatus::Done->value,
            ])
            ->assertOk();
    }

    public function test_only_owner_can_assign_even_if_member_is_current_assignee(): void
    {
        $workspace = Workspace::factory()->create();
        $member = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($member)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->assignedTo($member)->create();
        $otherWorkspace = Workspace::factory()->create();

        $this->patchJson($this->url($workspace, $task), ['assignee_id' => $workspace->owner_id])
            ->assertUnauthorized();
        $this->actingAs($member)
            ->patchJson($this->url($workspace, $task), ['assignee_id' => $workspace->owner_id])
            ->assertForbidden();
        $this->actingAs($otherWorkspace->owner)
            ->patchJson($this->url($workspace, $task), ['assignee_id' => $workspace->owner_id])
            ->assertForbidden();

        $this->assertSame($member->id, $task->fresh()->assignee_id);
    }

    public function test_assignee_must_be_a_workspace_member(): void
    {
        $workspace = Workspace::factory()->create();
        $otherWorkspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();
        $url = $this->url($workspace, $task);

        $this->actingAs($workspace->owner)
            ->patchJson($url, ['assignee_id' => $otherWorkspace->owner_id])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('assignee_id');
        $this->patchJson($url, [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('assignee_id');
        $this->patchJson($url, ['assignee_id' => null])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('assignee_id');

        $this->assertNull($task->fresh()->assignee_id);
    }

    public function test_task_from_another_workspace_cannot_be_assigned(): void
    {
        $workspace = Workspace::factory()->create();
        $otherWorkspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($otherWorkspace))->create();

        $this->actingAs($workspace->owner)
            ->patchJson($this->url($workspace, $task), ['assignee_id' => $workspace->owner_id])
            ->assertNotFound();
    }

    private function url(Workspace $workspace, Task $task): string
    {
        return "/api/workspaces/{$workspace->id}/tasks/{$task->id}/assignee";
    }
}
