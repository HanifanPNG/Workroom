"use client"

import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
} from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Check, Eye, EyeOff, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import workroomLogo from "@/assets/logo.png"

type GlassVariant = "subtle" | "default" | "bold"

const GLASS_STYLES: Record<GlassVariant, CSSProperties> = {
  subtle: {
    background: "rgba(255, 255, 255, 0.045)",
    backdropFilter: "blur(8px) saturate(1.1)",
  },
  default: {
    background: "rgba(255, 255, 255, 0.075)",
    backdropFilter: "blur(12px) saturate(1.35)",
  },
  bold: {
    background: "rgba(255, 255, 255, 0.12)",
    backdropFilter: "blur(16px) saturate(1.6)",
  },
}

interface GlassProps {
  children: ReactNode
  className?: string
  variant?: GlassVariant
}

export function Glass({ children, className, variant = "default" }: GlassProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_50px_rgba(0,0,0,0.22)]",
        className,
      )}
      style={GLASS_STYLES[variant]}
    >
      {children}
    </div>
  )
}

interface GlassInputProps extends InputHTMLAttributes<HTMLInputElement> {
  rightElement?: ReactNode
  glassVariant?: GlassVariant
}

export const GlassInput = forwardRef<HTMLInputElement, GlassInputProps>(
  ({ className, rightElement, glassVariant = "default", ...props }, ref) => (
    <Glass className="h-[52px] rounded-[14px]" variant={glassVariant}>
      <div className="relative flex h-full items-center px-4">
        <input
          ref={ref}
          className={cn(
            "h-full w-full border-0 bg-transparent text-[15px] font-medium text-neutral-100 outline-none placeholder:text-neutral-500 focus:ring-0",
            rightElement && "pr-10",
            className,
          )}
          {...props}
        />
        {rightElement && (
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
            {rightElement}
          </div>
        )}
      </div>
    </Glass>
  ),
)

GlassInput.displayName = "GlassInput"

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.07 5.07 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.24 1.05-3.72 1.05-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.43.35-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.6 10.6 0 0 0 12 1a11 11 0 0 0-9.82 6.06L5.84 9.9C6.71 7.3 9.14 5.38 12 5.38Z"
      />
    </svg>
  )
}

interface Star {
  x: number
  y: number
  radius: number
  alpha: number
  speed: number
}

interface ShootingStar {
  x: number
  y: number
  velocityX: number
  velocityY: number
  length: number
  life: number
  maxLife: number
}

