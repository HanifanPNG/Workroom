<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class WorkspaceInvitationNotification extends Notification
{
    public function __construct(
        public string $workspaceName,
        public string $inviterName,
        public string $invitationUrl,
        public string $expiresAt,
    ) {}

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    /**
     * Get the mail representation of the notification.
     */
    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Undangan ke workspace {$this->workspaceName}")
            ->greeting('Halo!')
            ->line("{$this->inviterName} mengundangmu bergabung ke workspace {$this->workspaceName} di Workroom.")
            ->line("Undangan berlaku hingga {$this->expiresAt}.")
            ->action('Lihat undangan', $this->invitationUrl)
            ->line('Masuk dan verifikasi email akunmu sebelum menerima undangan.');
    }
}
