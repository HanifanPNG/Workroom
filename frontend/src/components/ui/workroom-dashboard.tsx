"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  acceptWorkspaceInvitation,
  getPendingInvitations,
  getWorkspaceTeam,
  resendVerificationEmail,
  type IncomingInvitation,
  type TeamMember,
  type WorkspaceTeam,
} from '@/api/client'
import WorkroomTeam from '@/components/ui/workroom-team'
import WorkroomTaskForm from '@/components/ui/workroom-task-form'
import {
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  Circle,
  Clock3,
  FolderKanban,
  LayoutGrid,
  ListTodo,
  LoaderCircle,
  LogOut,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Sun,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { NewTask, Project, Task, TaskDetailsInput, TaskStatus, User, Workspace } from '@/api/client'
import logo from '@/assets/logo.png'
import { cn } from '@/lib/utils'
import './workroom-dashboard.css'

type View = 'overview' | 'projects' | 'tasks' | 'workspaces' | 'settings' | 'notifications'
type TaskFilter = 'all' | 'todo' | 'in_progress' | 'done'
type TaskScope = 'all' | 'mine'

interface WorkroomDashboardProps {
  user: User
  workspaces: Workspace[]
  workspace: Workspace | undefined
  tasks: Task[]
  projects: Project[]
  hasData: boolean
  hasProjects: boolean
  isLoading: boolean
  isRefreshing: boolean
  loadError: string
  projectError: string
  logoutError: string
  onSelectWorkspace: (id: number) => void
  onRefresh: () => void
  onUpdateTaskStatus: (taskId: number, status: TaskStatus) => Promise<void>
  onUpdateTaskAssignee: (taskId: number, assigneeId: number) => Promise<void>
  onUpdateTaskDetails: (taskId: number, details: TaskDetailsInput) => Promise<void>
  onCreateProject: (name: string, description: string) => Promise<void>
  onCreateTask: (projectId: number, task: NewTask) => Promise<void>
  onLogout: () => void
  onRefreshUser: () => Promise<User>
}

const topPages: { id: View; label: string }[] = [
  { id: 'overview', label: 'Dashboard' },
  { id: 'projects', label: 'Project' },
  { id: 'tasks', label: 'Task' },
]

const dockPages: { id: View; label: string; icon: LucideIcon }[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutGrid },
  { id: 'workspaces', label: 'Workspaces', icon: UsersRound },
  { id: 'settings', label: 'Settings', icon: Settings2 },
]

const titles: Record<View, string> = {
  overview: 'Dashboard',
  projects: 'Project',
  tasks: 'Task',
  workspaces: 'Workspaces',
  settings: 'Settings',
  notifications: 'Notifikasi',
}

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

