import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import {
  clearCommentNotificationPages,
  markCachedCommentNotificationRead,
  readCommentNotificationPage,
  saveCommentNotificationPage,
} from '../src/components/ui/workroom-comment-notification-cache.ts'

const entries = new Map()
globalThis.window = {
  sessionStorage: {
    get length() { return entries.size },
    key(index) { return [...entries.keys()][index] ?? null },
    getItem(key) { return entries.get(key) ?? null },
    setItem(key, value) { entries.set(key, value) },
    removeItem(key) { entries.delete(key) },
  },
}

beforeEach(() => entries.clear())

const notification = {
  id: 9, workspace: { id: 1, name: 'Tim' }, task: { id: 3, title: 'Task' },
  actor: 'Budi', read_at: null, created_at: '2026-12-17T10:00:00Z',
}
const page = { data: [notification], last_page: 2, unread_count: 1 }

test('pages are isolated by user and page and expire after 30 seconds', () => {
  saveCommentNotificationPage(1, 1, page)
  assert.deepEqual(readCommentNotificationPage(1, 1), page)
  assert.equal(readCommentNotificationPage(2, 1), null)
  assert.equal(readCommentNotificationPage(1, 2), null)

  const key = 'workroom:comment-notifications:v1:1:1'
  entries.set(key, JSON.stringify({ ...page, savedAt: Date.now() - 31_000 }))
  assert.equal(readCommentNotificationPage(1, 1), null)
})

test('marking read updates cached pages without extending their lifetime', () => {
  saveCommentNotificationPage(1, 1, page)
  saveCommentNotificationPage(1, 2, { ...page, data: [{ ...notification, id: 10 }] })
  const key = 'workroom:comment-notifications:v1:1:1'
  const savedAt = JSON.parse(entries.get(key)).savedAt

  markCachedCommentNotificationRead(1, 9, '2026-12-17T10:01:00Z', 0)

  assert.equal(readCommentNotificationPage(1, 1).data[0].read_at, '2026-12-17T10:01:00Z')
  assert.equal(readCommentNotificationPage(1, 1).unread_count, 0)
  assert.equal(readCommentNotificationPage(1, 2).data[0].read_at, null)
  assert.equal(JSON.parse(entries.get(key)).savedAt, savedAt)
  clearCommentNotificationPages(1)
  assert.equal(readCommentNotificationPage(1, 1), null)
})

test('corrupt storage falls back to fetching', () => {
  entries.set('workroom:comment-notifications:v1:1:1', '{invalid')
  assert.equal(readCommentNotificationPage(1, 1), null)
})
