import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Pencil, X } from 'lucide-react'
import { getWorkspaceTeam, type Task, type TaskDetailsInput, type TaskStatus, type TeamMember } from '@/api/client'
import { cn } from '@/lib/utils'
import { Status } from './workroom-task-display'
import { filters, formatTaskDate } from './workroom-task-utils'
import WorkroomTaskComments from './workroom-task-comments'

interface WorkroomTaskDetailsProps {
  task: Task
  currentUserId: number
  workspaceId: number
  canAssign: boolean
  canEdit: boolean
  onClose: () => void
  onUpdateStatus: (taskId: number, status: TaskStatus) => Promise<void>
  onUpdateAssignee: (taskId: number, assigneeId: number) => Promise<void>
  onUpdateDetails: (taskId: number, details: TaskDetailsInput) => Promise<void>
}

export default function WorkroomTaskDetails({
  task,
  currentUserId,
  workspaceId,
  canAssign,
  canEdit,
  onClose,
  onUpdateStatus,
  onUpdateAssignee,
  onUpdateDetails,
}: WorkroomTaskDetailsProps) {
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
        <WorkroomTaskComments workspaceId={workspaceId} taskId={task.id} />
      </div>
    </dialog>
  )
}
