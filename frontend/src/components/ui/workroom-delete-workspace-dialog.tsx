import { useEffect, useRef, useState, type FormEvent } from 'react'
import { LoaderCircle, X } from 'lucide-react'
import { deleteWorkspace, type Workspace } from '@/api/client'

export default function WorkroomDeleteWorkspaceDialog({
  workspace, onClose, onDeleted,
}: {
  workspace: Workspace
  onClose: () => void
  onDeleted: (id: number) => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || name !== workspace.name) return
    setSaving(true)
    setError('')
    try {
      await deleteWorkspace(workspace.id, name)
      onDeleted(workspace.id)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Workspace belum dapat dihapus.')
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => { event.preventDefault(); if (!saving) onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget && !saving) onClose() }}
      aria-labelledby="wr-delete-workspace-title"
      aria-describedby="wr-delete-workspace-description"
      className="wr-task-dialog wr-panel m-auto w-[min(440px,calc(100vw-32px))] max-h-[85dvh] overscroll-contain overflow-y-auto p-0 text-[var(--wr-text)]"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[var(--wr-line)] p-5 sm:p-6">
        <div>
          <h2 id="wr-delete-workspace-title" className="text-lg font-semibold">Hapus workspace?</h2>
          <p id="wr-delete-workspace-description" className="mt-2 text-xs leading-5 text-[var(--wr-muted)]">
            <strong>{workspace.name}</strong> tidak akan bisa diakses oleh anggota. Project, task, dan komentar tetap tersimpan, tetapi belum ada fitur pemulihan di aplikasi.
          </p>
        </div>
        <button type="button" autoFocus onClick={onClose} disabled={saving} aria-label="Tutup konfirmasi" className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--wr-control)] disabled:opacity-50"><X aria-hidden="true" size={18} /></button>
      </div>
      <form onSubmit={submit} className="grid gap-3 p-5 sm:p-6">
        <label htmlFor="wr-confirm-workspace-name" className="text-xs font-semibold">Ketik nama workspace untuk mengonfirmasi</label>
        <input
          id="wr-confirm-workspace-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="off"
          placeholder={workspace.name}
          disabled={saving}
          className="h-11 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 text-sm disabled:opacity-50"
        />
        {error && <p role="alert" className="text-xs text-[var(--wr-error-text)]">{error}</p>}
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-full px-4 py-2.5 text-xs font-semibold text-[var(--wr-muted)] disabled:opacity-50">Batal</button>
          <button type="submit" disabled={saving || name !== workspace.name} className="inline-flex items-center gap-2 rounded-full bg-[var(--wr-error)] px-4 py-2.5 text-xs font-semibold text-[var(--wr-error-text)] disabled:opacity-50">
            {saving && <LoaderCircle aria-hidden="true" size={14} className="animate-spin motion-reduce:animate-none" />}
            {saving ? 'Menghapus…' : 'Hapus workspace'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
