import { lazy, Suspense, useState } from 'react'
import { SpaceLogin, type LoginData } from '@/components/ui/space-login'
import { SpaceRegister } from '@/components/ui/space-register'
import { useAuth } from '@/auth/useAuth'

const Dashboard = lazy(() => import('@/features/dashboard/Dashboard'))

function App() {
  const { user, loading, login, register, logout, refreshUser } = useAuth()
  const [authPage, setAuthPage] = useState<'login' | 'register'>(() => new URLSearchParams(window.location.search).get('register') === '1' ? 'register' : 'login')
  const invitationEmail = new URLSearchParams(window.location.search).get('email') ?? ''
  const [verificationNotice] = useState(() => new URLSearchParams(window.location.search).get('email_verified') === '1')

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
    return authPage === 'register'
      ? <SpaceRegister defaultEmail={invitationEmail} onSubmit={register} onLogin={() => setAuthPage('login')} />
      : <SpaceLogin
          onSubmit={handleLogin}
           onGoogleLogin={handleGoogleLogin}
           defaultEmail={invitationEmail}
          onRegister={() => setAuthPage('register')}
          notice={verificationNotice ? 'Email berhasil diverifikasi. Silakan masuk.' : undefined}
        />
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
