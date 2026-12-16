import { lazy, Suspense } from 'react'
import { SpaceLogin, type LoginData } from '@/components/ui/space-login'
import { useAuth } from '@/auth/useAuth'

const Dashboard = lazy(() => import('@/features/dashboard/Dashboard'))

function App() {
  const { user, loading, login, logout, refreshUser } = useAuth()

  const handleLogin = async ({ email, password }: LoginData) => {
    // AuthContext menangani cookie session; form hanya mengirim input pengguna.
    await login(email, password)
  }

  const handleGoogleLogin = () => {
    // Backend OAuth Google belum tersedia, jadi jangan membuat request palsu.
    throw new Error('Login Google belum terhubung. Integrasi OAuth akan ditambahkan berikutnya.')
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#03060f] text-sm text-neutral-400">
        Memeriksa sesi…
      </main>
    )
  }

  if (!user) {
    return <SpaceLogin onSubmit={handleLogin} onGoogleLogin={handleGoogleLogin} />
  }

  return (
    <Suspense fallback={
      <main className="flex min-h-screen items-center justify-center bg-[#e8edf0] text-sm text-[#53616b]">
        Memuat dashboard…
      </main>
    }>
      <Dashboard user={user} onLogout={logout} onRefreshUser={refreshUser} />
    </Suspense>
  )
}

export default App
