import { useEffect, useState, type FormEvent } from 'react'
import { Check, Ellipsis, LoaderCircle, Mail, RefreshCw, UsersRound } from 'lucide-react'
import {
  getWorkspaceTeam,
  inviteWorkspaceMember,
  resendWorkspaceInvitation,
  cancelWorkspaceInvitation,
  removeWorkspaceMember,
  leaveWorkspace,
  transferWorkspaceOwnership,
  type User,
  type Workspace,
  type WorkspaceTeam,
} from '@/api/client'

interface WorkroomTeamProps {
  user: User
  workspace: Workspace | undefined
  workspaces: Workspace[]
  teamCache: Map<number, WorkspaceTeam>
  onSelectWorkspace: (id: number) => void
  onRefreshUser: () => Promise<User>
}

export default function WorkroomTeam({ user, workspace, workspaces, teamCache, onSelectWorkspace, onRefreshUser }: WorkroomTeamProps) {
  const [team, setTeam] = useState<WorkspaceTeam | null>(() => workspace ? teamCache.get(workspace.id) ?? null : null)
  const [loading, setLoading] = useState(() => workspace !== undefined && !teamCache.has(workspace.id))
  const [reload, setReload] = useState(0)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [inviteError, setInviteError] = useState('')
  const [success, setSuccess] = useState('')
  const [sending, setSending] = useState(false)
  const [busyInvitation, setBusyInvitation] = useState<number | null>(null)
  const [busyMember, setBusyMember] = useState<number | null>(null)
  const workspaceId = workspace?.id
  const seatsFull = team !== null && team.quota.used >= team.quota.limit

  useEffect(() => {
    if (workspaceId === undefined) return
    if (reload === 0 && teamCache.has(workspaceId)) return
    let active = true
    getWorkspaceTeam(workspaceId)
      .then((response) => {
        if (!active) return
        teamCache.set(workspaceId, response.data)
        setTeam(response.data)
        setError('')
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Tim belum dapat dimuat.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [workspaceId, reload, teamCache])

  const sendInvite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!workspace || workspace.role !== 'owner' || sending) return
    setSending(true)
    setInviteError('')
    setSuccess('')
    try {
      const response = await inviteWorkspaceMember(workspace.id, email.trim())
      setEmail('')
      setSuccess(response.data.email_sent
        ? 'Email undangan terkirim. Penerima dapat menerimanya di Notifikasi.'
        : 'Undangan dibuat, tetapi email belum terkirim. Coba kirim ulang nanti.')
      setReload((value) => value + 1)
    } catch (reason) {
      setInviteError(reason instanceof Error ? reason.message : 'Undangan belum berhasil dikirim.')
    } finally {
      setSending(false)
    }
  }

  const manageInvitation = async (invitationId: number, action: 'resend' | 'cancel') => {
    if (!workspace || busyInvitation !== null) return
    if (action === 'cancel' && !window.confirm('Batalkan undangan ini? Slot anggota akan tersedia kembali.')) return
    setBusyInvitation(invitationId)
    setInviteError('')
    setSuccess('')
    try {
      const response = action === 'resend'
        ? await resendWorkspaceInvitation(workspace.id, invitationId)
        : await cancelWorkspaceInvitation(workspace.id, invitationId)
      setSuccess(response.message)
      setReload((value) => value + 1)
    } catch (reason) {
      setInviteError(reason instanceof Error ? reason.message : 'Tindakan belum berhasil.')
    } finally {
      setBusyInvitation(null)
    }
  }

  const manageMember = async (memberId: number, leave: boolean) => {
    if (!workspace || busyMember !== null) return
    if (!window.confirm(leave ? 'Keluar dari workspace ini?' : 'Hapus anggota dari workspace ini?')) return
    setBusyMember(memberId)
    setInviteError('')
    try {
      if (leave) {
        await leaveWorkspace(workspace.id)
        teamCache.delete(workspace.id)
        await onRefreshUser()
      } else {
        await removeWorkspaceMember(workspace.id, memberId)
        setSuccess('Anggota dihapus.')
        setReload((value) => value + 1)
      }
    } catch (reason) {
      setInviteError(reason instanceof Error ? reason.message : 'Tindakan belum berhasil.')
    } finally {
      setBusyMember(null)
    }
  }

  const transferOwnership = async (memberId: number, name: string) => {
    if (!workspace || busyMember !== null) return
    if (!window.confirm(`Jadikan ${name} owner workspace? Kamu akan menjadi member.`)) return
    setBusyMember(memberId)
    setInviteError('')
    try {
      await transferWorkspaceOwnership(workspace.id, memberId)
      teamCache.delete(workspace.id)
      await onRefreshUser()
      setReload((value) => value + 1)
      setSuccess('Kepemilikan dipindahkan.')
    } catch (reason) {
      setInviteError(reason instanceof Error ? reason.message : 'Transfer belum berhasil.')
    } finally {
      setBusyMember(null)
    }
  }

  return (
    <div className="grid gap-4">
      <section className="wr-panel p-5 sm:p-6" aria-label="Tim workspace">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Tim workspace</h2>
            <p className="mt-1 text-xs text-[var(--wr-faint)]">
              Anggota yang sudah bergabung di workspace aktif.
              {team && ` Slot terpakai: ${team.quota.used}/${team.quota.limit} (termasuk undangan aktif).`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="team-workspace" className="sr-only">Pilih workspace tim</label>
            <select
              id="team-workspace"
              value={workspace?.id ?? ''}
              onChange={(event) => {
                setTeam(null)
                setLoading(true)
                setError('')
                setSuccess('')
                setInviteError('')
                onSelectWorkspace(Number(event.target.value))
              }}
              disabled={!workspaces.length}
              className="h-10 max-w-48 rounded-full border border-[var(--wr-line)] bg-[var(--wr-control)] px-3 text-xs font-semibold text-[var(--wr-text)]"
            >
              {!workspaces.length && <option value="">Belum ada workspace</option>}
              {workspaces.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <button
              type="button"
              onClick={() => { setLoading(true); setReload((value) => value + 1) }}
              disabled={!workspace || loading}
              aria-label="Muat ulang tim"
              title="Muat ulang tim"
              className="grid size-10 place-items-center rounded-full bg-[var(--wr-control)] hover:bg-[var(--wr-hover)] disabled:opacity-50"
            >
              <RefreshCw aria-hidden="true" size={16} />
            </button>
          </div>
        </div>
        {error && <p role="alert" className="mt-5 text-sm text-[var(--wr-error-text)]">{error}</p>}
        {inviteError && <p role="alert" className="mt-4 text-xs text-[var(--wr-error-text)]">{inviteError}</p>}
        {success && <p role="status" className="mt-4 flex items-center gap-1 text-xs text-[var(--wr-link)]"><Check aria-hidden="true" size={14} />{success}</p>}
        {!workspace ? (
          <p className="mt-6 text-sm text-[var(--wr-faint)]">Bergabung ke workspace untuk melihat timnya.</p>
        ) : loading && !team ? (
          <p className="flex min-h-36 items-center justify-center gap-2 text-sm text-[var(--wr-faint)]">
            <LoaderCircle aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" /> Memuat tim…
          </p>
        ) : team ? (
          <ul className="mt-6 divide-y divide-[var(--wr-line)]">
            {team.members.map((member) => (
              <li key={`${member.id}:${reload}`} className="relative flex items-center gap-3 py-3.5 focus-within:z-20">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--wr-avatar)] text-xs font-bold text-[var(--wr-avatar-text)]">
                  {member.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{member.name}</span>
                  <span className="block truncate text-xs text-[var(--wr-faint)]">{member.email}</span>
                </span>
                <span className="shrink-0 rounded-full bg-[var(--wr-control)] px-2.5 py-1 text-[11px] font-semibold text-[var(--wr-muted)]">
                  {member.role === 'owner' ? 'Owner' : 'Member'}
                </span>
                {workspace.role === 'owner' && member.role !== 'owner' && (
                  <details
                    name="team-member-actions"
                    className="relative shrink-0"
                    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false }}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') {
                        event.currentTarget.open = false
                        event.currentTarget.querySelector('summary')?.focus()
                      }
                    }}
                  >
                    <summary aria-label={`Aksi untuk ${member.name}`} title={`Aksi untuk ${member.name}`} className="grid size-9 cursor-pointer list-none place-items-center rounded-full text-[var(--wr-muted)] transition-colors hover:bg-[var(--wr-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wr-link)] [&::-webkit-details-marker]:hidden">
                      <Ellipsis aria-hidden="true" size={19} strokeWidth={2} />
                    </summary>
                    <div className="absolute right-0 top-full z-30 mt-1 w-44 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-panel)] p-1.5 shadow-lg">
                      <button type="button" disabled={busyMember !== null} onClick={() => transferOwnership(member.id, member.name)} className="w-full rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-[var(--wr-text)] hover:bg-[var(--wr-hover)] focus-visible:outline-2 focus-visible:outline-[var(--wr-link)] disabled:opacity-50">Jadikan owner</button>
                      <button type="button" disabled={busyMember !== null} onClick={() => manageMember(member.id, false)} className="w-full rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-[var(--wr-error-text)] hover:bg-[var(--wr-hover)] focus-visible:outline-2 focus-visible:outline-[var(--wr-link)] disabled:opacity-50">Hapus anggota</button>
                    </div>
                  </details>
                )}
              </li>
            ))}
          </ul>
        ) : null}
        {workspace?.role === 'member' && (
          <button type="button" disabled={busyMember !== null} onClick={() => manageMember(user.id, true)} className="mt-5 text-xs font-semibold text-[var(--wr-error-text)] disabled:opacity-50">Keluar dari workspace</button>
        )}
      </section>

      {workspace?.role === 'owner' && (
        <section className="wr-panel p-5 sm:p-6" aria-label="Undang anggota">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--wr-hover)] text-[var(--wr-link)]">
              <UsersRound aria-hidden="true" size={19} />
            </span>
            <div>
              <h2 className="text-base font-semibold">Undang anggota</h2>
              <p className="mt-1 text-xs leading-5 text-[var(--wr-faint)]">
                Undang melalui email. Penerima dapat mendaftar terlebih dahulu, lalu menerima undangan di Notifikasi.
              </p>
            </div>
          </div>
          {seatsFull && <p role="status" className="mt-4 text-xs text-[var(--wr-muted)]">Batas anggota dan undangan aktif paket {workspace.plan.toUpperCase()} tercapai.</p>}
          <form onSubmit={sendInvite} className="mt-5 flex flex-wrap gap-2">
            <label htmlFor="team-invite-email" className="sr-only">Email anggota</label>
            <input
              id="team-invite-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              placeholder="anggota@contoh.com"
              autoComplete="email"
              className="h-10 min-w-0 flex-1 basis-52 rounded-full border border-[var(--wr-line)] bg-[var(--wr-control)] px-4 text-sm text-[var(--wr-text)] placeholder:text-[var(--wr-faint)]"
            />
            <button type="submit" disabled={sending || seatsFull} className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] disabled:opacity-60">
              <Mail aria-hidden="true" size={16} /> {sending ? 'Mengirim…' : 'Kirim undangan'}
            </button>
          </form>
          {team && team.invitations.length > 0 && (
            <div className="mt-6 border-t border-[var(--wr-line)] pt-5">
              <h3 className="text-sm font-semibold">Menunggu persetujuan</h3>
              <ul className="mt-3 grid gap-2">
                {team.invitations.map((invitation) => (
                  <li key={`${invitation.id}:${reload}`} className="relative flex items-center justify-between gap-3 rounded-xl bg-[var(--wr-control)] px-4 py-3 text-xs focus-within:z-20">
                    <span className="min-w-0 flex-1">
                      <span className="block break-all font-semibold">{invitation.email}</span>
                      <span className="mt-1 block text-[var(--wr-faint)]">Berlaku sampai {new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(invitation.expires_at))}</span>
                    </span>
                    <details
                      name="team-invitation-actions"
                      className="relative shrink-0"
                      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false }}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                          event.currentTarget.open = false
                          event.currentTarget.querySelector('summary')?.focus()
                        }
                      }}
                    >
                      <summary aria-label={`Aksi undangan ${invitation.email}`} title={`Aksi undangan ${invitation.email}`} className="grid size-9 cursor-pointer list-none place-items-center rounded-full text-[var(--wr-muted)] transition-colors hover:bg-[var(--wr-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wr-link)] [&::-webkit-details-marker]:hidden">
                        <Ellipsis aria-hidden="true" size={19} strokeWidth={2} />
                      </summary>
                      <div className="absolute right-0 top-full z-30 mt-1 w-40 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-panel)] p-1.5 shadow-lg">
                        <button type="button" disabled={busyInvitation !== null} onClick={() => manageInvitation(invitation.id, 'resend')} className="w-full rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-[var(--wr-text)] hover:bg-[var(--wr-hover)] focus-visible:outline-2 focus-visible:outline-[var(--wr-link)] disabled:opacity-50">Kirim ulang</button>
                        <button type="button" disabled={busyInvitation !== null} onClick={() => manageInvitation(invitation.id, 'cancel')} className="w-full rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-[var(--wr-error-text)] hover:bg-[var(--wr-hover)] focus-visible:outline-2 focus-visible:outline-[var(--wr-link)] disabled:opacity-50">Batalkan</button>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
