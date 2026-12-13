<?php

namespace Tests\Feature;

use App\Models\Task;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class WorkroomMigrationTest extends TestCase
{
    use DatabaseMigrations;

    public function test_migrations_can_be_rolled_back_and_run_again(): void
    {
        $this->artisan('migrate:reset', ['--force' => true])->assertSuccessful();

        $this->assertFalse(Schema::hasTable('workspaces'));
        $this->assertFalse(Schema::hasTable('workspace_members'));
        $this->assertFalse(Schema::hasTable('projects'));
        $this->assertFalse(Schema::hasTable('tasks'));
        $this->assertFalse(Schema::hasTable('invitations'));

        $this->artisan('migrate', ['--force' => true])->assertSuccessful();

        $task = Task::factory()->create();

        $this->assertModelExists($task);
        $this->assertModelExists($task->project);
        $this->assertModelExists($task->workspace);
    }
}
