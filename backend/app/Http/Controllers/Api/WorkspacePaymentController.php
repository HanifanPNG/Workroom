<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Workspace;
use App\Models\WorkspacePayment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class WorkspacePaymentController extends Controller
{
    private const PRICE_IDR = 10000;

    public function index(Request $request, Workspace $workspace): JsonResponse
    {
        abort_unless($workspace->owner_id === $request->user()->id, 403);

        return response()->json([
            'price' => self::PRICE_IDR,
            'sandbox' => ! config('services.midtrans.production'),
            'plan' => $workspace->effectivePlan()->value,
            'pro_expires_at' => $workspace->pro_expires_at?->toIso8601String(),
            'payments' => $workspace->payments()->latest('id')->limit(20)->get()
                ->map(fn (WorkspacePayment $payment): array => [
                    'order_id' => $payment->order_id,
                    'amount' => $payment->amount,
                    'status' => $payment->status,
                    'created_at' => $payment->created_at->toIso8601String(),
                    'paid_until' => $payment->paid_until?->toIso8601String(),
                ])->all(),
        ]);
    }

    public function checkout(Request $request, Workspace $workspace): JsonResponse
    {
        abort_unless($workspace->owner_id === $request->user()->id, 403);
        $serverKey = (string) config('services.midtrans.server_key');
        if ($serverKey === '') {
            return response()->json(['message' => 'Pembayaran belum dikonfigurasi. Hubungi pengelola Workroom.'], 503);
        }

        $result = DB::transaction(function () use ($workspace, $request): WorkspacePayment|JsonResponse {
            $workspace = Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            abort_unless($workspace->owner_id === $request->user()->id, 403);
            $pending = $workspace->payments()->where('status', 'pending')->latest('id')->first();
            if ($pending !== null) {
                if ($pending->redirect_url !== null) {
                    return response()->json(['order_id' => $pending->order_id, 'redirect_url' => $pending->redirect_url]);
                }
                if ($pending->created_at->greaterThan(now()->subSeconds(20))) {
                    return response()->json(['message' => 'Checkout sedang disiapkan. Coba lagi sebentar.'], 409);
                }

                return $pending;
            }

            return $workspace->payments()->create([
                'payer_id' => $request->user()->id,
                'order_id' => 'WR-'.$workspace->id.'-'.Str::upper(Str::random(24)),
                'amount' => self::PRICE_IDR,
                'status' => 'pending',
            ]);
        });
        if ($result instanceof JsonResponse) {
            return $result;
        }

        $response = null;
        try {
            $endpoint = config('services.midtrans.production')
                ? 'https://app.midtrans.com/snap/v1/transactions'
                : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
            $response = Http::timeout(15)->withBasicAuth($serverKey, '')->acceptJson()->post($endpoint, [
                'transaction_details' => ['order_id' => $result->order_id, 'gross_amount' => $result->amount],
                'credit_card' => ['secure' => true],
                'customer_details' => ['first_name' => $request->user()->name, 'email' => $request->user()->email],
            ]);
            if (! $response->successful() || ! is_string($response->json('token')) || ! is_string($response->json('redirect_url'))) {
                throw new \RuntimeException('Midtrans did not return a checkout URL.');
            }
            $host = config('services.midtrans.production') ? 'app.midtrans.com' : 'app.sandbox.midtrans.com';
            if (parse_url($response->json('redirect_url'), PHP_URL_SCHEME) !== 'https' ||
                parse_url($response->json('redirect_url'), PHP_URL_HOST) !== $host) {
                throw new \RuntimeException('Midtrans returned an unexpected checkout URL.');
            }

            $result->update(['snap_token' => $response->json('token'), 'redirect_url' => $response->json('redirect_url')]);

            return response()->json(['order_id' => $result->order_id, 'redirect_url' => $result->redirect_url]);
        } catch (\Throwable $exception) {
            report($exception);
            if ($response !== null && $response->status() >= 400 && $response->status() < 500) {
                WorkspacePayment::query()->whereKey($result->id)->where('status', 'pending')->update(['status' => 'failed']);
            }

            return response()->json(['message' => 'Checkout belum dapat dibuat. Coba lagi nanti.'], 502);
        }
    }
}
