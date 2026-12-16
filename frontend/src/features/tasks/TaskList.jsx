import { useEffect, useState } from 'react'
import { getTasks } from '../../api/client'

const STATUS_LABEL = {
  todo: 'Belum dikerjakan',
  in_progress: 'Sedang dikerjakan',
  done: 'Selesai',
}

export default function TaskList({ workspaceId }) {
  const [result, setResult] = useState({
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
      .catch((requestError) => {
        if (active) {
          setResult({
            workspaceId,
            tasks: [],
            error: requestError.message,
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
