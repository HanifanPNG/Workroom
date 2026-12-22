import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Check, Layers3, LoaderCircle, Sparkles, X } from 'lucide-react'
import { createWorkspace, type User } from '@/api/client'
import { cn } from '@/lib/utils'

type Plan = 'free' | 'pro'

const plans = [
  {
    id: 'free',
    title: 'Free',
    subtitle: 'Untuk ruang kerja pertama',
    icon: Layers3,
    features: ['1 workspace Free per owner', '3 project', '5 anggota termasuk owner'],
  },
  {
    id: 'pro',
    title: 'Pro',
    subtitle: 'Untuk tim yang terus berkembang',
    icon: Sparkles,
    features: ['Rp10.000 per workspace / bulan', '50 project per workspace', '25 anggota termasuk owner'],
  },
] as const

interface WorkroomPlanDialogProps {
  quota: User['workspace_quota']
  onClose: () => void
  onCreated: (id: number) => void
}

export default function WorkroomPlanDialog({ quota, onClose, onCreated }: WorkroomPlanDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const reduceMotion = useReducedMotion()
  const [selectedPlan, setSelectedPlan] = useState<Plan>('free')
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const canCreateFree = quota.free_owned < quota.max_free && quota.owned < quota.max_owned
  const selected = plans.find((plan) => plan.id === selectedPlan)!

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || selectedPlan !== 'free' || !canCreateFree) return
    if (!name.trim()) {
      setError('Isi nama workspace terlebih dahulu.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const created = await createWorkspace(name.trim())
      onCreated(created.data.id)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Workspace belum berhasil dibuat.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => { event.preventDefault(); if (!saving) onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget && !saving) onClose() }}
      aria-labelledby="wr-plan-title"
      aria-describedby="wr-plan-description"
      className="wr-task-dialog wr-panel m-auto max-h-[min(88dvh,760px)] w-[min(480px,calc(100vw-32px))] overflow-y-auto p-0 text-[var(--wr-text)]"
    >
      <div className="border-b border-[var(--wr-line)] px-5 py-5 sm:px-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--wr-link)]">Workspace baru</p>
            <h2 id="wr-plan-title" className="mt-1 text-xl font-semibold tracking-[-0.04em]">Pilih paket workspace</h2>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            disabled={saving}
            aria-label="Tutup pilihan paket"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--wr-control)] transition-colors hover:bg-[var(--wr-hover)] disabled:opacity-50"
          >
            <X aria-hidden="true" size={18} />
          </button>
        </div>
        <p id="wr-plan-description" className="mt-2 text-xs leading-5 text-[var(--wr-muted)]">
          Paket berlaku untuk workspace, bukan akun. Kamu tetap bisa bergabung ke workspace lain sebagai member.
        </p>
      </div>

      <div className="p-5 sm:p-6">
        <fieldset className="grid gap-2">
          <legend className="mb-3 text-xs font-semibold text-[var(--wr-muted)]">Paket tersedia</legend>
          {plans.map((plan) => {
            const active = selectedPlan === plan.id
            const Icon = plan.icon
            return (
              <label
                key={plan.id}
                className={cn(
                  'relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-2xl border p-3 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--wr-link)]',
                  active ? 'border-[var(--wr-link)]' : 'border-[var(--wr-line)] hover:bg-[var(--wr-hover)]',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="wr-selected-plan"
                    transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 bg-[var(--wr-hover)]"
                    aria-hidden="true"
                  />
                )}
                <input
                  type="radio"
                  name="workspace-plan"
                  value={plan.id}
                  checked={active}
                  onChange={() => { setSelectedPlan(plan.id); setError('') }}
                  disabled={saving}
                  className="sr-only"
                />
                <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--wr-text)] text-[var(--wr-pill-text)]">
                  <Icon aria-hidden="true" size={19} />
                </span>
                <span className="relative min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    {plan.title}
                    {plan.id === 'pro' && <span className="rounded-full bg-[var(--wr-control)] px-2 py-0.5 text-[10px] font-semibold text-[var(--wr-link)]">Upgrade workspace</span>}
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--wr-muted)]">{plan.subtitle}</span>
                </span>
                <span className={cn('relative grid size-5 shrink-0 place-items-center rounded-full border-2', active ? 'border-[var(--wr-link)]' : 'border-[var(--wr-muted)]')}>
                  {active && <span className="size-2 rounded-full bg-[var(--wr-link)]" />}
                </span>
              </label>
            )
          })}
        </fieldset>

        <div className="mt-4 rounded-2xl border border-[var(--wr-line)] bg-[var(--wr-control)] p-4">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selectedPlan}
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <h3 className="text-sm font-semibold">Termasuk dalam {selected.title}</h3>
              <ul className="mt-3 grid gap-2">
                {selected.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-2 text-xs text-[var(--wr-muted)]">
                    <span className="grid size-4 shrink-0 place-items-center rounded-full bg-[var(--wr-hover)] text-[var(--wr-link)]"><Check aria-hidden="true" size={11} strokeWidth={3} /></span>
                    {feature}
                  </li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
        </div>

        {selectedPlan === 'free' ? (
          <form onSubmit={submit} className="mt-5">
            <label htmlFor="new-workspace-name" className="text-xs font-semibold">Nama workspace</label>
            <input
              id="new-workspace-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Contoh: Tim Produk"
              autoComplete="off"
              maxLength={100}
              required
              disabled={saving || !canCreateFree}
              className="mt-2 h-11 w-full rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-4 text-sm text-[var(--wr-text)] placeholder:text-[var(--wr-faint)] disabled:opacity-60"
            />
            {!canCreateFree && (
              <p role="status" className="mt-3 text-xs leading-5 text-[var(--wr-muted)]">
                {quota.owned >= quota.max_owned
                  ? 'Batas workspace milikmu sudah tercapai.'
                   : 'Kamu sudah memiliki satu workspace Free. Pembuatan workspace Pro baru belum tersedia.'}
              </p>
            )}
            {error && <p role="alert" className="mt-3 text-xs text-[var(--wr-error-text)]">{error}</p>}
            <motion.button
              type="submit"
              whileHover={canCreateFree && !saving && !reduceMotion ? { y: -1 } : undefined}
              whileTap={canCreateFree && !saving && !reduceMotion ? { scale: 0.98 } : undefined}
              disabled={saving || !canCreateFree}
              className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--wr-text)] px-4 text-sm font-semibold text-[var(--wr-pill-text)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? <LoaderCircle aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" /> : <ArrowRight aria-hidden="true" size={17} />}
              {saving ? 'Membuat workspace…' : 'Buat workspace Free'}
            </motion.button>
          </form>
        ) : (
          <div className="mt-5 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] p-4 text-xs leading-5 text-[var(--wr-muted)]" role="status">
            Buat workspace Free terlebih dahulu, lalu pilih <strong>Upgrade Pro</strong> pada kartu workspace. Pembayaran Rp10.000/bulan melalui Midtrans tersedia untuk workspace yang sudah ada.
          </div>
        )}
      </div>
    </dialog>
  )
}
