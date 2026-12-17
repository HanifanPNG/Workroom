import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { getWorkspaceActivities, type Workspace, type WorkspaceActivity } from '@/api/client'
import { clearActivityPages, readActivityPage, saveActivityPage, type ActivityPage } from './workroom-activity-cache'

const labels: Record<string, string> = {
  'workspace.created': 'membuat workspace',
  'workspace.owner_transferred': 'memindahkan kepemilikan ke',
  'invitation.created': 'mengundang',
  'invitation.resent': 'mengirim ulang undangan ke',
  'invitation.cancelled': 'membatalkan undangan untuk',
  'member.removed': 'menghapus anggota',
  'project.created': 'membuat project',
  'task.created': 'membuat task',
  'task.updated': 'memperbarui task',
  'task.commented': 'mengomentari task',
  'task.status_changed': 'mengubah status task',
  'task.assignee_changed': 'mengubah penanggung jawab task',
}

function activityDescription(activity: WorkspaceActivity, workspaceName?: string): string {
  if (activity.action === 'member.joined') {
    return `bergabung dengan workspace ${workspaceName ?? 'ini'}`
  }
  if (activity.action === 'member.left') {
    return `keluar dari workspace ${workspaceName ?? 'ini'}`
  }

  const detail = activity.action.startsWith('task.')
    ? activity.metadata.title
    : activity.metadata.name ?? activity.metadata.email

  return [labels[activity.action] ?? 'melakukan perubahan', detail].filter(Boolean).join(' ')
}

export default function WorkroomActivity({ workspace, userId }: { workspace?: Workspace; userId: number }) {
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<ActivityPage | null>(() =>
    workspace ? readActivityPage(userId, workspace.id, workspace.role, '', 1) : null)
  const [loading, setLoading] = useState(Boolean(workspace) && !result)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  const workspaceId = workspace?.id
  const role = workspace?.role ?? ''
  const activities = result?.data ?? []
  const lastPage = result?.last_page ?? 1
  useEffect(() => {
    if (!workspaceId) return
    if (readActivityPage(userId, workspaceId, role, category, page)) return
    let active = true
    getWorkspaceActivities(workspaceId, page, category)
      .then((response) => {
        if (!active) return
        setResult(response)
        setError('')
        saveActivityPage(userId, workspaceId, role, category, page, response)
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Aktivitas belum dapat dimuat.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [workspaceId, userId, role, page, category, reload])

  const selectPage = (nextPage: number, nextCategory = category) => {
    const cached = workspaceId ? readActivityPage(userId, workspaceId, role, nextCategory, nextPage) : null
    setResult(cached)
    setLoading(!cached)
    setError('')
    setCategory(nextCategory)
    setPage(nextPage)
  }

  const refresh = () => {
    if (!workspaceId || loading) return
    clearActivityPages(userId, workspaceId)
    setResult(null)
    setLoading(true)
    setReload((value) => value + 1)
  }

  return (
    <section className="wr-panel p-5 sm:p-6" aria-label="Aktivitas workspace">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Aktivitas</h2>
          <p className="mt-1 text-xs text-[var(--wr-faint)]">Perubahan terbaru di workspace ini.</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-xs text-[var(--wr-muted)]">
            <span className="sr-only">Filter aktivitas</span>
            <select value={category} onChange={(event) => selectPage(1, event.target.value)} className="h-9 rounded-full border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 text-xs">
              <option value="">Semua</option>
              <option value="member">Anggota</option>
              {workspace?.role === 'owner' && <option value="invitation">Undangan</option>}
              <option value="project">Project</option>
              <option value="task">Task</option>
            </select>
          </label>
          <button
            type="button"
            onClick={refresh}
            disabled={!workspaceId || loading}
            aria-label="Muat ulang aktivitas"
            title="Muat ulang aktivitas"
            className="grid size-9 place-items-center rounded-full bg-[var(--wr-control)] text-[var(--wr-link)] transition-colors hover:bg-[var(--wr-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wr-link)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw aria-hidden="true" size={16} strokeWidth={2} className={loading ? 'animate-spin motion-reduce:animate-none' : undefined} />
          </button>
        </div>
      </div>
      {error && <p role="alert" className="mt-5 text-xs text-[var(--wr-error-text)]">{error}</p>}
      {loading && <p role="status" className="mt-5 text-xs text-[var(--wr-muted)]">Memuat aktivitas…</p>}
      {!loading && !error && activities.length === 0 && <p className="mt-5 text-xs text-[var(--wr-muted)]">Belum ada aktivitas.</p>}
      {!loading && !error && (
        <ul className="mt-4 divide-y divide-[var(--wr-line)]">
          {activities.map((activity) => (
            <li key={activity.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-sm">
              <span><strong>{activity.actor}</strong> {activityDescription(activity, workspace?.name)}</span>
              <time dateTime={activity.created_at} className="text-xs text-[var(--wr-faint)]">{new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(activity.created_at))}</time>
            </li>
          ))}
        </ul>
      )}
      {lastPage > 1 && (
        <div className="mt-4 flex items-center justify-end gap-3 text-xs">
          <button type="button" disabled={page === 1 || loading} onClick={() => selectPage(page - 1)} className="font-semibold disabled:opacity-40">Sebelumnya</button>
          <span>{page} / {lastPage}</span>
          <button type="button" disabled={page >= lastPage || loading} onClick={() => selectPage(page + 1)} className="font-semibold disabled:opacity-40">Berikutnya</button>
        </div>
      )}
    </section>
  )
}
