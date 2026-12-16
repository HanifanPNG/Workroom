import { ArrowRight, CheckCheck, Circle, Clock3, ListTodo, LoaderCircle, Plus } from 'lucide-react'
import type { Project, Task, Workspace } from '@/api/client'
import { StatTile, TaskRows } from './workroom-task-display'

export default function WorkroomOverview({
  workspaces, workspace, tasks, projects, hasData, hasProjects, isLoading,
  onOpenWorkspaces, onOpenTasks, onOpenTask,
}: {
  workspaces: Workspace[]
  workspace?: Workspace
  tasks: Task[]
  projects: Project[]
  hasData: boolean
  hasProjects: boolean
  isLoading: boolean
  onOpenWorkspaces: () => void
  onOpenTasks: () => void
  onOpenTask: (id: number) => void
}) {
  if (workspaces.length === 0) {
    return (
      <section className="wr-panel grid min-h-52 place-content-center p-7 text-center">
        <h2 className="text-lg font-semibold">Belum ada workspace</h2>
        <p className="mt-2 max-w-sm text-[13px] text-[var(--wr-muted)]">
          Buat workspace untuk memimpin tim, atau terima undangan untuk bergabung sebagai anggota.
        </p>
        <button type="button" onClick={onOpenWorkspaces} className="mx-auto mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)]">
          <Plus aria-hidden="true" size={16} /> Buat workspace
        </button>
      </section>
    )
  }
  const counts = {
    todo: tasks.filter((task) => task.status === 'todo').length,
    in_progress: tasks.filter((task) => task.status === 'in_progress').length,
    done: tasks.filter((task) => task.status === 'done').length,
  }
  const rate = tasks.length ? Math.round((counts.done / tasks.length) * 100) : 0
  return (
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
            style={{ background: `conic-gradient(var(--wr-meter-fill) ${hasData ? rate : 0}%, var(--wr-meter-track) 0)` }}
          >
            <div className="grid size-[116px] place-items-center rounded-full bg-[var(--wr-meter)] text-center">
              <span className="text-[32px] font-semibold leading-none tracking-[-0.04em]">{hasData ? `${rate}%` : '—'}</span>
            </div>
          </div>
          <p className="text-xs text-white/75">{hasData ? `${counts.done} dari ${tasks.length} task selesai` : 'Menunggu data task'}</p>
        </div>
        <button type="button" onClick={onOpenTasks} className="inline-flex items-center gap-2 self-start text-xs font-semibold text-[#b8eee0] hover:underline focus-visible:outline-2 focus-visible:outline-white">
          Lihat semua task <ArrowRight aria-hidden="true" size={15} />
        </button>
      </section>
      <section className="wr-panel col-span-12 min-w-0 overflow-hidden md:col-span-7 xl:col-span-8">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--wr-line)] px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-[15px] font-semibold">Task terbaru</h2>
            <p className="mt-0.5 text-xs text-[var(--wr-faint)]">Pekerjaan terkini di workspace ini</p>
          </div>
          <button type="button" onClick={onOpenTasks} className="rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--wr-link)] hover:bg-[var(--wr-hover)]">Lihat semua</button>
        </div>
        {isLoading ? (
          <div className="flex min-h-40 items-center justify-center gap-2 text-[13px] text-[var(--wr-faint)]">
            <LoaderCircle aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" /> Memuat task…
          </div>
        ) : !hasData ? (
          <p className="grid min-h-40 place-items-center text-[13px] text-[var(--wr-faint)]">Task belum dapat ditampilkan.</p>
        ) : (
          <TaskRows tasks={tasks.slice(0, 4)} emptyText="Belum ada task di workspace ini." onOpen={onOpenTask} />
        )}
      </section>
      <section className="wr-panel col-span-12 grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6">
        <div>
          <h2 className="text-[15px] font-semibold">{workspace?.name}</h2>
          <p className="mt-1 text-[13px] text-[var(--wr-faint)]">
            {hasProjects && hasData ? `${projects.length} proyek · ${tasks.length} task` : 'Ringkasan proyek dan task di workspace aktif'}
          </p>
        </div>
        <button type="button" onClick={onOpenWorkspaces} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] hover:opacity-80">
          Lihat workspace <ArrowRight aria-hidden="true" size={15} />
        </button>
      </section>
    </div>
  )
}
