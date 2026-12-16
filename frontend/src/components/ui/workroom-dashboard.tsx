"use client"

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  Check,
  CheckCheck,
  ChevronDown,
  Circle,
  Clock3,
  LayoutGrid,
  ListTodo,
  LoaderCircle,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  Sun,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { Task, TaskStatus, User, Workspace } from '@/api/client'
import logo from '@/assets/logo.png'
import { cn } from '@/lib/utils'
import './workroom-dashboard.css'

type View = 'overview' | 'tasks' | 'workspaces'
type TaskFilter = 'all' | 'todo' | 'in_progress' | 'done'
type TaskScope = 'all' | 'mine'

interface WorkroomDashboardProps {
  user: User
  workspaces: Workspace[]
  workspace: Workspace | undefined
  tasks: Task[]
  hasData: boolean
  isLoading: boolean
  isRefreshing: boolean
  loadError: string
  logoutError: string
  onSelectWorkspace: (id: number) => void
  onRefresh: () => void
  onUpdateTaskStatus: (taskId: number, status: TaskStatus) => Promise<void>
  onLogout: () => void
}

const pages: { id: View; label: string; icon: LucideIcon }[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutGrid },
  { id: 'tasks', label: 'Task', icon: ListTodo },
  { id: 'workspaces', label: 'Workspace', icon: UsersRound },
]

const filters: { id: TaskFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'todo', label: 'Belum mulai' },
  { id: 'in_progress', label: 'Dalam proses' },
  { id: 'done', label: 'Selesai' },
]

const taskStatus: Record<string, { label: string; dot: string; color: string }> = {
  todo: { label: 'Belum mulai', dot: 'bg-slate-500', color: 'wr-status-todo' },
  in_progress: { label: 'Dalam proses', dot: 'bg-blue-500', color: 'wr-status-progress' },
  done: { label: 'Selesai', dot: 'bg-emerald-600', color: 'wr-status-done' },
}

const panel = 'wr-panel'

