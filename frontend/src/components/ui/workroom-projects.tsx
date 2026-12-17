import { useState } from 'react'
import { ArrowRight, FolderKanban, LoaderCircle, Plus } from 'lucide-react'
import type { Project, Task, Workspace } from '@/api/client'
import { cn } from '@/lib/utils'
import WorkroomProjectDialog from './workroom-project-dialog'

interface WorkroomProjectsProps {
  workspace?: Workspace
  projects: Project[]
  tasks: Task[]
  hasProjects: boolean
  hasData: boolean
  projectError: string
  loadError: string
  onCreateProject: (name: string, description: string) => Promise<void>
  onOpenProject: (id: number) => void
}

export default function WorkroomProjects({
  workspace,
  projects,
  tasks,
  hasProjects,
  hasData,
  projectError,
  loadError,
  onCreateProject,
  onOpenProject,
}: WorkroomProjectsProps) {
  const projectLimit = workspace?.limits.projects
  const projectFull = hasProjects && projectLimit !== undefined && projects.length >= projectLimit
  const [showDialog, setShowDialog] = useState(false)
  const [message, setMessage] = useState('')

  return (
    <section aria-label="Daftar project">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Project workspace</h2>
          <p className="mt-1 text-xs text-[var(--wr-faint)]">
            Ruang untuk mengelompokkan pekerjaan tim.
            {workspace && hasProjects && ` ${projects.length}/${projectLimit} project · Paket ${workspace.plan.toUpperCase()}.`}
          </p>
        </div>
        {workspace?.role === 'owner' && (
          <button
            type="button"
            onClick={() => { setShowDialog(true); setMessage('') }}
            aria-haspopup="dialog"
            aria-expanded={showDialog}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] transition hover:opacity-80"
          >
            <Plus aria-hidden="true" size={16} /> Buat project
          </button>
        )}
      </div>
      {projectFull && <p role="status" className="mb-4 text-xs text-[var(--wr-muted)]">Batas project paket {workspace?.plan.toUpperCase()} tercapai. Penambahan baru tidak tersedia.</p>}
      {message && <p role="status" className="mb-4 text-sm text-[var(--wr-link)]">{message}</p>}
      {workspace?.role === 'owner' && showDialog && (
        <WorkroomProjectDialog
          workspace={workspace}
          projectCount={projects.length}
          hasProjects={hasProjects}
          onClose={() => setShowDialog(false)}
          onCreateProject={onCreateProject}
          onCreated={() => { setShowDialog(false); setMessage('Project berhasil dibuat.') }}
        />
      )}
      {workspace && !hasProjects && !projectError ? (
        <div className="wr-panel flex min-h-52 items-center justify-center gap-2 text-sm text-[var(--wr-faint)]">
          <LoaderCircle aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" /> Memuat project…
        </div>
      ) : !hasProjects ? (
        <p className="wr-panel grid min-h-52 place-items-center px-5 text-center text-sm text-[var(--wr-faint)]">
          {workspace ? 'Project belum dapat ditampilkan.' : 'Belum ada workspace untuk menampilkan project.'}
        </p>
      ) : projects.length === 0 ? (
        <div className="wr-panel grid min-h-52 place-content-center gap-2 p-7 text-center">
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
              <article key={project.id} className="wr-panel min-w-0 overflow-hidden">
                <button
                  type="button"
                  onClick={() => onOpenProject(project.id)}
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
                  {project.description && <span className="mt-1 line-clamp-2 text-xs text-[var(--wr-faint)]">{project.description}</span>}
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
  )
}
