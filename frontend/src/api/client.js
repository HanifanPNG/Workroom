import axios from 'axios'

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

async function request(path, options = {}) {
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

    const body = axiosError.response?.data
    const error = new Error(body?.message ?? 'Permintaan belum berhasil. Coba lagi, ya.')

    // Komponen form dapat membaca status HTTP dan error untuk setiap field.
    error.status = axiosError.response?.status
    error.errors = body?.errors ?? {}

    throw error
  }
}

export async function login(email, password) {
  // Laravel memberi cookie CSRF sebelum menerima request yang mengubah data.
  await request('/sanctum/csrf-cookie')

  return request('/api/login', {
    method: 'POST',
    data: { email, password },
  })
}

export function getMe() {
  return request('/api/me')
}

export function logout() {
  return request('/api/logout', { method: 'POST' })
}

export function createWorkspace(name) {
  return request('/api/workspaces', {
    method: 'POST',
    data: { name },
  })
}

export function createTask(workspaceId, projectId, data) {
  return request(`/api/workspaces/${workspaceId}/projects/${projectId}/tasks`, {
    method: 'POST',
    data,
  })
}

export function getTasks(workspaceId, params = {}) {
  return request(`/api/workspaces/${workspaceId}/tasks`, { params })
}

export { api, request }
