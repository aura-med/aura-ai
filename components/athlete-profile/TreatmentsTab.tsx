'use client'

import { useState, useEffect, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { Activity, Plus, Edit2, Loader2, ChevronDown, ChevronUp, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { OWNER_ROLE, REHAB_ROLES } from '@/lib/roles'
import { fetchRehabPlans } from '@/components/rehab-plans/RehabPlanShared'
import {
  SESSION_TYPE_LABEL,
  type AthleteProfileData,
  type RehabSession,
  type RehabSessionType,
  type RehabPlan,
} from '@/types/athlete-profile'

const RehabSessionModal = dynamic(() => import('./RehabSessionModal').then((mod) => mod.RehabSessionModal))

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('pt-PT', {
    day: '2-digit', month: 'short', year: 'numeric',
  })
}

// A small distinct color per type, reused for the type badge, the filter
// chips and the week-strip dots so the same color always means the same type.
const SESSION_TYPE_COLOR: Record<string, string> = {
  physio: 'var(--sophi-accent)',
  gym: 'var(--sophi-warn)',
  massage: 'var(--sophi-purple)',
  field: 'var(--sophi-green)',
  medical_evaluation: 'var(--sophi-danger)',
  medical_treatment: 'var(--sophi-danger)',
  ultrasound: 'var(--sophi-blue)',
  recovery_methods: 'var(--sophi-teal, #2dd4bf)',
  podiatry: 'var(--sophi-teal, #2dd4bf)',
  specialist_consultation: 'var(--sophi-orange)',
  other: 'var(--sophi-text3)',
}

function typeColor(type: string) {
  return SESSION_TYPE_COLOR[type] ?? 'var(--sophi-text3)'
}

// ── Section wrapper ───────────────────────────────────────────────────────────

function Section({
  icon: Icon, title, action, children,
}: {
  icon: React.ElementType
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: 'var(--sophi-bg2)', borderColor: 'var(--sophi-border)' }}>
      <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: 'var(--sophi-border)', background: 'var(--sophi-bg3)' }}>
        <Icon size={13} style={{ color: 'var(--sophi-accent)' }} />
        <p className="text-[11px] font-semibold uppercase tracking-wider flex-1" style={{ color: 'var(--sophi-text2)' }}>
          {title}
        </p>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </div>
  )
}

// ── Empty state ───────────────────────────────────────────────────────────────

function EmptyState({ label, cta, onClick }: { label: string; cta: string; onClick: () => void }) {
  return (
    <div className="py-6 flex flex-col items-center gap-2">
      <p className="text-xs" style={{ color: 'var(--sophi-text3)' }}>{label}</p>
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-dashed transition-colors hover:border-[var(--sophi-accent)] hover:text-[var(--sophi-accent)]"
        style={{ borderColor: 'var(--sophi-border2)', color: 'var(--sophi-text3)' }}
      >
        <Plus size={11} />
        {cta}
      </button>
    </div>
  )
}

// ── Monthly summary ────────────────────────────────────────────────────────────

function MonthSummary({ sessions }: { sessions: RehabSession[] }) {
  const monthPrefix = new Date().toISOString().slice(0, 7) // YYYY-MM
  const thisMonth = sessions.filter((s) => s.session_date.startsWith(monthPrefix))
  const byType = thisMonth.reduce<Record<string, number>>((acc, s) => {
    acc[s.session_type] = (acc[s.session_type] ?? 0) + 1
    return acc
  }, {})
  const pseValues = thisMonth.map((s) => s.pse).filter((p): p is number => p != null)
  const avgPse = pseValues.length ? (pseValues.reduce((a, b) => a + b, 0) / pseValues.length) : null

  if (thisMonth.length === 0) return null

  return (
    <div className="rounded-xl border p-3 flex flex-wrap items-center gap-x-4 gap-y-2" style={{ background: 'var(--sophi-bg2)', borderColor: 'var(--sophi-border)' }}>
      <div>
        <p className="text-lg font-bold font-mono leading-none" style={{ color: 'var(--sophi-text)' }}>{thisMonth.length}</p>
        <p className="text-[9px] uppercase tracking-wider mt-0.5" style={{ color: 'var(--sophi-text3)' }}>Sessões este mês</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(byType).map(([type, count]) => (
          <span key={type} className="text-[10px] font-medium px-1.5 py-0.5 rounded-full" style={{ background: 'var(--sophi-bg4)', color: 'var(--sophi-text3)' }}>
            {SESSION_TYPE_LABEL[type as RehabSessionType] ?? type}: {count}
          </span>
        ))}
      </div>
      {avgPse != null && (
        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full ml-auto" style={{ background: 'var(--sophi-warn-bg)', color: 'var(--sophi-warn)' }}>
          PSE médio: {avgPse.toFixed(1)}
        </span>
      )}
    </div>
  )
}

