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

class TaskStatusUpdateTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_assignee_can_change_status_and_completion_timestamp_follows_status(): void
    {
        $workspace = Workspace::factory()->create();
        $project = Project::factory()->for($workspace)->create();
        $member = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($member)->create();
        $task = Task::factory()->for($project)->assignedTo($member)->create();

        $this->actingAs($member)->patchJson($this->url($workspace, $task), [
            'status' => TaskStatus::Done->value,
        ])->assertOk()
            ->assertJsonPath('data.status', TaskStatus::Done->value)
            ->assertJsonPath('data.id', $task->id)
            ->assertJsonPath('data.project.id', $project->id);

        $this->assertNotNull($task->fresh()->completed_at);

        $this->actingAs($member)->patchJson($this->url($workspace, $task), [
            'status' => TaskStatus::InProgress->value,
        ])->assertOk()
            ->assertJsonPath('data.status', TaskStatus::InProgress->value)
            ->assertJsonPath('data.completed_at', null);

        $this->assertNull($task->fresh()->completed_at);
    }

    public function test_invalid_or_missing_status_does_not_change_task(): void
    {
        $workspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->assignedTo($workspace->owner)->create();

        $this->actingAs($workspace->owner)
            ->patchJson($this->url($workspace, $task), ['status' => 'archived'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->actingAs($workspace->owner)
            ->patchJson($this->url($workspace, $task), [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->assertSame(TaskStatus::Todo, $task->fresh()->status);
    }

    public function test_owner_and_other_members_cannot_change_someone_elses_task(): void
    {
        $workspace = Workspace::factory()->create();
        $project = Project::factory()->for($workspace)->create();
        $assignee = User::factory()->create();
        $otherMember = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($assignee)->create();
        WorkspaceMember::factory()->for($workspace)->for($otherMember)->create();
        $task = Task::factory()->for($project)->assignedTo($assignee)->create();

        $this->actingAs($workspace->owner)
            ->patchJson($this->url($workspace, $task), [
                'status' => TaskStatus::Done->value,
                'assignee_id' => $workspace->owner_id,
            ])
            ->assertForbidden();

        $this->actingAs($otherMember)
            ->patchJson($this->url($workspace, $task), ['status' => TaskStatus::Done->value])
            ->assertForbidden();

        $this->assertSame(TaskStatus::Todo, $task->fresh()->status);
        $this->assertSame($assignee->id, $task->assignee_id);
    }

    public function test_unassigned_task_cannot_be_changed_even_by_owner(): void
    {
        $workspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();

        $this->actingAs($workspace->owner)
            ->patchJson($this->url($workspace, $task), ['status' => TaskStatus::Done->value])
            ->assertForbidden();

        $this->assertSame(TaskStatus::Todo, $task->fresh()->status);
    }

    public function test_task_from_another_workspace_is_not_accessible(): void
    {
        $workspace = Workspace::factory()->create();
        $otherWorkspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($otherWorkspace))->create();

        $this->actingAs($workspace->owner)
            ->patchJson($this->url($workspace, $task), ['status' => TaskStatus::Done->value])
            ->assertNotFound();

        $this->assertSame(TaskStatus::Todo, $task->fresh()->status);
    }

    public function test_guest_and_non_member_cannot_update_status(): void
    {
        $workspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();
        $outsider = User::factory()->create();

        $this->patchJson($this->url($workspace, $task), ['status' => TaskStatus::Done->value])
            ->assertUnauthorized();

        $this->actingAs($outsider)
            ->patchJson($this->url($workspace, $task), ['status' => TaskStatus::Done->value])
            ->assertForbidden();

        $this->assertSame(TaskStatus::Todo, $task->fresh()->status);
    }

    private function url(Workspace $workspace, Task $task): string
    {
        return "/api/workspaces/{$workspace->id}/tasks/{$task->id}/status";
    }
}