function Status({ status }: { status: string }) {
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

function StatTile({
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

function TaskRows({ tasks, emptyText, onOpen }: { tasks: Task[]; emptyText: string; onOpen: (id: number) => void }) {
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

function formatTaskDate(value: string | null | undefined) {
  if (!value) return 'Belum ditentukan'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Belum ditentukan'
    : new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(date)
}

function TaskDetails({ task, currentUserId, onClose, onUpdateStatus }: {
  task: Task
  currentUserId: number
  onClose: () => void
  onUpdateStatus: (taskId: number, status: TaskStatus) => Promise<void>
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const canUpdateStatus = task.assignee?.id === currentUserId

  const changeStatus = async (status: TaskStatus) => {
    if (!canUpdateStatus || isSaving || status === task.status) return
    setIsSaving(true)
    setSaveError('')
    try {
      await onUpdateStatus(task.id, status)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Status belum berhasil disimpan. Coba lagi.')
    } finally {
      setIsSaving(false)
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      // Handle Escape directly; a close event from StrictMode's effect cleanup
      // must not dismiss the dialog when its effect opens it again.
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      aria-labelledby="wr-task-title"
      className="wr-task-dialog wr-panel m-auto w-[min(520px,calc(100vw-32px))] max-h-[min(85dvh,760px)] overflow-y-auto p-0 text-[var(--wr-text)]"
    >
      <div className="flex items-start gap-4 border-b border-[var(--wr-line)] p-5 sm:p-6">
        <div className="min-w-0 flex-1">
          <p className="mb-2 text-xs font-medium text-[var(--wr-faint)]">{task.project?.name ?? 'Tanpa proyek'}</p>
          <h2 id="wr-task-title" className="text-xl font-semibold leading-snug">{task.title}</h2>
        </div>
        <button type="button" autoFocus onClick={onClose} aria-label="Tutup detail task" className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--wr-control)] hover:bg-[var(--wr-hover)]">
          <X aria-hidden="true" size={18} />
        </button>
      </div>
      <div className="grid gap-5 p-5 sm:p-6">
        <section aria-label="Status task">
          <h3 className="mb-2 text-xs font-semibold text-[var(--wr-muted)]">Status</h3>
          {canUpdateStatus ? (
            <>
              <div className="flex flex-wrap gap-2">
                {filters.filter((option) => option.id !== 'all').map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => changeStatus(option.id as TaskStatus)}
                    aria-pressed={task.status === option.id}
                    disabled={isSaving}
                    className={cn(
                      'rounded-full px-3.5 py-2 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60',
                      task.status === option.id
                        ? 'bg-[var(--wr-text)] text-[var(--wr-pill-text)]'
                        : 'bg-[var(--wr-control)] text-[var(--wr-muted)] hover:bg-[var(--wr-hover)]',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 min-h-4 text-xs text-[var(--wr-muted)]" aria-live="polite">
                {isSaving ? 'Menyimpan status…' : ''}
              </p>
              {saveError && <p role="alert" className="mt-2 text-xs text-[var(--wr-error-text)]">{saveError}</p>}
            </>
          ) : (
            <>
              <Status status={task.status} />
              <p className="mt-2 text-xs text-[var(--wr-muted)]">
                {task.assignee
                  ? 'Hanya penanggung jawab task yang dapat mengubah status.'
                  : 'Task ini belum punya penanggung jawab, jadi statusnya belum bisa diubah.'}
              </p>
            </>
          )}
        </section>
        <section aria-label="Deskripsi task">
          <h3 className="text-xs font-semibold text-[var(--wr-muted)]">Deskripsi</h3>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">
            {task.description || 'Belum ada deskripsi.'}
          </p>
        </section>
        <dl className="grid gap-4 border-t border-[var(--wr-line)] pt-5 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-[var(--wr-faint)]">Penanggung jawab</dt><dd className="mt-1 font-semibold">{task.assignee?.name ?? 'Belum ditugaskan'}</dd></div>
          <div><dt className="text-xs text-[var(--wr-faint)]">Dibuat oleh</dt><dd className="mt-1 font-semibold">{task.creator?.name ?? 'Tidak diketahui'}</dd></div>
          <div><dt className="text-xs text-[var(--wr-faint)]">Tenggat</dt><dd className="mt-1 font-semibold">{formatTaskDate(task.due_date)}</dd></div>
          {task.completed_at && <div><dt className="text-xs text-[var(--wr-faint)]">Selesai pada</dt><dd className="mt-1 font-semibold">{formatTaskDate(task.completed_at)}</dd></div>}
        </dl>
      </div>
    </dialog>
  )
}

export default function WorkroomDashboard({
  user,
  workspaces,
  workspace,
  tasks,
  hasData,
  isLoading,
  isRefreshing,
  loadError,
  logoutError,
  onSelectWorkspace,
  onRefresh,
  onUpdateTaskStatus,
  onLogout,
}: WorkroomDashboardProps) {
  const [view, setView] = useState<View>('overview')
  const [filter, setFilter] = useState<TaskFilter>('all')
  const [taskScope, setTaskScope] = useState<TaskScope>('all')
  const [query, setQuery] = useState('')
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('workroom-dashboard-theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  const rootRef = useRef<HTMLDivElement>(null)
  const transitioning = useRef(false)
  const reduceMotion = useReducedMotion()
  const firstName = user.name.trim().split(/\s+/)[0] || user.name
  const counts = {
    todo: tasks.filter((task) => task.status === 'todo').length,
    in_progress: tasks.filter((task) => task.status === 'in_progress').length,
    done: tasks.filter((task) => task.status === 'done').length,
  }
  const rate = tasks.length ? Math.round((counts.done / tasks.length) * 100) : 0
  const myTaskCount = tasks.filter((task) => task.assignee?.id === user.id).length
  const shownTasks = tasks.filter((task) =>
    (taskScope === 'all' || task.assignee?.id === user.id) &&
    (filter === 'all' || task.status === filter) &&
    `${task.title} ${task.project?.name ?? ''} ${task.assignee?.name ?? ''}`
      .toLocaleLowerCase('id-ID')
      .includes(query.trim().toLocaleLowerCase('id-ID')),
  )
  const selectedTask = hasData ? tasks.find((task) => task.id === selectedTaskId) : undefined
  const title = pages.find((page) => page.id === view)?.label ?? 'Ringkasan'

  const navigate = (next: View) => {
    setView(next)
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' })
  }

  const toggleTheme = (button: HTMLButtonElement) => {
    if (transitioning.current) return
    const next = theme === 'dark' ? 'light' : 'dark'
    const apply = () => {
      // Update the DOM before the transition captures its new snapshot.
      if (rootRef.current) rootRef.current.dataset.theme = next
      setTheme(next)
      try {
        window.localStorage.setItem('workroom-dashboard-theme', next)
      } catch {
        // Storage may be unavailable; the current session still changes theme.
      }
    }
    if (reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !document.startViewTransition) {
      apply()
      return
    }
    const rect = button.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    transitioning.current = true
    try {
      const transition = document.startViewTransition(apply)
      transition.ready.then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          {
            duration: 620,
            easing: 'cubic-bezier(.65,0,.35,1)',
            pseudoElement: '::view-transition-new(root)',
          },
        )
      }).catch(() => {
        // If the reveal is skipped, the theme change is still applied.
      })
      transition.finished.then(
        () => { transitioning.current = false },
        () => { transitioning.current = false },
      )
    } catch {
      transitioning.current = false
      apply()
    }
  }

  return (
    <div ref={rootRef} data-theme={theme} className="wr-dashboard relative isolate min-h-[100svh] overflow-x-clip font-medium">
      <div className="wr-mesh pointer-events-none fixed inset-0 -z-10" />
      <div className="mx-auto w-full max-w-[1600px] lg:pl-[98px]">
        {/* Dock stays visible on desktop and becomes bottom navigation on mobile. */}
        <nav
          aria-label="Navigasi Workroom"
          className="fixed inset-x-4 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 mx-auto flex w-max max-w-[calc(100vw-32px)] items-center gap-1 rounded-full bg-[var(--wr-dock)] p-1.5 text-[var(--wr-dock-text)] shadow-[0_22px_38px_-18px_rgba(14,33,42,0.55)] lg:inset-x-auto lg:top-1/2 lg:bottom-auto lg:left-5 lg:-translate-y-1/2 lg:flex-col lg:p-2"
        >
          {pages.map((page) => (
            <button
              key={page.id}
              type="button"
              onClick={() => navigate(page.id)}
              aria-current={view === page.id ? 'page' : undefined}
              aria-label={page.label}
              title={page.label}
              className={cn(
                'flex size-11 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
                view === page.id ? 'bg-white/20 text-[var(--wr-dock-text)]' : 'text-[var(--wr-dock-muted)] hover:bg-white/10 hover:text-[var(--wr-dock-text)]',
              )}
            >
              <page.icon aria-hidden="true" size={19} strokeWidth={view === page.id ? 2.2 : 1.8} />
            </button>
          ))}
          <span aria-hidden="true" className="mx-1 h-6 w-px bg-white/20 lg:mx-0 lg:my-1 lg:h-px lg:w-6" />
          <button
            type="button"
            onClick={(event) => toggleTheme(event.currentTarget)}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            aria-pressed={theme === 'dark'}
            title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
            className="flex size-11 items-center justify-center rounded-full text-[var(--wr-dock-text)] transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {theme === 'dark' ? <Sun aria-hidden="true" size={19} strokeWidth={1.8} /> : <Moon aria-hidden="true" size={19} strokeWidth={1.8} />}
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Keluar"
            title="Keluar"
            className="flex size-11 items-center justify-center rounded-full text-[var(--wr-dock-muted)] transition-colors hover:bg-white/10 hover:text-[var(--wr-dock-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <LogOut aria-hidden="true" size={19} strokeWidth={1.8} />
          </button>
        </nav>

        <header className="flex flex-wrap items-center gap-3 px-4 pt-5 pb-4 sm:px-7 lg:gap-5 lg:px-9 lg:pt-7 xl:px-11">
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="flex min-w-0 items-center gap-2.5 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[var(--wr-text)]"
            aria-label="Workroom, buka ringkasan"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[var(--wr-text)]">
              <img src={logo} alt="" className="size-9 object-contain" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[17px] font-bold tracking-[-0.04em]">Workroom</span>
              <span className="block truncate text-[11px] font-medium text-[var(--wr-muted)]">
                {workspace?.name ?? 'Ruang kerja tim'}
              </span>
            </span>
          </button>

          <nav aria-label="Halaman dashboard" className="order-3 hidden w-full justify-center sm:flex lg:order-none lg:w-auto lg:flex-1">
            <div className="flex rounded-full border border-[var(--wr-rim)] bg-[var(--wr-control)] p-1 shadow-[0_12px_30px_-22px_rgba(25,57,79,0.4)] backdrop-blur-xl">
              {pages.map((page) => (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => navigate(page.id)}
                  aria-current={view === page.id ? 'page' : undefined}
                  className={cn(
                    'rounded-full px-4 py-2.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wr-text)] md:px-5',
                    view === page.id
                      ? 'bg-[var(--wr-text)] text-[var(--wr-pill-text)] shadow-[0_6px_12px_rgba(20,32,42,0.15)]'
                      : 'text-[var(--wr-muted)] hover:bg-[var(--wr-hover)] hover:text-[var(--wr-text)]',
                  )}
                >
                  {page.label}
                </button>
              ))}
            </div>
          </nav>

          <div className="ml-auto flex items-center gap-2.5" title={user.email}>
            <span className="hidden max-w-36 truncate text-right text-xs font-semibold text-[var(--wr-muted)] xl:block">
              {user.name}
            </span>
            <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-[var(--wr-rim)] bg-[var(--wr-avatar)] text-[13px] font-bold text-[var(--wr-avatar-text)] shadow-sm">
              {firstName.charAt(0).toUpperCase()}
            </span>
          </div>
        </header>

        <main className="px-4 pb-28 sm:px-7 lg:px-9 lg:pb-12 xl:px-11">
          <div className="mb-5 flex flex-wrap items-center gap-3 sm:mb-7">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--wr-muted)]">Workspace / {title}</p>
              <h1 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.04em] sm:text-[36px]">
                {view === 'overview' ? `Halo, ${firstName}.` : title}
              </h1>
              <p className="mt-1.5 text-[13px] text-[var(--wr-muted)]">
                {view === 'overview'
                  ? 'Semua yang timmu kerjakan, dalam satu pandangan.'
                  : view === 'tasks'
                    ? 'Cari dan pantau pekerjaan di workspace aktif.'
                    : 'Pilih ruang kerja untuk melihat pekerjaan tim.'}
              </p>
            </div>
            {view !== 'workspaces' && (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <label htmlFor="dashboard-workspace" className="sr-only">Pilih workspace</label>
                <div className="relative">
                  <select
                    id="dashboard-workspace"
                    value={workspace?.id ?? ''}
                    onChange={(event) => onSelectWorkspace(Number(event.target.value))}
                    disabled={workspaces.length === 0}
                    className="h-10 max-w-[220px] appearance-none rounded-full border border-[var(--wr-rim)] bg-[var(--wr-control)] pe-9 ps-4 text-[12px] font-semibold text-[var(--wr-text)] shadow-sm outline-none transition hover:bg-[var(--wr-hover)] disabled:opacity-60"
                  >
                    {workspaces.length === 0 ? (
                      <option value="">Belum ada workspace</option>
                    ) : (
                      workspaces.map((item) => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))
                    )}
                  </select>
                  <ChevronDown aria-hidden="true" size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
                </div>
                {workspaces.length > 0 && (
                  <button
                    type="button"
                    onClick={onRefresh}
                    disabled={isLoading || isRefreshing}
                    aria-label="Muat ulang task"
                    title="Muat ulang task"
                    className="grid size-10 place-items-center rounded-full border border-[var(--wr-rim)] bg-[var(--wr-control)] shadow-sm transition hover:bg-[var(--wr-hover)] disabled:opacity-50"
                  >
                    <RefreshCw aria-hidden="true" size={16} className={isRefreshing ? 'animate-spin' : ''} />
                  </button>
                )}
              </div>
            )}
          </div>

          {logoutError && (
            <p role="alert" className="mb-4 rounded-xl bg-[var(--wr-error)] px-4 py-3 text-[13px] text-[var(--wr-error-text)]">
              {logoutError}
            </p>
          )}
          {loadError && view !== 'workspaces' && (
            <p role="alert" className="mb-4 rounded-xl border border-[var(--wr-error-border)] bg-[var(--wr-error)] px-4 py-3 text-[13px] text-[var(--wr-error-text)]">
              {loadError}{' '}
              <button type="button" onClick={onRefresh} className="font-bold underline underline-offset-2">
                Coba lagi
              </button>
            </p>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -7 }}
              transition={{ duration: 0.25 }}
            >
              {view === 'overview' && (
                workspaces.length === 0 ? (
                  <section className={cn(panel, 'grid min-h-52 place-content-center p-7 text-center')}>
                    <h2 className="text-lg font-semibold">Belum ada workspace</h2>
                    <p className="mt-2 max-w-sm text-[13px] text-[var(--wr-muted)]">
                      Setelah kamu menjadi anggota workspace, ringkasan pekerjaan muncul di sini.
                    </p>
                  </section>
                ) : (
                  <div className="grid grid-cols-12 gap-3.5 sm:gap-4">
                    <section aria-label="Ringkasan task" className="col-span-12 grid grid-cols-2 gap-3.5 sm:gap-4 xl:grid-cols-4">
                      <StatTile label="Total task" value={hasData ? tasks.length : '—'} description="Pekerjaan tercatat" icon={ListTodo} className="wr-tile-sky" />
                      <StatTile label="Belum mulai" value={hasData ? counts.todo : '—'} description="Menunggu dikerjakan" icon={Circle} className="wr-tile-mint" />
                      <StatTile label="Dalam proses" value={hasData ? counts.in_progress : '—'} description="Sedang berjalan" icon={Clock3} className="wr-tile-lemon" />
                      <StatTile label="Selesai" value={hasData ? counts.done : '—'} description="Berhasil dirampungkan" icon={CheckCheck} className="wr-tile-coral" />
                    </section>

                    <section className="col-span-12 flex min-h-[275px] flex-col justify-between overflow-hidden rounded-[22px] bg-[var(--wr-meter)] p-6 text-white md:col-span-5 xl:col-span-4">
                      <div>
                        <p className="text-[13px] font-semibold text-white/85">Progres tim</p>
                        <p className="mt-1 text-xs text-white/65">Task selesai di {workspace?.name}</p>
                      </div>
                      <div className="flex flex-col items-center gap-3 py-4">
                        <div
                          role="progressbar"
                          aria-label="Persentase task selesai"
                          aria-valuenow={hasData ? rate : undefined}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="grid size-36 place-items-center rounded-full"
                          style={{
                            background: `conic-gradient(var(--wr-meter-fill) ${hasData ? rate : 0}%, var(--wr-meter-track) 0)`,
                          }}
                        >
                          <div className="grid size-[116px] place-items-center rounded-full bg-[var(--wr-meter)] text-center">
                            <span className="text-[32px] font-semibold leading-none tracking-[-0.04em]">
                              {hasData ? `${rate}%` : '—'}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-white/75">
                          {hasData ? `${counts.done} dari ${tasks.length} task selesai` : 'Menunggu data task'}
                        </p>
                      </div>
                      <button type="button" onClick={() => navigate('tasks')} className="inline-flex items-center gap-2 self-start text-xs font-semibold text-[#b8eee0] hover:underline focus-visible:outline-2 focus-visible:outline-white">
                        Lihat semua task <ArrowRight aria-hidden="true" size={15} />
                      </button>
                    </section>

                    <section className={cn(panel, 'col-span-12 min-w-0 overflow-hidden md:col-span-7 xl:col-span-8')}>
                      <div className="flex items-center justify-between gap-4 border-b border-[var(--wr-line)] px-5 py-4 sm:px-6">
                        <div>
                          <h2 className="text-[15px] font-semibold">Task terbaru</h2>
                          <p className="mt-0.5 text-xs text-[var(--wr-faint)]">Pekerjaan terkini di workspace ini</p>
                        </div>
                        <button type="button" onClick={() => navigate('tasks')} className="rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--wr-link)] hover:bg-[var(--wr-hover)]">
                          Lihat semua
                        </button>
                      </div>
                      {isLoading ? (
                        <div className="flex min-h-40 items-center justify-center gap-2 text-[13px] text-[var(--wr-faint)]">
                          <LoaderCircle aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" /> Memuat task…
                        </div>
                      ) : !hasData ? (
                        <p className="grid min-h-40 place-items-center text-[13px] text-[var(--wr-faint)]">
                          Task belum dapat ditampilkan.
                        </p>
                      ) : (
                        <TaskRows tasks={tasks.slice(0, 4)} emptyText="Belum ada task di workspace ini." onOpen={setSelectedTaskId} />
                      )}
                    </section>

                    <section className={cn(panel, 'col-span-12 grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6')}>
                      <div>
                        <h2 className="text-[15px] font-semibold">{workspace?.name}</h2>
                        <p className="mt-1 text-[13px] text-[var(--wr-faint)]">
                          {hasData
                            ? `${new Set(tasks.map((task) => task.project?.id).filter(Boolean)).size} proyek dengan task tercatat · ${tasks.length} task`
                            : 'Ringkasan proyek dan task di workspace aktif'}
                        </p>
                      </div>
                      <button type="button" onClick={() => navigate('workspaces')} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] hover:opacity-80">
                        Lihat workspace <ArrowRight aria-hidden="true" size={15} />
                      </button>
                    </section>
                  </div>
                )
              )}

              {view === 'tasks' && (
                <section className={cn(panel, 'overflow-hidden')}>
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--wr-line)] p-5 sm:p-6">
                    <div>
                      <h2 className="text-[16px] font-semibold">Pekerjaan tim</h2>
                      <p className="mt-1 text-xs text-[var(--wr-faint)]">
                        {workspace ? `${workspace.name} · ${hasData ? (taskScope === 'mine' ? myTaskCount : tasks.length) : '—'} task` : 'Pilih workspace untuk melihat task'}
                      </p>
                    </div>
                    <label className="relative w-full sm:w-60">
                      <span className="sr-only">Cari task</span>
                      <Search aria-hidden="true" size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-[var(--wr-faint)]" />
                      <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Cari task atau proyek"
                        className="h-10 w-full rounded-full border border-[var(--wr-line)] bg-[var(--wr-control)] ps-9 pe-3 text-[13px] text-[var(--wr-text)] placeholder:text-[var(--wr-faint)] outline-none focus:border-[var(--wr-link)]"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 px-4 pt-4 sm:px-6" role="group" aria-label="Pemilik task">
                    {([
                      { id: 'all', label: 'Semua Task', count: tasks.length },
                      { id: 'mine', label: 'Task Saya', count: myTaskCount },
                    ] as const).map((scope) => (
                      <button
                        key={scope.id}
                        type="button"
                        onClick={() => setTaskScope(scope.id)}
                        aria-pressed={taskScope === scope.id}
                        className={cn(
                          'inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors',
                          taskScope === scope.id
                            ? 'bg-[var(--wr-text)] text-[var(--wr-pill-text)]'
                            : 'bg-[var(--wr-control)] text-[var(--wr-muted)] hover:bg-[var(--wr-hover)]',
                        )}
                      >
                        {scope.label}
                        <span className="text-[11px] tabular-nums opacity-75">{hasData ? scope.count : '—'}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2 overflow-x-auto p-4 sm:px-6" role="group" aria-label="Filter status task">
                    {filters.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setFilter(item.id)}
                        aria-pressed={filter === item.id}
                        className={cn(
                          'shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors',
                          filter === item.id ? 'bg-[var(--wr-text)] text-[var(--wr-pill-text)]' : 'bg-[var(--wr-control)] text-[var(--wr-muted)] hover:bg-[var(--wr-hover)]',
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  {isLoading ? (
                    <div className="flex min-h-52 items-center justify-center gap-2 text-[13px] text-[var(--wr-faint)]">
                      <LoaderCircle aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" /> Memuat task…
                    </div>
                  ) : !hasData ? (
                    <p className="grid min-h-52 place-items-center px-5 text-center text-[13px] text-[var(--wr-faint)]">
                      {workspaces.length ? 'Task belum dapat ditampilkan.' : 'Belum ada workspace untuk menampilkan task.'}
                    </p>
                  ) : (
                    <TaskRows
                      tasks={shownTasks}
                      onOpen={setSelectedTaskId}
                      emptyText={
                        taskScope === 'mine' && myTaskCount === 0
                          ? 'Belum ada task yang ditugaskan kepadamu di workspace ini.'
                          : tasks.length === 0
                            ? 'Belum ada task di workspace ini.'
                            : 'Tidak ada task yang cocok dengan filter atau pencarian.'
                      }
                    />
                  )}
                </section>
              )}

              {view === 'workspaces' && (
                <section aria-label="Daftar workspace">
                  {workspaces.length === 0 ? (
                    <div className={cn(panel, 'grid min-h-52 place-content-center p-7 text-center')}>
                      <h2 className="text-lg font-semibold">Belum ada workspace</h2>
                      <p className="mt-2 text-[13px] text-[var(--wr-faint)]">Workspace yang kamu ikuti akan tampil di sini.</p>
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {workspaces.map((item, index) => {
                        const active = item.id === workspace?.id
                        return (
                          <article key={item.id} className={cn(panel, 'flex min-h-56 flex-col justify-between p-5 sm:p-6')}>
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <div className={cn(
                                  'grid size-11 place-items-center rounded-[14px] text-[16px] font-bold',
                                  ['wr-workspace-sky', 'wr-workspace-mint', 'wr-workspace-lemon'][index % 3],
                                )}>
                                  {item.name.charAt(0).toUpperCase()}
                                </div>
                                {active && (
                                  <span className="wr-status-done inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold">
                                    <Check aria-hidden="true" size={12} /> Aktif
                                  </span>
                                )}
                              </div>
                              <h2 className="mt-5 truncate text-[16px] font-semibold">{item.name}</h2>
                              <p className="mt-1 text-xs capitalize text-[var(--wr-faint)]">
                                {item.role === 'owner' ? 'Pemilik' : 'Anggota'} · Paket {item.plan}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={active}
                              onClick={() => {
                                onSelectWorkspace(item.id)
                                navigate('overview')
                              }}
                              className="mt-6 inline-flex h-9 items-center gap-2 self-start rounded-full px-4 text-xs font-semibold text-[var(--wr-link)] ring-1 ring-[var(--wr-line)] transition hover:bg-[var(--wr-hover)] disabled:cursor-default disabled:opacity-60"
                            >
                              {active ? 'Sedang dibuka' : 'Buka workspace'}
                              {!active && <ArrowRight aria-hidden="true" size={14} />}
                            </button>
                          </article>
                        )
                      })}
                    </div>
                  )}
                </section>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      {selectedTask && (
        <TaskDetails
          key={`${workspace?.id}-${selectedTask.id}`}
          task={selectedTask}
          currentUserId={user.id}
          onClose={() => setSelectedTaskId(null)}
          onUpdateStatus={onUpdateTaskStatus}
        />
      )}
    </div>
  )
}
