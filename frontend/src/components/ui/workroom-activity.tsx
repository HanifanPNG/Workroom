import { useEffect, useState } from 'react'
import { getWorkspaceActivities, type Workspace, type WorkspaceActivity } from '@/api/client'

const labels: Record<string, string> = {
  'workspace.created': 'membuat workspace',
  'workspace.owner_transferred': 'memindahkan kepemilikan ke',
  'invitation.created': 'mengundang',
  'invitation.resent': 'mengirim ulang undangan ke',
  'invitation.cancelled': 'membatalkan undangan untuk',
  'member.joined': 'bergabung dengan workspace',
  'member.left': 'keluar dari workspace',
  'member.removed': 'menghapus anggota',
  'project.created': 'membuat project',
  'task.created': 'membuat task',
  'task.updated': 'memperbarui task',
  'task.status_changed': 'mengubah status task',
  'task.assignee_changed': 'mengubah penanggung jawab task',
}

export default function WorkroomActivity({ workspace }: { workspace?: Workspace }) {
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const [activities, setActivities] = useState<WorkspaceActivity[]>([])
  const [lastPage, setLastPage] = useState(1)
  const [loading, setLoading] = useState(Boolean(workspace))
  const [error, setError] = useState('')

  const workspaceId = workspace?.id
  useEffect(() => {
    if (!workspaceId) return
    let active = true
    getWorkspaceActivities(workspaceId, page, category)
      .then((response) => {
        if (!active) return
        setActivities(response.data)
        setLastPage(response.last_page)
        setError('')
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Aktivitas belum dapat dimuat.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [workspaceId, page, category])

  return (
    <section className="wr-panel p-5 sm:p-6" aria-label="Aktivitas workspace">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Aktivitas</h2>
          <p className="mt-1 text-xs text-[var(--wr-faint)]">Perubahan terbaru di workspace ini.</p>
        </div>
        <label className="text-xs text-[var(--wr-muted)]">
          <span className="sr-only">Filter aktivitas</span>
          <select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); setLoading(true) }} className="h-9 rounded-full border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 text-xs">
            <option value="">Semua</option>
            <option value="member">Anggota</option>
            {workspace?.role === 'owner' && <option value="invitation">Undangan</option>}
            <option value="project">Project</option>
            <option value="task">Task</option>
          </select>
        </label>
      </div>
      {error && <p role="alert" className="mt-5 text-xs text-[var(--wr-error-text)]">{error}</p>}
      {loading && <p role="status" className="mt-5 text-xs text-[var(--wr-muted)]">Memuat aktivitas…</p>}
      {!loading && !error && activities.length === 0 && <p className="mt-5 text-xs text-[var(--wr-muted)]">Belum ada aktivitas.</p>}
      {!loading && !error && (
        <ul className="mt-4 divide-y divide-[var(--wr-line)]">
          {activities.map((activity) => (
            <li key={activity.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-sm">
              <span><strong>{activity.actor}</strong> {labels[activity.action] ?? 'melakukan perubahan'} {activity.metadata.name ?? activity.metadata.email ?? ''}</span>
              <time dateTime={activity.created_at} className="text-xs text-[var(--wr-faint)]">{new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(activity.created_at))}</time>
            </li>
          ))}
        </ul>
      )}
      {lastPage > 1 && (
        <div className="mt-4 flex items-center justify-end gap-3 text-xs">
          <button type="button" disabled={page === 1 || loading} onClick={() => { setPage((value) => value - 1); setLoading(true) }} className="font-semibold disabled:opacity-40">Sebelumnya</button>
          <span>{page} / {lastPage}</span>
          <button type="button" disabled={page >= lastPage || loading} onClick={() => { setPage((value) => value + 1); setLoading(true) }} className="font-semibold disabled:opacity-40">Berikutnya</button>
        </div>
      )}
    </section>
  )
}
