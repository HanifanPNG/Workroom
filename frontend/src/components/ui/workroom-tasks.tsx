import { useState } from 'react'
import { LayoutList, LoaderCircle, Plus, Search, Columns3 } from 'lucide-react'
import type { NewTask, Project, Task, TaskStatus, Workspace } from '@/api/client'
import { cn } from '@/lib/utils'
import WorkroomTaskForm from './workroom-task-form'
import { TaskRows } from './workroom-task-display'
import { filters, type TaskFilter } from './workroom-task-utils'

export type TaskScope = 'all' | 'mine'
type TaskView = 'list' | 'board'
const columns: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'Belum mulai' },
  { status: 'in_progress', label: 'Dalam proses' },
  { status: 'done', label: 'Selesai' },
]

interface WorkroomTasksProps {
  workspace?: Workspace
  workspaces: Workspace[]
  projects: Project[]
  tasks: Task[]
  shownTasks: Task[]
  matchingCount: number
  matchingMyCount: number
  hasData: boolean
  hasProjects: boolean
  isLoading: boolean
  projectError: string
  taskMessage: string
  showTaskForm: boolean
  selectedProjectId: number | null
  taskScope: TaskScope
  filter: TaskFilter
  query: string
  userId: number
  onUpdateStatus: (taskId: number, status: TaskStatus) => Promise<void>
  onRefresh: () => void
  onOpenTaskForm: () => void
  onCancelTaskForm: () => void
  onCreateTask: (projectId: number, task: NewTask) => Promise<void>
  onClearProject: () => void
  onScopeChange: (scope: TaskScope) => void
  onFilterChange: (filter: TaskFilter) => void
  onQueryChange: (query: string) => void
  onOpenTask: (id: number) => void
}

function FilterButton({ active, onClick, children, className }: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full px-4 py-2 text-xs font-semibold transition-colors',
        active ? 'bg-[var(--wr-text)] text-[var(--wr-pill-text)]' : 'bg-[var(--wr-control)] text-[var(--wr-muted)] hover:bg-[var(--wr-hover)]',
        className,
      )}
    >
      {children}
    </button>
  )
}

