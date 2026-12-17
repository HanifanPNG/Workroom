<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\User;
use App\Models\Workspace;
use App\Notifications\WorkspaceInvitationNotification;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class WorkspaceActivityTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_project_creation_records_actor_and_workspace_once(): void
    {
        $workspace = Workspace::factory()->create();
        $this->actingAs($workspace->owner)
            ->postJson("/api/workspaces/{$workspace->id}/projects", ['name' => 'Roadmap'])
            ->assertCreated();

        $this->assertDatabaseHas('workspace_activities', [
            'workspace_id' => $workspace->id,
            'actor_id' => $workspace->owner_id,
            'action' => 'project.created',
            'subject_type' => 'project',
            'subject_id' => Project::query()->firstOrFail()->id,
        ]);
        $this->assertDatabaseCount('workspace_activities', 1);
    }

    public function test_invitation_emails_registered_user_and_records_activity(): void
    {
        Notification::fake();
        $workspace = Workspace::factory()->create();
        $invitee = User::factory()->create();

        $this->actingAs($workspace->owner)
            ->postJson("/api/workspaces/{$workspace->id}/invitations", ['email' => $invitee->email])
            ->assertCreated()->assertJsonPath('data.email_sent', true);

        Notification::assertSentTo($invitee, WorkspaceInvitationNotification::class);
        $this->assertDatabaseHas('workspace_activities', [
            'workspace_id' => $workspace->id,
            'action' => 'invitation.created',
        ]);
    }

    public function test_invitation_can_be_sent_before_account_registration_and_accepted_after_verification(): void
    {
        Notification::fake();
        $workspace = Workspace::factory()->create();
        $email = 'new.member@example.test';

        $this->actingAs($workspace->owner)
            ->postJson("/api/workspaces/{$workspace->id}/invitations", ['email' => $email])
            ->assertCreated()->assertJsonPath('data.email_sent', true);

        Notification::assertSentOnDemand(WorkspaceInvitationNotification::class, function ($notification, $channels, $notifiable) use ($email): bool {
            return $notifiable->routes['mail'] === $email
                && str_contains($notification->invitationUrl, 'register=1');
        });

        $invitee = User::factory()->create(['email' => $email]);
        $this->actingAs($invitee)->getJson('/api/invitations')->assertJsonCount(1, 'data');
        $invitation = $workspace->invitations()->firstOrFail();
        $this->postJson("/api/invitations/{$invitation->id}/accept")->assertOk();
        $this->assertTrue($workspace->hasMember($invitee));
    }
}
