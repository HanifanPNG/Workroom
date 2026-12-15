<?php

namespace App\Http\Middleware;

use App\Models\Workspace;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureWorkspaceMember
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Route model binding mengubah {workspace} pada URL menjadi model Workspace.
        $workspace = $request->route('workspace');

        if (! $workspace instanceof Workspace) {
            abort(404);
        }

        // Login saja belum cukup: user juga harus terdaftar di workspace ini.
        $user = $request->user();

        if ($user === null || ! $workspace->hasMember($user)) {
            abort(403, 'Anda bukan anggota workspace ini.');
        }

        // Hanya anggota yang boleh melanjutkan request ke controller.
        return $next($request);
    }
}