export default function WorkroomTasks({
  workspace, workspaces, projects, tasks, shownTasks, matchingCount, matchingMyCount,
  hasData, hasProjects, isLoading, projectError, taskMessage, showTaskForm,
  selectedProjectId, taskScope, filter, query, onRefresh, onOpenTaskForm,
  onCancelTaskForm, onCreateTask, onClearProject, onScopeChange, onFilterChange,
  onQueryChange, onOpenTask, userId, onUpdateStatus,
}: WorkroomTasksProps) {
  const [taskView, setTaskView] = useState<TaskView>('list')
  const [movingTaskId, setMovingTaskId] = useState<number | null>(null)
  const [moveError, setMoveError] = useState('')
  const [dropStatus, setDropStatus] = useState<TaskStatus | null>(null)

  const moveTask = async (taskId: number, status: TaskStatus) => {
    const task = tasks.find((item) => item.id === taskId)
    if (!task || task.assignee?.id !== userId || task.status === status || movingTaskId !== null) return
    setMovingTaskId(taskId)
    setMoveError('')
    try {
      await onUpdateStatus(taskId, status)
    } catch (reason) {
      setMoveError(reason instanceof Error ? reason.message : 'Status task belum dapat diubah.')
    } finally {
      setMovingTaskId(null)
      setDropStatus(null)
    }
  }

  return (
    <section className="wr-panel overflow-hidden">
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
              onClick={onOpenTaskForm}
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
              onChange={(event) => onQueryChange(event.target.value)}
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
          onCreate={onCreateTask}
          onCancel={onCancelTaskForm}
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
          <button type="button" onClick={onClearProject} className="font-semibold text-[var(--wr-link)] hover:underline">Lihat semua task</button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4 sm:px-6" role="group" aria-label="Pemilik task">
        {([
          { id: 'all', label: 'Semua Task', count: matchingCount },
          { id: 'mine', label: 'Task Saya', count: matchingMyCount },
        ] as const).map((scope) => (
          <FilterButton key={scope.id} active={taskScope === scope.id} onClick={() => onScopeChange(scope.id)} className="inline-flex items-center gap-2">
            {scope.label}
            <span className="text-[11px] tabular-nums opacity-75">{hasData ? scope.count : '—'}</span>
          </FilterButton>
        ))}
        <div className="ml-auto flex gap-1 rounded-full bg-[var(--wr-control)] p-1" role="group" aria-label="Tampilan task">
          <button type="button" onClick={() => setTaskView('list')} aria-pressed={taskView === 'list'} className={cn('inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold', taskView === 'list' ? 'bg-[var(--wr-text)] text-[var(--wr-pill-text)]' : 'text-[var(--wr-muted)]')}><LayoutList aria-hidden="true" size={15} /> Daftar</button>
          <button type="button" onClick={() => { onFilterChange('all'); setTaskView('board') }} aria-pressed={taskView === 'board'} className={cn('inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold', taskView === 'board' ? 'bg-[var(--wr-text)] text-[var(--wr-pill-text)]' : 'text-[var(--wr-muted)]')}><Columns3 aria-hidden="true" size={15} /> Kanban</button>
        </div>
      </div>
      {taskView === 'list' && <div className="flex gap-2 overflow-x-auto p-4 sm:px-6" role="group" aria-label="Filter status task">
        {filters.map((item) => (
          <FilterButton key={item.id} active={filter === item.id} onClick={() => onFilterChange(item.id)} className="shrink-0">{item.label}</FilterButton>
        ))}
      </div>}
      {moveError && <p role="alert" className="px-5 py-2 text-xs text-[var(--wr-error-text)]">{moveError}</p>}
      {isLoading ? (
        <div className="flex min-h-52 items-center justify-center gap-2 text-[13px] text-[var(--wr-faint)]">
          <LoaderCircle aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" /> Memuat task…
        </div>
      ) : !hasData ? (
        <p className="grid min-h-52 place-items-center px-5 text-center text-[13px] text-[var(--wr-faint)]">
          {workspaces.length ? 'Task belum dapat ditampilkan.' : 'Belum ada workspace untuk menampilkan task.'}
        </p>
      ) : taskView === 'board' ? (
        <div className="grid gap-4 p-4 md:grid-cols-3 sm:p-6" aria-label="Papan Kanban">
          {columns.map(({ status, label }) => {
            const columnTasks = shownTasks.filter((task) => task.status === status)
            return (
              <section
                key={status}
                aria-label={`${label}, ${columnTasks.length} task`}
                onDragOver={(event) => { if (event.dataTransfer.types.includes('text/plain')) { event.preventDefault(); setDropStatus(status) } }}
                onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDropStatus(null) }}
                onDrop={(event) => {
                  event.preventDefault()
                  setDropStatus(null)
                  const taskId = Number(event.dataTransfer.getData('text/plain'))
                  if (columnTasks.some((task) => task.id === taskId) || !shownTasks.some((task) => task.id === taskId && task.assignee?.id === userId)) return
                  void moveTask(taskId, status)
                }}
                className={cn('min-w-0 rounded-2xl border border-[var(--wr-line)] bg-[var(--wr-control)] p-3 transition-colors', dropStatus === status && 'ring-2 ring-[var(--wr-link)]')}
              >
                <h3 className="flex items-center justify-between px-1 py-2 text-sm font-semibold">{label}<span className="rounded-full bg-[var(--wr-panel)] px-2 py-0.5 text-xs tabular-nums">{columnTasks.length}</span></h3>
                <ul className="mt-2 grid gap-2">
                  {columnTasks.map((task) => (
                    <li key={task.id} draggable={task.assignee?.id === userId && movingTaskId === null} onDragStart={(event) => { event.dataTransfer.setData('text/plain', String(task.id)); event.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setDropStatus(null)} className="rounded-xl border border-[var(--wr-line)] bg-[var(--wr-panel)] p-3">
                      <button type="button" onClick={() => onOpenTask(task.id)} className="block w-full break-words text-left text-sm font-semibold hover:text-[var(--wr-link)]">{task.title}</button>
                      <p className="mt-2 truncate text-xs text-[var(--wr-faint)]">{task.project?.name ?? 'Tanpa proyek'} · {task.assignee?.name ?? 'Belum ditugaskan'}</p>
                      {task.assignee?.id === userId && (
                        <label className="mt-3 block text-xs text-[var(--wr-muted)]">
                          Pindah status
                          <select value={task.status} onChange={(event) => void moveTask(task.id, event.target.value as TaskStatus)} disabled={movingTaskId !== null} className="mt-1 block w-full rounded-lg border border-[var(--wr-line)] bg-[var(--wr-control)] px-2 py-1.5 text-xs disabled:opacity-60">
                            {columns.map((column) => <option key={column.status} value={column.status}>{column.label}</option>)}
                          </select>
                        </label>
                      )}
                    </li>
                  ))}
                </ul>
                {!columnTasks.length && <p className="px-1 py-8 text-center text-xs text-[var(--wr-faint)]">Belum ada task</p>}
              </section>
            )
          })}
        </div>
      ) : (
        <TaskRows
          tasks={shownTasks}
          onOpen={onOpenTask}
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
  )
}
