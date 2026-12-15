<?php

use App\Http\Middleware\EnsureWorkspaceMember;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Menyiapkan autentikasi session/cookie untuk React SPA pada Lab 6.
        $middleware->statefulApi();

        // Nama pendek yang dapat dipakai oleh route untuk menjaga workspace.
        $middleware->alias([
            'workspace.member' => EnsureWorkspaceMember::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Tamu mendapat kalimat yang jelas, bukan pesan teknis "Unauthenticated.".
        $exceptions->render(function (AuthenticationException $exception, Request $request): ?JsonResponse {
            if (! $request->is('api/*')) {
                return null;
            }

            return response()->json(['message' => 'Silakan masuk terlebih dahulu untuk melanjutkan.'], 401);
        });

        // Beri tahu kapan user perlu berhenti mencoba tanpa membeberkan detail teknis.
        $exceptions->render(function (ThrottleRequestsException $exception, Request $request): ?JsonResponse {
            if (! $request->is('api/*')) {
                return null;
            }

            return response()->json([
                'message' => 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.',
            ], 429, $exception->getHeaders());
        });

        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
