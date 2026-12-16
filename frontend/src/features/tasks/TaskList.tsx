import { useEffect, useState } from 'react'
import { getTasks } from '../../api/client'
import type { Task } from '../../api/client'

const STATUS_LABEL: Record<string, string> = {
  todo: 'Belum dikerjakan',
  in_progress: 'Sedang dikerjakan',
  done: 'Selesai',
}

interface TaskResult {
  workspaceId: number | null
  tasks: Task[]
  error: string
}

export default function TaskList({ workspaceId }: { workspaceId: number }) {
  const [result, setResult] = useState<TaskResult>({
    workspaceId: null,
    tasks: [],
    error: '',
  })

  useEffect(() => {
    let active = true

    getTasks(workspaceId)
      .then((response) => {
        if (active) {
          setResult({
            workspaceId,
            tasks: response.data,
            error: '',
          })
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setResult({
            workspaceId,
            tasks: [],
            error: requestError instanceof Error ? requestError.message : 'Tugas gagal dimuat.',
          })
        }
      })

    // Jika workspace berubah sebelum request selesai, abaikan respons request lama.
    return () => {
      active = false
    }
  }, [workspaceId])

  // Saat ID berubah, data lama tidak ditampilkan sambil request baru berjalan.
  const loading = result.workspaceId !== workspaceId

  if (loading) {
    return <p>Memuat tugas…</p>
  }

  if (result.error) {
    return <p role="alert">{result.error}</p>
  }

  if (result.tasks.length === 0) {
    return <p>Belum ada tugas. Buat tugas pertama untuk timmu.</p>
  }

  return (
    <ul>
      {result.tasks.map((task) => (
        <li key={task.id}>
          <strong>{task.title}</strong>
          <span>{STATUS_LABEL[task.status] ?? task.status}</span>
          <span>{task.assignee?.name ?? 'Belum ditugaskan'}</span>
        </li>
      ))}
    </ul>
  )
}
