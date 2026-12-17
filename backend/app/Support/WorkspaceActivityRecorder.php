<?php

namespace App\Support;

use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceActivity;

class WorkspaceActivityRecorder
{
    /** @param array<string, scalar|null> $metadata */
    public static function record(
        Workspace $workspace,
        ?User $actor,
        string $action,
        ?string $subjectType = null,
        ?int $subjectId = null,
        array $metadata = [],
    ): WorkspaceActivity {
        return $workspace->activities()->create([
            'actor_id' => $actor?->id,
            'action' => $action,
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'metadata' => $metadata,
        ]);
    }
}
