<?php

namespace App\Models;

use Database\Factories\WorkspacePaymentFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WorkspacePayment extends Model
{
    /** @use HasFactory<WorkspacePaymentFactory> */
    use HasFactory;

    protected $fillable = ['workspace_id', 'payer_id', 'order_id', 'amount', 'status', 'snap_token', 'redirect_url', 'paid_at', 'paid_until'];

    protected $casts = ['paid_at' => 'datetime', 'paid_until' => 'datetime'];

    /** @return BelongsTo<Workspace, $this> */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }
}
