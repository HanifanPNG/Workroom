import type { WorkspaceActivity } from '@/api/client'

const prefix = 'workroom:activities:v1:'
const maxAgeMs = 2 * 60 * 1000

export interface ActivityPage {
  data: WorkspaceActivity[]
  last_page: number
}

function key(userId: number, workspaceId: number, role: string, category: string, page: number) {
  return `${prefix}${userId}:${workspaceId}:${role}:${category || 'all'}:${page}`
}

export function readActivityPage(userId: number, workspaceId: number, role: string, category: string, page: number): ActivityPage | null {
  try {
    const cached = window.sessionStorage.getItem(key(userId, workspaceId, role, category, page))
    if (!cached) return null
    const entry: unknown = JSON.parse(cached)
    if (typeof entry !== 'object' || entry === null || !('savedAt' in entry) || !('data' in entry) || !('last_page' in entry) ||
      typeof entry.savedAt !== 'number' || Date.now() - entry.savedAt > maxAgeMs ||
      !Array.isArray(entry.data) || typeof entry.last_page !== 'number') return null
    return { data: entry.data as WorkspaceActivity[], last_page: entry.last_page }
  } catch {
    return null
  }
}

export function saveActivityPage(userId: number, workspaceId: number, role: string, category: string, page: number, value: ActivityPage) {
  try {
    window.sessionStorage.setItem(key(userId, workspaceId, role, category, page), JSON.stringify({ ...value, savedAt: Date.now() }))
  } catch {
    // Storage can be disabled or full; API loading remains available.
  }
}

export function clearActivityPages(userId?: number, workspaceId?: number) {
  try {
    const scope = userId === undefined ? prefix : `${prefix}${userId}:${workspaceId === undefined ? '' : `${workspaceId}:`}`
    for (let index = window.sessionStorage.length - 1; index >= 0; index--) {
      const entryKey = window.sessionStorage.key(index)
      if (entryKey?.startsWith(scope)) window.sessionStorage.removeItem(entryKey)
    }
  } catch {
    // No session storage available.
  }
}
