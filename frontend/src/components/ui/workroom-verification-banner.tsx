import { useState } from 'react'
import { resendVerificationEmail, type User } from '@/api/client'

export default function WorkroomVerificationBanner({ email, onRefreshUser }: {
  email: string
  onRefreshUser: () => Promise<User>
}) {
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const resend = async () => {
    if (sending) return
    setSending(true)
    setError('')
    try {
      const response = await resendVerificationEmail()
      setMessage(response.message)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Email verifikasi belum berhasil dikirim.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="wr-panel mb-4 flex flex-wrap items-center justify-between gap-4 p-5" aria-label="Verifikasi email">
      <div>
        <h2 className="text-sm font-semibold">Verifikasi alamat emailmu</h2>
        <p className="mt-1 text-xs leading-5 text-[var(--wr-muted)]">
          Kami mengirim tautan ke {email}. Verifikasi email sebelum menerima undangan workspace.
          {import.meta.env.DEV && ' Jika pengiriman masih memakai mode log, tautannya tersedia di log backend.'}
        </p>
        {message && <p role="status" className="mt-2 text-xs text-[var(--wr-link)]">{message}</p>}
        {error && <p role="alert" className="mt-2 text-xs text-[var(--wr-error-text)]">{error}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={resend} disabled={sending} className="h-9 rounded-full bg-[var(--wr-text)] px-4 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-60">
          {sending ? 'Mengirim…' : 'Kirim ulang email'}
        </button>
        <button type="button" onClick={() => onRefreshUser().catch(() => setError('Status email belum dapat diperbarui. Coba lagi.'))} className="h-9 rounded-full border border-[var(--wr-rim)] px-4 text-xs font-semibold">
          Sudah verifikasi? Perbarui
        </button>
      </div>
    </section>
  )
}
