<?php

namespace App\Models;

use App\Enums\WorkspaceRole;
use Database\Factories\WorkspaceMemberFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\Pivot;

class WorkspaceMember extends Pivot
{
    /** @use HasFactory<WorkspaceMemberFactory> */
    use HasFactory;

    protected $table = 'workspace_members';

    public $incrementing = true;

    public $timestamps = false;

    protected $fillable = ['workspace_id', 'user_id', 'role', 'joined_at'];

    /** @var array<string, mixed> */
    protected $attributes = ['role' => 'member'];

    /** @var array<string, string> */
    protected $casts = [
        'role' => WorkspaceRole::class,
        'joined_at' => 'datetime',
    ];

    /** @return BelongsTo<Workspace, $this> */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
