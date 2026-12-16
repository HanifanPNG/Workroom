import { useEffect, useRef, useState, type FormEvent } from 'react'
import { LoaderCircle, Plus, RefreshCw, X } from 'lucide-react'
import { getWorkspaceTeam, type NewTask, type Project, type TeamMember } from '@/api/client'

interface WorkroomTaskFormProps {
  workspaceId: number
  projects: Project[]
  selectedProjectId: number | null
  onCreate: (projectId: number, task: NewTask) => Promise<void>
  onCancel: () => void
}

export default function WorkroomTaskForm({
  workspaceId,
  projects,
  selectedProjectId,
  onCreate,
  onCancel,
}: WorkroomTaskFormProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [projectId, setProjectId] = useState(selectedProjectId ?? projects[0]?.id ?? 0)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [members, setMembers] = useState<TeamMember[]>([])
  const [membersLoading, setMembersLoading] = useState(true)
  const [membersError, setMembersError] = useState('')
  const [reloadMembers, setReloadMembers] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  useEffect(() => {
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
  }, [workspaceId, reloadMembers])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || membersLoading || membersError) return
    if (!title.trim()) {
      setError('Isi judul task terlebih dahulu.')
      return
    }
    if (!projects.some((project) => project.id === projectId)) {
      setError('Pilih project untuk task ini.')
      return
    }

    setSaving(true)
    setError('')
    try {
      await onCreate(projectId, {
        title: title.trim(),
        description: description.trim() || null,
        assignee_id: assigneeId ? Number(assigneeId) : null,
        due_date: dueDate || null,
      })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Task belum berhasil dibuat.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      id="wr-task-form"
      aria-labelledby="wr-new-task-title"
      onCancel={(event) => { event.preventDefault(); if (!saving) onCancel() }}
      onClick={(event) => { if (event.target === event.currentTarget && !saving) onCancel() }}
      className="wr-task-dialog wr-panel m-auto w-[min(640px,calc(100vw-32px))] max-h-[min(90dvh,860px)] overflow-y-auto p-0 text-[var(--wr-text)]"
    >
      <form onSubmit={submit} className="grid gap-4 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="wr-new-task-title" className="text-base font-semibold">Task baru</h3>
            <p className="mt-1 text-xs text-[var(--wr-faint)]">Pilih project dan anggota tim yang akan mengerjakan task.</p>
          </div>
          <button type="button" onClick={onCancel} disabled={saving} aria-label="Tutup form task" className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--wr-control)] hover:bg-[var(--wr-hover)] disabled:opacity-60">
            <X aria-hidden="true" size={17} />
          </button>
        </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-xs font-semibold">
          Project
          <select
            value={projectId}
            onChange={(event) => setProjectId(Number(event.target.value))}
            required
            className="h-11 min-w-0 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 text-sm font-medium text-[var(--wr-text)]"
          >
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-semibold">
          Penanggung jawab <span className="font-normal text-[var(--wr-faint)]">(opsional)</span>
          <select
            value={assigneeId}
            onChange={(event) => setAssigneeId(event.target.value)}
            disabled={membersLoading || !!membersError}
            className="h-11 min-w-0 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 text-sm font-medium text-[var(--wr-text)] disabled:opacity-60"
          >
            <option value="">Belum ditugaskan</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>{member.name} ({member.email})</option>
            ))}
          </select>
        </label>
      </div>
      {membersLoading && (
        <p className="flex items-center gap-2 text-xs text-[var(--wr-faint)]">
          <LoaderCircle aria-hidden="true" size={14} className="animate-spin motion-reduce:animate-none" /> Memuat anggota tim…
        </p>
      )}
      {membersError && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-xs text-[var(--wr-error-text)]">
          {membersError}
          <button type="button" onClick={() => { setMembersLoading(true); setReloadMembers((value) => value + 1) }} className="inline-flex items-center gap-1 font-semibold underline">
            <RefreshCw aria-hidden="true" size={13} /> Coba lagi
          </button>
        </p>
      )}
      <label className="grid gap-1.5 text-xs font-semibold">
        Judul task
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={160}
          placeholder="Contoh: Siapkan halaman beranda"
          className="h-11 w-full rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-4 text-sm font-medium text-[var(--wr-text)] placeholder:text-[var(--wr-faint)]"
        />
      </label>
      <label className="grid gap-1.5 text-xs font-semibold">
        Deskripsi <span className="font-normal text-[var(--wr-faint)]">(opsional)</span>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={5000}
          rows={3}
          placeholder="Jelaskan pekerjaan yang perlu dilakukan"
          className="w-full resize-y rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-4 py-3 text-sm font-medium text-[var(--wr-text)] placeholder:text-[var(--wr-faint)]"
        />
      </label>
      <label className="grid gap-1.5 text-xs font-semibold sm:max-w-60">
        Tenggat <span className="font-normal text-[var(--wr-faint)]">(opsional)</span>
        <input
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
          className="h-11 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 text-sm font-medium text-[var(--wr-text)]"
        />
      </label>
      {error && <p role="alert" className="text-xs text-[var(--wr-error-text)]">{error}</p>}
      <button
        type="submit"
        disabled={saving || membersLoading || !!membersError || projects.length === 0}
        className="inline-flex h-10 items-center gap-2 justify-self-start rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-60"
      >
        <Plus aria-hidden="true" size={16} /> {saving ? 'Menyimpan…' : 'Simpan task'}
      </button>
      </form>
    </dialog>
  )
}