// Canvas menjaga animasi bintang tetap ringan dan tidak menambah elemen DOM.
export function CosmicStarfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext("2d")
    if (!canvas || !context) return

    let frame = 0
    let stars: Star[] = []
    let shootingStars: ShootingStar[] = []
    let width = 0
    let height = 0
    let previousTime = 0
    let nextShootingStarAt = 1200

    const paint = (time: number, delta: number) => {
      context.clearRect(0, 0, width, height)

      for (const star of stars) {
        const opacity = reduceMotion
          ? star.alpha
          : star.alpha + Math.sin(time * star.speed) * 0.18
        context.beginPath()
        context.globalAlpha = Math.max(0.1, Math.min(1, opacity))
        context.fillStyle = star.radius > 1.25 ? "#d7f4ff" : "#ffffff"
        context.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
        context.fill()
      }

      for (const shootingStar of shootingStars) {
        shootingStar.x += shootingStar.velocityX * delta
        shootingStar.y += shootingStar.velocityY * delta
        shootingStar.life -= delta

        const progress = Math.max(0, shootingStar.life / shootingStar.maxLife)
        const speed = Math.hypot(shootingStar.velocityX, shootingStar.velocityY)
        const tailX = shootingStar.x - (shootingStar.velocityX / speed) * shootingStar.length
        const tailY = shootingStar.y - (shootingStar.velocityY / speed) * shootingStar.length
        const gradient = context.createLinearGradient(
          shootingStar.x,
          shootingStar.y,
          tailX,
          tailY,
        )
        gradient.addColorStop(0, `rgba(255, 255, 255, ${progress * 0.95})`)
        gradient.addColorStop(0.22, `rgba(180, 236, 255, ${progress * 0.55})`)
        gradient.addColorStop(1, "rgba(180, 236, 255, 0)")

        context.globalAlpha = 1
        context.strokeStyle = gradient
        context.lineWidth = 1.5
        context.beginPath()
        context.moveTo(shootingStar.x, shootingStar.y)
        context.lineTo(tailX, tailY)
        context.stroke()
      }

      shootingStars = shootingStars.filter((shootingStar) => shootingStar.life > 0)
      context.globalAlpha = 1
    }

    const resize = () => {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * pixelRatio
      canvas.height = height * pixelRatio
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

      const total = Math.min(280, Math.floor((width * height) / 4300))
      stars = Array.from({ length: total }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.35 + 0.25,
        alpha: Math.random() * 0.65 + 0.25,
        speed: Math.random() * 0.016 + 0.006,
      }))

      if (reduceMotion) {
        paint(0, 0)
      }
    }

    const render = (time: number) => {
      const delta = previousTime === 0 ? 0 : Math.min(time - previousTime, 32)
      previousTime = time

      if (time >= nextShootingStarAt && shootingStars.length < 2) {
        const maxLife = 950
        shootingStars.push({
          x: Math.random() * width * 0.7,
          y: Math.random() * height * 0.28,
          velocityX: 0.46,
          velocityY: 0.3,
          length: 90 + Math.random() * 60,
          life: maxLife,
          maxLife,
        })
        nextShootingStarAt = time + 2800 + Math.random() * 2400
      }

      paint(time, delta)
      frame = window.requestAnimationFrame(render)
    }

    resize()
    window.addEventListener("resize", resize)
    if (!reduceMotion) {
      frame = window.requestAnimationFrame(render)
    }

    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener("resize", resize)
    }
  }, [reduceMotion])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0"
    />
  )
}

export interface LoginData {
  email: string
  password: string
  rememberMe: boolean
}

export interface SpaceLoginProps {
  title?: string
  subtitle?: string
  defaultEmail?: string
  className?: string
  glassVariant?: GlassVariant
  onSubmit: (data: LoginData) => Promise<void> | void
  onGoogleLogin?: () => Promise<void> | void
  onRegister?: () => void
  notice?: string
}

function readableError(error: unknown) {
  if (error instanceof Error) return error.message
  return "Login belum berhasil. Silakan coba lagi."
}

