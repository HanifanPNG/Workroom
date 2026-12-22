import axios, { type AxiosRequestConfig } from 'axios'

export interface User {
  id: number
  name: string
  email: string
  email_verified: boolean
  workspaces?: Workspace[]
  workspace_quota: {
    owned: number
    max_owned: number
    free_owned: number
    max_free: number
  }
}

export interface Workspace {
  id: number
  name: string
  slug: string
  plan: string
  pro_expires_at?: string | null
  role: string
  limits: { projects: number; members: number }
}

export interface Project {
  id: number
  name: string
  description: string | null
}

export interface TeamMember {
  id: number
  name: string
  email: string
  role: string
}

export interface TeamInvitation {
  id: number
  email: string
  expires_at: string
  created_at?: string
  email_sent?: boolean
}

export interface WorkspaceTeam {
  members: TeamMember[]
  invitations: TeamInvitation[]
  quota: { used: number; limit: number }
}

export interface IncomingInvitation {
  id: number
  workspace: { id: number; name: string }
  expires_at: string
}

export interface CommentNotification {
  id: number
  workspace: { id: number; name: string }
  task: { id: number; title: string }
  actor: string
  read_at: string | null
  created_at: string
}

export function getCommentNotifications(page = 1) {
  return request<{ data: CommentNotification[]; last_page: number; unread_count: number }>('/api/task-comment-notifications', { params: { page } })
}

export function getUnreadCommentNotificationCount() {
  return request<{ unread_count: number }>('/api/task-comment-notifications/unread-count')
}

export function markCommentNotificationRead(id: number) {
  return request<{ read_at: string; unread_count: number }>(`/api/task-comment-notifications/${id}/read`, { method: 'PATCH' })
}

export interface WorkspaceActivity {
  id: number
  actor: string
  action: string
  metadata: Record<string, string>
  created_at: string
}

export function getWorkspaceActivities(workspaceId: number, page: number, category: string) {
  const params = new URLSearchParams({ page: String(page) })
  if (category) params.set('category', category)
  return request<{ data: WorkspaceActivity[]; current_page: number; last_page: number }>(`/api/workspaces/${workspaceId}/activities?${params}`)
}

export interface ApiEnvelope<T> {
  data: T
  message?: string
}

interface ApiErrorBody {
  message?: string
  errors?: Record<string, string[]>
}

export class ApiError extends Error {
  status?: number
  errors: Record<string, string[]>

