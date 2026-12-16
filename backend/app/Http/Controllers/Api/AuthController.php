<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        if (Auth::guard('web')->check()) {
            return response()->json(['message' => 'Kamu sudah masuk ke Workroom.'], 409);
        }

        if (! $request->hasSession()) {
            return response()->json(['message' => 'Tidak bisa mendaftar saat ini. Buka ulang Workroom, lalu coba lagi.'], 400);
        }

        $user = User::query()->create($request->safe()->only(['name', 'email', 'password']));
        Auth::guard('web')->login($user);
        $request->session()->regenerate();
        event(new Registered($user));

        return (new UserResource($user->load('workspaces')))->response()->setStatusCode(201);
    }

    public function resendVerification(Request $request): JsonResponse
    {
        if (! $request->user()->hasVerifiedEmail()) {
            $request->user()->sendEmailVerificationNotification();
        }

        return response()->json(['message' => 'Jika email belum diverifikasi, tautan verifikasi telah dikirim.']);
    }

    public function verifyEmail(string $id, string $hash): RedirectResponse
    {
        $user = User::query()->findOrFail($id);
        abort_unless(hash_equals(sha1($user->getEmailForVerification()), $hash), 403);

        if (! $user->hasVerifiedEmail() && $user->markEmailAsVerified()) {
            event(new Verified($user));
        }

        return redirect()->to(rtrim((string) config('cors.allowed_origins.0'), '/').'/?email_verified=1');
    }

    public function login(LoginRequest $request): JsonResponse
    {
        // API mengembalikan JSON, bukan redirect HTML saat user sudah login.
        if (Auth::guard('web')->check()) {
            return response()->json(['message' => 'Kamu sudah masuk. Silakan lanjut menggunakan Workroom.'], 409);
        }

        // Login ini memakai cookie session, bukan token API; request harus stateful.
        if (! $request->hasSession()) {
            return response()->json(['message' => 'Tidak bisa masuk saat ini. Coba buka ulang halaman Workroom, lalu masuk lagi.'], 400);
        }

        // attempt mencocokkan email dengan hash password di database.
        if (! Auth::guard('web')->attempt($request->validated())) {
            return response()->json(['message' => 'Email atau kata sandi belum cocok. Periksa lagi, ya.'], 422);
        }

        // ID session baru mencegah orang lain memakai ID session lama setelah login.
        $request->session()->regenerate();

        return (new UserResource($request->user()->load('workspaces')))->response();
    }

    public function me(Request $request): UserResource
    {
        // Session cookie menentukan siapa user saat ini; tidak perlu kirim ID di URL.
        return new UserResource($request->user()->load('workspaces'));
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();

        // Hapus data session lama dan buat token CSRF baru setelah logout.
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Kamu sudah keluar. Sampai jumpa lagi!']);
    }
}
