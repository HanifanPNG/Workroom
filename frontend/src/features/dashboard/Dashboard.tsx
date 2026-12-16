import { useEffect, useState } from 'react'
import { getTasks, updateTaskStatus, type Task, type TaskStatus, type User } from '@/api/client'
import WorkroomDashboard from '@/components/ui/workroom-dashboard'

interface DashboardProps {
  user: User
  onLogout: () => Promise<void>
  onRefreshUser: () => Promise<User>
}

interface TaskResult {
  workspaceId: number
  tasks: Task[]
}

export default function Dashboard({ user, onLogout, onRefreshUser }: DashboardProps) {
  const workspaces = user.workspaces ?? []
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<number | null>(
    workspaces[0]?.id ?? null,
  )
  const [result, setResult] = useState<TaskResult | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [logoutError, setLogoutError] = useState('')
  const [requestVersion, setRequestVersion] = useState(0)

  const workspaceId = workspaces.some((workspace) => workspace.id === selectedWorkspaceId)
    ? selectedWorkspaceId
    : (workspaces[0]?.id ?? null)
  const workspace = workspaces.find((item) => item.id === workspaceId)

  useEffect(() => {
    if (workspaceId === null) return

    let active = true
    getTasks(workspaceId)
      .then((response) => {
        if (!active) return
        setResult({ workspaceId, tasks: response.data })
        setLoadError('')
      })
      .catch((error: unknown) => {
        if (!active) return
        setLoadError(error instanceof Error ? error.message : 'Tugas belum dapat dimuat.')
      })
      .finally(() => {
        if (active) setIsRefreshing(false)
      })

    // Jangan gunakan data workspace lama jika pengguna pindah sebelum request selesai.
    return () => {
      active = false
    }
  }, [workspaceId, requestVersion])

  const refreshTasks = () => {
    setIsRefreshing(true)
    setLoadError('')
    setRequestVersion((version) => version + 1)
  }

  const changeWorkspace = (id: number) => {
    if (id === workspaceId) return
    setSelectedWorkspaceId(id)
    setLoadError('')
    setResult(null)
    setIsRefreshing(false)
  }

  const handleLogout = async () => {
    setLogoutError('')
    try {
      await onLogout()
    } catch {
      setLogoutError('Belum berhasil keluar. Coba lagi, ya.')
    }
  }

  const handleStatusChange = async (taskId: number, status: TaskStatus) => {
    if (workspaceId === null) throw new Error('Pilih workspace terlebih dahulu.')
    const updated = await updateTaskStatus(workspaceId, taskId, status)
    setResult((current) => current?.workspaceId === workspaceId
      ? { ...current, tasks: current.tasks.map((task) => task.id === taskId ? updated.data : task) }
      : current)
  }

  const hasData = result?.workspaceId === workspaceId

  return (
    <WorkroomDashboard
      user={user}
      workspaces={workspaces}
      workspace={workspace}
      tasks={hasData ? result.tasks : []}
      hasData={hasData}
      isLoading={workspaceId !== null && !hasData && !loadError}
      isRefreshing={isRefreshing}
      loadError={loadError}
      logoutError={logoutError}
      onSelectWorkspace={changeWorkspace}
      onRefresh={refreshTasks}
      onUpdateTaskStatus={handleStatusChange}
      onLogout={handleLogout}
      onRefreshUser={onRefreshUser}
    />
  )
}
