import { useEffect, useState } from 'react'
import { createProject, createTask, getProjects, getTasks, updateTaskAssignee, updateTaskDetails, updateTaskStatus, type NewTask, type Project, type Task, type TaskDetailsInput, type TaskStatus, type User } from '@/api/client'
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

interface ProjectResult {
  workspaceId: number
  projects: Project[]
}

export default function Dashboard({ user, onLogout, onRefreshUser }: DashboardProps) {
  const [deletedWorkspaceIds, setDeletedWorkspaceIds] = useState<number[]>([])
  const workspaces = (user.workspaces ?? []).filter((workspace) => !deletedWorkspaceIds.includes(workspace.id))
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<number | null>(
    workspaces[0]?.id ?? null,
  )
  const [result, setResult] = useState<TaskResult | null>(null)
  const [projectResult, setProjectResult] = useState<ProjectResult | null>(null)
  const [projectError, setProjectError] = useState('')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [logoutError, setLogoutError] = useState('')
  const [requestVersion, setRequestVersion] = useState(0)
  const [projectRefreshVersion, setProjectRefreshVersion] = useState(0)
  const [taskRefreshVersion, setTaskRefreshVersion] = useState(0)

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
  }, [workspaceId, requestVersion, taskRefreshVersion])

  useEffect(() => {
    if (workspaceId === null) return

    let active = true
    getProjects(workspaceId)
      .then((response) => {
        if (!active) return
        setProjectResult({ workspaceId, projects: response.data })
        setProjectError('')
      })
      .catch((error: unknown) => {
        if (active) setProjectError(error instanceof Error ? error.message : 'Project belum dapat dimuat.')
      })

    return () => {
      active = false
    }
  }, [workspaceId, requestVersion, projectRefreshVersion])

  const refreshTasks = () => {
    setIsRefreshing(true)
    setLoadError('')
    setProjectError('')
    setRequestVersion((version) => version + 1)
  }

  const changeWorkspace = (id: number) => {
    if (id === workspaceId) return
    setSelectedWorkspaceId(id)
    setLoadError('')
    setProjectError('')
    setResult(null)
    setProjectResult(null)
    setIsRefreshing(false)
  }

  const handleWorkspaceDeleted = (id: number) => {
    setDeletedWorkspaceIds((current) => [...current, id])
    setSelectedWorkspaceId((current) => current === id ? null : current)
    setResult((current) => current?.workspaceId === id ? null : current)
    setProjectResult((current) => current?.workspaceId === id ? null : current)
    setLoadError('')
    setProjectError('')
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

  const handleAssigneeChange = async (taskId: number, assigneeId: number) => {
    if (workspaceId === null || workspace?.role !== 'owner') {
      throw new Error('Hanya owner workspace yang dapat menetapkan penanggung jawab.')
    }

    const updated = await updateTaskAssignee(workspaceId, taskId, assigneeId)
    setResult((current) => current?.workspaceId === workspaceId
      ? { ...current, tasks: current.tasks.map((task) => task.id === taskId ? updated.data : task) }
      : current)
  }

  const handleDetailsChange = async (taskId: number, details: TaskDetailsInput) => {
    if (workspaceId === null || (workspace?.role !== 'owner' && result?.tasks.find((task) => task.id === taskId)?.creator?.id !== user.id)) {
      throw new Error('Hanya owner atau pembuat task yang dapat mengubah detail.')
    }

    const updated = await updateTaskDetails(workspaceId, taskId, details)
    setResult((current) => current?.workspaceId === workspaceId
      ? { ...current, tasks: current.tasks.map((task) => task.id === taskId ? updated.data : task) }
      : current)
  }

  const handleCreateProject = async (name: string, description: string) => {
    if (workspaceId === null || workspace?.role !== 'owner') {
      throw new Error('Hanya owner workspace yang dapat membuat project.')
    }

    const created = await createProject(workspaceId, name, description)
    setProjectResult((current) => current?.workspaceId === workspaceId
      ? { ...current, projects: [created.data, ...current.projects] }
      : { workspaceId, projects: [created.data] })
    setProjectRefreshVersion((version) => version + 1)
  }

  const handleCreateTask = async (projectId: number, task: NewTask) => {
    if (workspaceId === null || projectResult?.workspaceId !== workspaceId || !projectResult.projects.some((project) => project.id === projectId)) {
      throw new Error('Pilih project dari workspace aktif.')
    }

    const created = await createTask(workspaceId, projectId, task)
    setResult((current) => current?.workspaceId === workspaceId
      ? { ...current, tasks: [created.data, ...current.tasks] }
      : { workspaceId, tasks: [created.data] })
    setTaskRefreshVersion((version) => version + 1)
  }

  const hasData = result?.workspaceId === workspaceId
  const hasProjects = projectResult?.workspaceId === workspaceId

  return (
    <WorkroomDashboard
      user={user}
      workspaces={workspaces}
      workspace={workspace}
      tasks={hasData ? result.tasks : []}
      projects={hasProjects ? projectResult.projects : []}
      hasData={hasData}
      hasProjects={hasProjects}
      isLoading={workspaceId !== null && !hasData && !loadError}
      isRefreshing={isRefreshing}
      loadError={loadError}
      projectError={projectError}
      logoutError={logoutError}
      onSelectWorkspace={changeWorkspace}
      onDeletedWorkspace={handleWorkspaceDeleted}
      onRefresh={refreshTasks}
      onUpdateTaskStatus={handleStatusChange}
      onUpdateTaskAssignee={handleAssigneeChange}
      onUpdateTaskDetails={handleDetailsChange}
      onCreateProject={handleCreateProject}
      onCreateTask={handleCreateTask}
      onLogout={handleLogout}
      onRefreshUser={onRefreshUser}
    />
  )
}
