<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\InvitationController;
use App\Http\Controllers\Api\MidtransWebhookController;
use App\Http\Controllers\Api\ProjectController;
use App\Http\Controllers\Api\TaskCommentController;
use App\Http\Controllers\Api\TaskCommentNotificationController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\WorkspaceActivityController;
use App\Http\Controllers\Api\WorkspaceController;
use App\Http\Controllers\Api\WorkspacePaymentController;
use Illuminate\Support\Facades\Route;

// Login dapat dipanggil tanpa auth; pembatasan request mengurangi percobaan password berulang.
Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:login');
Route::post('/register', [AuthController::class, 'register'])
    ->middleware('throttle:5,1');
Route::get('/email/verify/{id}/{hash}', [AuthController::class, 'verifyEmail'])
    ->middleware(['signed', 'throttle:6,1'])
    ->name('verification.verify');
Route::post('/payments/midtrans/notification', MidtransWebhookController::class)->middleware('throttle:60,1');

Route::middleware('auth:sanctum')->group(function (): void {
    // Pagar pertama: semua route di grup ini hanya untuk user yang sudah login.
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/email/verification-notification', [AuthController::class, 'resendVerification'])
        ->middleware('throttle:6,1');
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/invitations', [InvitationController::class, 'pending']);
    Route::get('/task-comment-notifications', [TaskCommentNotificationController::class, 'index']);
    Route::get('/task-comment-notifications/unread-count', [TaskCommentNotificationController::class, 'unreadCount']);
    Route::patch('/task-comment-notifications/{notification}/read', [TaskCommentNotificationController::class, 'markRead']);
    Route::post('/invitations/{invitation}/accept', [InvitationController::class, 'accept']);

    // Workspace belum ada saat dibuat, jadi belum mungkin memeriksa membership.
    Route::post('/workspaces', [WorkspaceController::class, 'store']);

    // Pagar kedua: setelah login, user juga wajib menjadi anggota workspace pada URL.
    Route::prefix('/workspaces/{workspace}')
        ->middleware('workspace.member')
        ->group(function (): void {
            Route::get('/', [WorkspaceController::class, 'show']);
            Route::get('/payments', [WorkspacePaymentController::class, 'index']);
            Route::post('/payments/checkout', [WorkspacePaymentController::class, 'checkout'])->middleware('throttle:6,1');
            Route::delete('/', [WorkspaceController::class, 'destroy']);
            Route::post('/transfer-ownership', [WorkspaceController::class, 'transferOwnership']);
            Route::get('/tasks', [TaskController::class, 'index']);
            Route::get('/projects', [ProjectController::class, 'index']);
            Route::post('/projects', [ProjectController::class, 'store']);
            Route::get('/team', [InvitationController::class, 'team']);
            Route::get('/activities', [WorkspaceActivityController::class, 'index']);
            Route::post('/invitations', [InvitationController::class, 'store']);
            Route::post('/invitations/{invitation}/resend', [InvitationController::class, 'resend']);
            Route::delete('/invitations/{invitation}', [InvitationController::class, 'cancel']);
            Route::delete('/members/{member}', [InvitationController::class, 'removeMember']);
            Route::post('/leave', [InvitationController::class, 'leave']);
            Route::patch('/tasks/{task}/status', [TaskController::class, 'updateStatus']);
            Route::patch('/tasks/{task}/assignee', [TaskController::class, 'updateAssignee']);
            Route::patch('/tasks/{task}/details', [TaskController::class, 'updateDetails']);
            Route::get('/tasks/{task}/comments', [TaskCommentController::class, 'index']);
            Route::post('/tasks/{task}/comments', [TaskCommentController::class, 'store'])->middleware('throttle:30,1');

            // Controller tetap memeriksa bahwa project benar-benar milik workspace ini.
            Route::post('/projects/{project}/tasks', [TaskController::class, 'store']);
        });
});
