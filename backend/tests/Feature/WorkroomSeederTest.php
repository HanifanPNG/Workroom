<?php

namespace Tests\Feature;

use App\Enums\WorkspaceRole;
use App\Models\Invitation;
use App\Models\Task;
use App\Models\User;
use App\Models\Workspace;
use App\TaskStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class WorkroomSeederTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_seeder_builds_two_workspace_scenarios_with_members_tasks_and_invitations(): void
    {
        $this->seed();

        $this->assertDatabaseCount('users', 5);
        $this->assertDatabaseCount('workspaces', 2);
        $this->assertDatabaseCount('workspace_members', 5);
        $this->assertDatabaseCount('projects', 3);
        $this->assertDatabaseCount('tasks', 8);
        $this->assertDatabaseCount('invitations', 3);

        $andi = User::where('email', 'andi@workroom.test')->firstOrFail();
        $roles = $andi->workspaces->keyBy('slug');

        $this->assertTrue(Hash::check('password', $andi->password));
        $this->assertSame(WorkspaceRole::Owner, $roles['studio-nusantara']->membership->role);
        $this->assertSame(WorkspaceRole::Member, $roles['product-lab']->membership->role);
        $this->assertSame(0, User::where('email', 'dini@workroom.test')->firstOrFail()->workspaces()->count());
    }

    public function test_running_the_seeder_twice_does_not_duplicate_demo_data(): void
    {
        $this->seed();

        $this->seed();

        $this->assertDatabaseCount('users', 5);
        $this->assertDatabaseCount('workspaces', 2);
        $this->assertDatabaseCount('workspace_members', 5);
        $this->assertDatabaseCount('projects', 3);
        $this->assertDatabaseCount('tasks', 8);
        $this->assertDatabaseCount('invitations', 3);
    }

    public function test_seeded_tasks_have_valid_workspace_members_and_completion_times(): void
    {
        $this->seed();

        foreach (Task::with(['project', 'workspace.memberships'])->get() as $task) {
            $memberIds = $task->workspace->memberships->pluck('user_id')->all();

            $this->assertSame($task->workspace_id, $task->project->workspace_id);
            $this->assertContains($task->creator_id, $memberIds);
            $this->assertContains($task->assignee_id, [...$memberIds, null]);
            $this->assertSame($task->status === TaskStatus::Done, $task->completed_at !== null);
        }

        $this->assertSame(1, Invitation::whereNotNull('accepted_at')->count());
        $this->assertSame(1, Invitation::where('expires_at', '<=', now())->count());
        $this->assertSame(2, Workspace::whereHas('memberships', fn (Builder $query): Builder => $query->where('role', 'owner'))->count());
    }

    public function test_demo_seeding_does_not_create_test_accounts_in_production(): void
    {
        $this->app['env'] = 'production';

        $this->seed();

        $this->assertDatabaseCount('users', 0);
        $this->assertDatabaseCount('workspaces', 0);
    }
}
