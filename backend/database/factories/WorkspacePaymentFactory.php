<?php

namespace Database\Factories;

use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspacePayment;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<WorkspacePayment>
 */
class WorkspacePaymentFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'workspace_id' => Workspace::factory(),
            'payer_id' => User::factory(),
            'order_id' => 'WR-'.Str::uuid(),
            'amount' => 10000,
            'status' => 'pending',
        ];
    }
}
