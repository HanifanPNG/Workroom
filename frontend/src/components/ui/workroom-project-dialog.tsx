import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Check, FolderKanban, LoaderCircle, Sparkles, X } from 'lucide-react'
import type { Workspace } from '@/api/client'
import { cn } from '@/lib/utils'

interface WorkroomProjectDialogProps {
  workspace: Workspace
  projectCount: number
  hasProjects: boolean
  onClose: () => void
  onCreateProject: (name: string, description: string) => Promise<void>
  onCreated: () => void
}

export default function WorkroomProjectDialog({
  workspace, projectCount, hasProjects, onClose, onCreateProject, onCreated,
}: WorkroomProjectDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const reduceMotion = useReducedMotion()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const limit = workspace.limits.projects
  const full = hasProjects && projectCount >= limit
  const canCreate = hasProjects && !full

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || !canCreate || workspace.role !== 'owner') return
    if (!name.trim()) {
      setError('Isi nama project terlebih dahulu.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onCreateProject(name.trim(), description.trim())
      onCreated()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Project belum berhasil dibuat.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => { event.preventDefault(); if (!saving) onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget && !saving) onClose() }}
      aria-labelledby="wr-project-dialog-title"
      aria-describedby="wr-project-dialog-description"
      className="wr-task-dialog wr-panel m-auto max-h-[min(88dvh,780px)] w-[min(480px,calc(100vw-32px))] overflow-y-auto p-0 text-[var(--wr-text)]"
    >
      <div className="border-b border-[var(--wr-line)] px-5 py-5 sm:px-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--wr-link)]">Project baru</p>
            <h2 id="wr-project-dialog-title" className="mt-1 text-xl font-semibold tracking-[-0.04em]">Buat project</h2>
          </div>
          <button type="button" autoFocus onClick={onClose} disabled={saving} aria-label="Tutup form project" className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--wr-control)] hover:bg-[var(--wr-hover)] disabled:opacity-50">
            <X aria-hidden="true" size={18} />
          </button>
        </div>
        <p id="wr-project-dialog-description" className="mt-2 text-xs leading-5 text-[var(--wr-muted)]">
          Project mengikuti paket workspace {workspace.name}. Tidak ada biaya terpisah untuk tiap project.
        </p>
      </div>

      <div className="p-5 sm:p-6">
        <div className={cn('rounded-2xl border border-[var(--wr-link)] bg-[var(--wr-hover)] p-4', !hasProjects && 'opacity-75')}>
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--wr-text)] text-[var(--wr-pill-text)]">
              <FolderKanban aria-hidden="true" size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Paket {workspace.plan.toUpperCase()} <span className="ml-1 text-[10px] text-[var(--wr-link)]">Aktif</span></p>
              <p className="mt-0.5 text-xs text-[var(--wr-muted)]">{hasProjects ? `${projectCount} dari ${limit} project terpakai` : 'Memuat pemakaian project…'}</p>
            </div>
            <Check aria-hidden="true" size={18} className="text-[var(--wr-link)]" />
          </div>
          {hasProjects && (
            <div role="progressbar" aria-label="Pemakaian kuota project" aria-valuenow={Math.min(projectCount, limit)} aria-valuemin={0} aria-valuemax={limit} className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--wr-line)]">
              <motion.div
                initial={reduceMotion ? false : { width: 0 }}
                animate={{ width: `${Math.min(100, (projectCount / limit) * 100)}%` }}
                transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 140, damping: 22 }}
                className="h-full rounded-full bg-[var(--wr-link)]"
              />
            </div>
          )}
        </div>

        {workspace.plan === 'free' && (
          <div className="mt-2 flex items-center gap-3 rounded-2xl border border-[var(--wr-line)] bg-[var(--wr-control)] p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--wr-text)] text-[var(--wr-pill-text)]"><Sparkles aria-hidden="true" size={19} /></span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">Pro <span className="ml-1 text-[10px] text-[var(--wr-link)]">Segera hadir</span></p>
              <p className="mt-0.5 text-xs text-[var(--wr-muted)]">Hingga 50 project. Pembayaran dan upgrade belum tersedia.</p>
            </div>
          </div>
        )}

        {full && (
          <p role="status" className="mt-4 text-xs leading-5 text-[var(--wr-muted)]">
            Batas {limit} project paket {workspace.plan.toUpperCase()} sudah tercapai. Project yang ada tetap dapat digunakan, tetapi belum bisa menambah yang baru.
          </p>
        )}
        {!hasProjects && <p role="status" className="mt-4 text-xs text-[var(--wr-muted)]">Tunggu hingga data project tersedia sebelum membuat project baru.</p>}

        <form onSubmit={submit} className="mt-5 grid gap-4">
          <label className="grid gap-1.5 text-xs font-semibold">
            Nama project
            <input type="text" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} disabled={!canCreate || saving} placeholder="Contoh: Website Baru" className="h-11 rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-4 text-sm font-medium text-[var(--wr-text)] placeholder:text-[var(--wr-faint)] disabled:opacity-50" />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold">
            Deskripsi <span className="font-normal text-[var(--wr-faint)]">(opsional)</span>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={3} disabled={!canCreate || saving} placeholder="Apa yang akan dikerjakan tim?" className="resize-y rounded-xl border border-[var(--wr-line)] bg-[var(--wr-control)] px-4 py-3 text-sm font-medium text-[var(--wr-text)] placeholder:text-[var(--wr-faint)] disabled:opacity-50" />
          </label>
          {error && <p role="alert" className="text-xs text-[var(--wr-error-text)]">{error}</p>}
          <motion.button
            type="submit"
            disabled={!canCreate || saving}
            whileHover={canCreate && !saving && !reduceMotion ? { y: -1 } : undefined}
            whileTap={canCreate && !saving && !reduceMotion ? { scale: 0.98 } : undefined}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--wr-text)] px-5 text-sm font-semibold text-[var(--wr-pill-text)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? <LoaderCircle aria-hidden="true" size={16} className="animate-spin motion-reduce:animate-none" /> : <ArrowRight aria-hidden="true" size={16} />}
            {saving ? 'Menyimpan…' : 'Simpan project'}
          </motion.button>
        </form>
      </div>
    </dialog>
  )
}
