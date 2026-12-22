import { useState } from 'react'
import { ArrowRight, Check, Plus, Sparkles, Trash2 } from 'lucide-react'
import type { User, Workspace } from '@/api/client'
import { cn } from '@/lib/utils'
import WorkroomPlanDialog from './workroom-plan-dialog'
import WorkroomDeleteWorkspaceDialog from './workroom-delete-workspace-dialog'
import WorkroomBillingDialog from './workroom-billing-dialog'
import { clearActivityPages } from './workroom-activity-cache'

interface WorkroomWorkspacesProps {
  workspaces: Workspace[]
  quota: User['workspace_quota']
  activeWorkspaceId?: number
  userId: number
  onOpenWorkspace: (id: number) => void
  onRefreshUser: () => Promise<User>
  onDeleted: (id: number) => void
}

export default function WorkroomWorkspaces({
  workspaces,
  quota,
  activeWorkspaceId,
  userId,
  onOpenWorkspace,
  onRefreshUser,
  onDeleted,
}: WorkroomWorkspacesProps) {
  const [showPlanDialog, setShowPlanDialog] = useState(false)
  const [deletingWorkspace, setDeletingWorkspace] = useState<Workspace | null>(null)
  const [billingWorkspace, setBillingWorkspace] = useState<Workspace | null>(null)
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

  const deleted = async (id: number) => {
    setDeletingWorkspace(null)
    clearActivityPages(userId, id)
    onDeleted(id)
    try {
      await onRefreshUser()
      setMessage('Workspace berhasil dihapus.')
    } catch {
      setMessage('Workspace berhasil dihapus, tetapi daftar belum diperbarui. Muat ulang halaman.')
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
      {deletingWorkspace && <WorkroomDeleteWorkspaceDialog key={deletingWorkspace.id} workspace={deletingWorkspace} onClose={() => setDeletingWorkspace(null)} onDeleted={(id) => { void deleted(id) }} />}
      {billingWorkspace && <WorkroomBillingDialog key={billingWorkspace.id} workspace={billingWorkspace} onClose={() => setBillingWorkspace(null)} onRefreshUser={onRefreshUser} />}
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
                  {workspace.plan === 'pro' && workspace.pro_expires_at && (
                    <p className="mt-1 text-xs text-[var(--wr-faint)]">Aktif sampai {new Date(workspace.pro_expires_at).toLocaleDateString('id-ID')}</p>
                  )}
                </div>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={active}
                    onClick={() => onOpenWorkspace(workspace.id)}
                    className="inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold text-[var(--wr-link)] ring-1 ring-[var(--wr-line)] transition hover:bg-[var(--wr-hover)] disabled:cursor-default disabled:opacity-60"
                  >
                    {active ? 'Sedang dibuka' : 'Buka workspace'}
                    {!active && <ArrowRight aria-hidden="true" size={14} />}
                  </button>
                  {workspace.role === 'owner' && (
                    <>
                      <button type="button" onClick={() => { setMessage(''); setBillingWorkspace(workspace) }} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[var(--wr-link)] hover:bg-[var(--wr-hover)]">
                        <Sparkles aria-hidden="true" size={14} /> {workspace.plan === 'pro' ? 'Kelola Pro' : 'Upgrade Pro'}
                      </button>
                      <button type="button" onClick={() => { setMessage(''); setDeletingWorkspace(workspace) }} aria-label={`Hapus workspace ${workspace.name}`} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[var(--wr-error-text)] hover:bg-[var(--wr-error)] focus-visible:outline-2 focus-visible:outline-[var(--wr-error-text)]">
                        <Trash2 aria-hidden="true" size={14} /> Hapus
                      </button>
                    </>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
