<?php

namespace Tests\Feature;

use App\Models\Invitation;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class InvitationFlowTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_owner_invites_registered_user_who_accepts_from_their_account(): void
    {
        $workspace = Workspace::factory()->create();
        $invitee = User::factory()->create(['email' => 'anggota@workroom.test']);

        $response = $this->actingAs($workspace->owner)
            ->postJson("/api/workspaces/{$workspace->id}/invitations", ['email' => ' Anggota@Workroom.Test '])
            ->assertCreated()
            ->assertJsonPath('data.email', $invitee->email)
            ->assertDontSee('token_hash');

        $invitation = Invitation::findOrFail($response->json('data.id'));
        $this->assertFalse($workspace->hasMember($invitee));

        $this->actingAs($workspace->owner)
            ->getJson("/api/workspaces/{$workspace->id}/team")
            ->assertOk()
            ->assertJsonCount(1, 'data.members')
            ->assertJsonCount(1, 'data.invitations')
            ->assertJsonPath('data.invitations.0.email', $invitee->email);

        $this->actingAs($invitee)
            ->getJson('/api/invitations')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.workspace.id', $workspace->id);

        $this->actingAs($invitee)
            ->postJson("/api/invitations/{$invitation->id}/accept")
            ->assertOk()
            ->assertJsonPath('data.workspace_id', $workspace->id);

        $this->assertTrue($workspace->hasMember($invitee));
        $this->assertNotNull($invitation->fresh()->accepted_at);
        $this->actingAs($invitee)
            ->getJson("/api/workspaces/{$workspace->id}/team")
            ->assertOk()
            ->assertJsonCount(2, 'data.members')
            ->assertJsonCount(0, 'data.invitations');
        $this->actingAs($invitee)
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.workspaces.0.id', $workspace->id)
            ->assertJsonPath('data.workspaces.0.role', 'member');
        $this->actingAs($invitee)->getJson('/api/invitations')->assertExactJson(['data' => []]);
    }

    public function test_only_owner_can_invite_and_other_members_cannot_see_pending_invites(): void
    {
        $workspace = Workspace::factory()->create();
        $member = User::factory()->create();
        $invitee = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($member)->create();
        Invitation::factory()->for($workspace)->create(['email' => $invitee->email]);

        $this->postJson("/api/workspaces/{$workspace->id}/invitations", ['email' => $invitee->email])
            ->assertUnauthorized();

        $this->actingAs($member)
            ->postJson("/api/workspaces/{$workspace->id}/invitations", ['email' => $invitee->email])
            ->assertForbidden();

        $this->actingAs($member)
            ->getJson("/api/workspaces/{$workspace->id}/team")
            ->assertOk()
            ->assertJsonCount(0, 'data.invitations')
            ->assertDontSee($invitee->email);

        $this->actingAs($invitee)
            ->getJson("/api/workspaces/{$workspace->id}/team")
            ->assertForbidden();

    }

    public function test_unregistered_can_be_invited_but_existing_member_and_duplicate_pending_are_rejected(): void
    {
        Notification::fake();
        $workspace = Workspace::factory()->create();
        $invitee = User::factory()->create();
        $url = "/api/workspaces/{$workspace->id}/invitations";

        $this->actingAs($workspace->owner)
            ->postJson($url, ['email' => 'not-registered@workroom.test'])
            ->assertCreated();

        $this->postJson($url, ['email' => $workspace->owner->email])
            ->assertConflict();

        $this->postJson($url, ['email' => $invitee->email])->assertCreated();
        $this->postJson($url, ['email' => $invitee->email])->assertConflict();

        $this->assertDatabaseCount('invitations', 2);
    }

    public function test_only_matching_account_can_accept_and_expired_invite_cannot_be_used(): void
    {
        $workspace = Workspace::factory()->create();
        $invitee = User::factory()->create();
        $outsider = User::factory()->create();
        $invitation = Invitation::factory()->for($workspace)->create(['email' => $invitee->email]);
        $expired = Invitation::factory()->for($workspace)->expired()->create(['email' => $invitee->email]);

        $this->postJson("/api/invitations/{$invitation->id}/accept")->assertUnauthorized();
        $this->actingAs($outsider)
            ->postJson("/api/invitations/{$invitation->id}/accept")
            ->assertNotFound();
        $this->actingAs($invitee)
            ->postJson("/api/invitations/{$expired->id}/accept")
            ->assertStatus(410);

        $this->assertFalse($workspace->hasMember($invitee));
        $this->actingAs($invitee)
            ->postJson("/api/invitations/{$invitation->id}/accept")
            ->assertOk();
        $this->actingAs($invitee)
            ->postJson("/api/invitations/{$invitation->id}/accept")
            ->assertConflict();
    }
}
