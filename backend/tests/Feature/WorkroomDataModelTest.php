<?php

namespace Tests\Feature;

use App\Enums\WorkspacePlan;
use App\Enums\WorkspaceRole;
use App\Models\Invitation;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\TaskStatus;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class WorkroomDataModelTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_workspace_factory_creates_an_owner_membership_and_defaults_to_free(): void
    {
        $workspace = Workspace::factory()->create();

        $this->assertSame(WorkspacePlan::Free, $workspace->plan);
        $this->assertDatabaseHas('workspace_members', [
            'workspace_id' => $workspace->id,
            'user_id' => $workspace->owner_id,
            'role' => 'owner',
        ]);
        $this->assertSame(WorkspaceRole::Owner, $workspace->members->sole()->membership->role);
        $this->assertNotNull($workspace->members->sole()->membership->joined_at);
    }

    public function test_a_user_can_have_different_roles_in_different_workspaces(): void
    {
        $workspace = Workspace::factory()->create();
        $otherWorkspace = Workspace::factory()->pro()->create();
        WorkspaceMember::factory()->for($otherWorkspace)->for($workspace->owner)->create();

        $workspaces = $workspace->owner->workspaces->keyBy('id');

        $this->assertCount(2, $workspaces);
        $this->assertSame(WorkspaceRole::Owner, $workspaces[$workspace->id]->membership->role);
        $this->assertSame(WorkspaceRole::Member, $workspaces[$otherWorkspace->id]->membership->role);
        $this->assertSame(WorkspacePlan::Pro, $workspaces[$otherWorkspace->id]->plan);
    }

    public function test_a_second_owner_does_not_replace_the_primary_owner(): void
    {
        $workspace = Workspace::factory()->create();

        $membership = WorkspaceMember::factory()->owner()->for($workspace)->create();

        $this->assertSame(WorkspaceRole::Owner, $membership->fresh()->role);
        $this->assertSame($workspace->owner_id, $workspace->fresh()->owner_id);
        $this->assertSame(2, $workspace->memberships()->where('role', 'owner')->count());
    }

    public function test_duplicate_workspace_memberships_are_rejected(): void
    {
        $workspace = Workspace::factory()->create();

        $this->expectException(QueryException::class);

        WorkspaceMember::factory()->for($workspace)->for($workspace->owner)->create();
    }

    public function test_workspace_slugs_are_globally_unique(): void
    {
        Workspace::factory()->create(['slug' => 'shared-slug']);

        $this->expectException(QueryException::class);

        Workspace::factory()->create(['slug' => 'shared-slug']);
    }

    public function test_task_factory_keeps_project_creator_and_assignee_in_the_same_workspace(): void
    {
        $project = Project::factory()->create();
        $membership = WorkspaceMember::factory()->for($project->workspace)->create();

        $task = Task::factory()->for($project)->assignedTo($membership->user)->create();

        $this->assertSame($project->workspace_id, $task->workspace_id);
        $this->assertSame($project->workspace->owner_id, $task->creator_id);
        $this->assertTrue($task->creator->workspaces()->whereKey($project->workspace_id)->exists());
        $this->assertSame($membership->user_id, $task->assignee->id);
        $this->assertSame($project->id, $task->project->id);
    }

    public function test_workspace_relations_only_return_their_own_projects_tasks_and_invitations(): void
    {
        $workspace = Workspace::factory()->create();
        $project = Project::factory()->for($workspace)->create();
        $task = Task::factory()->for($project)->create();
        $invitation = Invitation::factory()->for($workspace)->create();
        Task::factory()->create();
        Invitation::factory()->create();

        $this->assertSame([$project->id], $workspace->projects->modelKeys());
        $this->assertSame([$task->id], $workspace->tasks->modelKeys());
        $this->assertSame([$invitation->id], $workspace->invitations->modelKeys());
    }

    public function test_database_rejects_a_task_with_a_project_from_another_workspace(): void
    {
        $task = Task::factory()->create();
        $otherProject = Project::factory()->create();

        $this->expectException(QueryException::class);

        DB::table('tasks')->where('id', $task->id)->update(['project_id' => $otherProject->id]);
    }

    public function test_completing_a_task_sets_the_completion_time_and_later_edits_preserve_it(): void
    {
        $this->travelTo(now()->setDateTime(2026, 12, 13, 10, 0, 0));
        $task = Task::factory()->create();

        $task->update(['status' => TaskStatus::Done]);
        $this->travel(2)->hours();
        $task->update(['title' => 'Updated title']);

        $this->assertSame(TaskStatus::Done, $task->fresh()->status);
        $this->assertSame('2026-12-13 10:00:00', $task->fresh()->completed_at->toDateTimeString());
    }

    #[DataProvider('openTaskStatuses')]
    public function test_reopening_a_completed_task_clears_its_completion_time(TaskStatus $status): void
    {
        $task = Task::factory()->done()->create();

        $task->update(['status' => $status]);

        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'status' => $status->value, 'completed_at' => null]);
    }

    /** @return array<string, array{TaskStatus}> */
    public static function openTaskStatuses(): array
    {
        return [
            'todo' => [TaskStatus::Todo],
            'in progress' => [TaskStatus::InProgress],
        ];
    }

    public function test_task_factory_supports_overdue_and_due_soon_scenarios(): void
    {
        $this->travelTo(now()->setDateTime(2026, 12, 13, 10, 0, 0));

        $overdue = Task::factory()->inProgress()->overdue()->create();
        $upcoming = Task::factory()->dueSoon()->create();

        $this->assertSame(TaskStatus::InProgress, $overdue->status);
        $this->assertSame('2026-12-12 10:00:00', $overdue->due_date->toDateTimeString());
        $this->assertSame('2026-12-14 10:00:00', $upcoming->due_date->toDateTimeString());
    }

    public function test_invitation_factory_stores_a_hash_and_hides_it_from_serialization(): void
    {
        $invitation = Invitation::factory()->withToken('abc')->create();

        $this->assertDatabaseHas('invitations', [
            'id' => $invitation->id,
            'token_hash' => 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
        ]);
        $this->assertArrayNotHasKey('token_hash', $invitation->toArray());
        $this->assertFalse($invitation->isExpired());
        $this->assertFalse($invitation->isAccepted());
    }

    public function test_invitation_expiration_includes_the_exact_deadline(): void
    {
        $this->freezeTime();
        $invitation = Invitation::factory()->create(['expires_at' => now()]);

        $this->assertTrue($invitation->isExpired());
    }

    public function test_invitation_factory_supports_expired_and_accepted_states(): void
    {
        $this->freezeTime();

        $expired = Invitation::factory()->expired()->create();
        $accepted = Invitation::factory()->accepted()->create();

        $this->assertTrue($expired->isExpired());
        $this->assertFalse($expired->isAccepted());
        $this->assertTrue($accepted->isAccepted());
    }

    public function test_invitation_token_hashes_must_be_unique(): void
    {
        Invitation::factory()->withToken('same-token')->create();

        $this->expectException(QueryException::class);

        Invitation::factory()->withToken('same-token')->create();
    }

    #[DataProvider('invalidEnumValues')]
    public function test_database_rejects_values_outside_the_domain_enums(string $modelClass, string $column, string $value): void
    {
        $model = $modelClass::factory()->create();

        $this->expectException(QueryException::class);

        DB::table($model->getTable())->where('id', $model->getKey())->update([$column => $value]);
    }

    /** @return array<string, array{class-string, string, string}> */
    public static function invalidEnumValues(): array
    {
        return [
            'workspace plan' => [Workspace::class, 'plan', 'enterprise'],
            'membership role' => [WorkspaceMember::class, 'role', 'admin'],
            'task status' => [Task::class, 'status', 'blocked'],
            'invitation owner role' => [Invitation::class, 'role', 'owner'],
        ];
    }

    public function test_soft_deleted_workspaces_and_projects_can_be_restored_with_their_tasks(): void
    {
        $task = Task::factory()->create();
        $project = $task->project;
        $workspace = $task->workspace;

        $project->delete();
        $workspace->delete();

        $this->assertSoftDeleted($project);
        $this->assertSoftDeleted($workspace);
        $this->assertCount(0, $workspace->owner->workspaces);
        $this->assertModelExists($task);

        $workspace->restore();
        $project->restore();

        $this->assertSame($project->id, $workspace->fresh()->projects->sole()->id);
        $this->assertSame($task->id, $project->fresh()->tasks->sole()->id);
    }

    public function test_force_deleting_a_project_removes_its_tasks(): void
    {
        $task = Task::factory()->create();
        $workspace = $task->workspace;

        $task->project->forceDelete();

        $this->assertModelMissing($task);
        $this->assertModelExists($workspace);
    }

    public function test_force_deleting_a_workspace_removes_its_dependent_records_but_keeps_users(): void
    {
        $task = Task::factory()->create();
        $workspace = $task->workspace;
        $project = $task->project;
        $owner = $workspace->owner;
        $membership = $workspace->memberships->sole();
        $invitation = Invitation::factory()->for($workspace)->create();

        $workspace->forceDelete();

        $this->assertModelMissing($task);
        $this->assertModelMissing($project);
        $this->assertModelMissing($membership);
        $this->assertModelMissing($invitation);
        $this->assertModelExists($owner);
    }

    public function test_deleting_a_task_creator_is_restricted_to_preserve_history(): void
    {
        $creator = User::factory()->create();
        Task::factory()->for($creator, 'creator')->create();

        $this->expectException(QueryException::class);

        $creator->delete();
    }
}
