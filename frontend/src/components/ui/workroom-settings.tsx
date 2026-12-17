import { LogOut } from 'lucide-react'
import type { User, Workspace, WorkspaceTeam } from '@/api/client'
import { cn } from '@/lib/utils'
import WorkroomTeam from './workroom-team'
import WorkroomActivity from './workroom-activity'

interface WorkroomSettingsProps {
  tab: 'profile' | 'team' | 'activity'
  onSelectTab: (tab: 'profile' | 'team' | 'activity') => void
  user: User
  workspace?: Workspace
  workspaces: Workspace[]
  teamCache: Map<number, WorkspaceTeam>
  onSelectWorkspace: (id: number) => void
  onRefreshUser: () => Promise<User>
  onLogout: () => void
}

export default function WorkroomSettings({
  tab,
  onSelectTab,
  user,
  workspace,
  workspaces,
  teamCache,
  onSelectWorkspace,
  onRefreshUser,
  onLogout,
}: WorkroomSettingsProps) {
  return (
    <div className="grid gap-4">
      <nav aria-label="Bagian settings">
        <div className="inline-flex rounded-full border border-[var(--wr-rim)] bg-[var(--wr-control)] p-1">
          {([
            { id: 'profile', label: 'Profile' },
            { id: 'team', label: 'Team' },
            { id: 'activity', label: 'Aktivitas' },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={tab === item.id ? 'page' : undefined}
              className={cn(
                'rounded-full px-5 py-2.5 text-xs font-semibold transition-colors',
                tab === item.id
                  ? 'bg-[var(--wr-text)] text-[var(--wr-pill-text)]'
                  : 'text-[var(--wr-muted)] hover:bg-[var(--wr-hover)]',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>
      {tab === 'profile' ? (
        <section className="wr-panel max-w-2xl p-5 sm:p-6" aria-label="Profile">
          <h2 className="text-base font-semibold">Profile</h2>
          <p className="mt-1 text-xs text-[var(--wr-faint)]">Informasi akun dan peran di workspace aktif.</p>
          <dl className="mt-6 grid gap-5 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-[var(--wr-faint)]">Nama</dt><dd className="mt-1 font-semibold">{user.name}</dd></div>
            <div><dt className="text-xs text-[var(--wr-faint)]">Email</dt><dd className="mt-1 break-all font-semibold">{user.email}</dd></div>
            <div><dt className="text-xs text-[var(--wr-faint)]">Role</dt><dd className="mt-1 font-semibold">{workspace?.role === 'owner' ? 'Owner' : workspace ? 'Member' : 'Belum ada'}</dd></div>
            <div><dt className="text-xs text-[var(--wr-faint)]">Workspace aktif</dt><dd className="mt-1 font-semibold">{workspace?.name ?? 'Belum ada workspace'}</dd></div>
          </dl>
          <button
            type="button"
            onClick={onLogout}
            className="mt-8 inline-flex h-10 items-center gap-2 rounded-full bg-[var(--wr-text)] px-5 text-xs font-semibold text-[var(--wr-pill-text)] transition hover:opacity-80"
          >
            <LogOut aria-hidden="true" size={16} /> Keluar
          </button>
        </section>
      ) : tab === 'team' ? (
        <WorkroomTeam key={workspace?.id ?? 'none'} user={user} workspace={workspace} workspaces={workspaces} teamCache={teamCache} onSelectWorkspace={onSelectWorkspace} onRefreshUser={onRefreshUser} />
      ) : (
        <WorkroomActivity key={`${user.id}:${workspace?.id ?? 'none'}:${workspace?.role ?? 'none'}`} workspace={workspace} userId={user.id} />
      )}
    </div>
  )
}
