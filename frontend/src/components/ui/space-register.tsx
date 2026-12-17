import { useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { ApiError } from '@/api/client'
import workroomLogo from '@/assets/logo.png'
import { CosmicStarfield, Glass, GlassInput } from './space-login'

interface SpaceRegisterProps {
  defaultEmail?: string
  onSubmit: (name: string, email: string, password: string, confirmation: string) => Promise<unknown>
  onLogin: () => void
}

export function SpaceRegister({ defaultEmail = '', onSubmit, onLogin }: SpaceRegisterProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState(defaultEmail)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const reduceMotion = useReducedMotion()

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isLoading) return
    setError('')
    setFieldErrors({})
    setIsLoading(true)
    try {
      await onSubmit(name.trim(), email.trim(), password, confirmation)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Pendaftaran belum berhasil. Coba lagi.')
      if (reason instanceof ApiError) setFieldErrors(reason.errors)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="relative flex min-h-[100svh] w-full items-center justify-center overflow-hidden bg-[#03060f] px-4 py-10 text-white sm:px-6">
      <CosmicStarfield />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-72 left-1/2 z-0 h-[600px] w-[160vw] max-w-[1900px] -translate-x-1/2 rounded-[100%] blur-[42px]"
        style={{ background: 'radial-gradient(ellipse at 50% 100%, rgba(229,104,68,.9) 0%, rgba(67,160,156,.48) 38%, rgba(20,48,70,.18) 62%, transparent 76%)' }}
      />
      <section className="relative z-10 w-full max-w-[440px]">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
        >
          <Glass className="rounded-[28px] border-transparent p-6 shadow-[0_0_0_1px_oklch(1_0_0/0.08)] sm:p-8" variant="subtle">
            <header className="mb-7 text-center">
              <img src={workroomLogo} alt="Workroom" className="mx-auto mb-4 size-16 scale-150 object-contain" draggable={false} />
              <h1 className="text-[30px] font-bold tracking-[-0.035em] sm:text-[32px]">Daftar Workroom</h1>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-neutral-400">
                Buat akun, verifikasi email, lalu terima undangan dari timmu.
              </p>
            </header>
            <form onSubmit={submit} className="flex flex-col gap-4">
              <label className="grid gap-2 text-[13px] font-semibold text-neutral-200">
                Nama
                <GlassInput
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  required
                  maxLength={100}
                  placeholder="Nama lengkap"
                />
                {fieldErrors.name && <span className="text-xs text-red-200">{fieldErrors.name[0]}</span>}
              </label>
              <label className="grid gap-2 text-[13px] font-semibold text-neutral-200">
                Email
                <GlassInput
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                  placeholder="nama@contoh.com"
                />
                {fieldErrors.email && <span className="text-xs text-red-200">{fieldErrors.email[0]}</span>}
              </label>
              <label className="grid gap-2 text-[13px] font-semibold text-neutral-200">
                Password
                <GlassInput
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  placeholder="Minimal 8 karakter"
                />
                {fieldErrors.password && <span className="text-xs text-red-200">{fieldErrors.password[0]}</span>}
              </label>
              <label className="grid gap-2 text-[13px] font-semibold text-neutral-200">
                Konfirmasi password
                <GlassInput
                  type="password"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  placeholder="Ulangi password"
                />
              </label>
              {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-100">{error}</p>}
              <button
                type="submit"
                disabled={isLoading}
                className="mt-2 flex h-12 items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#252831] text-[13px] font-bold shadow-lg transition hover:border-white/20 hover:bg-[#30343f] disabled:opacity-60"
              >
                {isLoading && <Loader2 aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" />}
                {isLoading ? 'Mendaftarkan…' : 'Buat akun'}
              </button>
            </form>
            <p className="mt-6 text-center text-sm text-neutral-400">
              Sudah punya akun?{' '}
              <button type="button" onClick={onLogin} className="font-semibold text-cyan-200 hover:underline">Masuk</button>
            </p>
          </Glass>
        </motion.div>
      </section>
    </main>
  )
}
