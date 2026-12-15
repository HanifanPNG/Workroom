<?php

use App\Http\Controllers\Api\WorkspaceController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::post('/workspaces', [WorkspaceController::class, 'store'])
    ->middleware('auth:sanctum');

// Pada route ini workspace sudah ada, jadi keanggotaan bisa diperiksa.
// Route create di atas tidak memakai workspace.member: workspace-nya belum dibuat.
Route::get('/workspaces/{workspace}', [WorkspaceController::class, 'show'])
    ->middleware(['auth:sanctum', 'workspace.member']);
