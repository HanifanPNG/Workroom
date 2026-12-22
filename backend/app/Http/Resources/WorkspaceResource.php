<?php

namespace App\Http\Resources;

use App\Support\WorkspaceLimits;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class WorkspaceResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'plan' => $this->effectivePlan()->value,
            'pro_expires_at' => $this->pro_expires_at?->toIso8601String(),
            'limits' => [
                'projects' => WorkspaceLimits::projects($this->effectivePlan()),
                'members' => WorkspaceLimits::members($this->effectivePlan()),
            ],
            'owner' => $this->whenLoaded('owner', fn (): array => [
                'id' => $this->owner->id,
                'name' => $this->owner->name,
                'email' => $this->owner->email,
            ]),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
