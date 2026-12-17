<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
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
}
