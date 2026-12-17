<?php

namespace Tests\Feature;

use App\Enums\WorkspacePlan;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Models\Workspace;
use App\Notifications\WorkspaceInvitationNotification;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\DB;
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

    public function test_owner_can_resend_and_cancel_an_invitation_without_keeping_its_seat(): void
    {
        Notification::fake();
        $workspace = Workspace::factory()->create();
        $invitee = User::factory()->create();
        $this->actingAs($workspace->owner)->postJson("/api/workspaces/{$workspace->id}/invitations", ['email' => $invitee->email])->assertCreated();
        $invitation = $workspace->invitations()->firstOrFail();
        $this->postJson("/api/workspaces/{$workspace->id}/invitations/{$invitation->id}/resend")->assertStatus(429);
        DB::table('invitations')->where('id', $invitation->id)->update(['updated_at' => now()->subMinutes(2)]);
        $this->postJson("/api/workspaces/{$workspace->id}/invitations/{$invitation->id}/resend")->assertOk();
        Notification::assertSentToTimes($invitee, WorkspaceInvitationNotification::class, 2);

        $this->deleteJson("/api/workspaces/{$workspace->id}/invitations/{$invitation->id}")->assertOk();
        $this->getJson("/api/workspaces/{$workspace->id}/team")->assertJsonPath('data.quota.used', 1);
        $this->actingAs($invitee)->postJson("/api/invitations/{$invitation->id}/accept")->assertStatus(410);
        $this->getJson('/api/invitations')->assertJsonCount(0, 'data');
    }

    public function test_owner_removes_member_and_member_can_leave_but_owner_cannot(): void
    {
        $workspace = Workspace::factory()->create();
        $member = User::factory()->create();
        $workspace->members()->attach($member->id, ['role' => 'member', 'joined_at' => now()]);
        $owner = $workspace->owner;

        $this->actingAs($member)
            ->deleteJson("/api/workspaces/{$workspace->id}/members/{$owner->id}")->assertForbidden();
        $this->actingAs($owner)
            ->deleteJson("/api/workspaces/{$workspace->id}/members/{$owner->id}")->assertConflict();
        $this->deleteJson("/api/workspaces/{$workspace->id}/members/{$member->id}")->assertOk();
        $this->assertFalse($workspace->hasMember($member));

        $workspace->members()->attach($member->id, ['role' => 'member', 'joined_at' => now()]);
        $this->postJson("/api/workspaces/{$workspace->id}/leave")->assertConflict();
        $this->actingAs($member)->postJson("/api/workspaces/{$workspace->id}/leave")->assertOk();
        $this->getJson("/api/workspaces/{$workspace->id}/team")->assertForbidden();
        $this->assertDatabaseHas('workspace_activities', ['workspace_id' => $workspace->id, 'action' => 'member.left']);
    }

    public function test_transfer_ownership_preserves_memberships_and_enforces_recipient_quotas(): void
    {
        $workspace = Workspace::factory()->create();
        $recipient = User::factory()->create();
        $workspace->members()->attach($recipient->id, ['role' => 'member', 'joined_at' => now()]);
        $owner = $workspace->owner;

        $other = Workspace::factory()->for($recipient, 'owner')->create();
        $this->actingAs($owner)->postJson("/api/workspaces/{$workspace->id}/transfer-ownership", ['user_id' => $recipient->id])
            ->assertConflict();
        $other->delete();

        $this->postJson("/api/workspaces/{$workspace->id}/transfer-ownership", ['user_id' => $recipient->id])->assertOk();
        $this->assertEquals($recipient->id, $workspace->fresh()->owner_id);
        $this->assertTrue($workspace->fresh()->isOwner($recipient));
        $this->assertFalse($workspace->fresh()->isOwner($owner));
        $this->assertTrue($workspace->fresh()->hasMember($owner));
        $this->assertSame(WorkspacePlan::Free, $workspace->fresh()->plan);
        $this->assertDatabaseHas('workspace_activities', ['workspace_id' => $workspace->id, 'action' => 'workspace.owner_transferred']);
    }

    public function test_activity_feed_is_workspace_scoped_and_hides_invitation_details_from_members(): void
    {
        $workspace = Workspace::factory()->create();
        $other = Workspace::factory()->create();
        $member = User::factory()->create();
        $workspace->members()->attach($member->id, ['role' => 'member', 'joined_at' => now()]);
        $workspace->activities()->create(['actor_id' => $workspace->owner_id, 'action' => 'invitation.created', 'metadata' => ['email' => 'private@example.test']]);
        $workspace->activities()->create(['actor_id' => $workspace->owner_id, 'action' => 'project.created', 'metadata' => ['name' => 'Roadmap']]);
        $other->activities()->create(['action' => 'project.created', 'metadata' => ['name' => 'Other']]);

        $this->actingAs($member)->getJson("/api/workspaces/{$workspace->id}/activities")
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonMissing(['email' => 'private@example.test']);
        $this->actingAs($workspace->owner)->getJson("/api/workspaces/{$workspace->id}/activities?category=invitation")
            ->assertOk()->assertJsonCount(1, 'data');
        $this->actingAs($member)->getJson("/api/workspaces/{$other->id}/activities")->assertForbidden();
    }

    public function test_invitation_management_requires_owner_and_same_workspace(): void
    {
        Notification::fake();
        $workspace = Workspace::factory()->create();
        $other = Workspace::factory()->create();
        $member = User::factory()->create();
        $workspace->members()->attach($member->id, ['role' => 'member', 'joined_at' => now()]);
        $invitee = User::factory()->create();
        $this->actingAs($workspace->owner)->postJson("/api/workspaces/{$workspace->id}/invitations", ['email' => $invitee->email])->assertCreated();
        $invitation = $workspace->invitations()->firstOrFail();

        $this->actingAs($member)
            ->deleteJson("/api/workspaces/{$workspace->id}/invitations/{$invitation->id}")->assertForbidden();
        $this->postJson("/api/workspaces/{$workspace->id}/invitations/{$invitation->id}/resend")->assertForbidden();
        $this->actingAs($other->owner)
            ->deleteJson("/api/workspaces/{$other->id}/invitations/{$invitation->id}")->assertNotFound();
        $this->actingAs($workspace->owner)
            ->deleteJson("/api/workspaces/{$workspace->id}/invitations/{$invitation->id}")->assertOk();
        $this->deleteJson("/api/workspaces/{$workspace->id}/invitations/{$invitation->id}")->assertConflict();
    }

    public function test_only_matching_verified_email_can_accept_and_expired_invites_release_seats(): void
    {
        Notification::fake();
        $workspace = Workspace::factory()->create();
        $invitee = User::factory()->create();
        $stranger = User::factory()->create();
        $this->actingAs($workspace->owner)->postJson("/api/workspaces/{$workspace->id}/invitations", ['email' => $invitee->email])->assertCreated();
        $invitation = $workspace->invitations()->firstOrFail();

        $this->actingAs($stranger)->postJson("/api/invitations/{$invitation->id}/accept")->assertNotFound();
        $invitee->forceFill(['email_verified_at' => null])->save();
        $this->actingAs($invitee)->postJson("/api/invitations/{$invitation->id}/accept")->assertForbidden();
        $invitation->update(['expires_at' => now()->subMinute()]);
        $this->getJson('/api/invitations')->assertJsonCount(0, 'data');
        $this->actingAs($workspace->owner)->getJson("/api/workspaces/{$workspace->id}/team")->assertJsonPath('data.quota.used', 1);
        $invitee->forceFill(['email_verified_at' => now()])->save();
        $this->actingAs($invitee)->postJson("/api/invitations/{$invitation->id}/accept")->assertStatus(410);
    }

    public function test_transfer_rejects_non_member_and_tenth_workspace_owner(): void
    {
        $workspace = Workspace::factory()->pro()->create();
        $recipient = User::factory()->create();
        $url = "/api/workspaces/{$workspace->id}/transfer-ownership";
        $this->actingAs($workspace->owner)->postJson($url, ['user_id' => $recipient->id])->assertUnprocessable();

        $workspace->members()->attach($recipient->id, ['role' => 'member', 'joined_at' => now()]);
        Workspace::factory()->for($recipient, 'owner')->pro()->count(10)->create();
        $this->postJson($url, ['user_id' => $recipient->id])->assertConflict();
        $this->assertEquals($workspace->owner_id, $workspace->fresh()->owner_id);
    }

    public function test_activity_feed_is_paginated_and_validates_filter(): void
    {
        $workspace = Workspace::factory()->create();
        for ($i = 0; $i < 25; $i++) {
            $workspace->activities()->create(['action' => 'task.created', 'metadata' => ['title' => "Task {$i}"]]);
        }
        $url = "/api/workspaces/{$workspace->id}/activities";
        $this->actingAs($workspace->owner)->getJson($url)->assertOk()->assertJsonCount(20, 'data')->assertJsonPath('last_page', 2);
        $this->getJson($url.'?page=2')->assertOk()->assertJsonCount(5, 'data');
        $this->getJson($url.'?category=private')->assertUnprocessable();
    }

    public function test_task_activity_is_recorded_once_per_real_change(): void
    {
        $workspace = Workspace::factory()->create();
        $project = Project::factory()->for($workspace)->create();
        $task = Task::factory()->for($project)->for($workspace)->assignedTo($workspace->owner)->create();
        $url = "/api/workspaces/{$workspace->id}/tasks/{$task->id}";

        $this->actingAs($workspace->owner)->patchJson($url.'/status', ['status' => 'in_progress'])->assertOk();
        $this->patchJson($url.'/status', ['status' => 'in_progress'])->assertOk();
        $this->assertSame(1, $workspace->activities()->where('action', 'task.status_changed')->count());
        $this->patchJson($url.'/details', ['title' => 'Updated title'])->assertOk();
        $this->assertDatabaseHas('workspace_activities', ['workspace_id' => $workspace->id, 'action' => 'task.updated', 'subject_id' => $task->id]);
    }

    public function test_activity_feed_does_not_query_actor_once_per_activity(): void
    {
        $workspace = Workspace::factory()->create();
        $workspace->activities()->create(['actor_id' => $workspace->owner_id, 'action' => 'project.created']);
        $url = "/api/workspaces/{$workspace->id}/activities";

        DB::connection()->enableQueryLog();
        DB::connection()->flushQueryLog();
        $this->actingAs($workspace->owner)->getJson($url)->assertOk()->assertJsonCount(1, 'data');
        $smallQueryCount = count(DB::connection()->getQueryLog());
        DB::connection()->disableQueryLog();

        $actors = User::factory()->count(20)->create();
        foreach ($actors as $actor) {
            $workspace->activities()->create(['actor_id' => $actor->id, 'action' => 'project.created']);
        }

        DB::connection()->enableQueryLog();
        DB::connection()->flushQueryLog();
        $this->getJson($url)->assertOk()->assertJsonCount(20, 'data');
        $largeQueryCount = count(DB::connection()->getQueryLog());
        DB::connection()->disableQueryLog();

        $this->assertLessThanOrEqual($smallQueryCount + 1, $largeQueryCount, 'Jumlah query seharusnya tidak tumbuh mengikuti banyaknya activity.');
    }
}
