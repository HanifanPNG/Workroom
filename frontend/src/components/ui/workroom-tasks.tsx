import { useRef, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion, useDragControls, useReducedMotion } from 'motion/react'
import { Columns3, GripVertical, LayoutList, LoaderCircle, Plus, Search } from 'lucide-react'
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

function KanbanCard({
  task, canMove, isBusy, isDragging, reduceMotion, onOpen, onMove, onDragStart, onDragAt, onDragEnd,
}: {
  task: Task
  canMove: boolean
  isBusy: boolean
  isDragging: boolean
  reduceMotion: boolean
  onOpen: () => void
  onMove: (status: TaskStatus) => void
  onDragStart: () => void
  onDragAt: (x: number, y: number) => void
  onDragEnd: (x: number, y: number) => void
}) {
  const controls = useDragControls()

  return (
    <motion.li
      layout={!reduceMotion}
      layoutId={reduceMotion ? undefined : `kanban-${task.id}`}
      drag={canMove && !isBusy}
      dragControls={controls}
      dragListener={false}
      dragMomentum={false}
      dragSnapToOrigin
      onDragStart={onDragStart}
      onDrag={(_event, info) => onDragAt(info.point.x, info.point.y)}
      onDragEnd={(_event, info) => onDragEnd(info.point.x, info.point.y)}
      initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: isBusy ? 0.65 : 1, y: 0, scale: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.2, ease: 'easeOut' }}
      whileDrag={reduceMotion ? undefined : { scale: 1.04, boxShadow: '0 16px 32px rgb(0 0 0 / 0.18)' }}
      className="relative z-0 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-panel)] p-3 shadow-sm"
      style={{ zIndex: isDragging ? 10 : undefined }}
    >
      <div className="flex items-start gap-2">
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 break-words text-left text-sm font-semibold hover:text-[var(--wr-link)] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-[var(--wr-link)]">{task.title}</button>
        {canMove && (
          <button
            type="button"
            aria-label={`Seret ${task.title} ke kolom lain`}
            title="Seret untuk pindah kolom"
            disabled={isBusy}
            onPointerDown={(event) => { if (!isBusy) controls.start(event) }}
            className="grid size-8 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-[var(--wr-faint)] hover:bg-[var(--wr-hover)] hover:text-[var(--wr-text)] focus-visible:outline-2 focus-visible:outline-[var(--wr-link)] active:cursor-grabbing disabled:opacity-50"
          >
            <GripVertical aria-hidden="true" size={17} />
          </button>
        )}
      </div>
      <p className="mt-2 truncate text-xs text-[var(--wr-faint)]">{task.project?.name ?? 'Tanpa proyek'} · {task.assignee?.name ?? 'Belum ditugaskan'}</p>
      {canMove && (
        <label className="mt-3 block text-xs text-[var(--wr-muted)]">
          Pindah status
          <select value={task.status} onChange={(event) => onMove(event.target.value as TaskStatus)} disabled={isBusy} className="mt-1 block w-full rounded-lg border border-[var(--wr-line)] bg-[var(--wr-control)] px-2 py-1.5 text-xs disabled:opacity-60">
            {columns.map((column) => <option key={column.status} value={column.status}>{column.label}</option>)}
          </select>
        </label>
      )}
    </motion.li>
  )
}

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
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null)
  const [previewMove, setPreviewMove] = useState<{ taskId: number; status: TaskStatus } | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const reduceMotion = Boolean(useReducedMotion())

  const statusAt = (x: number, y: number): TaskStatus | null => {
    for (const section of boardRef.current?.querySelectorAll<HTMLElement>('[data-kanban-status]') ?? []) {
      const bounds = section.getBoundingClientRect()
      if (x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom) {
        return section.dataset.kanbanStatus as TaskStatus
      }
    }
    return null
  }

  const moveTask = async (taskId: number, status: TaskStatus) => {
    const task = tasks.find((item) => item.id === taskId)
    if (!task || task.assignee?.id !== userId || task.status === status || movingTaskId !== null) return
    setMovingTaskId(taskId)
    setMoveError('')
    setPreviewMove({ taskId, status })
    try {
      await onUpdateStatus(taskId, status)
    } catch (reason) {
      setMoveError(reason instanceof Error ? reason.message : 'Status task belum dapat diubah.')
    } finally {
      setPreviewMove(null)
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
        <LayoutGroup id={`kanban-${workspace?.id ?? 'none'}`}>
        <div ref={boardRef} className="grid gap-4 p-4 md:grid-cols-3 sm:p-6" aria-label="Papan Kanban">
          {columns.map(({ status, label }) => {
            const columnTasks = shownTasks.filter((task) => (previewMove?.taskId === task.id ? previewMove.status : task.status) === status)
            return (
              <section
                key={status}
                data-kanban-status={status}
                aria-label={`${label}, ${columnTasks.length} task`}
                className={cn('min-w-0 rounded-2xl border border-[var(--wr-line)] bg-[var(--wr-control)] p-3 transition-[box-shadow,background-color] duration-200 motion-reduce:transition-none', dropStatus === status && 'bg-[var(--wr-hover)] ring-2 ring-[var(--wr-link)]')}
              >
                <h3 className="flex items-center justify-between px-1 py-2 text-sm font-semibold">{label}<span className="rounded-full bg-[var(--wr-panel)] px-2 py-0.5 text-xs tabular-nums">{columnTasks.length}</span></h3>
                <ul className="mt-2 grid gap-2">
                  <AnimatePresence initial={false}>
                  {columnTasks.map((task) => (
                    <KanbanCard
                      key={task.id}
                      task={{ ...task, status: previewMove?.taskId === task.id ? previewMove.status : task.status }}
                      canMove={task.assignee?.id === userId}
                      isBusy={movingTaskId !== null || (draggedTaskId !== null && draggedTaskId !== task.id)}
                      isDragging={draggedTaskId === task.id}
                      reduceMotion={reduceMotion}
                      onOpen={() => onOpenTask(task.id)}
                      onMove={(nextStatus) => void moveTask(task.id, nextStatus)}
                      onDragStart={() => setDraggedTaskId(task.id)}
                      onDragAt={(x, y) => {
                        const target = statusAt(x, y)
                        setDropStatus(target === task.status ? null : target)
                      }}
                      onDragEnd={(x, y) => {
                        const target = statusAt(x, y)
                        setDraggedTaskId(null)
                        setDropStatus(null)
                        if (target && target !== task.status) void moveTask(task.id, target)
                      }}
                    />
                  ))}
                  </AnimatePresence>
                </ul>
                {!columnTasks.length && <p className="px-1 py-8 text-center text-xs text-[var(--wr-faint)]">{dropStatus === status ? 'Lepaskan di sini' : 'Belum ada task'}</p>}
              </section>
            )
          })}
        </div>
        </LayoutGroup>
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
