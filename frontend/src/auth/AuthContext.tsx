import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { getMe, login as apiLogin, logout as apiLogout, register as apiRegister } from '../api/client'
import type { User } from '../api/client'
import { AuthContext } from './auth-context'
import { clearActivityPages } from '@/components/ui/workroom-activity-cache'
import { clearCommentNotificationPages } from '@/components/ui/workroom-comment-notification-cache'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Saat halaman dibuka ulang, tanyakan ke Laravel apakah session masih aktif.
    getMe()
      .then((response) => setUser(response.data))
      .catch((error) => {
        // Status 401 normal untuk pengunjung yang memang belum login.
        if (!(error instanceof Error && 'status' in error && error.status === 401)) {
          console.error(error)
        }

        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const response = await apiLogin(email, password)

    // Simpan user di satu tempat agar seluruh komponen langsung mengetahuinya.
    setUser(response.data)

    return response.data
  }, [])

  const register = useCallback(async (name: string, email: string, password: string, confirmation: string) => {
    const response = await apiRegister(name, email, password, confirmation)
    setUser(response.data)
    return response.data
  }, [])

  const logout = useCallback(async () => {
    await apiLogout()
    clearActivityPages()
    clearCommentNotificationPages()
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    const response = await getMe()
    clearCommentNotificationPages()
    setUser(response.data)
    return response.data
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      refreshUser,
      isAuthenticated: user !== null,
    }),
    [user, loading, login, register, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
