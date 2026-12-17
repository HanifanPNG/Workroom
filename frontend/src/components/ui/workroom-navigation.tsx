import {
  Bell, ChevronDown, LayoutGrid, Moon, RefreshCw, Settings2, Sun, UsersRound,
  type LucideIcon,
} from 'lucide-react'
import type { User, Workspace } from '@/api/client'
import logo from '@/assets/logo.png'
import { cn } from '@/lib/utils'

export type WorkroomView = 'overview' | 'projects' | 'tasks' | 'workspaces' | 'settings' | 'notifications'

const topPages: { id: WorkroomView; label: string }[] = [
  { id: 'overview', label: 'Dashboard' },
  { id: 'projects', label: 'Project' },
  { id: 'tasks', label: 'Task' },
]

const dockPages: { id: WorkroomView; label: string; icon: LucideIcon }[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutGrid },
  { id: 'workspaces', label: 'Workspaces', icon: UsersRound },
  { id: 'settings', label: 'Settings', icon: Settings2 },
]

const titles: Record<WorkroomView, string> = {
  overview: 'Dashboard',
  projects: 'Project',
  tasks: 'Task',
  workspaces: 'Workspaces',
  settings: 'Settings',
  notifications: 'Notifikasi',
}

const descriptions: Record<WorkroomView, string> = {
  overview: 'Semua yang timmu kerjakan, dalam satu pandangan.',
  projects: 'Pantau semua proyek di workspace aktif.',
  tasks: 'Cari dan pantau pekerjaan di workspace aktif.',
  workspaces: 'Buat ruang kerja sendiri atau pilih ruang kerja tim.',
  settings: 'Lihat profil dan kelola tim workspace.',
  notifications: 'Undangan workspace, komentar task, dan pengingat tenggat.',
}

