<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class TenantIsolationTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_member_cannot_create_a_task_in_another_workspaces_project(): void
    {
        // Bayangkan ini dua perusahaan yang tidak boleh saling melihat data.
        $workspaceA = Workspace::factory()->create();
        $workspaceB = Workspace::factory()->create();
        $projectB = Project::factory()->for($workspaceB)->create();

        // Owner A memakai URL Workspace A, tetapi menyisipkan ID project milik B.
        $response = $this->actingAs($workspaceA->owner)->postJson(
            "/api/workspaces/{$workspaceA->id}/projects/{$projectB->id}/tasks",
            ['title' => 'Task ilegal lintas workspace'],
        );

        // 404 menyembunyikan keberadaan project B dan database tidak boleh berubah.
        $response->assertNotFound();
        $this->assertDatabaseMissing('tasks', [
            'title' => 'Task ilegal lintas workspace',
        ]);
    }

    public function test_member_cannot_assign_a_user_from_another_workspace(): void
    {
        $workspaceA = Workspace::factory()->create();
        $workspaceB = Workspace::factory()->create();
        $projectA = Project::factory()->for($workspaceA)->create();

        $this->actingAs($workspaceA->owner)->postJson(
            "/api/workspaces/{$workspaceA->id}/projects/{$projectA->id}/tasks",
            [
                'title' => 'Task dengan assignee ilegal',
                'assignee_id' => $workspaceB->owner_id,
            ],
        )->assertUnprocessable()
            ->assertJsonPath(
                'errors.assignee_id.0',
                'Pilih anggota dari workspace ini untuk mengerjakan tugas.',
            );

        $this->assertDatabaseMissing('tasks', [
            'title' => 'Task dengan assignee ilegal',
        ]);
    }

    public function test_user_cannot_read_another_workspace(): void
    {
        $workspaceA = Workspace::factory()->create();
        $workspaceB = Workspace::factory()->create();

        $this->actingAs($workspaceA->owner)
            ->getJson("/api/workspaces/{$workspaceB->id}")
            ->assertForbidden()
            ->assertDontSee($workspaceB->name);
    }

    public function test_valid_task_stays_inside_its_workspace(): void
    {
        $workspaceA = Workspace::factory()->create();
        $workspaceB = Workspace::factory()->create();
        $projectA = Project::factory()->for($workspaceA)->create();

        $this->actingAs($workspaceA->owner)->postJson(
            "/api/workspaces/{$workspaceA->id}/projects/{$projectA->id}/tasks",
            ['title' => 'Task legal Workspace A'],
        )->assertCreated();

        $this->assertDatabaseHas('tasks', [
            'workspace_id' => $workspaceA->id,
            'project_id' => $projectA->id,
            'title' => 'Task legal Workspace A',
        ]);

        $this->assertSame(0, $workspaceB->tasks()->count());
    }

    public function test_visitor_from_neither_workspace_cannot_enter(): void
    {
        $outsider = User::factory()->create();
        $workspace = Workspace::factory()->create();

        $this->actingAs($outsider)
            ->getJson("/api/workspaces/{$workspace->id}")
            ->assertForbidden();
    }
}
