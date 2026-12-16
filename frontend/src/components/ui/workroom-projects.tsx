import { useState, type FormEvent } from 'react'
import { ArrowRight, FolderKanban, LoaderCircle, Plus } from 'lucide-react'
import type { Project, Task, Workspace } from '@/api/client'
import { cn } from '@/lib/utils'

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
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || workspace?.role !== 'owner') return
    if (!name.trim()) {
      setError('Isi nama project terlebih dahulu.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onCreateProject(name.trim(), description.trim())
      setName('')
      setDescription('')
      setShowForm(false)
      setMessage('Project berhasil dibuat.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Project belum berhasil dibuat.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-label="Daftar project">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Project workspace</h2>
          <p className="mt-1 text-xs text-[var(--wr-faint)]">Ruang untuk mengelompokkan pekerjaan tim.</p>
        </div>
        {workspace?.role === 'owner' && (
          <button
            type="button"
            onClick={() => { setShowForm((current) => !current); setError(''); setMessage('') }}
            disabled={saving}
            aria-expanded={showForm}
            aria-controls="wr-project-form"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] transition hover:opacity-80"
          >
            <Plus aria-hidden="true" size={16} /> {showForm ? 'Tutup form' : 'Buat project'}
          </button>
        )}
      </div>
      {message && <p role="status" className="mb-4 text-sm text-[var(--wr-link)]">{message}</p>}
      {workspace?.role === 'owner' && showForm && (
        <form id="wr-project-form" onSubmit={submit} className="wr-panel mb-4 grid gap-4 p-5 sm:p-6">
          <div>
            <h3 className="text-base font-semibold">Project baru</h3>
            <p className="mt-1 text-xs text-[var(--wr-faint)]">Buat project terlebih dahulu; task dapat ditambahkan nanti.</p>
          </div>
          <label className="grid gap-1.5 text-xs font-semibold">
            Nama project
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={100}
              placeholder="Contoh: Website Baru"
              className="h-11 w-full rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-4 text-sm font-medium text-[var(--wr-text)] placeholder:text-[var(--wr-faint)]"
            />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold">
            Deskripsi <span className="font-normal text-[var(--wr-faint)]">(opsional)</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Apa yang akan dikerjakan tim?"
              className="w-full resize-y rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-4 py-3 text-sm font-medium text-[var(--wr-text)] placeholder:text-[var(--wr-faint)]"
            />
          </label>
          {error && <p role="alert" className="text-xs text-[var(--wr-error-text)]">{error}</p>}
          <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-2 justify-self-start rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-60">
            <Plus aria-hidden="true" size={16} /> {saving ? 'Menyimpan…' : 'Simpan project'}
          </button>
        </form>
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
