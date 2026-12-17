<?php

namespace App\Models;

use App\Enums\WorkspaceRole;
use Database\Factories\InvitationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Invitation extends Model
{
    /** @use HasFactory<InvitationFactory> */
    use HasFactory;

    protected $fillable = [
        'workspace_id', 'email', 'role', 'token_hash', 'expires_at', 'accepted_at', 'cancelled_at',
    ];

    protected $hidden = ['token_hash'];

    /** @var array<string, mixed> */
    protected $attributes = ['role' => 'member'];

    /** @var array<string, string> */
    protected $casts = [
        'role' => WorkspaceRole::class,
        'expires_at' => 'datetime',
        'accepted_at' => 'datetime',
        'cancelled_at' => 'datetime',
    ];

    /** @return BelongsTo<Workspace, $this> */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function isExpired(): bool
    {
        return $this->expires_at->lessThanOrEqualTo(now());
    }

    public function isAccepted(): bool
    {
        return $this->accepted_at !== null;
    }
}
