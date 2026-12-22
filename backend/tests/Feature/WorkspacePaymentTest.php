<?php

namespace Tests\Feature;

use App\Enums\WorkspacePlan;
use App\Models\Invitation;
use App\Models\Project;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Models\WorkspacePayment;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WorkspacePaymentTest extends TestCase
{
    use LazilyRefreshDatabase;

    /** @var array<string, string> */
    private array $gatewayStatus = [];

    private int $gatewayStatusCode = 200;

    /** @var array<string, string> */
    private array $checkoutResponse = [];

    private int $checkoutStatus = 503;

    protected function setUp(): void
    {
        parent::setUp();
        config()->set('services.midtrans.server_key', 'SB-Mid-server-test');
        config()->set('services.midtrans.production', false);
        Http::preventStrayRequests();
        Http::fake(['api.sandbox.midtrans.com/v2/*/status' => fn () => Http::response($this->gatewayStatus, $this->gatewayStatusCode)]);
    }

    public function test_only_owner_can_start_payment_with_server_price_and_reused_pending_checkout(): void
    {
        $workspace = Workspace::factory()->create();
        $member = User::factory()->create();
        WorkspaceMember::factory()->for($workspace)->for($member)->create();
        $url = "/api/workspaces/{$workspace->id}/payments";

        $this->getJson($url)->assertUnauthorized();
        $this->actingAs($member)->postJson("$url/checkout", ['amount' => 1])->assertForbidden();
        $this->getJson($url)->assertForbidden();
        Http::fake(['app.sandbox.midtrans.com/*' => Http::response([
            'token' => 'sandbox-token',
            'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/sandbox-token',
        ], 201)]);

        $this->actingAs($workspace->owner)->postJson("$url/checkout", ['amount' => 1])
            ->assertOk()->assertJsonPath('redirect_url', 'https://app.sandbox.midtrans.com/snap/v2/vtweb/sandbox-token');
        $this->postJson("$url/checkout")->assertOk();
        Http::assertSentCount(1);
        Http::assertSent(fn ($request): bool => $request['transaction_details']['gross_amount'] === 10000);
        $this->assertDatabaseCount('workspace_payments', 1);
        $this->getJson($url)->assertJsonPath('price', 10000)->assertJsonPath('payments.0.status', 'pending');
        $this->getJson('/api/me')->assertJsonPath('data.workspaces.0.plan', 'free');
    }

    public function test_invalid_or_unknown_notifications_never_activate_pro(): void
    {
        $workspace = Workspace::factory()->create();
        $payment = $this->payment($workspace);
        $body = $this->notification($payment);
        $url = '/api/payments/midtrans/notification';

        $this->postJson($url, [...$body, 'signature_key' => 'bad'])->assertForbidden();
        $this->postJson($url, $this->notification($payment, ['gross_amount' => '1.00']))->assertUnprocessable();
        $this->postJson($url, $this->notification($payment, ['status_code' => '500']))->assertUnprocessable();
        $this->postJson($url, $this->notification($payment, ['transaction_status' => 'capture', 'fraud_status' => 'challenge']))->assertOk();
        $this->postJson($url, $this->notification($payment, ['order_id' => 'unknown']))->assertUnprocessable();
        $this->assertSame(WorkspacePlan::Free, $workspace->fresh()->effectivePlan());
        $this->assertNull($payment->fresh()->paid_at);
    }

    public function test_settlement_is_idempotent_and_renewal_extends_from_current_expiry(): void
    {
        $workspace = Workspace::factory()->create();
        $payment = $this->payment($workspace);
        $url = '/api/payments/midtrans/notification';

        $this->postJson($url, $this->notification($payment, ['transaction_status' => 'pending']))->assertOk();
        $this->postJson($url, $this->notification($payment))->assertOk();
        $firstExpiry = $workspace->fresh()->pro_expires_at;
        $this->assertSame(WorkspacePlan::Pro, $workspace->fresh()->effectivePlan());
        $this->assertDatabaseHas('workspace_payments', ['id' => $payment->id, 'status' => 'paid']);
        $this->postJson($url, $this->notification($payment))->assertOk();
        $this->assertTrue($workspace->fresh()->pro_expires_at->equalTo($firstExpiry));

        $renewal = $this->payment($workspace);
        $this->postJson($url, $this->notification($renewal, ['transaction_status' => 'capture', 'fraud_status' => 'accept']))->assertOk();
        $this->assertTrue($workspace->fresh()->pro_expires_at->equalTo($firstExpiry->copy()->addMonthNoOverflow()));
        $this->postJson($url, $this->notification($payment, ['transaction_status' => 'cancel']))->assertOk();
        $this->assertSame('paid', $payment->fresh()->status);
    }

    public function test_expired_pro_has_free_limits_without_deleting_existing_data(): void
    {
        $workspace = Workspace::factory()->pro()->create(['pro_expires_at' => now()->subMinute()]);
        Project::factory()->for($workspace)->count(4)->create();
        $this->actingAs($workspace->owner)->getJson('/api/me')
            ->assertJsonPath('data.workspaces.0.plan', 'free')
            ->assertJsonPath('data.workspace_quota.free_owned', 1)
            ->assertJsonPath('data.workspaces.0.limits.projects', 3);
        $this->postJson("/api/workspaces/{$workspace->id}/projects", ['name' => 'Baru'])
            ->assertConflict()->assertJsonPath('limit', 3);
        $this->postJson('/api/workspaces', ['name' => 'Workspace kedua'])
            ->assertConflict()->assertJsonPath('resource', 'free_workspaces');
        $this->assertDatabaseCount('projects', 4);

        $payment = $this->payment($workspace);
        $this->postJson('/api/payments/midtrans/notification', $this->notification($payment))->assertOk();
        $this->getJson('/api/me')->assertJsonPath('data.workspaces.0.plan', 'pro');
        $this->postJson("/api/workspaces/{$workspace->id}/projects", ['name' => 'Baru'])->assertCreated();
    }

    public function test_failed_payment_allows_retry_and_refund_revokes_latest_paid_period(): void
    {
        $workspace = Workspace::factory()->create();
        $failed = $this->payment($workspace);
        $url = '/api/payments/midtrans/notification';
        $this->postJson($url, $this->notification($failed, ['transaction_status' => 'expire']))->assertOk();
        $this->postJson($url, $this->notification($failed))->assertOk();
        $this->assertSame(WorkspacePlan::Free, $workspace->fresh()->effectivePlan());

        $paid = $this->payment($workspace);
        $this->postJson($url, $this->notification($paid))->assertOk();
        $this->postJson($url, $this->notification($paid, ['transaction_status' => 'refund']))->assertOk();
        $this->assertSame(WorkspacePlan::Free, $workspace->fresh()->effectivePlan());
        $this->assertSame('refunded', $paid->fresh()->status);
    }

    public function test_signed_notification_cannot_forge_a_paid_status_when_midtrans_is_pending(): void
    {
        $workspace = Workspace::factory()->create();
        $payment = $this->payment($workspace);
        $body = $this->notification($payment, ['transaction_status' => 'pending']);
        $this->gatewayStatus = [
            'order_id' => $payment->order_id,
            'gross_amount' => '10000.00',
            'transaction_status' => 'pending',
        ];

        $this->postJson('/api/payments/midtrans/notification', [...$body, 'transaction_status' => 'settlement'])
            ->assertStatus(503);
        $this->assertSame(WorkspacePlan::Free, $workspace->fresh()->effectivePlan());
    }

    public function test_missing_credentials_and_unavailable_status_fail_closed(): void
    {
        $workspace = Workspace::factory()->create();
        config()->set('services.midtrans.server_key', '');
        $this->actingAs($workspace->owner)->postJson("/api/workspaces/{$workspace->id}/payments/checkout")
            ->assertStatus(503);
        $this->assertDatabaseCount('workspace_payments', 0);
        config()->set('services.midtrans.server_key', 'SB-Mid-server-test');
        $payment = $this->payment($workspace);
        $this->gatewayStatusCode = 503;
        $this->postJson('/api/payments/midtrans/notification', $this->notification($payment))->assertStatus(503);
        $this->assertSame(WorkspacePlan::Free, $workspace->fresh()->effectivePlan());
    }

    public function test_expired_pro_blocks_acceptance_of_reserved_member_slot_when_over_free_limit(): void
    {
        $workspace = Workspace::factory()->pro()->create(['pro_expires_at' => now()->subSecond()]);
        $invitee = User::factory()->create();
        $invitee->markEmailAsVerified();
        WorkspaceMember::factory()->for($workspace)->count(4)->create();
        $invitation = Invitation::factory()->for($workspace)->create(['email' => $invitee->email]);

        $this->actingAs($invitee)->postJson("/api/invitations/{$invitation->id}/accept")->assertConflict();
        $this->assertDatabaseMissing('workspace_members', ['workspace_id' => $workspace->id, 'user_id' => $invitee->id]);
    }

    public function test_gateway_failure_keeps_same_order_for_safe_retry(): void
    {
        $workspace = Workspace::factory()->create();
        Http::fake(['app.sandbox.midtrans.com/*' => fn () => Http::response($this->checkoutResponse, $this->checkoutStatus)]);
        $this->actingAs($workspace->owner)
            ->postJson("/api/workspaces/{$workspace->id}/payments/checkout")
            ->assertStatus(502);
        $this->assertDatabaseHas('workspace_payments', ['workspace_id' => $workspace->id, 'status' => 'pending']);
        $this->postJson("/api/workspaces/{$workspace->id}/payments/checkout")->assertConflict();
        $payment = WorkspacePayment::query()->firstOrFail();
        $payment->forceFill(['created_at' => now()->subMinute()])->save();
        $this->checkoutStatus = 201;
        $this->checkoutResponse = [
            'token' => 'retried-token',
            'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/retried-token',
        ];
        $this->postJson("/api/workspaces/{$workspace->id}/payments/checkout")
            ->assertOk()->assertJsonPath('order_id', $payment->order_id);
        $this->assertDatabaseCount('workspace_payments', 1);
    }

    private function payment(Workspace $workspace): WorkspacePayment
    {
        return WorkspacePayment::factory()->create([
            'workspace_id' => $workspace->id,
            'payer_id' => $workspace->owner_id,
        ]);
    }

    /** @param array<string, string> $changes
     * @return array<string, string>
     */
    private function notification(WorkspacePayment $payment, array $changes = []): array
    {
        $data = array_merge([
            'order_id' => $payment->order_id,
            'status_code' => '200',
            'gross_amount' => '10000.00',
            'transaction_status' => 'settlement',
        ], $changes);
        $data['signature_key'] = hash('sha512',
            $data['order_id'].$data['status_code'].$data['gross_amount'].config('services.midtrans.server_key'));
        $this->gatewayStatus = $data;

        return $data;
    }
}
