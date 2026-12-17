import { useEffect, useState } from 'react'
import { LoaderCircle, RefreshCw } from 'lucide-react'
import { getCommentNotifications, markCommentNotificationRead, type CommentNotification } from '@/api/client'
import {
  clearCommentNotificationPages,
  markCachedCommentNotificationRead,
  readCommentNotificationPage,
  saveCommentNotificationPage,
} from './workroom-comment-notification-cache'

export default function WorkroomCommentNotifications({ userId, onOpenTask, onUnreadCountChange }: {
  userId: number
  onOpenTask: (workspaceId: number, taskId: number) => void
  onUnreadCountChange: (count: number) => void
}) {
  const [initialPage] = useState(() => readCommentNotificationPage(userId, 1))
  const [notifications, setNotifications] = useState<CommentNotification[]>(initialPage?.data ?? [])
  const [page, setPage] = useState(initialPage ? 1 : 0)
  const [lastPage, setLastPage] = useState(initialPage?.last_page ?? 1)
  const [loading, setLoading] = useState(!initialPage)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [openingId, setOpeningId] = useState<number | null>(null)

  useEffect(() => {
    if (reload === 0 && readCommentNotificationPage(userId, 1)) return
    let active = true
    getCommentNotifications()
      .then((response) => {
        if (!active) return
        setNotifications(response.data)
        setPage(1)
        setLastPage(response.last_page)
        saveCommentNotificationPage(userId, 1, response)
        onUnreadCountChange(response.unread_count)
        setError('')
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Notifikasi komentar belum dapat dimuat.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [reload, onUnreadCountChange, userId])

  const loadMore = async () => {
    if (loading || page >= lastPage) return
    setLoading(true)
    setError('')
    const cached = readCommentNotificationPage(userId, page + 1)
    try {
      const response = cached ?? await getCommentNotifications(page + 1)
      if (!cached) saveCommentNotificationPage(userId, page + 1, response)
      setNotifications((current) => {
        const seen = new Set(current.map((notification) => notification.id))
        return [...current, ...response.data.filter((notification) => !seen.has(notification.id))]
      })
      setPage(page + 1)
      setLastPage(response.last_page)
      if (!cached) onUnreadCountChange(response.unread_count)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Notifikasi komentar belum dapat dimuat.')
    } finally {
      setLoading(false)
    }
  }

  const open = async (notification: CommentNotification) => {
    if (openingId !== null) return
    if (notification.read_at === null) {
      setOpeningId(notification.id)
      try {
        const response = await markCommentNotificationRead(notification.id)
        setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, read_at: response.read_at } : item))
        markCachedCommentNotificationRead(userId, notification.id, response.read_at, response.unread_count)
        onUnreadCountChange(response.unread_count)
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Notifikasi belum dapat ditandai dibaca.')
      } finally {
        setOpeningId(null)
      }
    }
    onOpenTask(notification.workspace.id, notification.task.id)
  }

  return (
    <section className="wr-panel overflow-hidden" aria-label="Komentar task">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--wr-line)] px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-base font-semibold">Komentar task</h2>
          <p className="mt-1 text-xs text-[var(--wr-faint)]">Komentar baru pada task yang kamu buat atau tangani.</p>
        </div>
        <button type="button" aria-label="Muat ulang notifikasi komentar" title="Muat ulang notifikasi komentar" disabled={loading} onClick={() => { clearCommentNotificationPages(userId); setLoading(true); setReload((current) => current + 1) }} className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--wr-control)] hover:bg-[var(--wr-hover)] disabled:opacity-50">
          <RefreshCw aria-hidden="true" size={16} />
        </button>
      </div>
      {loading && page === 0 && <p role="status" className="flex items-center gap-2 px-5 py-5 text-xs text-[var(--wr-faint)]"><LoaderCircle aria-hidden="true" size={16} className="animate-spin motion-reduce:animate-none" /> Memuat komentar…</p>}
      {error && <p role="alert" className="px-5 py-3 text-xs text-[var(--wr-error-text)]">{error}</p>}
      {!loading && !error && notifications.length === 0 && <p className="px-5 py-5 text-sm text-[var(--wr-faint)]">Belum ada komentar baru untuk task-mu.</p>}
      <ul className="divide-y divide-[var(--wr-line)]">
        {notifications.map((notification) => (
          <li key={notification.id}>
            <button type="button" disabled={openingId !== null} onClick={() => void open(notification)} className={`flex w-full flex-wrap items-start justify-between gap-2 px-5 py-4 text-left hover:bg-[var(--wr-hover)] focus-visible:outline-2 focus-visible:outline-[var(--wr-link)] disabled:opacity-60 sm:px-6 ${notification.read_at === null ? 'bg-[var(--wr-hover)]' : ''}`}>
              <span className="min-w-0">
                <span className="block text-sm">
                  {notification.read_at === null && <span aria-label="Belum dibaca" className="mr-2 inline-block size-2 rounded-full bg-[var(--wr-link)]" />}
                  <strong>{notification.actor}</strong> mengomentari task <strong>{notification.task.title}</strong>
                </span>
                <span className="mt-1 block text-xs text-[var(--wr-faint)]">{notification.workspace.name}</span>
              </span>
              <time dateTime={notification.created_at} className="text-xs text-[var(--wr-faint)]">{new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(notification.created_at))}</time>
            </button>
          </li>
        ))}
      </ul>
      {page < lastPage && <button type="button" onClick={() => void loadMore()} disabled={loading} className="mx-5 my-4 text-xs font-semibold text-[var(--wr-link)] disabled:opacity-50">{loading ? 'Memuat…' : 'Muat komentar sebelumnya'}</button>}
    </section>
  )
}
