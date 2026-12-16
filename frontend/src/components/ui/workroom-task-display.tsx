import type { Task } from '@/api/client'
import type { LucideIcon } from 'lucide-react'
import { ListTodo } from 'lucide-react'
import { cn } from '@/lib/utils'

const taskStatus: Record<string, { label: string; dot: string; color: string }> = {
  todo: { label: 'Belum mulai', dot: 'bg-slate-500', color: 'wr-status-todo' },
  in_progress: { label: 'Dalam proses', dot: 'bg-blue-500', color: 'wr-status-progress' },
  done: { label: 'Selesai', dot: 'bg-emerald-600', color: 'wr-status-done' },
}

export function Status({ status }: { status: string }) {
  const meta = taskStatus[status]
  return (
    <span className={cn(
      'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
      meta?.color ?? 'wr-status-todo',
    )}>
      <span className={cn('size-1.5 rounded-full', meta?.dot ?? 'bg-slate-500')} />
      {meta?.label ?? status}
    </span>
  )
}

export function StatTile({
  label,
  value,
  description,
  icon: Icon,
  className,
}: {
  label: string
  value: number | string
  description: string
  icon: LucideIcon
  className: string
}) {
  return (
    <article className={cn('wr-tile flex min-h-[155px] min-w-0 flex-col justify-between rounded-[22px] p-5 sm:p-6', className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[13px] font-semibold">{label}</h2>
        <Icon aria-hidden="true" size={19} strokeWidth={1.9} />
      </div>
      <div>
        <p className="text-[34px] font-semibold leading-none tracking-[-0.055em] tabular-nums">{value}</p>
        <p className="wr-tile-description mt-2 text-xs">{description}</p>
      </div>
    </article>
  )
}

export function TaskRows({ tasks, emptyText, onOpen }: { tasks: Task[]; emptyText: string; onOpen: (id: number) => void }) {
  if (!tasks.length) {
    return (
      <div className="flex min-h-40 flex-col items-center justify-center gap-2 px-5 text-center">
        <ListTodo size={24} strokeWidth={1.6} className="text-[var(--wr-faint)]" aria-hidden="true" />
        <p className="text-[13px] text-[var(--wr-faint)]">{emptyText}</p>
      </div>
    )
  }

  return (
    <ul className="divide-y divide-[var(--wr-line)]">
      {tasks.map((task) => (
        <li key={task.id}>
          <button
            type="button"
            onClick={() => onOpen(task.id)}
            aria-label={`Lihat detail ${task.title}`}
            className="flex w-full flex-wrap items-center gap-x-5 gap-y-2.5 px-5 py-4 text-left transition-colors hover:bg-[var(--wr-hover)] sm:px-6"
          >
            <span className="min-w-0 flex-1 basis-[160px]">
              <span className="block truncate text-[13px] font-semibold text-[var(--wr-text)]">{task.title}</span>
              <span className="mt-1 block truncate text-xs text-[var(--wr-faint)]">
                {task.project?.name ?? 'Tanpa proyek'}
                {task.assignee ? ` · ${task.assignee.name}` : ''}
              </span>
            </span>
            <Status status={task.status} />
          </button>
        </li>
      ))}
    </ul>
  )
}
