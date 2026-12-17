import { Check, LoaderCircle, RefreshCw } from 'lucide-react'
import type { IncomingInvitation, Task } from '@/api/client'
import { cn } from '@/lib/utils'
import { formatTaskDate } from './workroom-task-utils'
import WorkroomCommentNotifications from './workroom-comment-notifications'

interface WorkroomNotificationsProps {
  userId: number
  invitations: IncomingInvitation[]
  invitationsLoading: boolean
  invitationError: string
  invitationMessage: string
  acceptingId: number | null
  emailVerified: boolean
  reminders: Task[]
  now: number
  isLoading: boolean
  hasData: boolean
  onReloadInvitations: () => void
  onAcceptInvitation: (id: number) => void
  onOpenTask: (id: number) => void
  onOpenCommentTask: (workspaceId: number, taskId: number) => void
  onUnreadCommentCountChange: (count: number) => void
}

export default function WorkroomNotifications({
  userId, invitations, invitationsLoading, invitationError, invitationMessage, acceptingId,
  emailVerified, reminders, now, isLoading, hasData, onReloadInvitations,
  onAcceptInvitation, onOpenTask, onOpenCommentTask, onUnreadCommentCountChange,
}: WorkroomNotificationsProps) {
  return (
    <div className="grid gap-4">
      <WorkroomCommentNotifications userId={userId} onOpenTask={onOpenCommentTask} onUnreadCountChange={onUnreadCommentCountChange} />
      <section className="wr-panel p-5 sm:p-6" aria-label="Undangan workspace">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Undangan workspace</h2>
            <p className="mt-1 text-xs text-[var(--wr-faint)]">Terima undangan untuk bergabung dan bekerja bersama tim.</p>
          </div>
          <button
            type="button"
            onClick={onReloadInvitations}
            disabled={invitationsLoading}
            aria-label="Muat ulang undangan"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--wr-control)] hover:bg-[var(--wr-hover)] disabled:opacity-50"
          >
            <RefreshCw aria-hidden="true" size={16} />
          </button>
        </div>
        {!emailVerified && <p className="mt-4 text-xs text-[var(--wr-muted)]">Verifikasi email terlebih dahulu untuk menerima undangan.</p>}
        {invitationError && <p role="alert" className="mt-4 text-xs text-[var(--wr-error-text)]">{invitationError}</p>}
        {invitationMessage && <p role="status" className="mt-4 text-xs text-[var(--wr-link)]">{invitationMessage}</p>}
        {invitationsLoading && !invitations.length ? (
          <p className="mt-5 flex items-center gap-2 text-xs text-[var(--wr-faint)]">
            <LoaderCircle aria-hidden="true" size={15} className="animate-spin motion-reduce:animate-none" /> Memuat undangan…
          </p>
        ) : invitations.length === 0 ? (
          <p className="mt-5 text-sm text-[var(--wr-faint)]">Belum ada undangan workspace.</p>
        ) : (
          <ul className="mt-5 grid gap-2">
            {invitations.map((invitation) => (
              <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--wr-control)] p-4">
                <span>
                  <span className="block text-sm font-semibold">{invitation.workspace.name}</span>
                  <span className="mt-1 block text-xs text-[var(--wr-faint)]">Berlaku sampai {formatTaskDate(invitation.expires_at)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onAcceptInvitation(invitation.id)}
                  disabled={acceptingId !== null || !emailVerified}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--wr-text)] px-4 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-60"
                >
                  <Check aria-hidden="true" size={14} />
                  {acceptingId === invitation.id ? 'Menerima…' : 'Terima'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="wr-panel overflow-hidden" aria-label="Pengingat tenggat">
        <div className="border-b border-[var(--wr-line)] px-5 py-4 sm:px-6">
          <h2 className="text-base font-semibold">Pengingat tenggat</h2>
          <p className="mt-1 text-xs text-[var(--wr-faint)]">Task milikmu yang belum selesai dan jatuh tempo dalam 7 hari atau sudah lewat.</p>
        </div>
        {isLoading ? (
          <div className="flex min-h-44 items-center justify-center gap-2 text-sm text-[var(--wr-faint)]">
            <LoaderCircle aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" /> Memuat pengingat…
          </div>
        ) : !hasData ? (
          <p className="grid min-h-44 place-items-center px-5 text-center text-sm text-[var(--wr-faint)]">Pengingat belum dapat ditampilkan.</p>
        ) : reminders.length === 0 ? (
          <p className="grid min-h-44 place-items-center px-5 text-center text-sm text-[var(--wr-faint)]">Tidak ada task dengan tenggat dekat di workspace ini.</p>
        ) : (
          <ul className="divide-y divide-[var(--wr-line)]">
            {reminders.map((task) => (
              <li key={task.id}>
                <button type="button" onClick={() => onOpenTask(task.id)} className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[var(--wr-hover)] sm:px-6">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{task.title}</span>
                    <span className="mt-1 block text-xs text-[var(--wr-faint)]">{task.project?.name ?? 'Tanpa proyek'}</span>
                  </span>
                  <span className={cn(
                    'text-xs font-semibold',
                    new Date(task.due_date ?? '').getTime() < now ? 'text-[var(--wr-error-text)]' : 'text-[var(--wr-link)]',
                  )}>
                    {formatTaskDate(task.due_date)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
