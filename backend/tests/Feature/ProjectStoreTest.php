<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class ProjectStoreTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_owner_can_create_a_project_with_optional_description_in_their_workspace(): void
    {
        $workspace = Workspace::factory()->create();
        $otherWorkspace = Workspace::factory()->create();

        $this->actingAs($workspace->owner)
            ->postJson("/api/workspaces/{$workspace->id}/projects", [
                'name' => 'Website Baru',
                'description' => 'Perbarui halaman utama.',
                'workspace_id' => $otherWorkspace->id,
            ])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Website Baru')
            ->assertJsonPath('data.description', 'Perbarui halaman utama.');

        $this->assertDatabaseHas('projects', [
            'workspace_id' => $workspace->id,
            'name' => 'Website Baru',
            'description' => 'Perbarui halaman utama.',
        ]);
        $this->assertSame(0, $otherWorkspace->projects()->count());

        $this->actingAs($workspace->owner)
            ->postJson("/api/workspaces/{$workspace->id}/projects", ['name' => 'Project tanpa deskripsi'])
            ->assertCreated()
            ->assertJsonPath('data.description', null);
    }

    public function test_member_guest_and_other_workspace_owner_cannot_create_a_project(): void
    {
        $workspace = Workspace::factory()->create();
        $member = User::factory()->create();
        $otherWorkspace = Workspace::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($member)->create();
        $url = "/api/workspaces/{$workspace->id}/projects";

        $this->postJson($url, ['name' => 'Tamu'])->assertUnauthorized();
        $this->actingAs($member)->postJson($url, ['name' => 'Anggota'])->assertForbidden();
        $this->actingAs($otherWorkspace->owner)->postJson($url, ['name' => 'Owner lain'])->assertForbidden();

        $this->assertDatabaseCount('projects', 0);
    }

    public function test_name_is_required_and_fields_have_length_limits(): void
    {
        $workspace = Workspace::factory()->create();
        $url = "/api/workspaces/{$workspace->id}/projects";

        $this->actingAs($workspace->owner)
            ->postJson($url, ['description' => 'Tanpa nama'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');
        $this->postJson($url, ['name' => str_repeat('a', 101)])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');
        $this->postJson($url, ['name' => 'Terlalu panjang', 'description' => str_repeat('a', 2001)])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('description');

        $this->assertSame(0, Project::count());
    }
}
