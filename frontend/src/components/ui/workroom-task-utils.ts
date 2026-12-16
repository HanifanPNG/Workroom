export type TaskFilter = 'all' | 'todo' | 'in_progress' | 'done'

export const filters: { id: TaskFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'todo', label: 'Belum mulai' },
  { id: 'in_progress', label: 'Dalam proses' },
  { id: 'done', label: 'Selesai' },
]

export function formatTaskDate(value: string | null | undefined) {
  if (!value) return 'Belum ditentukan'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Belum ditentukan'
    : new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(date)
}
