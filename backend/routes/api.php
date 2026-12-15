<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\WorkspaceController;
use Illuminate\Support\Facades\Route;

// Login dapat dipanggil tanpa auth; pembatasan request mengurangi percobaan password berulang.
Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:5,1');

Route::middleware('auth:sanctum')->group(function (): void {
    // Request di grup ini hanya bisa diproses setelah user terautentikasi.
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::post('/workspaces', [WorkspaceController::class, 'store']);

    // Workspace baru belum punya anggota; pengecekan membership hanya untuk yang sudah ada.
    Route::get('/workspaces/{workspace}', [WorkspaceController::class, 'show'])
        ->middleware('workspace.member');

    // Project diperiksa kembali melalui workspace di controller untuk mencegah akses silang.
    Route::post('/workspaces/{workspace}/projects/{project}/tasks', [TaskController::class, 'store'])
        ->middleware('workspace.member');
});
