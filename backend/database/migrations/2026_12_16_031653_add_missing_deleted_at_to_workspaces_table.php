<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Databases created before soft-deletes were added can have this migration marked
        // as run while the column is still missing. Fresh databases already have it.
        if (! Schema::hasColumn('workspaces', 'deleted_at')) {
            Schema::table('workspaces', function (Blueprint $table): void {
                $table->softDeletes();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Keep the column: the original create_workspaces migration owns it on new installs.
        // Removing it here could delete soft-delete data when rolling back a fresh database.
    }
};