export function SpaceLogin({
  title = "Masuk ke Workroom",
  subtitle = "Kelola proyek, tugas, dan kolaborasi tim dalam satu ruang kerja.",
  defaultEmail = "",
  className,
  glassVariant = "default",
  onSubmit,
  onGoogleLogin,
  onRegister,
  notice,
}: SpaceLoginProps) {
  const [email, setEmail] = useState(defaultEmail)
  const [password, setPassword] = useState("")
  const [rememberMe, setRememberMe] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [error, setError] = useState("")
  const reduceMotion = useReducedMotion()

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isLoading) return

    setError("")
    setIsLoading(true)
    try {
      await onSubmit({ email, password, rememberMe })
      setIsSuccess(true)
    } catch (submitError) {
      setError(readableError(submitError))
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    if (!onGoogleLogin) return
    setError("")
    try {
      await onGoogleLogin()
    } catch (googleError) {
      setError(readableError(googleError))
    }
  }

  return (
    <main
      className={cn(
        "relative flex min-h-[100svh] w-full items-center justify-center overflow-hidden bg-[#03060f] px-4 py-10 text-white sm:px-6",
        className,
      )}
    >
      <CosmicStarfield />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-72 left-1/2 z-0 h-[600px] w-[160vw] max-w-[1900px] -translate-x-1/2 rounded-[100%] blur-[42px]"
        style={{
          background:
            "radial-gradient(ellipse at 50% 100%, rgba(229,104,68,.9) 0%, rgba(67,160,156,.48) 38%, rgba(20,48,70,.18) 62%, transparent 76%)",
        }}
      />

      <section className="relative z-10 w-full max-w-[440px]">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="mx-auto w-full"
        >
          <Glass
            className="rounded-[28px] border-transparent p-6 shadow-[0_0_0_1px_oklch(1_0_0/0.08)] sm:p-8"
            variant="subtle"
          >
            <header className="mb-8 text-center">
              <img
                src={workroomLogo}
                alt="Workroom"
                className="mx-auto mb-4 size-16 scale-150 object-contain"
                draggable={false}
              />
              <h1 className="text-[30px] font-bold leading-[1.2] tracking-[-0.035em] sm:text-[32px]">
                {title}
              </h1>
              <p className="mx-auto mt-3 max-w-sm text-[14px] leading-6 text-neutral-400">
                {subtitle}
              </p>
            </header>

            {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">{notice}</p>}
            <form className="flex w-full flex-col gap-5" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-neutral-200" htmlFor="space-email">
                Email
              </label>
              <GlassInput
                id="space-email"
                autoComplete="email"
                type="email"
                required
                placeholder="nama@contoh.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                glassVariant={glassVariant}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-neutral-200" htmlFor="space-password">
                Password
              </label>
              <GlassInput
                id="space-password"
                autoComplete="current-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                glassVariant={glassVariant}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                    className="rounded-md p-1 text-neutral-400 transition hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-300"
                  >
                    {showPassword ? (
                      <EyeOff className="size-[18px] stroke-[1.75]" />
                    ) : (
                      <Eye className="size-[18px] stroke-[1.75]" />
                    )}
                  </button>
                }
              />
            </div>

            <label className="flex w-fit cursor-pointer select-none items-center gap-2 text-xs text-neutral-300">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                className="peer sr-only"
              />
              <span className="flex size-4 items-center justify-center rounded border border-neutral-600 bg-white/5 peer-checked:border-neutral-200 peer-checked:bg-neutral-200 peer-checked:text-black peer-focus-visible:outline-2 peer-focus-visible:outline-cyan-300">
                {rememberMe && <Check className="size-3 stroke-[3]" />}
              </span>
              Ingat saya
            </label>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-100"
              >
                {error}
              </p>
            )}

            <motion.button
              type="submit"
              disabled={isLoading || isSuccess}
              whileTap={{ scale: 0.98 }}
              className={cn(
                "mt-1 flex h-12 w-full items-center justify-center rounded-xl border text-[13px] font-bold shadow-lg transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-wait",
                isSuccess
                  ? "border-emerald-400/30 bg-emerald-600"
                  : "border-white/10 bg-[#252831] hover:border-white/20 hover:bg-[#30343f]",
              )}
            >
              <AnimatePresence mode="wait" initial={false}>
                {isLoading ? (
                  <motion.span key="loading" className="flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" />
                    Sedang masuk…
                  </motion.span>
                ) : isSuccess ? (
                  <motion.span key="success" className="flex items-center gap-2">
                    <Check className="size-4 stroke-[3]" />
                    Berhasil masuk
                  </motion.span>
                ) : (
                  <motion.span key="idle">Masuk</motion.span>
                )}
              </AnimatePresence>
            </motion.button>

            {onGoogleLogin && (
              <>
                <div className="flex items-center gap-3 py-1 text-[11px] uppercase tracking-[0.2em] text-neutral-600">
                  <span className="h-px flex-1 bg-white/[0.08]" />
                  atau
                  <span className="h-px flex-1 bg-white/[0.08]" />
                </div>
                <motion.button
                  type="button"
                  onClick={handleGoogleLogin}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[0.07] text-[13px] font-semibold text-neutral-100 backdrop-blur-md transition hover:border-white/20 hover:bg-white/[0.11] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                >
                  <GoogleIcon className="size-5" />
                  Masuk dengan Google
                </motion.button>
              </>
            )}
            </form>
            {onRegister && (
              <p className="mt-6 text-center text-sm text-neutral-400">
                Belum punya akun?{' '}
                <button type="button" onClick={onRegister} className="font-semibold text-cyan-200 hover:underline">
                  Daftar
                </button>
              </p>
            )}
          </Glass>
        </motion.div>
      </section>
    </main>
  )
}

export default SpaceLogin