// ── Week strip ─────────────────────────────────────────────────────────────────
// Clickable day cells — each shows one dot per session type logged that day
// (not just a bare count) and clicking a day filters the list below to it,
// so the strip is actually useful rather than a static number.

function toISODate(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function WeekStrip({
  sessions, selectedDate, onSelectDate,
}: {
  sessions: RehabSession[]
  selectedDate: string | null
  onSelectDate: (date: string | null) => void
}) {
  const today = new Date()
  const day = today.getDay()
  const mondayOffset = day === 0 ? -6 : 1 - day
  const monday = new Date(today)
  monday.setDate(today.getDate() + mondayOffset)

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
  const todayISO = toISODate(today)
  const typesByDay = new Map<string, string[]>()
  for (const s of sessions) {
    const list = typesByDay.get(s.session_date) ?? []
    list.push(s.session_type)
    typesByDay.set(s.session_date, list)
  }

  const WEEKDAY_LABEL = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

  return (
    <div className="rounded-xl border p-3" style={{ background: 'var(--sophi-bg2)', borderColor: 'var(--sophi-border)' }}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-[9px] font-semibold uppercase tracking-wider" style={{ color: 'var(--sophi-text3)' }}>Esta Semana</p>
        {selectedDate && (
          <button type="button" onClick={() => onSelectDate(null)} className="text-[9px] font-medium hover:opacity-70" style={{ color: 'var(--sophi-accent)' }}>
            Limpar filtro de dia
          </button>
        )}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d, i) => {
          const iso = toISODate(d)
          const types = typesByDay.get(iso) ?? []
          const isToday = iso === todayISO
          const isSelected = iso === selectedDate
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(isSelected ? null : iso)}
              className="rounded-lg py-2 flex flex-col items-center gap-1 transition-colors"
              style={{
                background: isSelected ? 'var(--sophi-accent-bg)' : isToday ? 'var(--sophi-bg4)' : 'var(--sophi-bg3)',
                border: isSelected ? '1px solid var(--sophi-accent)' : isToday ? '1px solid var(--sophi-border2)' : '1px solid transparent',
              }}
            >
              <span className="text-[9px] font-semibold uppercase" style={{ color: isSelected ? 'var(--sophi-accent)' : 'var(--sophi-text3)' }}>
                {WEEKDAY_LABEL[i]}
              </span>
              <span className="text-[9px] font-mono" style={{ color: 'var(--sophi-text3)' }}>{d.getDate()}</span>
              <div className="flex flex-wrap justify-center gap-0.5 min-h-[6px] max-w-[36px]">
                {types.slice(0, 6).map((t, idx) => (
                  <span key={idx} className="rounded-full" style={{ width: 5, height: 5, background: typeColor(t) }} />
                ))}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ── Rehab Session Row ─────────────────────────────────────────────────────────
// Collapsed by default to just the essentials (data, tipo, modalidades, quem
// inseriu) — everything else only renders once expanded, so a long history
// doesn't turn into a wall of text.

function RehabRow({
  s, occurrenceLabel, planLabel, onEdit,
}: {
  s: RehabSession
  occurrenceLabel?: string | null
  planLabel?: string | null
  onEdit?: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const hasExtra = !!(s.description || s.notes || s.exercises.length || s.image_urls.length || occurrenceLabel || planLabel || s.duration_minutes || s.pse != null)

  return (
    <div className="rounded-lg border overflow-hidden" style={{ borderColor: 'var(--sophi-border)', background: 'var(--sophi-bg3)' }}>
      <button
        type="button"
        onClick={() => hasExtra && setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-3 py-2.5 text-left"
        style={{ cursor: hasExtra ? 'pointer' : 'default' }}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-xs font-semibold" style={{ color: 'var(--sophi-text)' }}>
              {formatDate(s.session_date)}
            </p>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full"
              style={{ background: `color-mix(in srgb, ${typeColor(s.session_type)} 12%, transparent)`, color: typeColor(s.session_type) }}>
              {SESSION_TYPE_LABEL[s.session_type] ?? s.session_type}
            </span>
            {s.modalities.slice(0, 3).map((m) => (
              <span key={m} className="text-[9px] font-medium px-1.5 py-0.5 rounded-full" style={{ background: 'var(--sophi-bg4)', color: 'var(--sophi-text3)' }}>
                {m}
              </span>
            ))}
            {s.modalities.length > 3 && (
              <span className="text-[9px]" style={{ color: 'var(--sophi-text3)' }}>+{s.modalities.length - 3}</span>
            )}
          </div>
          {s.clinician_name && (
            <p className="text-[10px] mt-0.5" style={{ color: 'var(--sophi-text3)' }}>{s.clinician_name}</p>
          )}
        </div>
        {onEdit && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onEdit() }}
            className="p-1 rounded hover:bg-[var(--sophi-bg4)] shrink-0"
          >
            <Edit2 size={11} style={{ color: 'var(--sophi-text3)' }} />
          </button>
        )}
        {hasExtra && (
          expanded
            ? <ChevronUp size={13} style={{ color: 'var(--sophi-text3)' }} className="shrink-0" />
            : <ChevronDown size={13} style={{ color: 'var(--sophi-text3)' }} className="shrink-0" />
        )}
      </button>

      {expanded && hasExtra && (
        <div className="px-3 pb-3 space-y-2 border-t" style={{ borderColor: 'var(--sophi-border)' }}>
          <div className="flex flex-wrap items-center gap-3 pt-2 text-[10px]" style={{ color: 'var(--sophi-text3)' }}>
            {s.duration_minutes && <span>{s.duration_minutes} min</span>}
            {s.pse != null && (
              <span className="font-medium px-1.5 py-0.5 rounded-full" style={{ background: 'var(--sophi-warn-bg)', color: 'var(--sophi-warn)' }}>
                PSE {s.pse}
              </span>
            )}
          </div>
          {s.description && (
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: 'var(--sophi-text3)' }}>Descrição</p>
              <p className="text-[11px] whitespace-pre-wrap" style={{ color: 'var(--sophi-text2)' }}>{s.description}</p>
            </div>
          )}
          {s.exercises.length > 0 && (
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: 'var(--sophi-text3)' }}>Exercícios</p>
              <p className="text-[11px]" style={{ color: 'var(--sophi-text2)' }}>
                {s.exercises
                  .map((ex) => {
                    const parts = [ex.sets != null ? `${ex.sets}x` : null, ex.reps, ex.load].filter(Boolean)
                    return parts.length ? `${ex.name} (${parts.join(' ')})` : ex.name
                  })
                  .join(', ')}
              </p>
            </div>
          )}
          {s.image_urls.length > 0 && (
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--sophi-text3)' }}>Imagens</p>
              <div className="grid grid-cols-4 gap-2 max-w-xs">
                {s.image_urls.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="aspect-square rounded-lg overflow-hidden border block" style={{ borderColor: 'var(--sophi-border)' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="Ecografia" className="w-full h-full object-cover" />
                  </a>
                ))}
              </div>
            </div>
          )}
          {s.notes && (
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: 'var(--sophi-text3)' }}>Notas</p>
              <p className="text-[11px] whitespace-pre-wrap" style={{ color: 'var(--sophi-text2)' }}>{s.notes}</p>
            </div>
          )}
          {planLabel && (
            <p className="text-[10px]" style={{ color: 'var(--sophi-blue)' }}>↳ Plano: {planLabel}</p>
          )}
          {occurrenceLabel && (
            <p className="text-[10px]" style={{ color: 'var(--sophi-purple)' }}>↳ {occurrenceLabel}</p>
          )}
        </div>
      )}
    </div>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────

