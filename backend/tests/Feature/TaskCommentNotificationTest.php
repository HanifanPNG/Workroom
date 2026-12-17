<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\TaskCommentNotification;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class TaskCommentNotificationTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_comment_notifies_creator_and_assignee_once_but_not_author(): void
    {
        $workspace = Workspace::factory()->create();
        $assignee = User::factory()->create();
        $author = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($assignee)->create();
        WorkspaceMember::factory()->for($workspace)->for($author)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->assignedTo($assignee)->create();

        $this->actingAs($author)->postJson($this->commentUrl($workspace, $task), ['body' => 'Tolong tinjau'])
            ->assertCreated();

        $this->assertDatabaseCount('task_comment_notifications', 2);
        $this->actingAs($workspace->owner)->getJson('/api/task-comment-notifications')
            ->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.task.id', $task->id)
            ->assertJsonPath('data.0.actor', $author->name);
        $this->actingAs($assignee)->getJson('/api/task-comment-notifications')
            ->assertOk()->assertJsonCount(1, 'data');
        $this->actingAs($author)->getJson('/api/task-comment-notifications')
            ->assertOk()->assertJsonCount(0, 'data');

        $this->actingAs($assignee)->postJson($this->commentUrl($workspace, $task), ['body' => 'Sudah dicek'])
            ->assertCreated();
        $this->assertDatabaseCount('task_comment_notifications', 3);
        $this->getJson('/api/task-comment-notifications')->assertJsonCount(1, 'data');
    }

    public function test_same_creator_and_assignee_receives_only_one_notification(): void
    {
        $workspace = Workspace::factory()->create();
        $member = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($member)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->assignedTo($workspace->owner)->create();

        $this->actingAs($member)->postJson($this->commentUrl($workspace, $task), ['body' => 'Halo'])->assertCreated();
        $this->assertDatabaseCount('task_comment_notifications', 1);
    }

    public function test_removed_members_and_deleted_workspaces_have_no_visible_notifications(): void
    {
        $workspace = Workspace::factory()->create();
        $assignee = User::factory()->create();
        $author = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($assignee)->create();
        WorkspaceMember::factory()->for($workspace)->for($author)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->assignedTo($assignee)->create();
        $url = $this->commentUrl($workspace, $task);

        $this->actingAs($author)->postJson($url, ['body' => 'Pesan awal'])->assertCreated();
        $workspace->members()->detach($assignee->id);
        $this->actingAs($assignee)->getJson('/api/task-comment-notifications')->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($author)->postJson($url, ['body' => 'Pesan lagi'])->assertCreated();
        $this->assertSame(1, TaskCommentNotification::query()->where('recipient_id', $assignee->id)->count());

        $workspace->delete();
        $this->actingAs($workspace->owner)->getJson('/api/task-comment-notifications')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_notifications_are_private_and_paginated(): void
    {
        $workspace = Workspace::factory()->create();
        $author = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($author)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();
        for ($index = 1; $index <= 21; $index++) {
            $this->actingAs($author)->postJson($this->commentUrl($workspace, $task), ['body' => "Komentar {$index}"])->assertCreated();
        }

        $this->actingAs($workspace->owner)->getJson('/api/task-comment-notifications')
            ->assertOk()->assertJsonCount(20, 'data')->assertJsonPath('last_page', 2);
        $this->getJson('/api/task-comment-notifications?page=2')->assertOk()->assertJsonCount(1, 'data');
        $this->actingAs(User::factory()->create())->getJson('/api/task-comment-notifications')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_guest_cannot_read_notifications(): void
    {
        $this->getJson('/api/task-comment-notifications')->assertUnauthorized();
        $this->getJson('/api/task-comment-notifications/unread-count')->assertUnauthorized();
    }

    public function test_unread_count_and_mark_read_are_private_and_idempotent(): void
    {
        $workspace = Workspace::factory()->create();
        $author = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($author)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->create();
        $this->actingAs($author)->postJson($this->commentUrl($workspace, $task), ['body' => 'Pertama'])->assertCreated();
        $this->postJson($this->commentUrl($workspace, $task), ['body' => 'Kedua'])->assertCreated();
        $notifications = TaskCommentNotification::query()->where('recipient_id', $workspace->owner_id)->orderBy('id')->get();
        $url = "/api/task-comment-notifications/{$notifications->first()->id}/read";

        $this->getJson('/api/task-comment-notifications/unread-count')->assertJsonPath('unread_count', 0);
        $this->patchJson($url)->assertNotFound();

        $this->actingAs($workspace->owner)->getJson('/api/task-comment-notifications/unread-count')
            ->assertOk()->assertJsonPath('unread_count', 2);
        $this->getJson('/api/task-comment-notifications')
            ->assertJsonPath('data.0.read_at', null)
            ->assertJsonPath('unread_count', 2);
        $firstReadAt = $this->patchJson($url)->assertOk()->assertJsonPath('unread_count', 1)->json('read_at');
        $this->assertNotNull($firstReadAt);
        $this->patchJson($url)->assertOk()->assertJsonPath('read_at', $firstReadAt);
        $this->getJson('/api/task-comment-notifications/unread-count')->assertJsonPath('unread_count', 1);
        $this->getJson('/api/task-comment-notifications')
            ->assertJsonPath('data.1.read_at', $firstReadAt)
            ->assertJsonPath('unread_count', 1);
    }

    public function test_removed_member_cannot_read_or_mark_existing_notification(): void
    {
        $workspace = Workspace::factory()->create();
        $assignee = User::factory()->create();
        $author = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($assignee)->create();
        WorkspaceMember::factory()->for($workspace)->for($author)->create();
        $task = Task::factory()->for(Project::factory()->for($workspace))->assignedTo($assignee)->create();
        $this->actingAs($author)->postJson($this->commentUrl($workspace, $task), ['body' => 'Cek'])->assertCreated();
        $notification = TaskCommentNotification::query()->where('recipient_id', $assignee->id)->firstOrFail();
        $workspace->members()->detach($assignee->id);

        $this->actingAs($assignee)->getJson('/api/task-comment-notifications/unread-count')
            ->assertJsonPath('unread_count', 0);
        $this->patchJson("/api/task-comment-notifications/{$notification->id}/read")->assertNotFound();
        $this->assertNull($notification->fresh()->read_at);
    }

    private function commentUrl(Workspace $workspace, Task $task): string
    {
        return "/api/workspaces/{$workspace->id}/tasks/{$task->id}/comments";
    }
}
