<?php

namespace Tests\Feature;

use App\Models\Invitation;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_guest_registers_with_a_session_and_receives_a_verification_email(): void
    {
        Notification::fake();
        $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Referer' => 'http://localhost:5173/',
        ]);

        $this->postJson('/api/register', [
            'name' => 'Ayu Pertiwi',
            'email' => ' AYU@Workroom.Test ',
            'password' => 'kata-sandi-aman',
            'password_confirmation' => 'kata-sandi-aman',
        ])->assertCreated()
            ->assertJsonPath('data.email', 'ayu@workroom.test')
            ->assertJsonPath('data.email_verified', false)
            ->assertJsonCount(0, 'data.workspaces')
            ->assertJsonMissingPath('data.password')
            ->assertCookie(config('session.cookie'));

        $user = User::query()->sole();
        $this->assertAuthenticatedAs($user, 'web');
        $this->assertNull($user->email_verified_at);
        $this->assertTrue(Hash::check('kata-sandi-aman', $user->password));
        Notification::assertSentTo($user, VerifyEmail::class);
    }

    public function test_registration_requires_valid_name_unique_email_and_confirmed_password(): void
    {
        User::factory()->create(['email' => 'Ayu@Workroom.Test']);

        $this->postJson('/api/register', [
            'name' => 'Ayu',
            'email' => 'ayu@workroom.test',
            'password' => 'kata-sandi-aman',
            'password_confirmation' => 'kata-sandi-aman',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('email');

        $this->postJson('/api/register', [
            'name' => '',
            'email' => 'baru@workroom.test',
            'password' => 'pendek',
            'password_confirmation' => 'beda',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'password']);

        $this->assertDatabaseCount('users', 1);
    }

    public function test_unverified_user_cannot_accept_invite_until_clicking_signed_email_link(): void
    {
        Notification::fake();
        $workspace = Workspace::factory()->create();
        $user = User::factory()->unverified()->create();
        $invitation = Invitation::factory()->for($workspace)->create(['email' => $user->email]);
        $verificationUrl = '';

        $user->sendEmailVerificationNotification();
        Notification::assertSentTo($user, VerifyEmail::class, function (VerifyEmail $notification) use ($user, &$verificationUrl): bool {
            $verificationUrl = $notification->toMail($user)->actionUrl;

            return str_contains($verificationUrl, '/api/email/verify/');
        });

        $this->actingAs($user)
            ->getJson('/api/invitations')
            ->assertExactJson(['data' => []]);
        $this->actingAs($user)
            ->postJson("/api/invitations/{$invitation->id}/accept")
            ->assertForbidden()
            ->assertJsonPath('message', 'Verifikasi email sebelum menerima undangan.');
        $this->assertFalse($workspace->hasMember($user));

        $this->get($verificationUrl)
            ->assertRedirect('http://localhost:5173/?email_verified=1');
        $this->assertNotNull($user->fresh()->email_verified_at);

        $this->actingAs($user->fresh())
            ->getJson('/api/invitations')
            ->assertJsonPath('data.0.workspace.id', $workspace->id);
        $this->actingAs($user->fresh())
            ->postJson("/api/invitations/{$invitation->id}/accept")
            ->assertOk();
        $this->assertTrue($workspace->hasMember($user));
    }

    public function test_invalid_verification_link_is_rejected(): void
    {
        $user = User::factory()->unverified()->create();

        $this->get("/api/email/verify/{$user->id}/".sha1($user->email).'?expires=123&signature=invalid')
            ->assertForbidden();
        $signedForWrongEmail = URL::temporarySignedRoute('verification.verify', now()->addMinutes(60), [
            'id' => $user->id,
            'hash' => sha1('someone-else@workroom.test'),
        ]);
        $this->get($signedForWrongEmail)->assertForbidden();
        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_unverified_user_can_resend_email_but_verified_user_cannot(): void
    {
        Notification::fake();
        $unverified = User::factory()->unverified()->create();
        $verified = User::factory()->create();

        $this->postJson('/api/email/verification-notification')->assertUnauthorized();
        $this->actingAs($unverified)
            ->postJson('/api/email/verification-notification')
            ->assertOk();
        Notification::assertSentTo($unverified, VerifyEmail::class);

        $this->actingAs($verified)
            ->postJson('/api/email/verification-notification')
            ->assertOk();
        Notification::assertNotSentTo($verified, VerifyEmail::class);
    }

    public function test_registration_without_a_stateful_session_is_rejected(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Ayu',
            'email' => 'ayu@workroom.test',
            'password' => 'kata-sandi-aman',
            'password_confirmation' => 'kata-sandi-aman',
        ])->assertBadRequest();

        $this->assertDatabaseCount('users', 0);
    }
}
