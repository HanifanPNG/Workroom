<?php

namespace App\Http\Controllers\Api;

use App\Enums\WorkspacePlan;
use App\Http\Controllers\Controller;
use App\Models\Workspace;
use App\Models\WorkspacePayment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class MidtransWebhookController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $key = (string) config('services.midtrans.server_key');
        $orderId = $request->input('order_id');
        $statusCode = $request->input('status_code');
        $grossAmount = $request->input('gross_amount');
        $signature = $request->input('signature_key');
        if ($key === '' || ! is_string($orderId) || ! is_string($statusCode) ||
            ! is_string($grossAmount) || ! is_string($signature) ||
            ! hash_equals(hash('sha512', $orderId.$statusCode.$grossAmount.$key), $signature)) {
            return response()->json(['message' => 'Notifikasi tidak valid.'], 403);
        }

        $payment = WorkspacePayment::query()->where('order_id', $orderId)->first();
        if ($payment === null || ! in_array($statusCode, ['200', '201', '202'], true) ||
            ! preg_match('/^\d+(?:\.\d{1,2})?$/', $grossAmount) ||
            number_format((float) $grossAmount, 2, '.', '') !== number_format($payment->amount, 2, '.', '')) {
            return response()->json(['message' => 'Pembayaran tidak dikenal atau nominal tidak sesuai.'], 422);
        }

        $status = $request->input('transaction_status');
        if (! is_string($status)) {
            return response()->json(['message' => 'Status transaksi tidak valid.'], 422);
        }

        try {
            $endpoint = config('services.midtrans.production')
                ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
            $response = Http::timeout(10)->withBasicAuth($key, '')->acceptJson()
                ->get($endpoint.'/v2/'.rawurlencode($orderId).'/status');
            if (! $response->successful()) {
                return response()->json(['message' => 'Status pembayaran belum dapat diverifikasi.'], 503);
            }
        } catch (\Throwable $exception) {
            report($exception);

            return response()->json(['message' => 'Status pembayaran belum dapat diverifikasi.'], 503);
        }
        $verified = $response->json();
        if (! is_array($verified) || ($verified['order_id'] ?? null) !== $orderId ||
            ! is_string($verified['gross_amount'] ?? null) ||
            number_format((float) $verified['gross_amount'], 2, '.', '') !== number_format($payment->amount, 2, '.', '') ||
            ! is_string($verified['transaction_status'] ?? null)) {
            return response()->json(['message' => 'Status pembayaran tidak sesuai.'], 422);
        }
        if (in_array($status, ['capture', 'settlement'], true) &&
            ! in_array($verified['transaction_status'], ['capture', 'settlement', 'deny', 'cancel', 'expire', 'refund', 'partial_refund', 'chargeback'], true)) {
            return response()->json(['message' => 'Status Midtrans belum diperbarui. Coba kirim ulang notifikasi.'], 503);
        }
        $status = $verified['transaction_status'];
        if ($status === 'capture' && ($verified['fraud_status'] ?? null) !== 'accept') {
            return response()->json(['message' => 'Pembayaran belum disetujui.'], 200);
        }

        DB::transaction(function () use ($payment, $status): void {
            $workspace = Workspace::withTrashed()->whereKey($payment->workspace_id)->lockForUpdate()->firstOrFail();
            $payment = WorkspacePayment::query()->whereKey($payment->id)->lockForUpdate()->firstOrFail();

            if (in_array($status, ['settlement', 'capture'], true)) {
                if ($payment->status !== 'pending') {
                    return;
                }
                $start = $workspace->pro_expires_at !== null && $workspace->pro_expires_at->isFuture()
                    ? $workspace->pro_expires_at : now();
                $until = $start->copy()->addMonthNoOverflow();
                $payment->update(['status' => 'paid', 'paid_at' => now(), 'paid_until' => $until]);
                $workspace->update(['plan' => WorkspacePlan::Pro, 'pro_expires_at' => $until]);

                return;
            }

            if (in_array($status, ['refund', 'partial_refund', 'chargeback'], true) && $payment->status === 'paid') {
                $payment->update(['status' => 'refunded']);
                $workspace->update(['plan' => WorkspacePlan::Free, 'pro_expires_at' => null]);

                return;
            }

            if (in_array($status, ['cancel', 'expire', 'deny'], true) && $payment->status === 'pending') {
                $payment->update(['status' => $status]);
            }
        });

        return response()->json(['message' => 'Notifikasi diterima.']);
    }
}