  constructor(message: string, status?: number, errors: Record<string, string[]> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

const api = axios.create({
  baseURL: API_URL,
  // Cookie session Laravel harus ikut pada request React → Laravel.
  withCredentials: true,
  // Axios membaca cookie XSRF-TOKEN dan mengirim header X-XSRF-TOKEN.
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

async function request<T>(path: string, options: AxiosRequestConfig = {}): Promise<T> {
  try {
    const response = await api.request({
      url: path,
      ...options,
    })

    return response.data
  } catch (axiosError) {
    if (!axios.isAxiosError(axiosError)) {
      throw axiosError
    }

    const body = axiosError.response?.data as ApiErrorBody | undefined

    // Komponen form dapat membaca status HTTP dan error untuk setiap field.
    throw new ApiError(
      body?.message ?? 'Permintaan belum berhasil. Coba lagi, ya.',
      axiosError.response?.status,
      body?.errors,
    )
  }
}

export async function login(email: string, password: string) {
  // Laravel memberi cookie CSRF sebelum menerima request yang mengubah data.
  await request<void>('/sanctum/csrf-cookie')

  return request<ApiEnvelope<User>>('/api/login', {
    method: 'POST',
    data: { email, password },
  })
}

export async function register(name: string, email: string, password: string, passwordConfirmation: string) {
  await request<void>('/sanctum/csrf-cookie')

  return request<ApiEnvelope<User>>('/api/register', {
    method: 'POST',
    data: { name, email, password, password_confirmation: passwordConfirmation },
  })
}

export async function resendVerificationEmail() {
  await request<void>('/sanctum/csrf-cookie')
  return request<{ message: string }>('/api/email/verification-notification', { method: 'POST' })
}

export function getMe() {
  return request<ApiEnvelope<User>>('/api/me')
}

export function logout() {
  return request<void>('/api/logout', { method: 'POST' })
}

export function createWorkspace(name: string) {
  return request<ApiEnvelope<Pick<Workspace, 'id'>>>('/api/workspaces', {
    method: 'POST',
    data: { name },
  })
}

export function deleteWorkspace(workspaceId: number, name: string) {
  return request<{ message: string }>(`/api/workspaces/${workspaceId}`, {
    method: 'DELETE',
    data: { name },
  })
}

export interface WorkspacePayment {
  order_id: string
  amount: number
  status: string
  created_at: string
  paid_until: string | null
}

export interface WorkspaceBilling {
  price: number
  sandbox: boolean
  plan: string
  pro_expires_at: string | null
  payments: WorkspacePayment[]
}

export function getWorkspaceBilling(workspaceId: number) {
  return request<WorkspaceBilling>(`/api/workspaces/${workspaceId}/payments`)
}

export function startWorkspaceCheckout(workspaceId: number) {
  return request<{ order_id: string; redirect_url: string }>(`/api/workspaces/${workspaceId}/payments/checkout`, { method: 'POST' })
}

export interface NewTask {
  title: string
  description: string | null
  assignee_id: number | null
  due_date: string | null
}

export type TaskDetailsInput = Pick<NewTask, 'title' | 'description' | 'due_date'>

export function createTask(workspaceId: number, projectId: number, data: NewTask) {
  return request<ApiEnvelope<Task>>(`/api/workspaces/${workspaceId}/projects/${projectId}/tasks`, {
    method: 'POST',
    data,
  })
}

export type TaskStatus = 'todo' | 'in_progress' | 'done'

export interface Task {
  id: number
  title: string
  status: TaskStatus
  description?: string | null
  due_date?: string | null
  completed_at?: string | null
  project?: { id: number; name: string }
  creator?: { id: number; name: string }
  assignee?: { id: number; name: string } | null
  created_at?: string | null
}

export interface TaskComment {
  id: number
  body: string
  author: { id: number; name: string } | null
  created_at: string
}

export function getTaskComments(workspaceId: number, taskId: number, page = 1) {
  return request<{ data: TaskComment[]; current_page: number; last_page: number }>(
    `/api/workspaces/${workspaceId}/tasks/${taskId}/comments`,
    { params: { page } },
  )
}

export function createTaskComment(workspaceId: number, taskId: number, body: string) {
  return request<ApiEnvelope<TaskComment>>(`/api/workspaces/${workspaceId}/tasks/${taskId}/comments`, {
    method: 'POST',
    data: { body },
  })
}

export function getTasks(workspaceId: number, params: Record<string, unknown> = {}) {
  return request<ApiEnvelope<Task[]>>(`/api/workspaces/${workspaceId}/tasks`, { params })
}

export function getProjects(workspaceId: number) {
  return request<ApiEnvelope<Project[]>>(`/api/workspaces/${workspaceId}/projects`)
}

export function createProject(workspaceId: number, name: string, description: string) {
  return request<ApiEnvelope<Project>>(`/api/workspaces/${workspaceId}/projects`, {
    method: 'POST',
    data: { name, description: description || null },
  })
}

export function getWorkspaceTeam(workspaceId: number) {
  return request<ApiEnvelope<WorkspaceTeam>>(`/api/workspaces/${workspaceId}/team`)
}

export function inviteWorkspaceMember(workspaceId: number, email: string) {
  return request<ApiEnvelope<TeamInvitation>>(`/api/workspaces/${workspaceId}/invitations`, {
    method: 'POST',
    data: { email },
  })
}

export function resendWorkspaceInvitation(workspaceId: number, invitationId: number) {
  return request<{ message: string }>(`/api/workspaces/${workspaceId}/invitations/${invitationId}/resend`, { method: 'POST' })
}

export function cancelWorkspaceInvitation(workspaceId: number, invitationId: number) {
  return request<{ message: string }>(`/api/workspaces/${workspaceId}/invitations/${invitationId}`, { method: 'DELETE' })
}

export function removeWorkspaceMember(workspaceId: number, memberId: number) {
  return request<{ message: string }>(`/api/workspaces/${workspaceId}/members/${memberId}`, { method: 'DELETE' })
}

export function leaveWorkspace(workspaceId: number) {
  return request<{ message: string }>(`/api/workspaces/${workspaceId}/leave`, { method: 'POST' })
}

export function transferWorkspaceOwnership(workspaceId: number, userId: number) {
  return request<{ message: string }>(`/api/workspaces/${workspaceId}/transfer-ownership`, { method: 'POST', data: { user_id: userId } })
}

export function getPendingInvitations() {
  return request<ApiEnvelope<IncomingInvitation[]>>('/api/invitations')
}

export function acceptWorkspaceInvitation(invitationId: number) {
  return request<ApiEnvelope<{ workspace_id: number }>>(`/api/invitations/${invitationId}/accept`, {
    method: 'POST',
  })
}

export function updateTaskStatus(workspaceId: number, taskId: number, status: TaskStatus) {
  return request<ApiEnvelope<Task>>(`/api/workspaces/${workspaceId}/tasks/${taskId}/status`, {
    method: 'PATCH',
    data: { status },
  })
}

export function updateTaskAssignee(workspaceId: number, taskId: number, assigneeId: number) {
  return request<ApiEnvelope<Task>>(`/api/workspaces/${workspaceId}/tasks/${taskId}/assignee`, {
    method: 'PATCH',
    data: { assignee_id: assigneeId },
  })
}

export function updateTaskDetails(workspaceId: number, taskId: number, details: TaskDetailsInput) {
  return request<ApiEnvelope<Task>>(`/api/workspaces/${workspaceId}/tasks/${taskId}/details`, {
    method: 'PATCH',
    data: details,
  })
}

export { api, request }
