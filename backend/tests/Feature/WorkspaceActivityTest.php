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
}