export function WorkroomDock({
  view, theme, invitationCount, hasReminders, unreadCommentCount, onNavigate, onToggleTheme,
}: {
  view: WorkroomView
  theme: 'light' | 'dark'
  invitationCount: number
  unreadCommentCount: number
  hasReminders: boolean
  onNavigate: (view: WorkroomView) => void
  onToggleTheme: (button: HTMLButtonElement) => void
}) {
  return (
    <nav
      aria-label="Navigasi workspace"
      className="fixed inset-x-4 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 mx-auto flex w-max max-w-[calc(100vw-32px)] items-center gap-1 rounded-full bg-[var(--wr-dock)] p-1.5 text-[var(--wr-dock-text)] shadow-[0_22px_38px_-18px_rgba(14,33,42,0.55)] lg:inset-x-auto lg:top-1/2 lg:bottom-auto lg:left-5 lg:-translate-y-1/2 lg:flex-col lg:p-2"
    >
      {dockPages.map((page) => (
        <button
          key={page.id}
          type="button"
          onClick={() => onNavigate(page.id)}
          aria-current={view === page.id ? 'page' : undefined}
          aria-label={page.label}
          title={page.label}
          className={cn(
            'flex size-11 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
            view === page.id ? 'bg-white/20 text-[var(--wr-dock-text)]' : 'text-[var(--wr-dock-muted)] hover:bg-white/10 hover:text-[var(--wr-dock-text)]',
          )}
        >
          <page.icon aria-hidden="true" size={19} strokeWidth={view === page.id ? 2.2 : 1.8} />
        </button>
      ))}
      <span aria-hidden="true" className="mx-1 h-6 w-px bg-white/20 lg:mx-0 lg:my-1 lg:h-px lg:w-6" />
      <button
        type="button"
        onClick={(event) => onToggleTheme(event.currentTarget)}
        aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
        aria-pressed={theme === 'dark'}
        title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
        className="flex size-11 items-center justify-center rounded-full text-[var(--wr-dock-text)] transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {theme === 'dark' ? <Sun aria-hidden="true" size={19} strokeWidth={1.8} /> : <Moon aria-hidden="true" size={19} strokeWidth={1.8} />}
      </button>
      <button
        type="button"
        onClick={() => onNavigate('notifications')}
        aria-label={`Notifikasi${unreadCommentCount ? `, ${unreadCommentCount} komentar belum dibaca` : ''}${invitationCount ? `, ${invitationCount} undangan workspace` : ''}`}
        aria-current={view === 'notifications' ? 'page' : undefined}
        title="Notifikasi"
        className={cn(
          'relative flex size-11 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
          view === 'notifications' ? 'bg-white/20 text-[var(--wr-dock-text)]' : 'text-[var(--wr-dock-muted)] hover:bg-white/10 hover:text-[var(--wr-dock-text)]',
        )}
      >
        <Bell aria-hidden="true" size={19} strokeWidth={1.8} />
        {unreadCommentCount > 0
          ? <span aria-hidden="true" className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-[#a7e1ca] px-1 text-[10px] font-bold leading-5 text-[#173b31]">{unreadCommentCount > 99 ? '99+' : unreadCommentCount}</span>
          : (hasReminders || invitationCount > 0) && <span aria-hidden="true" className="absolute right-2 top-2 size-1.5 rounded-full bg-[#a7e1ca]" />}
      </button>
    </nav>
  )
}

export function WorkroomHeader({ user, workspace, view, onNavigate }: {
  user: User
  workspace?: Workspace
  view: WorkroomView
  onNavigate: (view: WorkroomView) => void
}) {
  const firstName = user.name.trim().split(/\s+/)[0] || user.name
  return (
    <header className="flex flex-wrap items-center gap-3 px-4 pt-5 pb-4 sm:px-7 lg:gap-5 lg:px-9 lg:pt-7 xl:px-11">
      <button type="button" onClick={() => onNavigate('overview')} className="flex min-w-0 items-center gap-2.5 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[var(--wr-text)]" aria-label="Workroom, buka ringkasan">
        <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[var(--wr-text)]">
          <img src={logo} alt="" className="wr-brand-logo size-9 object-contain" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[17px] font-bold tracking-[-0.04em]">Workroom</span>
          <span className="block truncate text-[11px] font-medium text-[var(--wr-muted)]">{workspace?.name ?? 'Ruang kerja tim'}</span>
        </span>
      </button>
      <nav aria-label="Halaman utama" className="order-3 flex w-full justify-center lg:order-none lg:w-auto lg:flex-1">
        <div className="flex max-w-full overflow-x-auto rounded-full border border-[var(--wr-rim)] bg-[var(--wr-control)] p-1 shadow-[0_12px_30px_-22px_rgba(25,57,79,0.4)] backdrop-blur-xl">
          {topPages.map((page) => (
            <button
              key={page.id}
              type="button"
              onClick={() => onNavigate(page.id)}
              aria-current={view === page.id ? 'page' : undefined}
              className={cn(
                'shrink-0 rounded-full px-4 py-2.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wr-text)] md:px-5',
                view === page.id
                  ? 'bg-[var(--wr-text)] text-[var(--wr-pill-text)] shadow-[0_6px_12px_rgba(20,32,42,0.15)]'
                  : 'text-[var(--wr-muted)] hover:bg-[var(--wr-hover)] hover:text-[var(--wr-text)]',
              )}
            >
              {page.label}
            </button>
          ))}
        </div>
      </nav>
      <div className="ml-auto flex items-center gap-2.5" title={user.email}>
        <span className="hidden max-w-36 truncate text-right text-xs font-semibold text-[var(--wr-muted)] xl:block">{user.name}</span>
        <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-[var(--wr-rim)] bg-[var(--wr-avatar)] text-[13px] font-bold text-[var(--wr-avatar-text)] shadow-sm">
          {firstName.charAt(0).toUpperCase()}
        </span>
      </div>
    </header>
  )
}

export function WorkroomPageToolbar({
  view, user, workspace, workspaces, isLoading, isRefreshing, onSelectWorkspace, onRefresh,
}: {
  view: WorkroomView
  user: User
  workspace?: Workspace
  workspaces: Workspace[]
  isLoading: boolean
  isRefreshing: boolean
  onSelectWorkspace: (id: number) => void
  onRefresh: () => void
}) {
  const title = titles[view]
  const firstName = user.name.trim().split(/\s+/)[0] || user.name
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 sm:mb-7">
      <div className="min-w-0">
        <h1 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.04em] sm:text-[36px]">
          {view === 'overview' ? `Halo, ${firstName}.` : title}
        </h1>
        <p className="mt-1.5 text-[13px] text-[var(--wr-muted)]">{descriptions[view]}</p>
      </div>
      {view !== 'workspaces' && view !== 'settings' && (
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label htmlFor="dashboard-workspace" className="sr-only">Pilih workspace</label>
          <div className="relative">
            <select
              id="dashboard-workspace"
              value={workspace?.id ?? ''}
              onChange={(event) => onSelectWorkspace(Number(event.target.value))}
              disabled={workspaces.length === 0}
              className="h-10 max-w-[220px] appearance-none rounded-full border border-[var(--wr-rim)] bg-[var(--wr-control)] pe-9 ps-4 text-[12px] font-semibold text-[var(--wr-text)] shadow-sm outline-none transition hover:bg-[var(--wr-hover)] disabled:opacity-60"
            >
              {workspaces.length === 0 ? <option value="">Belum ada workspace</option> : workspaces.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
          </div>
          {workspaces.length > 0 && (
            <button type="button" onClick={onRefresh} disabled={isLoading || isRefreshing} aria-label="Muat ulang task" title="Muat ulang task" className="grid size-10 place-items-center rounded-full border border-[var(--wr-rim)] bg-[var(--wr-control)] shadow-sm transition hover:bg-[var(--wr-hover)] disabled:opacity-50">
              <RefreshCw aria-hidden="true" size={16} className={isRefreshing ? 'animate-spin' : ''} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
