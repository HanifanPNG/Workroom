<?php

namespace Tests\Feature;

use App\Enums\WorkspacePlan;
use App\Models\Invitation;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskComment;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class WorkspaceDeletionTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_owner_can_soft_delete_workspace_and_reuse_free_quota_without_losing_data(): void
    {
        $workspace = Workspace::factory()->create(['name' => 'Tim Produk']);
        $project = Project::factory()->for($workspace)->create();
        $task = Task::factory()->for($project)->create();
        $comment = TaskComment::factory()->for($task)->create();
        $invitee = User::factory()->create();
        $invitation = Invitation::factory()->for($workspace)->create(['email' => $invitee->email]);
        $member = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($member)->create();
        $url = "/api/workspaces/{$workspace->id}";

        $this->actingAs($workspace->owner)->deleteJson($url, ['name' => 'Tim Produk'])->assertOk();

        $this->assertSoftDeleted($workspace);
        $this->assertDatabaseHas('projects', ['id' => $project->id]);
        $this->assertDatabaseHas('tasks', ['id' => $task->id]);
        $this->assertDatabaseHas('task_comments', ['id' => $comment->id]);
        $this->assertDatabaseHas('invitations', ['id' => $invitation->id]);
        $this->getJson($url)->assertNotFound();
        $this->actingAs($member)->getJson("{$url}/tasks")->assertNotFound();
        $this->actingAs($invitee)->getJson('/api/invitations')->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($workspace->owner)->getJson('/api/me')
            ->assertJsonPath('data.workspace_quota.owned', 0)
            ->assertJsonPath('data.workspace_quota.free_owned', 0)
            ->assertJsonCount(0, 'data.workspaces');
        $this->postJson('/api/workspaces', ['name' => 'Tim Produk baru'])->assertCreated();
    }

    public function test_only_owner_can_delete_workspace(): void
    {
        $workspace = Workspace::factory()->create();
        $member = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($member)->create();
        $url = "/api/workspaces/{$workspace->id}";

        $this->deleteJson($url, ['name' => $workspace->name])->assertUnauthorized();
        $this->actingAs(User::factory()->create())->deleteJson($url, ['name' => $workspace->name])->assertForbidden();
        $this->actingAs($member)->deleteJson($url, ['name' => $workspace->name])->assertForbidden();
        $this->assertNull($workspace->fresh()->deleted_at);
    }

    public function test_exact_workspace_name_is_required_and_repeat_deletion_is_not_found(): void
    {
        $workspace = Workspace::factory()->create(['name' => 'Ruang Budi']);
        $url = "/api/workspaces/{$workspace->id}";
        $this->actingAs($workspace->owner);

        $this->deleteJson($url)->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->deleteJson($url, ['name' => 'ruang budi'])->assertUnprocessable();
        $this->assertNull($workspace->fresh()->deleted_at);
        $this->deleteJson($url, ['name' => 'Ruang Budi'])->assertOk();
        $this->deleteJson($url, ['name' => 'Ruang Budi'])->assertNotFound();
    }

    public function test_deleting_one_of_ten_owned_workspaces_releases_the_total_slot(): void
    {
        $owner = User::factory()->create();
        $workspaces = Workspace::factory()->for($owner, 'owner')->count(10)->create(['plan' => WorkspacePlan::Pro]);
        $first = $workspaces->first();

        $this->actingAs($owner)->postJson('/api/workspaces', ['name' => 'Kesebelas'])->assertConflict();
        $this->deleteJson("/api/workspaces/{$first->id}", ['name' => $first->name])->assertOk();
        $this->postJson('/api/workspaces', ['name' => 'Pengganti'])->assertCreated();
    }
}
