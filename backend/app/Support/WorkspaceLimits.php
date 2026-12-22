<?php

namespace App\Support;

use App\Enums\WorkspacePlan;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;

class WorkspaceLimits
{
    public const FREE_WORKSPACES_PER_OWNER = 1;

    public const WORKSPACES_PER_OWNER = 10;

    /** @param Builder<Workspace> $query */
    public static function onlyEffectiveFree(Builder $query): Builder
    {
        return $query->where(function (Builder $query): void {
            $query->where('plan', WorkspacePlan::Free->value)
                ->orWhere(function (Builder $query): void {
                    $query->where('plan', WorkspacePlan::Pro->value)
                        ->whereNotNull('pro_expires_at')
                        ->where('pro_expires_at', '<=', now());
                });
        });
    }

    public static function projects(WorkspacePlan $plan): int
    {
        return $plan === WorkspacePlan::Pro ? 50 : 3;
    }

    public static function members(WorkspacePlan $plan): int
    {
        return $plan === WorkspacePlan::Pro ? 25 : 5;
    }

    public static function occupiedSeats(Workspace $workspace): int
    {
        return $workspace->memberships()->count()
            + $workspace->invitations()
                ->whereNull('accepted_at')
                ->whereNull('cancelled_at')
                ->where('expires_at', '>', now())
                ->count();
    }

    public static function exceeded(string $resource, int $used, int $limit): JsonResponse
    {
        $label = match ($resource) {
            'workspaces' => 'workspace',
            'free_workspaces' => 'workspace Free',
            'projects' => 'project',
            'members' => 'anggota dan undangan aktif',
        };

        return response()->json([
            'code' => 'plan_limit_reached',
            'resource' => $resource,
            'used' => $used,
            'limit' => $limit,
            'message' => "Batas {$label} tercapai ({$used}/{$limit}). Tidak ada slot untuk penambahan baru.",
        ], 409);
    }
}
