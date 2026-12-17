import { useState } from 'react'
import { ArrowRight, Check, Plus } from 'lucide-react'
import type { User, Workspace } from '@/api/client'
import { cn } from '@/lib/utils'
import WorkroomPlanDialog from './workroom-plan-dialog'

interface WorkroomWorkspacesProps {
  workspaces: Workspace[]
  quota: User['workspace_quota']
  activeWorkspaceId?: number
  onOpenWorkspace: (id: number) => void
  onRefreshUser: () => Promise<User>
}

export default function WorkroomWorkspaces({
  workspaces,
  quota,
  activeWorkspaceId,
  onOpenWorkspace,
  onRefreshUser,
}: WorkroomWorkspacesProps) {
  const [showPlanDialog, setShowPlanDialog] = useState(false)
  const [message, setMessage] = useState('')

  const created = async (id: number) => {
    setShowPlanDialog(false)
    setMessage('')
    try {
      await onRefreshUser()
      onOpenWorkspace(id)
    } catch {
      setMessage('Workspace berhasil dibuat, tetapi daftar belum diperbarui. Muat ulang halaman untuk membukanya.')
    }
  }

  return (
    <section aria-label="Daftar workspace">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[var(--wr-muted)]">
          <p>Workspace yang kamu buat menjadikanmu owner. Undangan yang diterima menjadikanmu member.</p>
        </div>
        <button
          type="button"
          onClick={() => { setMessage(''); setShowPlanDialog(true) }}
          aria-haspopup="dialog"
          aria-expanded={showPlanDialog}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)]"
        >
          <Plus aria-hidden="true" size={16} /> Buat workspace
        </button>
      </div>
      {showPlanDialog && <WorkroomPlanDialog quota={quota} onClose={() => setShowPlanDialog(false)} onCreated={created} />}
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
