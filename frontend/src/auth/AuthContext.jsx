import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { getMe, login as apiLogin, logout as apiLogout } from '../api/client'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Saat halaman dibuka ulang, tanyakan ke Laravel apakah session masih aktif.
    getMe()
      .then((response) => setUser(response.data))
      .catch((error) => {
        // Status 401 normal untuk pengunjung yang memang belum login.
        if (error.status !== 401) {
          console.error(error)
        }

        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email, password) => {
    const response = await apiLogin(email, password)

    // Simpan user di satu tempat agar seluruh komponen langsung mengetahuinya.
    setUser(response.data)

    return response.data
  }, [])

  const logout = useCallback(async () => {
    await apiLogout()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      logout,
      isAuthenticated: user !== null,
    }),
    [user, loading, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
