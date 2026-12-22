"use client"

import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  acceptWorkspaceInvitation,
  getPendingInvitations,
  getUnreadCommentNotificationCount,
  type IncomingInvitation,
  type WorkspaceTeam,
} from '@/api/client'
import WorkroomProjects from '@/components/ui/workroom-projects'
import WorkroomSettings from '@/components/ui/workroom-settings'
import WorkroomTaskDetails from '@/components/ui/workroom-task-details'
import WorkroomTasks, { type TaskScope } from '@/components/ui/workroom-tasks'
import { WorkroomDock, WorkroomHeader, WorkroomPageToolbar, type WorkroomView } from '@/components/ui/workroom-navigation'
import WorkroomNotifications from '@/components/ui/workroom-notifications'
import WorkroomOverview from '@/components/ui/workroom-overview'
import type { TaskFilter } from '@/components/ui/workroom-task-utils'
import WorkroomWorkspaces from '@/components/ui/workroom-workspaces'
import WorkroomVerificationBanner from '@/components/ui/workroom-verification-banner'
import type { NewTask, Project, Task, TaskDetailsInput, TaskStatus, User, Workspace } from '@/api/client'
import './workroom-dashboard.css'

type View = WorkroomView

interface WorkroomDashboardProps {
  user: User
  workspaces: Workspace[]
  workspace: Workspace | undefined
  tasks: Task[]
  projects: Project[]
  hasData: boolean
  hasProjects: boolean
  isLoading: boolean
  isRefreshing: boolean
  loadError: string
  projectError: string
  logoutError: string
  onSelectWorkspace: (id: number) => void
  onDeletedWorkspace: (id: number) => void
  onRefresh: () => void
  onUpdateTaskStatus: (taskId: number, status: TaskStatus) => Promise<void>
  onUpdateTaskAssignee: (taskId: number, assigneeId: number) => Promise<void>
  onUpdateTaskDetails: (taskId: number, details: TaskDetailsInput) => Promise<void>
  onCreateProject: (name: string, description: string) => Promise<void>
  onCreateTask: (projectId: number, task: NewTask) => Promise<void>
  onLogout: () => void
  onRefreshUser: () => Promise<User>
}

