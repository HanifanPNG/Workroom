import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { SpaceLogin, type LoginData } from '@/components/ui/space-login'
import { useAuth } from '@/auth/useAuth'

function App() {
  const { user, loading, login, logout } = useAuth()
  const [logoutError, setLogoutError] = useState('')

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
    <main className="flex min-h-screen items-center justify-center bg-[#03060f] px-4 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.06] p-8 text-center shadow-2xl backdrop-blur-xl">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-200/70">Workroom</p>
        <h1 className="mt-4 text-3xl font-bold">Selamat datang, {user.name}</h1>
        <p className="mt-2 text-sm text-neutral-400">{user.email}</p>
        {logoutError && <p className="mt-4 text-sm text-red-300">{logoutError}</p>}
        <button
          type="button"
          onClick={() => {
            setLogoutError('')
            logout().catch(() => setLogoutError('Belum berhasil keluar. Coba lagi, ya.'))
          }}
          className="mt-7 inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/10 px-5 text-sm font-semibold transition hover:bg-white/15"
        >
          <LogOut className="size-4" />
          Keluar
        </button>
      </section>
    </main>
  )
}

export default App
