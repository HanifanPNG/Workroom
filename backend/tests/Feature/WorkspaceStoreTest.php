<?php

namespace Tests\Feature;

use App\Enums\WorkspacePlan;
use App\Enums\WorkspaceRole;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use RuntimeException;
use Tests\TestCase;

class WorkspaceStoreTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_authenticated_user_creates_a_free_workspace_and_owner_membership(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->postJson('/api/workspaces', [
            'name' => 'Studio Nusantara',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.name', 'Studio Nusantara')
            ->assertJsonPath('data.plan', 'free')
            ->assertJsonPath('data.owner.id', $user->id)
            ->assertJsonStructure(['data' => ['id', 'name', 'slug', 'plan', 'owner', 'created_at']]);

        $workspace = Workspace::sole();

        $this->assertSame($user->id, $workspace->owner_id);
        $this->assertSame(WorkspacePlan::Free, $workspace->plan);
        $this->assertMatchesRegularExpression('/^studio-nusantara-[a-z0-9]{8}$/', $workspace->slug);
        $this->assertDatabaseHas('workspace_members', [
            'workspace_id' => $workspace->id,
            'user_id' => $user->id,
            'role' => WorkspaceRole::Owner->value,
        ]);
        $this->assertNotNull($workspace->memberships()->sole()->joined_at);
    }

    public function test_owner_and_plan_from_request_cannot_override_the_server_values(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $this->actingAs($user)->postJson('/api/workspaces', [
            'name' => 'Tim Aman',
            'owner_id' => $otherUser->id,
            'plan' => 'pro',
            'slug' => 'custom-slug',
        ])->assertCreated();

        $workspace = Workspace::sole();

        $this->assertSame($user->id, $workspace->owner_id);
        $this->assertSame(WorkspacePlan::Free, $workspace->plan);
        $this->assertNotSame('custom-slug', $workspace->slug);
    }

    public function test_name_is_required_and_no_workspace_is_created(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/workspaces', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');

        $this->assertDatabaseCount('workspaces', 0);
        $this->assertDatabaseCount('workspace_members', 0);
    }

    public function test_name_cannot_exceed_100_characters(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/workspaces', [
            'name' => str_repeat('a', 101),
        ])->assertUnprocessable()->assertJsonValidationErrors('name');

        $this->assertDatabaseCount('workspaces', 0);
    }

    public function test_guest_cannot_create_a_workspace(): void
    {
        $this->postJson('/api/workspaces', ['name' => 'Tanpa Login'])
            ->assertUnauthorized();

        $this->assertDatabaseCount('workspaces', 0);
    }

    public function test_workspace_creation_is_rolled_back_if_membership_creation_fails(): void
    {
        $user = User::factory()->create();
        $this->withoutExceptionHandling();

        WorkspaceMember::creating(function (): void {
            throw new RuntimeException('Simulasi gagal membuat membership');
        });

        try {
            $this->actingAs($user)->postJson('/api/workspaces', [
                'name' => 'Tim Gagal',
            ]);

            $this->fail('Membership semestinya gagal dibuat.');
        } catch (RuntimeException $exception) {
            $this->assertSame('Simulasi gagal membuat membership', $exception->getMessage());
        }

        $this->assertDatabaseCount('workspaces', 0);
        $this->assertDatabaseCount('workspace_members', 0);
    }
}
