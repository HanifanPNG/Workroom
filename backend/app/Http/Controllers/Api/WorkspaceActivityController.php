<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WorkspaceActivityController extends Controller
{
    public function index(Request $request, Workspace $workspace): JsonResponse
    {
        $validated = $request->validate([
            'category' => ['sometimes', 'in:member,invitation,project,task,workspace'],
            'page' => ['sometimes', 'integer', 'min:1'],
        ]);
        $activities = $workspace->activities()->with('actor')->orderByDesc('id');
        if (! $workspace->isOwner($request->user())) {
            $activities->where('action', 'not like', 'invitation.%');
        }
        if (isset($validated['category'])) {
            $activities->where('action', 'like', $validated['category'].'.%');
        }
        $page = $activities->paginate(20);

        return response()->json([
            'data' => $page->getCollection()->map(fn ($activity): array => [
                'id' => $activity->id,
                'actor' => $activity->actor?->name ?? 'Pengguna',
                'action' => $activity->action,
                'metadata' => $activity->metadata ?? [],
                'created_at' => $activity->created_at->toIso8601String(),
            ])->all(),
            'current_page' => $page->currentPage(),
            'last_page' => $page->lastPage(),
        ]);
    }
}
