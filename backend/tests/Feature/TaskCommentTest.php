<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\TaskComment;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class TaskCommentTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_workspace_member_can_comment_and_other_members_can_read_it(): void
    {
        $workspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();
        $member = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($member)->create();
        $url = $this->url($workspace, $task);

        $this->actingAs($member)->postJson($url, ['body' => '  Tolong cek bagian ini  '])
            ->assertCreated()
            ->assertJsonPath('data.body', 'Tolong cek bagian ini')
            ->assertJsonPath('data.author.id', $member->id);

        $this->actingAs($workspace->owner)->getJson($url)->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.body', 'Tolong cek bagian ini');

        $this->assertDatabaseHas('workspace_activities', [
            'workspace_id' => $workspace->id,
            'action' => 'task.commented',
            'subject_id' => $task->id,
        ]);
    }

    public function test_comments_are_scoped_to_task_and_workspace(): void
    {
        $workspace = Workspace::factory()->create();
        $otherWorkspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();
        $otherTask = Task::factory()->for(Project::factory()->for($otherWorkspace))->create();
        TaskComment::factory()->for($otherTask)->create();
        $url = $this->url($workspace, $task);

        $this->actingAs($workspace->owner)->getJson($url)->assertOk()->assertJsonCount(0, 'data');
        $this->getJson($this->url($workspace, $otherTask))->assertNotFound();
        $this->postJson($this->url($workspace, $otherTask), ['body' => 'Tidak boleh'])->assertNotFound();
        $this->actingAs(User::factory()->create())->getJson($url)->assertForbidden();
        $this->postJson($url, ['body' => 'Tidak boleh'])->assertForbidden();
    }

    public function test_guest_cannot_read_or_write_comments(): void
    {
        $workspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();
        $url = $this->url($workspace, $task);

        $this->getJson($url)->assertUnauthorized();
        $this->postJson($url, ['body' => 'Tidak boleh'])->assertUnauthorized();
    }

    public function test_comment_body_is_required_and_limited(): void
    {
        $workspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();
        $url = $this->url($workspace, $task);

        $this->actingAs($workspace->owner)->postJson($url, ['body' => '   '])->assertUnprocessable()->assertJsonValidationErrors('body');
        $this->postJson($url, ['body' => str_repeat('a', 2001)])->assertUnprocessable()->assertJsonValidationErrors('body');
        $this->assertDatabaseCount('task_comments', 0);
    }

    public function test_comment_history_is_paginated_newest_first(): void
    {
        $workspace = Workspace::factory()->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();
        for ($number = 1; $number <= 21; $number++) {
            TaskComment::factory()->for($task)->for($workspace->owner, 'author')->create(['body' => "Komentar {$number}"]);
        }

        $this->actingAs($workspace->owner)->getJson($this->url($workspace, $task))
            ->assertOk()->assertJsonCount(20, 'data')
            ->assertJsonPath('last_page', 2)
            ->assertJsonPath('data.0.body', 'Komentar 21');
        $this->getJson($this->url($workspace, $task).'?page=2')
            ->assertOk()->assertJsonPath('data.0.body', 'Komentar 1');
    }

    private function url(Workspace $workspace, Task $task): string
    {
        return "/api/workspaces/{$workspace->id}/tasks/{$task->id}/comments";
    }
}
