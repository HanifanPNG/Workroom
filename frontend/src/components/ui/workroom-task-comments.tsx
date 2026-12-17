import { useEffect, useState, type FormEvent } from 'react'
import { createTaskComment, getTaskComments, type TaskComment } from '@/api/client'

export default function WorkroomTaskComments({ workspaceId, taskId }: { workspaceId: number; taskId: number }) {
  const [comments, setComments] = useState<TaskComment[]>([])
  const [page, setPage] = useState(0)
  const [lastPage, setLastPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')

  const loadPage = async (nextPage: number) => {
    setLoading(true)
    setError('')
    try {
      const response = await getTaskComments(workspaceId, taskId, nextPage)
      setComments((current) => {
        const seen = new Set(current.map((comment) => comment.id))
        return nextPage === 1 ? response.data : [...current, ...response.data.filter((comment) => !seen.has(comment.id))]
      })
      setPage(nextPage)
      setLastPage(response.last_page)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Komentar belum dapat dimuat.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    getTaskComments(workspaceId, taskId)
      .then((response) => {
        if (!active) return
        setComments(response.data)
        setPage(1)
        setLastPage(response.last_page)
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Komentar belum dapat dimuat.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [workspaceId, taskId])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (sending || !body.trim()) return
    setSending(true)
    setSendError('')
    try {
      const response = await createTaskComment(workspaceId, taskId, body.trim())
      setComments((current) => [response.data, ...current])
      setBody('')
      if (page === 0) setPage(1)
    } catch (reason) {
      setSendError(reason instanceof Error ? reason.message : 'Komentar belum berhasil dikirim.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section aria-label="Komentar task" className="border-t border-[var(--wr-line)] pt-5">
      <h3 className="text-sm font-semibold">Komentar</h3>
      <form onSubmit={submit} className="mt-3 grid gap-2">
        <label htmlFor="wr-comment-body" className="sr-only">Tulis komentar task</label>
        <textarea
          id="wr-comment-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={2000}
          rows={3}
          placeholder="Tulis komentar untuk tim…"
          className="w-full resize-y rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 py-2.5 text-sm"
        />
        <button type="submit" disabled={sending || !body.trim()} className="justify-self-end rounded-full bg-[var(--wr-text)] px-4 py-2 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-50">
          {sending ? 'Mengirim…' : 'Kirim komentar'}
        </button>
        {sendError && <p role="alert" className="text-xs text-[var(--wr-error-text)]">{sendError}</p>}
      </form>
      {loading && <p role="status" className="mt-4 text-xs text-[var(--wr-faint)]">Memuat komentar…</p>}
      {error && <p role="alert" className="mt-4 text-xs text-[var(--wr-error-text)]">{error} <button type="button" onClick={() => void loadPage(page || 1)} className="font-semibold underline">Coba lagi</button></p>}
      {!loading && !error && comments.length === 0 && <p className="mt-4 text-xs text-[var(--wr-faint)]">Belum ada komentar.</p>}
      <ul className="mt-3 space-y-3">
        {comments.map((comment) => (
          <li key={comment.id} className="rounded-xl bg-[var(--wr-control)] p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <strong className="text-xs">{comment.author?.name ?? 'Pengguna tidak tersedia'}</strong>
              <time dateTime={comment.created_at} className="text-[11px] text-[var(--wr-faint)]">{new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(comment.created_at))}</time>
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-5">{comment.body}</p>
          </li>
        ))}
      </ul>
      {page < lastPage && <button type="button" disabled={loading} onClick={() => void loadPage(page + 1)} className="mt-3 text-xs font-semibold text-[var(--wr-link)] disabled:opacity-50">Muat komentar sebelumnya</button>}
    </section>
  )
}
