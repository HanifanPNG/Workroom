<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class AuthSessionTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_user_can_log_in_read_their_profile_and_log_out(): void
    {
        $user = User::factory()->create(['password' => 'rahasia-ku']);
        $workspace = Workspace::factory()->for($user, 'owner')->create();
        $otherWorkspace = Workspace::factory()->create();
        WorkspaceMember::factory()->for($otherWorkspace)->for($user)->create();

        // Origin meniru permintaan dari React agar Sanctum mengaktifkan session cookie.
        $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Referer' => 'http://localhost:5173/',
        ]);

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'rahasia-ku',
        ])->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonCount(2, 'data.workspaces')
            ->assertDontSee('rahasia-ku')
            ->assertJsonMissingPath('data.password')
            ->assertCookie(config('session.cookie'));

        $this->assertAuthenticatedAs($user, 'web');

        // Buang cache guard agar /me benar-benar membaca identitas dari session.
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/me')->assertOk()
            ->assertJsonPath('data.email', $user->email)
            ->assertJsonPath('data.workspaces.0.role', 'owner')
            ->assertJsonPath('data.workspaces.1.role', 'member')
            ->assertJsonMissingPath('data.password');

        $this->postJson('/api/logout')->assertOk()
            ->assertJsonPath('message', 'Kamu sudah keluar. Sampai jumpa lagi!');
        $this->assertGuest('web');

        // Test client memakai container yang sama; browser asli membuat request baru.
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/me')->assertUnauthorized()
            ->assertJsonPath('message', 'Silakan masuk terlebih dahulu untuk melanjutkan.');
    }

    public function test_missing_login_fields_are_rejected(): void
    {
        $this->postJson('/api/login', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password'])
            ->assertJsonPath('errors.email.0', 'Isi alamat email terlebih dahulu.')
            ->assertJsonPath('errors.password.0', 'Isi kata sandi terlebih dahulu.');
    }

    public function test_invalid_email_format_has_an_easy_to_read_message(): void
    {
        $this->postJson('/api/login', [
            'email' => 'bukan-email',
            'password' => 'rahasia',
        ])->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'Format email belum sesuai. Contoh: nama@contoh.com.');
    }

    public function test_invalid_credentials_are_rejected_without_logging_in(): void
    {
        $user = User::factory()->create(['password' => 'benar']);

        $this->withHeaders(['Origin' => 'http://localhost:5173'])
            ->postJson('/api/login', [
                'email' => $user->email,
                'password' => 'salah',
            ])->assertUnprocessable()
            ->assertJsonPath('message', 'Email atau kata sandi belum cocok. Periksa lagi, ya.');

        $this->assertGuest('web');
    }

    public function test_login_changes_the_session_id(): void
    {
        $user = User::factory()->create(['password' => 'rahasia-ku']);
        $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Referer' => 'http://localhost:5173/',
        ]);

        $this->get('/sanctum/csrf-cookie')->assertNoContent();
        $sessionIdBeforeLogin = session()->getId();

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'rahasia-ku',
        ])->assertOk();

        $this->assertNotSame($sessionIdBeforeLogin, session()->getId());
    }

    public function test_guest_cannot_read_profile_or_log_out(): void
    {
        $this->getJson('/api/me')->assertUnauthorized()
            ->assertJsonPath('message', 'Silakan masuk terlebih dahulu untuk melanjutkan.');
        $this->postJson('/api/logout')->assertUnauthorized()
            ->assertJsonPath('message', 'Silakan masuk terlebih dahulu untuk melanjutkan.');
    }

    public function test_logged_in_user_cannot_log_in_again(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertStatus(409)
            ->assertJsonPath('message', 'Kamu sudah masuk. Silakan lanjut menggunakan Workroom.');
    }

    public function test_login_without_a_stateful_session_is_rejected_cleanly(): void
    {
        $user = User::factory()->create(['password' => 'rahasia-ku']);

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'rahasia-ku',
        ])->assertBadRequest()
            ->assertJsonPath('message', 'Tidak bisa masuk saat ini. Coba buka ulang halaman Workroom, lalu masuk lagi.');

        $this->assertGuest('web');
    }

    public function test_repeated_login_attempts_are_rate_limited(): void
    {
        $this->withHeaders(['Origin' => 'http://localhost:5173']);

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/login', [
                'email' => 'tidak-ada@example.test',
                'password' => 'salah',
            ])->assertUnprocessable();
        }

        $this->postJson('/api/login', [
            'email' => 'tidak-ada@example.test',
            'password' => 'salah',
        ])->assertTooManyRequests()
            ->assertJsonPath('message', 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.');
    }

    public function test_cors_allows_credentials_only_from_the_configured_frontend(): void
    {
        $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Access-Control-Request-Method' => 'POST',
        ])->options('/api/login')
            ->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173')
            ->assertHeader('Access-Control-Allow-Credentials', 'true');
    }
}
