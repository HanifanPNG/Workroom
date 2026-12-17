<?php

namespace Tests\Feature;

use App\Enums\WorkspacePlan;
use App\Models\Invitation;
use App\Models\Project;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class WorkspacePlanLimitsTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_only_one_free_workspace_can_be_owned_but_memberships_do_not_count(): void
    {
        $owner = User::factory()->create();
        $first = Workspace::factory()->for($owner, 'owner')->create();
        $other = Workspace::factory()->create();
        WorkspaceMember::factory()->for($other)->for($owner)->create();

        $this->actingAs($owner)->postJson('/api/workspaces', ['name' => 'Workspace kedua', 'plan' => 'pro'])
            ->assertConflict()
            ->assertJsonPath('code', 'plan_limit_reached')
            ->assertJsonPath('resource', 'free_workspaces')
            ->assertJsonPath('limit', 1);

        $this->actingAs($owner)->getJson('/api/me')
            ->assertJsonPath('data.workspace_quota.free_owned', 1)
            ->assertJsonPath('data.workspace_quota.owned', 1)
            ->assertJsonPath('data.workspace_quota.max_owned', 10)
            ->assertJsonPath('data.workspaces.0.limits.projects', 3);

        $first->delete();
        $this->actingAs($owner)->postJson('/api/workspaces', ['name' => 'Pengganti'])->assertCreated();
    }

    public function test_ten_owned_workspaces_is_the_total_ceiling_even_if_all_are_pro(): void
    {
        $owner = User::factory()->create();
        for ($index = 0; $index < 10; $index++) {
            Workspace::factory()->for($owner, 'owner')->pro()->create();
        }

        $this->actingAs($owner)->postJson('/api/workspaces', ['name' => 'Kesebelas'])
            ->assertConflict()->assertJsonPath('resource', 'workspaces')
            ->assertJsonPath('used', 10);
    }

    public function test_project_quota_respects_plan_and_soft_deletion(): void
    {
        $workspace = Workspace::factory()->create();
        $projects = Project::factory()->for($workspace)->count(3)->create();
        $url = "/api/workspaces/{$workspace->id}/projects";

        $this->actingAs($workspace->owner)->postJson($url, ['name' => 'Keempat'])
            ->assertConflict()->assertJsonPath('resource', 'projects')
            ->assertJsonPath('limit', 3);

        $projects->first()->delete();
        $this->postJson($url, ['name' => 'Pengganti'])->assertCreated();

        $workspace->update(['plan' => WorkspacePlan::Pro]);
        $this->postJson($url, ['name' => 'Project Pro'])->assertCreated();
        $this->getJson("/api/workspaces/{$workspace->id}")
            ->assertOk()->assertJsonPath('data.limits.projects', 50);
    }

    public function test_active_invitations_reserve_member_slots_and_acceptance_reuses_them(): void
    {
        $workspace = Workspace::factory()->create();
        $invitees = User::factory()->count(5)->create();
        $url = "/api/workspaces/{$workspace->id}/invitations";

        $this->actingAs($workspace->owner);
        foreach ($invitees->take(4) as $invitee) {
            $this->postJson($url, ['email' => $invitee->email])->assertCreated();
        }

        $this->getJson("/api/workspaces/{$workspace->id}/team")
            ->assertJsonPath('data.quota.used', 5)
            ->assertJsonPath('data.quota.limit', 5);
        $this->postJson($url, ['email' => $invitees[4]->email])
            ->assertConflict()->assertJsonPath('resource', 'members');

        $first = $invitees->first();
        $invitation = Invitation::query()->where('email', $first->email)->firstOrFail();
        $this->actingAs($first)->postJson("/api/invitations/{$invitation->id}/accept")->assertOk();
        $this->actingAs($workspace->owner)->postJson($url, ['email' => $invitees[4]->email])
            ->assertConflict();

        $expiring = Invitation::query()->where('email', $invitees[1]->email)->firstOrFail();
        $expiring->update(['expires_at' => now()->subMinute()]);
        $this->postJson($url, ['email' => $invitees[4]->email])->assertCreated();
    }

    public function test_pro_workspace_has_higher_limits_but_over_limit_downgrade_does_not_delete_data(): void
    {
        $workspace = Workspace::factory()->pro()->create();
        Project::factory()->for($workspace)->count(4)->create();
        $invitees = User::factory()->count(5)->create();

        $this->actingAs($workspace->owner);
        foreach ($invitees as $invitee) {
            $this->postJson("/api/workspaces/{$workspace->id}/invitations", ['email' => $invitee->email])
                ->assertCreated();
        }
        $this->getJson("/api/workspaces/{$workspace->id}/team")
            ->assertJsonPath('data.quota.limit', 25);

        $workspace->update(['plan' => WorkspacePlan::Free]);
        $this->postJson("/api/workspaces/{$workspace->id}/projects", ['name' => 'Baru'])
            ->assertConflict();
        $this->assertDatabaseCount('projects', 4);

        $first = $invitees->first();
        $invitation = Invitation::query()->where('email', $first->email)->firstOrFail();
        $this->actingAs($first)->postJson("/api/invitations/{$invitation->id}/accept")
            ->assertConflict();
        $this->assertDatabaseMissing('workspace_members', ['workspace_id' => $workspace->id, 'user_id' => $first->id]);
    }

    public function test_pro_caps_project_at_fifty_and_member_slots_at_twenty_five(): void
    {
        $workspace = Workspace::factory()->pro()->create();
        Project::factory()->for($workspace)->count(50)->create();
        Invitation::factory()->for($workspace)->count(24)->create();
        $invitee = User::factory()->create();

        $this->actingAs($workspace->owner)
            ->postJson("/api/workspaces/{$workspace->id}/projects", ['name' => 'Ke-51'])
            ->assertConflict()->assertJsonPath('limit', 50);
        $this->postJson("/api/workspaces/{$workspace->id}/invitations", ['email' => $invitee->email])
            ->assertConflict()->assertJsonPath('limit', 25);
        $this->getJson("/api/workspaces/{$workspace->id}/team")
            ->assertJsonPath('data.quota.used', 25);
    }
}
