import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, LoaderCircle, RefreshCw, X } from 'lucide-react'
import { getWorkspaceBilling, startWorkspaceCheckout, type Workspace, type WorkspaceBilling } from '@/api/client'

const statusLabel: Record<string, string> = {
  pending: 'Menunggu pembayaran',
  paid: 'Dibayar',
  failed: 'Gagal dibuat',
  expire: 'Kedaluwarsa',
  cancel: 'Dibatalkan',
  deny: 'Ditolak',
  refunded: 'Dikembalikan',
}

export default function WorkroomBillingDialog({ workspace, onClose, onRefreshUser }: {
  workspace: Workspace
  onClose: () => void
  onRefreshUser: () => Promise<unknown>
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [billing, setBilling] = useState<WorkspaceBilling | null>(null)
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [])

  useEffect(() => {
    let active = true
    getWorkspaceBilling(workspace.id)
      .then((value) => { if (active) setBilling(value) })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Status pembayaran belum dapat dimuat.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [workspace.id])

  const refresh = async () => {
    setLoading(true)
    setError('')
    try {
      const value = await getWorkspaceBilling(workspace.id)
      setBilling(value)
      await onRefreshUser()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Status pembayaran belum dapat dimuat.')
    } finally {
      setLoading(false)
    }
  }

  const checkout = async () => {
    setPaying(true)
    setError('')
    try {
      const result = await startWorkspaceCheckout(workspace.id)
      window.location.assign(result.redirect_url)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Checkout belum dapat dibuka.')
      setPaying(false)
    }
  }

  return (
    <dialog ref={dialogRef} onCancel={(event) => { event.preventDefault(); if (!paying) onClose() }} aria-labelledby="wr-billing-title" className="wr-task-dialog wr-panel m-auto max-h-[min(88dvh,760px)] w-[min(480px,calc(100vw-32px))] overflow-y-auto p-0 text-[var(--wr-text)]">
      <div className="flex items-start justify-between gap-4 border-b border-[var(--wr-line)] px-5 py-5 sm:px-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--wr-link)]">Paket workspace</p>
          <h2 id="wr-billing-title" className="mt-1 text-xl font-semibold">Pro untuk {workspace.name}</h2>
        </div>
        <button type="button" onClick={onClose} disabled={paying} aria-label="Tutup pembayaran" className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--wr-control)] disabled:opacity-50"><X size={18} /></button>
      </div>
      <div className="space-y-4 p-5 sm:p-6">
        {loading && !billing && <p role="status" className="flex items-center gap-2 text-sm"><LoaderCircle size={16} className="animate-spin" /> Memuat pembayaran…</p>}
        {billing && (
          <>
            {billing.sandbox && <p className="rounded-xl bg-[var(--wr-control)] p-3 text-xs font-semibold text-[var(--wr-link)]">Mode sandbox — pembayaran percobaan, tidak memotong uang sungguhan.</p>}
            <p className="text-sm">Rp{billing.price.toLocaleString('id-ID')} / workspace / bulan. Perpanjangan dilakukan manual.</p>
            <p className="text-xs text-[var(--wr-muted)]">
              Paket saat ini: <strong>{billing.plan === 'pro' ? 'Pro' : 'Free'}</strong>
              {billing.plan === 'pro' && billing.pro_expires_at && <> · Aktif sampai {new Date(billing.pro_expires_at).toLocaleDateString('id-ID', { dateStyle: 'long' })}</>}
            </p>
            <p className="text-xs leading-5 text-[var(--wr-muted)]">Setelah pembayaran, tunggu konfirmasi dari Midtrans lalu tekan Perbarui status. Pro tidak aktif hanya karena halaman pembayaran ditutup. Saat Pro habis, data tetap ada tetapi penambahan mengikuti kuota Free.</p>
            {error && <p role="alert" className="text-xs text-[var(--wr-error-text)]">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void checkout()} disabled={paying || loading} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--wr-text)] px-4 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-50">
                {paying ? <LoaderCircle size={15} className="animate-spin" /> : <ArrowUpRight size={15} />}
                {billing.payments[0]?.status === 'pending' ? 'Lanjutkan pembayaran' : billing.plan === 'pro' ? 'Perpanjang Pro' : 'Upgrade ke Pro'}
              </button>
              <button type="button" onClick={() => void refresh()} disabled={paying || loading} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--wr-line)] px-4 text-xs font-semibold disabled:opacity-50"><RefreshCw size={15} /> Perbarui status</button>
            </div>
            <div>
              <h3 className="text-xs font-semibold">Riwayat pembayaran</h3>
              {billing.payments.length === 0
                ? <p className="mt-2 text-xs text-[var(--wr-muted)]">Belum ada pembayaran.</p>
                : <ul className="mt-2 divide-y divide-[var(--wr-line)]">
                    {billing.payments.map((payment) => (
                      <li key={payment.order_id} className="flex justify-between gap-3 py-2 text-xs">
                        <span className="min-w-0 break-all">{payment.order_id}<span className="block text-[var(--wr-muted)]">{new Date(payment.created_at).toLocaleDateString('id-ID')}</span></span>
                        <span className="shrink-0 text-right">{statusLabel[payment.status] ?? payment.status}<span className="block text-[var(--wr-muted)]">Rp{payment.amount.toLocaleString('id-ID')}</span></span>
                      </li>
                    ))}
                  </ul>}
            </div>
          </>
        )}
        {error && !billing && <p role="alert" className="text-xs text-[var(--wr-error-text)]">{error}</p>}
        {!billing && !loading && <button type="button" onClick={() => void refresh()} className="text-xs font-semibold text-[var(--wr-link)]">Coba lagi</button>}
      </div>
    </dialog>
  )
}
