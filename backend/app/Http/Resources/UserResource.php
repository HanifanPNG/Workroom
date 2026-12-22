<?php

namespace App\Http\Resources;

use App\Models\Workspace;
use App\Support\WorkspaceLimits;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        // Pilih data yang boleh keluar: password dan token tidak pernah masuk respons.
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'email_verified' => $this->hasVerifiedEmail(),
            'workspace_quota' => [
                'owned' => Workspace::query()->where('owner_id', $this->id)->count(),
                'max_owned' => WorkspaceLimits::WORKSPACES_PER_OWNER,
                'free_owned' => WorkspaceLimits::onlyEffectiveFree(Workspace::query()->where('owner_id', $this->id))->count(),
                'max_free' => WorkspaceLimits::FREE_WORKSPACES_PER_OWNER,
            ],
            'workspaces' => $this->whenLoaded('workspaces', fn (): array => $this->workspaces
                ->map(fn (Workspace $workspace): array => [
                    'id' => $workspace->id,
                    'name' => $workspace->name,
                    'slug' => $workspace->slug,
                    'plan' => $workspace->effectivePlan()->value,
                    'pro_expires_at' => $workspace->pro_expires_at?->toIso8601String(),
                    'limits' => [
                        'projects' => WorkspaceLimits::projects($workspace->effectivePlan()),
                        'members' => WorkspaceLimits::members($workspace->effectivePlan()),
                    ],
                    'role' => $workspace->membership->role->value,
                ])->all()),
        ];
    }
}
