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

class TaskDetailsUpdateTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_owner_can_edit_details_and_clear_optional_fields_without_changing_status_or_assignee(): void
    {
        $workspace = Workspace::factory()->create();
        $creator = User::factory()->create();
        $assignee = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($creator)->create();
        WorkspaceMember::factory()->for($workspace)->for($assignee)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))
            ->assignedTo($assignee)->inProgress()->create([
                'creator_id' => $creator->id,
                'due_date' => now()->addDays(3),
            ]);

        $this->actingAs($workspace->owner)
            ->patchJson($this->url($workspace, $task), [
                'title' => 'Judul diperbarui',
                'description' => null,
                'due_date' => null,
                'status' => TaskStatus::Done->value,
                'assignee_id' => $workspace->owner_id,
            ])
            ->assertOk()
            ->assertJsonPath('data.title', 'Judul diperbarui')
            ->assertJsonPath('data.description', null)
            ->assertJsonPath('data.due_date', null)
            ->assertJsonPath('data.status', TaskStatus::InProgress->value)
            ->assertJsonPath('data.assignee.id', $assignee->id);

        $updated = $task->fresh();
        $this->assertNull($updated->description);
        $this->assertNull($updated->due_date);
        $this->assertSame($assignee->id, $updated->assignee_id);
    }

    public function test_creator_can_fix_title_description_and_due_date(): void
    {
        $workspace = Workspace::factory()->create();
        $creator = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($creator)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))
            ->create(['creator_id' => $creator->id]);

        $this->actingAs($creator)
            ->patchJson($this->url($workspace, $task), [
                'title' => 'Task diperbaiki',
                'description' => 'Rincian baru',
                'due_date' => '2027-01-20',
            ])
            ->assertOk()
            ->assertJsonPath('data.description', 'Rincian baru');

        $this->assertSame('2027-01-20', $task->fresh()->due_date->format('Y-m-d'));
    }

    public function test_assignee_who_is_not_creator_and_other_members_cannot_edit_details(): void
    {
        $workspace = Workspace::factory()->create();
        $assignee = User::factory()->create();
        $otherMember = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($assignee)->create();
        WorkspaceMember::factory()->for($workspace)->for($otherMember)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))
            ->assignedTo($assignee)->create();
        $originalTitle = $task->title;

        $this->actingAs($assignee)
            ->patchJson($this->url($workspace, $task), ['title' => 'Tidak boleh'])
            ->assertForbidden();
        $this->actingAs($otherMember)
            ->patchJson($this->url($workspace, $task), ['title' => 'Tidak boleh'])
            ->assertForbidden();

        $this->assertSame($originalTitle, $task->fresh()->title);
    }

    public function test_guest_non_member_and_cross_workspace_task_are_rejected(): void
    {
        $workspace = Workspace::factory()->create();
        $otherWorkspace = Workspace::factory()->create();
        $outsider = User::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();
        $otherTask = Task::factory()->for(Project::factory()->for($otherWorkspace))->create();

        $this->patchJson($this->url($workspace, $task), ['title' => 'Tamu'])->assertUnauthorized();
        $this->actingAs($outsider)
            ->patchJson($this->url($workspace, $task), ['title' => 'Orang luar'])
            ->assertForbidden();
        $this->actingAs($workspace->owner)
            ->patchJson($this->url($workspace, $otherTask), ['title' => 'Lintas workspace'])
            ->assertNotFound();
    }

    public function test_title_and_due_date_must_be_valid(): void
    {
        $workspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();
        $url = $this->url($workspace, $task);

        $this->actingAs($workspace->owner)
            ->patchJson($url, ['description' => 'Tanpa judul'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('title');
        $this->patchJson($url, ['title' => str_repeat('a', 161)])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('title');
        $this->patchJson($url, ['title' => 'Judul', 'due_date' => 'bukan-tanggal'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('due_date');
    }

    private function url(Workspace $workspace, Task $task): string
    {
        return "/api/workspaces/{$workspace->id}/tasks/{$task->id}/details";
    }
}
