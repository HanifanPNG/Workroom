<?php

namespace App\Models;

use App\Enums\WorkspacePlan;
use App\Enums\WorkspaceRole;
use Database\Factories\WorkspaceFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Workspace extends Model
{
    /** @use HasFactory<WorkspaceFactory> */
    use HasFactory, SoftDeletes;

    protected $fillable = ['name', 'slug', 'plan', 'pro_expires_at'];

    /** @var array<string, string> */
    protected $casts = ['plan' => WorkspacePlan::class, 'pro_expires_at' => 'datetime'];

    public function effectivePlan(): WorkspacePlan
    {
        return $this->plan === WorkspacePlan::Pro && ($this->pro_expires_at === null || $this->pro_expires_at->isFuture())
            ? WorkspacePlan::Pro : WorkspacePlan::Free;
    }

    /** @return HasMany<WorkspacePayment, $this> */
    public function payments(): HasMany
    {
        return $this->hasMany(WorkspacePayment::class);
    }

    /** @return BelongsTo<User, $this> */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /** @return BelongsToMany<User, $this, WorkspaceMember, 'membership'> */
    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'workspace_members')
            ->using(WorkspaceMember::class)
            ->as('membership')
            ->withPivot(['id', 'role', 'joined_at']);
    }

    /** @return HasMany<WorkspaceMember, $this> */
    public function memberships(): HasMany
    {
        return $this->hasMany(WorkspaceMember::class);
    }

    /** @return HasMany<Project, $this> */
    public function projects(): HasMany
    {
        return $this->hasMany(Project::class);
    }

    /** @return HasMany<Task, $this> */
    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    /** @return HasMany<Invitation, $this> */
    public function invitations(): HasMany
    {
        return $this->hasMany(Invitation::class);
    }

    /** @return HasMany<WorkspaceActivity, $this> */
    public function activities(): HasMany
    {
        return $this->hasMany(WorkspaceActivity::class);
    }

    public function hasMember(User $user): bool
    {
        return $this->members()
            ->whereKey($user->id)
            ->exists();
    }

    public function isOwner(User $user): bool
    {
        return $this->members()
            ->whereKey($user->id)
            ->wherePivot('role', WorkspaceRole::Owner->value)
            ->exists();
    }
}
