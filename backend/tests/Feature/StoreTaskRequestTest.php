<?php

namespace Tests\Feature;

use App\Http\Requests\StoreTaskRequest;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class StoreTaskRequestTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // Route sementara ini hanya hidup selama test. Endpoint task asli dibuat di Lab 8.
        Route::middleware(['api', 'auth:sanctum', 'workspace.member'])
            ->post('/api/lab-7/workspaces/{workspace}/tasks', function (StoreTaskRequest $request, Workspace $workspace): JsonResponse {
                return response()->json(['data' => $request->validated()]);
            });
    }

    public function test_member_of_this_workspace_can_be_assigned_a_task(): void
    {
        $workspace = Workspace::factory()->create();
        $assignee = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($assignee)->create();

        $this->actingAs($workspace->owner)->postJson($this->url($workspace), [
            'title' => 'Buat halaman awal',
            'description' => 'Tampilkan daftar proyek',
            'assignee_id' => $assignee->id,
            'due_date' => '2027-01-20',
        ])->assertOk()
            ->assertJsonPath('data.assignee_id', $assignee->id)
            ->assertJsonPath('data.title', 'Buat halaman awal');

        // Lab 7 hanya memeriksa input; belum menyimpan task.
        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_owner_can_assign_the_task_to_themselves(): void
    {
        $workspace = Workspace::factory()->create();

        $this->actingAs($workspace->owner)->postJson($this->url($workspace), [
            'title' => 'Susun rencana',
            'assignee_id' => $workspace->owner_id,
        ])->assertOk()->assertJsonPath('data.assignee_id', $workspace->owner_id);
    }

    public function test_user_from_another_workspace_cannot_be_assigned(): void
    {
        $workspace = Workspace::factory()->create();
        $otherWorkspace = Workspace::factory()->create();

        $this->actingAs($workspace->owner)->postJson($this->url($workspace), [
            'title' => 'Buat halaman awal',
            'assignee_id' => $otherWorkspace->owner_id,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('assignee_id')
            ->assertJsonPath('errors.assignee_id.0', 'Pilih anggota dari workspace ini untuk mengerjakan tugas.');
    }

    public function test_unknown_user_cannot_be_assigned(): void
    {
        $workspace = Workspace::factory()->create();

        $this->actingAs($workspace->owner)->postJson($this->url($workspace), [
            'title' => 'Buat halaman awal',
            'assignee_id' => 999999,
        ])->assertUnprocessable()->assertJsonValidationErrors('assignee_id');
    }

    public function test_assignee_may_be_empty(): void
    {
        $workspace = Workspace::factory()->create();

        $this->actingAs($workspace->owner)->postJson($this->url($workspace), [
            'title' => 'Tugas belum ditugaskan',
            'assignee_id' => null,
        ])->assertOk()->assertJsonPath('data.assignee_id', null);

        $this->actingAs($workspace->owner)->postJson($this->url($workspace), [
            'title' => 'Tugas tanpa assignee',
        ])->assertOk()->assertJsonMissingPath('data.assignee_id');
    }

    public function test_title_is_required_and_other_fields_must_have_valid_formats(): void
    {
        $workspace = Workspace::factory()->create();

        $this->actingAs($workspace->owner)->postJson($this->url($workspace), [
            'title' => '',
            'description' => str_repeat('a', 5001),
            'assignee_id' => 'bukan-id',
            'due_date' => 'bukan-tanggal',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['title', 'description', 'assignee_id', 'due_date'])
            ->assertJsonPath('errors.title.0', 'Isi judul tugas terlebih dahulu.');

        $this->actingAs($workspace->owner)->postJson($this->url($workspace), [
            'title' => str_repeat('a', 161),
        ])->assertUnprocessable()
            ->assertJsonPath('errors.title.0', 'Judul tugas maksimal 160 karakter.');
    }

    public function test_guest_and_non_member_cannot_validate_tasks_in_this_workspace(): void
    {
        $workspace = Workspace::factory()->create();
        $outsider = User::factory()->create();

        $this->postJson($this->url($workspace), ['title' => 'Tugas'])
            ->assertUnauthorized();

        $this->actingAs($outsider)->postJson($this->url($workspace), ['title' => 'Tugas'])
            ->assertForbidden();
    }

    private function url(Workspace $workspace): string
    {
        return "/api/lab-7/workspaces/{$workspace->id}/tasks";
    }
}