export function TreatmentsTab({ profile }: { profile: AthleteProfileData }) {
  const router = useRouter()

  // Rehab sessions have a narrower writer set (018 rehab_clinical_write: owner +
  // doctor/physio only — masseurs are excluded).
  const canRehab = profile.viewerRole === OWNER_ROLE || REHAB_ROLES.includes(profile.viewerRole)

  // Rehab sessions
  const [sessions,   setSessions]   = useState<RehabSession[]>([])
  const [loadingS,   setLoadingS]   = useState(true)

  // Rehab plans — offered as the association picker in RehabSessionModal, same
  // role as profile.activeOccurrences below (includes past/closed plans too,
  // since a physio may log a session against a plan after it closed).
  const [plans, setPlans] = useState<RehabPlan[]>([])

  // Occurrence titles for sessions associated with one — profile.activeOccurrences
  // only covers open/recent ones, which is the same set offered when creating a
  // new association, so an older resolved occurrence link just shows no label.
  const occurrenceLabelById = new Map(
    profile.activeOccurrences.map((occ) => [occ.id, occ.title || occ.occurrence_type || 'Ocorrência']),
  )
  const planLabelById = new Map(plans.map((p) => [p.id, p.title]))

  // Rehab session modal
  const [showRehabModal,  setShowRehabModal]  = useState(false)
  const [editingRehab,    setEditingRehab]    = useState<RehabSession | null>(null)

  // Filters
  const [typeFilter, setTypeFilter] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  // ── Fetch rehab sessions ───────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoadingS(true)
      try {
        const res = await fetch(`/api/athletes/${profile.id}/rehab-sessions`)
        if (!cancelled && res.ok) setSessions(await res.json())
      } finally {
        if (!cancelled) setLoadingS(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [profile.id])

  // ── Fetch rehab plans (for the session→plan association picker) ───────────
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const rows = await fetchRehabPlans(profile.id)
      if (!cancelled) setPlans(rows)
    }
    load()
    return () => { cancelled = true }
  }, [profile.id])

  // ── Handlers ───────────────────────────────────────────────────────────────
  function handleRehabSaved(s: RehabSession) {
    setSessions((prev) => {
      const idx = prev.findIndex((x) => x.id === s.id)
      if (idx >= 0) return prev.map((x, i) => i === idx ? s : x)
      return [s, ...prev]
    })
    setShowRehabModal(false)
    setEditingRehab(null)
    router.refresh()
  }

  function handleRehabDeleted(id: string) {
    setSessions((prev) => prev.filter((x) => x.id !== id))
    setShowRehabModal(false)
    setEditingRehab(null)
    router.refresh()
  }

  const typeCounts = sessions.reduce<Record<string, number>>((acc, s) => {
    acc[s.session_type] = (acc[s.session_type] ?? 0) + 1
    return acc
  }, {})

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase()
    return sessions.filter((s) => {
      if (typeFilter && s.session_type !== typeFilter) return false
      if (selectedDate && s.session_date !== selectedDate) return false
      if (q) {
        const haystack = [
          s.description, s.notes, s.clinician_name,
          ...s.exercises.map((ex) => ex.name),
          ...s.modalities,
        ].filter(Boolean).join(' ').toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [sessions, typeFilter, selectedDate, search])

  return (
    <>
      <div className="space-y-4">

        {!loadingS && <MonthSummary sessions={sessions} />}
        {!loadingS && <WeekStrip sessions={sessions} selectedDate={selectedDate} onSelectDate={setSelectedDate} />}

        {/* Treatment sessions — the rehab plan itself now lives on the Lesões tab,
            next to the injury it treats. */}
        <Section
          icon={Activity}
          title={`Sessões de Tratamento${sessions.length > 0 ? ` (${filteredSessions.length}/${sessions.length})` : ''}`}
          action={canRehab ? (
            <button
              type="button"
              onClick={() => { setEditingRehab(null); setShowRehabModal(true) }}
              className="flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-lg transition-colors hover:bg-[var(--sophi-accent-bg)]"
              style={{ color: 'var(--sophi-accent)' }}
            >
              <Plus size={10} /> Nova
            </button>
          ) : undefined}
        >
          {loadingS ? (
            <div className="flex justify-center py-4">
              <Loader2 size={16} className="animate-spin" style={{ color: 'var(--sophi-text3)' }} />
            </div>
          ) : sessions.length === 0 ? (
            canRehab ? (
              <EmptyState
                label="Sem sessões de tratamento registadas"
                cta="Nova Sessão"
                onClick={() => { setEditingRehab(null); setShowRehabModal(true) }}
              />
            ) : (
              <p className="py-6 text-center text-xs" style={{ color: 'var(--sophi-text3)' }}>Sem sessões de tratamento registadas</p>
            )
          ) : (
            <div className="space-y-3">
              {/* Type filter chips */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setTypeFilter(null)}
                  className="text-[10px] font-medium px-2 py-1 rounded-full border transition-colors"
                  style={{
                    borderColor: !typeFilter ? 'var(--sophi-accent)' : 'var(--sophi-border)',
                    background: !typeFilter ? 'var(--sophi-accent-bg)' : 'var(--sophi-bg2)',
                    color: !typeFilter ? 'var(--sophi-accent)' : 'var(--sophi-text3)',
                  }}
                >
                  Todos ({sessions.length})
                </button>
                {Object.entries(typeCounts).map(([type, count]) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setTypeFilter(typeFilter === type ? null : type)}
                    className="text-[10px] font-medium px-2 py-1 rounded-full border transition-colors"
                    style={{
                      borderColor: typeFilter === type ? typeColor(type) : 'var(--sophi-border)',
                      background: typeFilter === type ? `color-mix(in srgb, ${typeColor(type)} 12%, transparent)` : 'var(--sophi-bg2)',
                      color: typeFilter === type ? typeColor(type) : 'var(--sophi-text3)',
                    }}
                  >
                    {SESSION_TYPE_LABEL[type as RehabSessionType] ?? type} ({count})
                  </button>
                ))}
              </div>

              {/* Search */}
              <div className="relative">
                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--sophi-text3)' }} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Pesquisar descrição, notas, exercícios, clínico…"
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border outline-none focus:ring-1 focus:ring-[var(--sophi-accent)]"
                  style={{ background: 'var(--sophi-bg2)', borderColor: 'var(--sophi-border)', color: 'var(--sophi-text)' }}
                />
              </div>

              {filteredSessions.length === 0 ? (
                <p className="py-6 text-center text-xs" style={{ color: 'var(--sophi-text3)' }}>Sem sessões para este filtro</p>
              ) : (
                <div className="space-y-2">
                  {filteredSessions.map((s) => (
                    <RehabRow
                      key={s.id}
                      s={s}
                      occurrenceLabel={s.occurrence_id ? occurrenceLabelById.get(s.occurrence_id) : null}
                      planLabel={s.rehab_plan_id ? planLabelById.get(s.rehab_plan_id) : null}
                      onEdit={canRehab ? () => { setEditingRehab(s); setShowRehabModal(true) } : undefined}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </Section>

      </div>

      {/* Modals */}
      {showRehabModal && (
        <RehabSessionModal
          athleteId={profile.id}
          existing={editingRehab}
          occurrences={profile.activeOccurrences}
          plans={plans}
          onClose={() => { setShowRehabModal(false); setEditingRehab(null) }}
          onSaved={handleRehabSaved}
          onDeleted={handleRehabDeleted}
        />
      )}
    </>
  )
}
