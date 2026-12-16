import { useState, type FormEvent } from 'react'
import { ArrowRight, Check, LoaderCircle, Plus } from 'lucide-react'
import { createWorkspace, type User, type Workspace } from '@/api/client'
import { cn } from '@/lib/utils'

interface WorkroomWorkspacesProps {
  workspaces: Workspace[]
  activeWorkspaceId?: number
  onOpenWorkspace: (id: number) => void
  onRefreshUser: () => Promise<User>
}

export default function WorkroomWorkspaces({
  workspaces,
  activeWorkspaceId,
  onOpenWorkspace,
  onRefreshUser,
}: WorkroomWorkspacesProps) {
  const [showForm, setShowForm] = useState(workspaces.length === 0)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    if (!name.trim()) {
      setError('Isi nama workspace terlebih dahulu.')
      return
    }
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const created = await createWorkspace(name.trim())
      setName('')
      setShowForm(false)
      try {
        await onRefreshUser()
        onOpenWorkspace(created.data.id)
      } catch {
        setMessage('Workspace berhasil dibuat, tetapi daftar belum diperbarui. Muat ulang halaman untuk membukanya.')
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Workspace belum berhasil dibuat.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-label="Daftar workspace">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--wr-muted)]">Workspace yang kamu buat menjadikanmu owner. Undangan yang diterima menjadikanmu member.</p>
        <button
          type="button"
          onClick={() => { setError(''); setMessage(''); setShowForm(true) }}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)]"
        >
          <Plus aria-hidden="true" size={16} /> Buat workspace
        </button>
      </div>
      {showForm && (
        <form onSubmit={submit} className="wr-panel mb-4 p-5 sm:p-6">
          <h2 className="text-base font-semibold">Workspace baru</h2>
          <p className="mt-1 text-xs text-[var(--wr-muted)]">Kamu akan menjadi owner dan dapat mengundang anggota setelah workspace dibuat.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <label htmlFor="new-workspace-name" className="sr-only">Nama workspace</label>
            <input
              id="new-workspace-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nama workspace"
              autoComplete="off"
              maxLength={100}
              required
              disabled={saving}
              className="h-10 min-w-0 flex-1 basis-52 rounded-full border border-[var(--wr-rim)] bg-[var(--wr-control)] px-4 text-sm text-[var(--wr-text)] placeholder:text-[var(--wr-faint)]"
            />
            <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-60">
              {saving ? <LoaderCircle aria-hidden="true" size={16} className="animate-spin motion-reduce:animate-none" /> : <Plus aria-hidden="true" size={16} />}
              {saving ? 'Membuat…' : 'Buat workspace'}
            </button>
            <button type="button" disabled={saving} onClick={() => { setShowForm(false); setError('') }} className="h-10 rounded-full border border-[var(--wr-rim)] px-4 text-xs font-semibold disabled:opacity-60">Batal</button>
          </div>
          {error && <p role="alert" className="mt-3 text-xs text-[var(--wr-error-text)]">{error}</p>}
        </form>
      )}
      {message && <p role="status" className="mb-4 text-sm text-[var(--wr-link)]">{message}</p>}
      {workspaces.length === 0 ? (
        <div className="wr-panel grid min-h-52 place-content-center p-7 text-center">
          <h2 className="text-lg font-semibold">Belum ada workspace</h2>
          <p className="mt-2 text-[13px] text-[var(--wr-faint)]">Buat workspace sendiri atau tunggu undangan dari owner lain.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {workspaces.map((workspace, index) => {
            const active = workspace.id === activeWorkspaceId
            return (
              <article key={workspace.id} className="wr-panel flex min-h-56 flex-col justify-between p-5 sm:p-6">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className={cn(
                      'grid size-11 place-items-center rounded-[14px] text-[16px] font-bold',
                      ['wr-workspace-sky', 'wr-workspace-mint', 'wr-workspace-lemon'][index % 3],
                    )}>
                      {workspace.name.charAt(0).toUpperCase()}
                    </div>
                    {active && (
                      <span className="wr-status-done inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold">
                        <Check aria-hidden="true" size={12} /> Aktif
                      </span>
                    )}
                  </div>
                  <h2 className="mt-5 truncate text-[16px] font-semibold">{workspace.name}</h2>
                  <p className="mt-1 text-xs capitalize text-[var(--wr-faint)]">
                    {workspace.role === 'owner' ? 'Pemilik' : 'Anggota'} · Paket {workspace.plan}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={active}
                  onClick={() => onOpenWorkspace(workspace.id)}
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
  )
}
