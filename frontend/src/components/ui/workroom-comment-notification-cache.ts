import type { CommentNotification } from '@/api/client'

const prefix = 'workroom:comment-notifications:v1:'
const maxAgeMs = 30 * 1000

export interface CommentNotificationPage {
  data: CommentNotification[]
  last_page: number
  unread_count: number
}

function key(userId: number, page: number) {
  return `${prefix}${userId}:${page}`
}

export function readCommentNotificationPage(userId: number, page: number): CommentNotificationPage | null {
  try {
    const raw = window.sessionStorage.getItem(key(userId, page))
    if (!raw) return null
    const entry: unknown = JSON.parse(raw)
    if (typeof entry !== 'object' || entry === null ||
      !('savedAt' in entry) || !('data' in entry) || !('last_page' in entry) || !('unread_count' in entry) ||
      typeof entry.savedAt !== 'number' || entry.savedAt > Date.now() || Date.now() - entry.savedAt > maxAgeMs ||
      !Array.isArray(entry.data) || typeof entry.last_page !== 'number' || typeof entry.unread_count !== 'number') return null
    return { data: entry.data as CommentNotification[], last_page: entry.last_page, unread_count: entry.unread_count }
  } catch {
    return null
  }
}

export function saveCommentNotificationPage(userId: number, page: number, value: CommentNotificationPage) {
  try {
    window.sessionStorage.setItem(key(userId, page), JSON.stringify({ ...value, savedAt: Date.now() }))
  } catch {
    // Browsing remains available when session storage is disabled or full.
  }
}

export function markCachedCommentNotificationRead(userId: number, id: number, readAt: string, unreadCount: number) {
  try {
    const scope = `${prefix}${userId}:`
    for (let index = 0; index < window.sessionStorage.length; index++) {
      const entryKey = window.sessionStorage.key(index)
      if (!entryKey?.startsWith(scope)) continue
      const raw = window.sessionStorage.getItem(entryKey)
      if (!raw) continue
      const entry: { data?: CommentNotification[]; savedAt?: number; unread_count?: number } = JSON.parse(raw)
      if (!Array.isArray(entry.data) || typeof entry.savedAt !== 'number') continue
      entry.data = entry.data.map((notification) => notification.id === id ? { ...notification, read_at: readAt } : notification)
      entry.unread_count = unreadCount
      window.sessionStorage.setItem(entryKey, JSON.stringify(entry))
    }
  } catch {
    clearCommentNotificationPages(userId)
  }
}

export function clearCommentNotificationPages(userId?: number) {
  try {
    const scope = userId === undefined ? prefix : `${prefix}${userId}:`
    for (let index = window.sessionStorage.length - 1; index >= 0; index--) {
      const entryKey = window.sessionStorage.key(index)
      if (entryKey?.startsWith(scope)) window.sessionStorage.removeItem(entryKey)
    }
  } catch {
    // No session storage available.
  }
}