export default function WorkroomDashboard({
  user,
  workspaces,
  workspace,
  tasks,
  projects,
  hasData,
  hasProjects,
  isLoading,
  isRefreshing,
  loadError,
  projectError,
  logoutError,
  onSelectWorkspace,
  onDeletedWorkspace,
  onRefresh,
  onUpdateTaskStatus,
  onUpdateTaskAssignee,
  onUpdateTaskDetails,
  onCreateProject,
  onCreateTask,
  onLogout,
  onRefreshUser,
}: WorkroomDashboardProps) {
  const [view, setView] = useState<View>(() => {
    const params = new URLSearchParams(window.location.search)
    return params.has('invitation') ? 'notifications' : params.has('billing') ? 'workspaces' : 'overview'
  })
  const [settingsTab, setSettingsTab] = useState<'profile' | 'team' | 'activity'>('profile')
  const [invitations, setInvitations] = useState<IncomingInvitation[]>([])
  const [invitationReload, setInvitationReload] = useState(0)
  const [invitationsLoading, setInvitationsLoading] = useState(true)
  const [invitationError, setInvitationError] = useState('')
  const [invitationMessage, setInvitationMessage] = useState('')
  const [unreadCommentCount, setUnreadCommentCount] = useState(0)
  const [acceptingId, setAcceptingId] = useState<number | null>(null)
  const [filter, setFilter] = useState<TaskFilter>('all')
  const [taskScope, setTaskScope] = useState<TaskScope>('all')
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null)
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [taskMessage, setTaskMessage] = useState('')
  const [query, setQuery] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('workroom-dashboard-theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  const rootRef = useRef<HTMLDivElement>(null)
  const teamCache = useMemo(() => new Map<number, WorkspaceTeam>(), [])
  const transitioning = useRef(false)
  const reduceMotion = useReducedMotion()
  const notificationsOpen = view === 'notifications'
  useEffect(() => {
    let active = true
    getUnreadCommentNotificationCount()
      .then((response) => { if (active) setUnreadCommentCount(response.unread_count) })
      .catch(() => { /* Notification page still supports manual refresh. */ })
    return () => { active = false }
  }, [user.id, notificationsOpen, now])
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(interval)
  }, [])
  useEffect(() => {
    let active = true
    getPendingInvitations()
      .then((response) => {
        if (active) {
          setInvitations(response.data)
          setInvitationError('')
        }
      })
      .catch((reason: unknown) => {
        if (active) setInvitationError(reason instanceof Error ? reason.message : 'Undangan belum dapat dimuat.')
      })
      .finally(() => { if (active) setInvitationsLoading(false) })
    return () => { active = false }
  }, [notificationsOpen, invitationReload, user.email_verified])

  const acceptInvitation = async (id: number) => {
    if (acceptingId !== null) return
    setAcceptingId(id)
    setInvitationError('')
    setInvitationMessage('')
    try {
      await acceptWorkspaceInvitation(id)
      setInvitations((current) => current.filter((invitation) => invitation.id !== id))
      setInvitationMessage('Undangan diterima. Workspace baru sudah tersedia di menu Workspaces.')
      try {
        await onRefreshUser()
      } catch {
        setInvitationMessage('Undangan diterima, tetapi daftar workspace belum diperbarui. Muat ulang halaman.')
      }
    } catch (reason) {
      setInvitationError(reason instanceof Error ? reason.message : 'Undangan belum berhasil diterima.')
    } finally {
      setAcceptingId(null)
    }
  }
  const reminders = tasks
    .filter((task) => task.assignee?.id === user.id && task.status !== 'done' && task.due_date)
    .filter((task) => {
      const due = new Date(task.due_date ?? '').getTime()
      return Number.isFinite(due) && due <= now + 7 * 24 * 60 * 60 * 1000
    })
    .sort((a, b) => new Date(a.due_date ?? '').getTime() - new Date(b.due_date ?? '').getTime())
  const matchingTasks = tasks.filter((task) =>
    (selectedProjectId === null || task.project?.id === selectedProjectId) &&
    (filter === 'all' || task.status === filter) &&
    `${task.title} ${task.project?.name ?? ''} ${task.assignee?.name ?? ''}`
      .toLocaleLowerCase('id-ID')
      .includes(query.trim().toLocaleLowerCase('id-ID')),
  )
  const matchingMyTasks = matchingTasks.filter((task) => task.assignee?.id === user.id)
  const shownTasks = taskScope === 'mine' ? matchingMyTasks : matchingTasks
  const selectedTask = hasData ? tasks.find((task) => task.id === selectedTaskId) : undefined

  const submitTask = async (projectId: number, task: NewTask) => {
    await onCreateTask(projectId, task)
    setShowTaskForm(false)
    setTaskMessage('Task berhasil dibuat.')
  }

  const navigate = (next: View, projectId: number | null = null) => {
    if (projectId !== null) {
      setTaskScope('all')
      setFilter('all')
      setQuery('')
    }
    if (next === 'notifications' && view !== 'notifications') {
      setInvitationsLoading(true)
    }
    setSelectedProjectId(next === 'tasks' ? projectId : null)
    setView(next)
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' })
  }

  const selectWorkspace = (id: number) => {
    if (id === workspace?.id) return
    setSelectedProjectId(null)
    setShowTaskForm(false)
    setTaskMessage('')
    onSelectWorkspace(id)
  }

  const toggleTheme = (button: HTMLButtonElement) => {
    if (transitioning.current) return
    const next = theme === 'dark' ? 'light' : 'dark'
    const apply = () => {
      // Update the DOM before the transition captures its new snapshot.
      if (rootRef.current) rootRef.current.dataset.theme = next
      setTheme(next)
      try {
        window.localStorage.setItem('workroom-dashboard-theme', next)
      } catch {
        // Storage may be unavailable; the current session still changes theme.
      }
    }
    if (reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !document.startViewTransition) {
      apply()
      return
    }
    const rect = button.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    transitioning.current = true
    try {
      const transition = document.startViewTransition(apply)
      transition.ready.then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          {
            duration: 620,
            easing: 'cubic-bezier(.65,0,.35,1)',
            pseudoElement: '::view-transition-new(root)',
          },
        )
      }).catch(() => {
        // If the reveal is skipped, the theme change is still applied.
      })
      transition.finished.then(
        () => { transitioning.current = false },
        () => { transitioning.current = false },
      )
    } catch {
      transitioning.current = false
      apply()
    }
  }

  return (
    <div ref={rootRef} data-theme={theme} className="wr-dashboard relative isolate min-h-[100svh] overflow-x-clip font-medium">
      <div className="wr-mesh pointer-events-none fixed inset-0 -z-10" />
      <div className="mx-auto w-full max-w-[1600px] lg:pl-[98px]">
          <WorkroomDock view={view} theme={theme} invitationCount={invitations.length} hasReminders={reminders.length > 0} unreadCommentCount={unreadCommentCount} onNavigate={navigate} onToggleTheme={toggleTheme} />
         <WorkroomHeader user={user} workspace={workspace} view={view} onNavigate={navigate} />
         <main className="px-4 pb-28 sm:px-7 lg:px-9 lg:pb-12 xl:px-11">
           <WorkroomPageToolbar view={view} user={user} workspace={workspace} workspaces={workspaces} isLoading={isLoading} isRefreshing={isRefreshing} onSelectWorkspace={selectWorkspace} onRefresh={onRefresh} />

            {!user.email_verified && <WorkroomVerificationBanner onRefreshUser={onRefreshUser} />}
          {logoutError && (
            <p role="alert" className="mb-4 rounded-xl bg-[var(--wr-error)] px-4 py-3 text-[13px] text-[var(--wr-error-text)]">
              {logoutError}
            </p>
          )}
           {loadError && (view === 'overview' || view === 'tasks' || view === 'notifications') && (
            <p role="alert" className="mb-4 rounded-xl border border-[var(--wr-error-border)] bg-[var(--wr-error)] px-4 py-3 text-[13px] text-[var(--wr-error-text)]">
              {loadError}{' '}
              <button type="button" onClick={onRefresh} className="font-bold underline underline-offset-2">
                Coba lagi
              </button>
            </p>
          )}
           {projectError && view === 'projects' && (
             <p role="alert" className="mb-4 rounded-xl border border-[var(--wr-error-border)] bg-[var(--wr-error)] px-4 py-3 text-[13px] text-[var(--wr-error-text)]">
               {projectError}{' '}
               <button type="button" onClick={onRefresh} className="font-bold underline underline-offset-2">
                 Coba lagi
               </button>
             </p>
           )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -7 }}
              transition={{ duration: 0.25 }}
            >
              {view === 'overview' && (
                <WorkroomOverview
                  workspaces={workspaces}
                  workspace={workspace}
                  tasks={tasks}
                  projects={projects}
                  hasData={hasData}
                  hasProjects={hasProjects}
                  isLoading={isLoading}
                  onOpenWorkspaces={() => navigate('workspaces')}
                  onOpenTasks={() => navigate('tasks')}
                   onOpenTask={setSelectedTaskId}
                 />
              )}

              {view === 'projects' && (
                <WorkroomProjects
                  key={workspace?.id ?? 'none'}
                  workspace={workspace}
                  projects={projects}
                  tasks={tasks}
                  hasProjects={hasProjects}
                  hasData={hasData}
                  projectError={projectError}
                  loadError={loadError}
                  onCreateProject={onCreateProject}
                  onOpenProject={(id) => navigate('tasks', id)}
                />
              )}

              {view === 'tasks' && (
                <WorkroomTasks
                  workspace={workspace}
                  workspaces={workspaces}
                  projects={projects}
                  tasks={tasks}
                  shownTasks={shownTasks}
                  matchingCount={matchingTasks.length}
                  matchingMyCount={matchingMyTasks.length}
                  hasData={hasData}
                  hasProjects={hasProjects}
                  isLoading={isLoading}
                  projectError={projectError}
                  taskMessage={taskMessage}
                  showTaskForm={showTaskForm}
                  selectedProjectId={selectedProjectId}
                  taskScope={taskScope}
                  filter={filter}
                  query={query}
                  userId={user.id}
                  onUpdateStatus={onUpdateTaskStatus}
                  onRefresh={onRefresh}
                  onOpenTaskForm={() => { setShowTaskForm(true); setTaskMessage('') }}
                  onCancelTaskForm={() => setShowTaskForm(false)}
                  onCreateTask={submitTask}
                  onClearProject={() => setSelectedProjectId(null)}
                  onScopeChange={setTaskScope}
                  onFilterChange={setFilter}
                  onQueryChange={setQuery}
                  onOpenTask={setSelectedTaskId}
                />
              )}

              {view === 'workspaces' && (
                <WorkroomWorkspaces
                  workspaces={workspaces}
                  quota={user.workspace_quota}
                  activeWorkspaceId={workspace?.id}
                  userId={user.id}
                  onRefreshUser={onRefreshUser}
                  onDeleted={(id) => {
                    setSelectedTaskId(null)
                    setSelectedProjectId(null)
                    setShowTaskForm(false)
                    onDeletedWorkspace(id)
                  }}
                  onOpenWorkspace={(id) => { selectWorkspace(id); navigate('overview') }}
                />
              )}

              {view === 'settings' && (
                <WorkroomSettings
                  tab={settingsTab}
                  onSelectTab={setSettingsTab}
                  user={user}
                  workspace={workspace}
                  workspaces={workspaces}
                  teamCache={teamCache}
                  onSelectWorkspace={selectWorkspace}
                  onRefreshUser={onRefreshUser}
                  onLogout={onLogout}
                />
              )}

              {view === 'notifications' && (
                <WorkroomNotifications
                  userId={user.id}
                  invitations={invitations}
                  invitationsLoading={invitationsLoading}
                  invitationError={invitationError}
                  invitationMessage={invitationMessage}
                  acceptingId={acceptingId}
                  emailVerified={!!user.email_verified}
                  reminders={reminders}
                  now={now}
                  isLoading={isLoading}
                  hasData={hasData}
                  onReloadInvitations={() => { setInvitationsLoading(true); setInvitationReload((value) => value + 1) }}
                  onAcceptInvitation={acceptInvitation}
                  onOpenTask={setSelectedTaskId}
                  onOpenCommentTask={(workspaceId, taskId) => {
                    if (!workspaces.some((item) => item.id === workspaceId)) return
                    if (workspace?.id !== workspaceId) selectWorkspace(workspaceId)
                    setSelectedTaskId(taskId)
                  }}
                  onUnreadCommentCountChange={setUnreadCommentCount}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      {selectedTask && workspace && (
        <WorkroomTaskDetails
          key={`${workspace?.id}-${selectedTask.id}`}
          task={selectedTask}
          currentUserId={user.id}
          workspaceId={workspace.id}
          canAssign={workspace.role === 'owner'}
          canEdit={workspace.role === 'owner' || selectedTask.creator?.id === user.id}
          onClose={() => setSelectedTaskId(null)}
          onUpdateStatus={onUpdateTaskStatus}
          onUpdateAssignee={onUpdateTaskAssignee}
          onUpdateDetails={onUpdateTaskDetails}
        />
      )}
    </div>
  )
}
