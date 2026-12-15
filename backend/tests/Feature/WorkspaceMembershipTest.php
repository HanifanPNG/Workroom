<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class WorkspaceMembershipTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_owner_can_view_their_workspace(): void
    {
        $workspace = Workspace::factory()->create();

        $this->actingAs($workspace->owner)
            ->getJson("/api/workspaces/{$workspace->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $workspace->id)
            ->assertJsonPath('data.owner.id', $workspace->owner_id);
    }

    public function test_member_can_view_their_workspace(): void
    {
        $workspace = Workspace::factory()->create();
        $member = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($member)->create();

        $this->actingAs($member)
            ->getJson("/api/workspaces/{$workspace->id}")
            ->assertOk()
            ->assertJsonPath('data.name', $workspace->name);
    }

    public function test_user_cannot_view_another_workspaces_data(): void
    {
        $allowedWorkspace = Workspace::factory()->create();
        $otherWorkspace = Workspace::factory()->create();

        // User adalah anggota workspace pertama, tetapi bukan workspace kedua.
        $this->actingAs($allowedWorkspace->owner)
            ->getJson("/api/workspaces/{$otherWorkspace->id}")
            ->assertForbidden()
            ->assertDontSee($otherWorkspace->name);
    }

    public function test_guest_must_log_in_before_viewing_a_workspace(): void
    {
        $workspace = Workspace::factory()->create();

        $this->getJson("/api/workspaces/{$workspace->id}")->assertUnauthorized();
    }

    public function test_missing_workspace_returns_not_found(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->getJson('/api/workspaces/999999')
            ->assertNotFound();
    }

    public function test_soft_deleted_workspace_cannot_be_viewed(): void
    {
        $workspace = Workspace::factory()->create();
        $owner = $workspace->owner;
        $workspace->delete();

        $this->actingAs($owner)
            ->getJson("/api/workspaces/{$workspace->id}")
            ->assertNotFound();
    }
}
