<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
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
