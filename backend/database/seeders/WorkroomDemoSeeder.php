<?php

namespace Database\Seeders;

use App\Enums\WorkspacePlan;
use App\Enums\WorkspaceRole;
use App\Models\Invitation;
use App\Models\Project;
use App\Models\User;
use App\Models\Workspace;
use App\TaskStatus;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class WorkroomDemoSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            return;
        }

        DB::transaction(function (): void {
            $andi = $this->user('Andi Pratama', 'andi@workroom.test');
            $sinta = $this->user('Sinta Putri', 'sinta@workroom.test');
            $budi = $this->user('Budi Santoso', 'budi@workroom.test');
            $rina = $this->user('Rina Lestari', 'rina@workroom.test');
            $this->user('Dini Wulandari', 'dini@workroom.test');

            $studio = Workspace::updateOrCreate(['slug' => 'studio-nusantara'], [
                'owner_id' => $andi->id,
                'name' => 'Studio Nusantara',
                'plan' => WorkspacePlan::Free,
            ]);
            $lab = Workspace::updateOrCreate(['slug' => 'product-lab'], [
                'owner_id' => $budi->id,
                'name' => 'Product Lab',
                'plan' => WorkspacePlan::Pro,
            ]);

            $this->membership($studio, $andi, WorkspaceRole::Owner);
            $this->membership($studio, $sinta, WorkspaceRole::Member);
            $this->membership($lab, $budi, WorkspaceRole::Owner);
            $this->membership($lab, $rina, WorkspaceRole::Member);
            $this->membership($lab, $andi, WorkspaceRole::Member);

            $website = $this->project($studio, 'Website Company Profile', 'Pembuatan website profil perusahaan.');
            $content = $this->project($studio, 'Konten Media Sosial', 'Perencanaan dan produksi konten tim.');
            $launch = $this->project($lab, 'Peluncuran Aplikasi', 'Persiapan rilis aplikasi versi pertama.');

            $this->task($website, $andi, 'Susun struktur halaman', TaskStatus::Todo, null, now()->addDays(5));
            $this->task($website, $andi, 'Buat desain beranda', TaskStatus::InProgress, $sinta, now()->subDays(2));
            $this->task($website, $sinta, 'Kumpulkan materi perusahaan', TaskStatus::Done, $sinta, now()->subDay());
            $this->task($content, $andi, 'Susun kalender konten', TaskStatus::Todo, $andi, now()->addDay());
            $this->task($content, $sinta, 'Siapkan template posting', TaskStatus::InProgress, $sinta, null);
            $this->task($launch, $budi, 'Tulis panduan pengguna', TaskStatus::Todo, $rina, now()->addDay());
            $this->task($launch, $budi, 'Perbaiki alur onboarding', TaskStatus::InProgress, $andi, now()->subDay());
            $this->task($launch, $rina, 'Jalankan pengujian rilis', TaskStatus::Done, $rina, now()->subDays(2));

            $this->invitation($studio, 'dini@workroom.test', 'demo-valid-invitation', now()->addDays(7));
            $this->invitation($studio, 'expired@workroom.test', 'demo-expired-invitation', now()->subDay());
            $this->invitation($studio, $sinta->email, 'demo-accepted-invitation', now()->addDays(7), now()->subDay());
        });
    }

    private function user(string $name, string $email): User
    {
        return User::firstOrCreate(['email' => $email], [
            'name' => $name,
            'email_verified_at' => now(),
            'password' => Hash::make('password'),
        ]);
    }

    private function membership(Workspace $workspace, User $user, WorkspaceRole $role): void
    {
        $workspace->memberships()->updateOrCreate(['user_id' => $user->id], [
            'role' => $role,
            'joined_at' => now()->subDays(7),
        ]);
    }

    private function project(Workspace $workspace, string $name, string $description): Project
    {
        return $workspace->projects()->updateOrCreate(['name' => $name], [
            'description' => $description,
        ]);
    }

    private function task(
        Project $project,
        User $creator,
        string $title,
        TaskStatus $status,
        ?User $assignee,
        ?\DateTimeInterface $dueDate,
    ): void {
        $project->tasks()->updateOrCreate(['title' => $title], [
            'workspace_id' => $project->workspace_id,
            'creator_id' => $creator->id,
            'assignee_id' => $assignee?->id,
            'description' => 'Contoh pekerjaan untuk '.$project->name.'.',
            'status' => $status,
            'due_date' => $dueDate,
            'completed_at' => $status === TaskStatus::Done ? now()->subDay() : null,
        ]);
    }

    private function invitation(
        Workspace $workspace,
        string $email,
        string $token,
        \DateTimeInterface $expiresAt,
        ?\DateTimeInterface $acceptedAt = null,
    ): void {
        Invitation::updateOrCreate(['token_hash' => hash('sha256', $token)], [
            'workspace_id' => $workspace->id,
            'email' => $email,
            'role' => WorkspaceRole::Member,
            'expires_at' => $expiresAt,
            'accepted_at' => $acceptedAt,
        ]);
    }
}