function TaskDetails({ task, currentUserId, workspaceId, canAssign, canEdit, onClose, onUpdateStatus, onUpdateAssignee, onUpdateDetails }: {
  task: Task
  currentUserId: number
  workspaceId: number
  canAssign: boolean
  canEdit: boolean
  onClose: () => void
  onUpdateStatus: (taskId: number, status: TaskStatus) => Promise<void>
  onUpdateAssignee: (taskId: number, assigneeId: number) => Promise<void>
  onUpdateDetails: (taskId: number, details: TaskDetailsInput) => Promise<void>
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [members, setMembers] = useState<TeamMember[]>([])
  const [membersLoading, setMembersLoading] = useState(canAssign)
  const [membersError, setMembersError] = useState('')
  const [membersReload, setMembersReload] = useState(0)
  const [selectedAssigneeId, setSelectedAssigneeId] = useState(task.assignee?.id ?? 0)
  const [isAssigning, setIsAssigning] = useState(false)
  const [assignError, setAssignError] = useState('')
  const [assignMessage, setAssignMessage] = useState('')
  const [editingDetails, setEditingDetails] = useState(false)
  const [draftTitle, setDraftTitle] = useState(task.title)
  const [draftDescription, setDraftDescription] = useState(task.description ?? '')
  const [draftDueDate, setDraftDueDate] = useState(task.due_date?.slice(0, 10) ?? '')
  const [detailsSaving, setDetailsSaving] = useState(false)
  const [detailsError, setDetailsError] = useState('')
  const [detailsMessage, setDetailsMessage] = useState('')
  const canUpdateStatus = task.assignee?.id === currentUserId

  const changeStatus = async (status: TaskStatus) => {
    if (!canUpdateStatus || isSaving || isAssigning || detailsSaving || status === task.status) return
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

  const changeAssignee = async () => {
    if (!canAssign || !selectedAssigneeId || isAssigning || isSaving || detailsSaving || selectedAssigneeId === task.assignee?.id) return
    setIsAssigning(true)
    setAssignError('')
    setAssignMessage('')
    try {
      await onUpdateAssignee(task.id, selectedAssigneeId)
      setAssignMessage('Penanggung jawab berhasil diperbarui.')
    } catch (error) {
      setAssignError(error instanceof Error ? error.message : 'Penanggung jawab belum berhasil disimpan.')
    } finally {
      setIsAssigning(false)
    }
  }

  const cancelEditing = () => {
    setEditingDetails(false)
    setDraftTitle(task.title)
    setDraftDescription(task.description ?? '')
    setDraftDueDate(task.due_date?.slice(0, 10) ?? '')
    setDetailsError('')
  }

  const saveDetails = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canEdit || detailsSaving || isSaving || isAssigning) return
    if (!draftTitle.trim()) {
      setDetailsError('Isi judul task terlebih dahulu.')
      return
    }

    setDetailsSaving(true)
    setDetailsError('')
    setDetailsMessage('')
    try {
      await onUpdateDetails(task.id, {
        title: draftTitle.trim(),
        description: draftDescription.trim() || null,
        due_date: draftDueDate || null,
      })
      setEditingDetails(false)
      setDetailsMessage('Detail task berhasil diperbarui.')
    } catch (error) {
      setDetailsError(error instanceof Error ? error.message : 'Detail task belum berhasil disimpan.')
    } finally {
      setDetailsSaving(false)
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  useEffect(() => {
    if (!canAssign) return
    let active = true
    getWorkspaceTeam(workspaceId)
      .then((response) => {
        if (!active) return
        setMembers(response.data.members)
        setMembersError('')
      })
      .catch((reason: unknown) => {
        if (active) setMembersError(reason instanceof Error ? reason.message : 'Anggota tim belum dapat dimuat.')
      })
      .finally(() => { if (active) setMembersLoading(false) })

    return () => { active = false }
  }, [canAssign, workspaceId, membersReload])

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
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              if (editingDetails) cancelEditing()
              else { setEditingDetails(true); setDetailsMessage('') }
            }}
            disabled={detailsSaving || isSaving || isAssigning}
            aria-expanded={editingDetails}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--wr-control)] px-3 text-xs font-semibold hover:bg-[var(--wr-hover)] disabled:opacity-60"
          >
            <Pencil aria-hidden="true" size={14} /> {editingDetails ? 'Batal' : 'Edit'}
          </button>
        )}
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
                    disabled={isSaving || isAssigning || detailsSaving}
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
                  : canAssign
                    ? 'Task ini belum punya penanggung jawab. Pilih PJ di bawah agar statusnya dapat diubah.'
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
        {detailsMessage && <p role="status" className="text-xs text-[var(--wr-link)]">{detailsMessage}</p>}
        {canEdit && editingDetails && (
          <form onSubmit={saveDetails} aria-label="Edit detail task" className="grid gap-4 border-t border-[var(--wr-line)] pt-5">
            <label className="grid gap-1.5 text-xs font-semibold">
              Judul task
              <input
                type="text"
                value={draftTitle}
                onChange={(event) => setDraftTitle(event.target.value)}
                maxLength={160}
                required
                className="h-10 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 text-sm font-medium text-[var(--wr-text)]"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-semibold">
              Deskripsi <span className="font-normal text-[var(--wr-faint)]">(opsional)</span>
              <textarea
                value={draftDescription}
                onChange={(event) => setDraftDescription(event.target.value)}
                maxLength={5000}
                rows={3}
                className="resize-y rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 py-2.5 text-sm font-medium text-[var(--wr-text)]"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-semibold">
              Tenggat <span className="font-normal text-[var(--wr-faint)]">(opsional)</span>
              <input
                type="date"
                value={draftDueDate}
                onChange={(event) => setDraftDueDate(event.target.value)}
                className="h-10 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 text-sm font-medium text-[var(--wr-text)]"
              />
            </label>
            {detailsError && <p role="alert" className="text-xs text-[var(--wr-error-text)]">{detailsError}</p>}
            <button
              type="submit"
              disabled={detailsSaving || isSaving || isAssigning}
              className="h-10 justify-self-start rounded-full bg-[var(--wr-text)] px-4 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-60"
            >
              {detailsSaving ? 'Menyimpan…' : 'Simpan perubahan'}
            </button>
          </form>
        )}
        {canAssign && (
          <section aria-label="Tetapkan penanggung jawab" className="border-t border-[var(--wr-line)] pt-5">
            <h3 className="text-xs font-semibold text-[var(--wr-muted)]">Tetapkan penanggung jawab</h3>
            <p className="mt-1 text-xs text-[var(--wr-faint)]">Hanya anggota workspace yang sudah bergabung dapat dipilih.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <label htmlFor="wr-assignee-select" className="sr-only">Pilih penanggung jawab task</label>
              <select
                id="wr-assignee-select"
                value={selectedAssigneeId}
                onChange={(event) => { setSelectedAssigneeId(Number(event.target.value)); setAssignError(''); setAssignMessage('') }}
                disabled={membersLoading || !!membersError || isAssigning}
                className="h-10 min-w-0 flex-1 basis-44 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 text-xs text-[var(--wr-text)] disabled:opacity-60"
              >
                <option value={0}>Pilih anggota</option>
                {members.map((member) => <option key={member.id} value={member.id}>{member.name} ({member.email})</option>)}
              </select>
              <button
                type="button"
                onClick={changeAssignee}
                disabled={membersLoading || !!membersError || isAssigning || isSaving || detailsSaving || !selectedAssigneeId || selectedAssigneeId === task.assignee?.id}
                className="h-10 rounded-full bg-[var(--wr-text)] px-4 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-50"
              >
                {isAssigning ? 'Menyimpan…' : 'Simpan PJ'}
              </button>
            </div>
            {membersLoading && <p className="mt-2 text-xs text-[var(--wr-faint)]">Memuat anggota tim…</p>}
            {membersError && (
              <p role="alert" className="mt-2 text-xs text-[var(--wr-error-text)]">
                {membersError}{' '}
                <button type="button" onClick={() => { setMembersLoading(true); setMembersReload((value) => value + 1) }} className="font-semibold underline">Coba lagi</button>
              </p>
            )}
            {assignError && <p role="alert" className="mt-2 text-xs text-[var(--wr-error-text)]">{assignError}</p>}
            {assignMessage && <p role="status" className="mt-2 text-xs text-[var(--wr-link)]">{assignMessage}</p>}
          </section>
        )}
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
  projects,
  hasData,
  hasProjects,
  isLoading,
  isRefreshing,
  loadError,
  projectError,
  logoutError,
  onSelectWorkspace,
  onRefresh,
  onUpdateTaskStatus,
  onUpdateTaskAssignee,
  onUpdateTaskDetails,
  onCreateProject,
  onCreateTask,
  onLogout,
  onRefreshUser,
}: WorkroomDashboardProps) {
  const [view, setView] = useState<View>('overview')
  const [settingsTab, setSettingsTab] = useState<'profile' | 'team'>('profile')
  const [invitations, setInvitations] = useState<IncomingInvitation[]>([])
  const [invitationReload, setInvitationReload] = useState(0)
  const [invitationsLoading, setInvitationsLoading] = useState(true)
  const [invitationError, setInvitationError] = useState('')
  const [invitationMessage, setInvitationMessage] = useState('')
  const [acceptingId, setAcceptingId] = useState<number | null>(null)
  const [verificationSending, setVerificationSending] = useState(false)
  const [verificationMessage, setVerificationMessage] = useState('')
  const [verificationError, setVerificationError] = useState('')
  const [filter, setFilter] = useState<TaskFilter>('all')
  const [taskScope, setTaskScope] = useState<TaskScope>('all')
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null)
  const [showProjectForm, setShowProjectForm] = useState(false)
  const [projectName, setProjectName] = useState('')
  const [projectDescription, setProjectDescription] = useState('')
  const [projectSaving, setProjectSaving] = useState(false)
  const [projectFormError, setProjectFormError] = useState('')
  const [projectMessage, setProjectMessage] = useState('')
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [taskMessage, setTaskMessage] = useState('')
  const [query, setQuery] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('workroom-dashboard-theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  const rootRef = useRef<HTMLDivElement>(null)
  const teamCache = useMemo(() => new Map<number, WorkspaceTeam>(), [])
  const transitioning = useRef(false)
  const reduceMotion = useReducedMotion()
  const notificationsOpen = view === 'notifications'
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(interval)
  }, [])
  useEffect(() => {
    let active = true
    getPendingInvitations()
      .then((response) => {
        if (active) {
          setInvitations(response.data)
          setInvitationError('')
        }
      })
      .catch((reason: unknown) => {
        if (active) setInvitationError(reason instanceof Error ? reason.message : 'Undangan belum dapat dimuat.')
      })
      .finally(() => { if (active) setInvitationsLoading(false) })
    return () => { active = false }
  }, [notificationsOpen, invitationReload, user.email_verified])

  const acceptInvitation = async (id: number) => {
    if (acceptingId !== null) return
    setAcceptingId(id)
    setInvitationError('')
    setInvitationMessage('')
    try {
      await acceptWorkspaceInvitation(id)
      setInvitations((current) => current.filter((invitation) => invitation.id !== id))
      setInvitationMessage('Undangan diterima. Workspace baru sudah tersedia di menu Workspaces.')
      try {
        await onRefreshUser()
      } catch {
        setInvitationMessage('Undangan diterima, tetapi daftar workspace belum diperbarui. Muat ulang halaman.')
      }
    } catch (reason) {
      setInvitationError(reason instanceof Error ? reason.message : 'Undangan belum berhasil diterima.')
    } finally {
      setAcceptingId(null)
    }
  }
  const resendVerification = async () => {
    if (verificationSending) return
    setVerificationSending(true)
    setVerificationError('')
    try {
      const response = await resendVerificationEmail()
      setVerificationMessage(response.message)
    } catch (reason) {
      setVerificationError(reason instanceof Error ? reason.message : 'Email verifikasi belum berhasil dikirim.')
    } finally {
      setVerificationSending(false)
    }
  }
  const firstName = user.name.trim().split(/\s+/)[0] || user.name
  const counts = {
    todo: tasks.filter((task) => task.status === 'todo').length,
    in_progress: tasks.filter((task) => task.status === 'in_progress').length,
    done: tasks.filter((task) => task.status === 'done').length,
  }
  const rate = tasks.length ? Math.round((counts.done / tasks.length) * 100) : 0
  const reminders = tasks
    .filter((task) => task.assignee?.id === user.id && task.status !== 'done' && task.due_date)
    .filter((task) => {
      const due = new Date(task.due_date ?? '').getTime()
      return Number.isFinite(due) && due <= now + 7 * 24 * 60 * 60 * 1000
    })
    .sort((a, b) => new Date(a.due_date ?? '').getTime() - new Date(b.due_date ?? '').getTime())
  const matchingTasks = tasks.filter((task) =>
    (selectedProjectId === null || task.project?.id === selectedProjectId) &&
    (filter === 'all' || task.status === filter) &&
    `${task.title} ${task.project?.name ?? ''} ${task.assignee?.name ?? ''}`
      .toLocaleLowerCase('id-ID')
      .includes(query.trim().toLocaleLowerCase('id-ID')),
  )
  const matchingMyTasks = matchingTasks.filter((task) => task.assignee?.id === user.id)
  const shownTasks = taskScope === 'mine' ? matchingMyTasks : matchingTasks
  const selectedTask = hasData ? tasks.find((task) => task.id === selectedTaskId) : undefined
  const title = titles[view]

  const submitProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (projectSaving) return
    if (!projectName.trim()) {
      setProjectFormError('Isi nama project terlebih dahulu.')
      return
    }
    setProjectSaving(true)
    setProjectFormError('')
    try {
      await onCreateProject(projectName.trim(), projectDescription.trim())
      setProjectName('')
      setProjectDescription('')
      setShowProjectForm(false)
      setProjectMessage('Project berhasil dibuat.')
    } catch (error) {
      setProjectFormError(error instanceof Error ? error.message : 'Project belum berhasil dibuat.')
    } finally {
      setProjectSaving(false)
    }
  }

  const submitTask = async (projectId: number, task: NewTask) => {
    await onCreateTask(projectId, task)
    setShowTaskForm(false)
    setTaskMessage('Task berhasil dibuat.')
  }

  const navigate = (next: View, projectId: number | null = null) => {
    if (projectId !== null) {
      setTaskScope('all')
      setFilter('all')
      setQuery('')
    }
    if (next === 'notifications' && view !== 'notifications') {
      setInvitationsLoading(true)
    }
    setSelectedProjectId(next === 'tasks' ? projectId : null)
    setView(next)
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' })
  }

  const selectWorkspace = (id: number) => {
    if (id === workspace?.id) return
    setSelectedProjectId(null)
    setShowProjectForm(false)
    setProjectName('')
    setProjectDescription('')
    setProjectFormError('')
    setProjectMessage('')
    setShowTaskForm(false)
    setTaskMessage('')
    onSelectWorkspace(id)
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
        {/* Workspace utilities live in the dock; content tabs live in the header. */}
        <nav
          aria-label="Navigasi workspace"
          className="fixed inset-x-4 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 mx-auto flex w-max max-w-[calc(100vw-32px)] items-center gap-1 rounded-full bg-[var(--wr-dock)] p-1.5 text-[var(--wr-dock-text)] shadow-[0_22px_38px_-18px_rgba(14,33,42,0.55)] lg:inset-x-auto lg:top-1/2 lg:bottom-auto lg:left-5 lg:-translate-y-1/2 lg:flex-col lg:p-2"
        >
          {dockPages.map((page) => (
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
            onClick={() => navigate('notifications')}
            aria-label={invitations.length ? `Notifikasi, ${invitations.length} undangan workspace` : 'Notifikasi'}
            aria-current={view === 'notifications' ? 'page' : undefined}
            title="Notifikasi"
            className={cn(
              'relative flex size-11 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
              view === 'notifications' ? 'bg-white/20 text-[var(--wr-dock-text)]' : 'text-[var(--wr-dock-muted)] hover:bg-white/10 hover:text-[var(--wr-dock-text)]',
            )}
          >
            <Bell aria-hidden="true" size={19} strokeWidth={1.8} />
            {(reminders.length > 0 || invitations.length > 0) && <span aria-hidden="true" className="absolute right-2 top-2 size-1.5 rounded-full bg-[#a7e1ca]" />}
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

          <nav aria-label="Halaman utama" className="order-3 flex w-full justify-center lg:order-none lg:w-auto lg:flex-1">
            <div className="flex max-w-full overflow-x-auto rounded-full border border-[var(--wr-rim)] bg-[var(--wr-control)] p-1 shadow-[0_12px_30px_-22px_rgba(25,57,79,0.4)] backdrop-blur-xl">
              {topPages.map((page) => (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => navigate(page.id)}
                  aria-current={view === page.id ? 'page' : undefined}
                  className={cn(
                    'shrink-0 rounded-full px-4 py-2.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wr-text)] md:px-5',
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
              <p className="text-xs font-medium text-[var(--wr-muted)]">Workroom / {title}</p>
              <h1 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.04em] sm:text-[36px]">
                {view === 'overview' ? `Halo, ${firstName}.` : title}
              </h1>
              <p className="mt-1.5 text-[13px] text-[var(--wr-muted)]">
                {({
                  overview: 'Semua yang timmu kerjakan, dalam satu pandangan.',
                   projects: 'Pantau semua proyek di workspace aktif.',
                  tasks: 'Cari dan pantau pekerjaan di workspace aktif.',
                  workspaces: 'Pilih ruang kerja untuk melihat pekerjaan tim.',
                   settings: 'Lihat profil dan kelola tim workspace.',
                   notifications: 'Undangan workspace dan pengingat tenggat task.',
                } satisfies Record<View, string>)[view]}
              </p>
            </div>
            {view !== 'workspaces' && view !== 'settings' && (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <label htmlFor="dashboard-workspace" className="sr-only">Pilih workspace</label>
                <div className="relative">
                  <select
                    id="dashboard-workspace"
                    value={workspace?.id ?? ''}
                     onChange={(event) => selectWorkspace(Number(event.target.value))}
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

          {!user.email_verified && (
            <section className={cn(panel, 'mb-4 flex flex-wrap items-center justify-between gap-4 p-5')} aria-label="Verifikasi email">
              <div>
                <h2 className="text-sm font-semibold">Verifikasi alamat emailmu</h2>
                <p className="mt-1 text-xs leading-5 text-[var(--wr-muted)]">
                  Kami mengirim tautan ke {user.email}. Verifikasi email sebelum menerima undangan workspace.
                  {import.meta.env.DEV && ' Jika pengiriman masih memakai mode log, tautannya tersedia di log backend.'}
                </p>
                {verificationMessage && <p role="status" className="mt-2 text-xs text-[var(--wr-link)]">{verificationMessage}</p>}
                {verificationError && <p role="alert" className="mt-2 text-xs text-[var(--wr-error-text)]">{verificationError}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={resendVerification} disabled={verificationSending} className="h-9 rounded-full bg-[var(--wr-text)] px-4 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-60">
                  {verificationSending ? 'Mengirim…' : 'Kirim ulang email'}
                </button>
                <button type="button" onClick={() => onRefreshUser().catch(() => setVerificationError('Status email belum dapat diperbarui. Coba lagi.'))} className="h-9 rounded-full border border-[var(--wr-rim)] px-4 text-xs font-semibold">
                  Sudah verifikasi? Perbarui
                </button>
              </div>
            </section>
          )}
          {logoutError && (
            <p role="alert" className="mb-4 rounded-xl bg-[var(--wr-error)] px-4 py-3 text-[13px] text-[var(--wr-error-text)]">
              {logoutError}
            </p>
          )}
           {loadError && (view === 'overview' || view === 'tasks' || view === 'notifications') && (
            <p role="alert" className="mb-4 rounded-xl border border-[var(--wr-error-border)] bg-[var(--wr-error)] px-4 py-3 text-[13px] text-[var(--wr-error-text)]">
              {loadError}{' '}
              <button type="button" onClick={onRefresh} className="font-bold underline underline-offset-2">
                Coba lagi
              </button>
            </p>
          )}
           {projectError && view === 'projects' && (
             <p role="alert" className="mb-4 rounded-xl border border-[var(--wr-error-border)] bg-[var(--wr-error)] px-4 py-3 text-[13px] text-[var(--wr-error-text)]">
               {projectError}{' '}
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
                       <StatTile label="Total task" value={hasData ? tasks.length : '—'} description={`Semua task di ${workspace?.name ?? 'workspace aktif'}`} icon={ListTodo} className="wr-tile-sky" />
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
                          {hasProjects && hasData
                            ? `${projects.length} proyek · ${tasks.length} task`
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

              {view === 'projects' && (
                <section aria-label="Daftar project">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold">Project workspace</h2>
                      <p className="mt-1 text-xs text-[var(--wr-faint)]">Ruang untuk mengelompokkan pekerjaan tim.</p>
                    </div>
                    {workspace?.role === 'owner' && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowProjectForm((current) => !current)
                          setProjectFormError('')
                          setProjectMessage('')
                        }}
                        disabled={projectSaving}
                        aria-expanded={showProjectForm}
                        aria-controls="wr-project-form"
                        className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] transition hover:opacity-80"
                      >
                        <Plus aria-hidden="true" size={16} /> {showProjectForm ? 'Tutup form' : 'Buat project'}
                      </button>
                    )}
                  </div>
                  {projectMessage && <p role="status" className="mb-4 text-sm text-[var(--wr-link)]">{projectMessage}</p>}
                  {workspace?.role === 'owner' && showProjectForm && (
                    <form id="wr-project-form" onSubmit={submitProject} className={cn(panel, 'mb-4 grid gap-4 p-5 sm:p-6')}>
                      <div>
                        <h3 className="text-base font-semibold">Project baru</h3>
                        <p className="mt-1 text-xs text-[var(--wr-faint)]">Buat project terlebih dahulu; task dapat ditambahkan nanti.</p>
                      </div>
                      <label className="grid gap-1.5 text-xs font-semibold">
                        Nama project
                        <input
                          type="text"
                          value={projectName}
                          onChange={(event) => setProjectName(event.target.value)}
                          required
                          maxLength={100}
                          placeholder="Contoh: Website Baru"
                          className="h-11 w-full rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-4 text-sm font-medium text-[var(--wr-text)] placeholder:text-[var(--wr-faint)]"
                        />
                      </label>
                      <label className="grid gap-1.5 text-xs font-semibold">
                        Deskripsi <span className="font-normal text-[var(--wr-faint)]">(opsional)</span>
                        <textarea
                          value={projectDescription}
                          onChange={(event) => setProjectDescription(event.target.value)}
                          maxLength={2000}
                          rows={3}
                          placeholder="Apa yang akan dikerjakan tim?"
                          className="w-full resize-y rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-4 py-3 text-sm font-medium text-[var(--wr-text)] placeholder:text-[var(--wr-faint)]"
                        />
                      </label>
                      {projectFormError && <p role="alert" className="text-xs text-[var(--wr-error-text)]">{projectFormError}</p>}
                      <button type="submit" disabled={projectSaving} className="inline-flex h-10 items-center gap-2 justify-self-start rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-60">
                        <Plus aria-hidden="true" size={16} /> {projectSaving ? 'Menyimpan…' : 'Simpan project'}
                      </button>
                    </form>
                  )}
                  {workspace && !hasProjects && !projectError ? (
                    <div className={cn(panel, 'flex min-h-52 items-center justify-center gap-2 text-sm text-[var(--wr-faint)]')}>
                      <LoaderCircle aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" /> Memuat project…
                    </div>
                  ) : !hasProjects ? (
                    <p className={cn(panel, 'grid min-h-52 place-items-center px-5 text-center text-sm text-[var(--wr-faint)]')}>
                      {workspace ? 'Project belum dapat ditampilkan.' : 'Belum ada workspace untuk menampilkan project.'}
                    </p>
                  ) : projects.length === 0 ? (
                    <div className={cn(panel, 'grid min-h-52 place-content-center gap-2 p-7 text-center')}>
                      <FolderKanban aria-hidden="true" className="mx-auto text-[var(--wr-faint)]" size={28} />
                      <h2 className="font-semibold">Belum ada project</h2>
                      <p className="text-xs text-[var(--wr-faint)]">Project yang dibuat di workspace ini akan muncul di sini.</p>
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {projects.map((project, index) => {
                        const projectTasks = hasData ? tasks.filter((task) => task.project?.id === project.id) : []
                        const completed = projectTasks.filter((task) => task.status === 'done').length
                        const progress = projectTasks.length ? Math.round(completed / projectTasks.length * 100) : 0
                        return (
                          <article key={project.id} className={cn(panel, 'min-w-0 overflow-hidden')}>
                            <button
                              type="button"
                              onClick={() => navigate('tasks', project.id)}
                              aria-label={`Lihat task project ${project.name}`}
                              className="flex h-full min-h-56 w-full flex-col p-5 text-left transition-colors hover:bg-[var(--wr-hover)] sm:p-6"
                            >
                              <span className={cn(
                                'grid size-11 place-items-center rounded-[14px]',
                                ['wr-workspace-sky', 'wr-workspace-mint', 'wr-workspace-lemon'][index % 3],
                              )}>
                                <FolderKanban aria-hidden="true" size={20} />
                              </span>
                              <span className="mt-5 block w-full truncate text-base font-semibold">{project.name}</span>
                              {project.description && (
                                <span className="mt-1 line-clamp-2 text-xs text-[var(--wr-faint)]">{project.description}</span>
                              )}
                              <span className="mt-2 text-xs text-[var(--wr-faint)]">
                                {hasData
                                  ? `${projectTasks.length} task · ${completed} selesai`
                                  : loadError ? 'Ringkasan task tidak tersedia' : 'Memuat ringkasan task…'}
                              </span>
                              <span className="mt-auto flex w-full items-center gap-3 pt-6 text-xs font-semibold">
                                <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--wr-line)]">
                                  <span className="block h-full rounded-full bg-[var(--wr-link)]" style={{ width: `${progress}%` }} />
                                </span>
                                <span className="tabular-nums">{hasData ? `${progress}%` : '—'}</span>
                                <ArrowRight aria-hidden="true" size={15} className="text-[var(--wr-link)]" />
                              </span>
                            </button>
                          </article>
                        )
                      })}
                    </div>
                  )}
                </section>
              )}

              {view === 'tasks' && (
                <section className={cn(panel, 'overflow-hidden')}>
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--wr-line)] p-5 sm:p-6">
                    <div>
                      <h2 className="text-[16px] font-semibold">Pekerjaan tim</h2>
                      <p className="mt-1 text-xs text-[var(--wr-faint)]">
                         {workspace ? `${workspace.name} · ${hasData ? shownTasks.length : '—'} task ditampilkan` : 'Pilih workspace untuk melihat task'}
                      </p>
                    </div>
                    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                      {workspace && hasProjects && projects.length > 0 && (
                        <button
                          type="button"
                          onClick={() => { setShowTaskForm(true); setTaskMessage('') }}
                          aria-haspopup="dialog"
                          aria-expanded={showTaskForm}
                          aria-controls="wr-task-form"
                          className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--wr-text)] px-4 text-xs font-semibold text-[var(--wr-pill-text)] hover:opacity-80"
                        >
                          <Plus aria-hidden="true" size={16} /> Buat task
                        </button>
                      )}
                      <label className="relative min-w-0 flex-1 sm:w-60 sm:flex-none">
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
                  </div>
                  {projectError && (
                    <p role="alert" className="border-b border-[var(--wr-line)] px-5 py-3 text-xs text-[var(--wr-error-text)] sm:px-6">
                      Project belum dapat dimuat: {projectError}{' '}
                      <button type="button" onClick={onRefresh} className="font-semibold underline underline-offset-2">Coba lagi</button>
                    </p>
                  )}
                  {taskMessage && <p role="status" className="border-b border-[var(--wr-line)] px-5 py-3 text-sm text-[var(--wr-link)] sm:px-6">{taskMessage}</p>}
                  {showTaskForm && workspace && hasProjects && projects.length > 0 && (
                    <WorkroomTaskForm
                      key={`${workspace.id}-${selectedProjectId ?? 'all'}`}
                      workspaceId={workspace.id}
                      projects={projects}
                      selectedProjectId={selectedProjectId}
                      onCreate={submitTask}
                      onCancel={() => setShowTaskForm(false)}
                    />
                  )}
                  {hasProjects && projects.length === 0 && (
                    <p className="border-b border-[var(--wr-line)] px-5 py-3 text-xs text-[var(--wr-faint)] sm:px-6">
                      Belum ada project untuk task. {workspace?.role === 'owner' ? 'Buat project terlebih dahulu di halaman Project.' : 'Minta owner workspace membuat project terlebih dahulu.'}
                    </p>
                  )}
                  {selectedProjectId !== null && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--wr-line)] px-5 py-3 text-xs text-[var(--wr-muted)] sm:px-6">
                      <span>Project: <strong className="text-[var(--wr-text)]">{projects.find((project) => project.id === selectedProjectId)?.name ?? 'Dipilih'}</strong></span>
                      <button type="button" onClick={() => setSelectedProjectId(null)} className="font-semibold text-[var(--wr-link)] hover:underline">Lihat semua task</button>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 px-4 pt-4 sm:px-6" role="group" aria-label="Pemilik task">
                    {([
                       { id: 'all', label: 'Semua Task', count: matchingTasks.length },
                       { id: 'mine', label: 'Task Saya', count: matchingMyTasks.length },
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
                         tasks.length === 0
                           ? 'Belum ada task di workspace ini.'
                           : taskScope === 'mine'
                             ? 'Tidak ada task yang ditugaskan kepadamu sesuai filter saat ini.'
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
                                 selectWorkspace(item.id)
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

              {view === 'settings' && (
                <div className="grid gap-4">
                  <nav aria-label="Bagian settings">
                    <div className="inline-flex rounded-full border border-[var(--wr-rim)] bg-[var(--wr-control)] p-1">
                      {([
                        { id: 'profile', label: 'Profile' },
                        { id: 'team', label: 'Team' },
                      ] as const).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setSettingsTab(tab.id)}
                          aria-current={settingsTab === tab.id ? 'page' : undefined}
                          className={cn(
                            'rounded-full px-5 py-2.5 text-xs font-semibold transition-colors',
                            settingsTab === tab.id
                              ? 'bg-[var(--wr-text)] text-[var(--wr-pill-text)]'
                              : 'text-[var(--wr-muted)] hover:bg-[var(--wr-hover)]',
                          )}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </nav>
                  {settingsTab === 'profile' ? (
                    <section className={cn(panel, 'max-w-2xl p-5 sm:p-6')} aria-label="Profile">
                      <h2 className="text-base font-semibold">Profile</h2>
                      <p className="mt-1 text-xs text-[var(--wr-faint)]">Informasi akun dan peran di workspace aktif.</p>
                      <dl className="mt-6 grid gap-5 text-sm sm:grid-cols-2">
                        <div><dt className="text-xs text-[var(--wr-faint)]">Nama</dt><dd className="mt-1 font-semibold">{user.name}</dd></div>
                        <div><dt className="text-xs text-[var(--wr-faint)]">Email</dt><dd className="mt-1 break-all font-semibold">{user.email}</dd></div>
                        <div><dt className="text-xs text-[var(--wr-faint)]">Role</dt><dd className="mt-1 font-semibold">{workspace?.role === 'owner' ? 'Owner' : workspace ? 'Member' : 'Belum ada'}</dd></div>
                        <div><dt className="text-xs text-[var(--wr-faint)]">Workspace aktif</dt><dd className="mt-1 font-semibold">{workspace?.name ?? 'Belum ada workspace'}</dd></div>
                      </dl>
                      <button
                        type="button"
                        onClick={onLogout}
                        className="mt-8 inline-flex h-10 items-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] transition hover:opacity-80"
                      >
                        <LogOut aria-hidden="true" size={16} /> Keluar
                      </button>
                    </section>
                  ) : (
                    <WorkroomTeam key={workspace?.id ?? 'none'} workspace={workspace} workspaces={workspaces} teamCache={teamCache} onSelectWorkspace={selectWorkspace} />
                  )}
                </div>
              )}

              {view === 'notifications' && (
                <div className="grid gap-4">
                  <section className={cn(panel, 'p-5 sm:p-6')} aria-label="Undangan workspace">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-semibold">Undangan workspace</h2>
                        <p className="mt-1 text-xs text-[var(--wr-faint)]">Terima undangan untuk bergabung dan bekerja bersama tim.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => { setInvitationsLoading(true); setInvitationReload((value) => value + 1) }}
                        disabled={invitationsLoading}
                        aria-label="Muat ulang undangan"
                        className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--wr-control)] hover:bg-[var(--wr-hover)] disabled:opacity-50"
                      >
                        <RefreshCw aria-hidden="true" size={16} />
                      </button>
                    </div>
                    {!user.email_verified && <p className="mt-4 text-xs text-[var(--wr-muted)]">Verifikasi email terlebih dahulu untuk menerima undangan.</p>}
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
                              <span className="mt-1 block text-xs text-[var(--wr-faint)]">
                                Berlaku sampai {formatTaskDate(invitation.expires_at)}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => acceptInvitation(invitation.id)}
                              disabled={acceptingId !== null || !user.email_verified}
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
                  <section className={cn(panel, 'overflow-hidden')} aria-label="Pengingat tenggat">
                  <div className="border-b border-[var(--wr-line)] px-5 py-4 sm:px-6">
                    <h2 className="text-base font-semibold">Pengingat tenggat</h2>
                    <p className="mt-1 text-xs text-[var(--wr-faint)]">
                      Task milikmu yang belum selesai dan jatuh tempo dalam 7 hari atau sudah lewat.
                    </p>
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
                          <button
                            type="button"
                            onClick={() => setSelectedTaskId(task.id)}
                            className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[var(--wr-hover)] sm:px-6"
                          >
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
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      {selectedTask && workspace && (
        <TaskDetails
          key={`${workspace?.id}-${selectedTask.id}`}
          task={selectedTask}
          currentUserId={user.id}
          workspaceId={workspace.id}
          canAssign={workspace.role === 'owner'}
          canEdit={workspace.role === 'owner' || selectedTask.creator?.id === user.id}
          onClose={() => setSelectedTaskId(null)}
          onUpdateStatus={onUpdateTaskStatus}
          onUpdateAssignee={onUpdateTaskAssignee}
          onUpdateDetails={onUpdateTaskDetails}
        />
      )}
    </div>
  )
}
