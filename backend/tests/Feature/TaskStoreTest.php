<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\TaskStatus;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class TaskStoreTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_workspace_member_can_create_a_task_in_that_workspaces_project(): void
    {
        $workspace = Workspace::factory()->create();
        $project = Project::factory()->for($workspace)->create();
        $creator = User::factory()->create();
        $assignee = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($creator)->create();
        WorkspaceMember::factory()->for($workspace)->for($assignee)->create();

        $response = $this->actingAs($creator)->postJson($this->url($workspace, $project), [
            'title' => 'Buat halaman awal',
            'description' => 'Tampilkan daftar proyek',
            'assignee_id' => $assignee->id,
            'due_date' => '2027-01-20 10:00:00',
            // Nilai berikut harus diabaikan karena server yang menentukan.
            'workspace_id' => 999999,
            'creator_id' => $assignee->id,
            'status' => TaskStatus::Done->value,
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.title', 'Buat halaman awal')
            ->assertJsonPath('data.status', TaskStatus::Todo->value)
            ->assertJsonPath('data.project.id', $project->id)
            ->assertJsonPath('data.creator.id', $creator->id)
            ->assertJsonPath('data.assignee.id', $assignee->id);

        $task = $workspace->tasks()->sole();

        $this->assertSame($workspace->id, $task->workspace_id);
        $this->assertSame($project->id, $task->project_id);
        $this->assertSame($creator->id, $task->creator_id);
        $this->assertSame($assignee->id, $task->assignee_id);
        $this->assertSame(TaskStatus::Todo, $task->status);
        $this->assertNull($task->completed_at);
    }

    public function test_task_can_be_created_without_assignee_and_due_date(): void
    {
        $workspace = Workspace::factory()->create();
        $project = Project::factory()->for($workspace)->create();

        $this->actingAs($workspace->owner)->postJson($this->url($workspace, $project), [
            'title' => 'Tugas belum ditugaskan',
        ])->assertCreated()
            ->assertJsonPath('data.assignee', null)
            ->assertJsonPath('data.due_date', null);

        $task = $workspace->tasks()->sole();
        $this->assertNull($task->assignee_id);
        $this->assertNull($task->due_date);
    }

    public function test_project_from_another_workspace_is_hidden_and_task_is_not_created(): void
    {
        $workspace = Workspace::factory()->create();
        $otherProject = Project::factory()->create();

        $this->actingAs($workspace->owner)->postJson($this->url($workspace, $otherProject), [
            'title' => 'Tidak boleh dibuat',
        ])->assertNotFound();

        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_assignee_from_another_workspace_is_rejected_and_task_is_not_created(): void
    {
        $workspace = Workspace::factory()->create();
        $project = Project::factory()->for($workspace)->create();
        $otherWorkspace = Workspace::factory()->create();

        $this->actingAs($workspace->owner)->postJson($this->url($workspace, $project), [
            'title' => 'Tidak boleh dibuat',
            'assignee_id' => $otherWorkspace->owner_id,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('assignee_id');

        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_guest_and_non_member_cannot_create_tasks(): void
    {
        $workspace = Workspace::factory()->create();
        $project = Project::factory()->for($workspace)->create();
        $outsider = User::factory()->create();

        $this->postJson($this->url($workspace, $project), ['title' => 'Tugas'])
            ->assertUnauthorized();

        $this->actingAs($outsider)->postJson($this->url($workspace, $project), ['title' => 'Tugas'])
            ->assertForbidden();

        $this->assertDatabaseCount('tasks', 0);
    }

    private function url(Workspace $workspace, Project $project): string
    {
        return "/api/workspaces/{$workspace->id}/projects/{$project->id}/tasks";
    }
}
