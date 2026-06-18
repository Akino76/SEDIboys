import { useState, useRef, useEffect } from 'react'
import Head from 'next/head'

// ─── Types ────────────────────────────────────────────────────────────────────

interface Agent {
  id: string
  name: string
  x: number
  y: number
  equipped: string[]
}

interface HealthRecord {
  id: string
  title: string
  subtitle: string
  date: string
  color: string
}

// ─── Static demo records ──────────────────────────────────────────────────────

const RECORDS: HealthRecord[] = [
  { id: 'r1', title: 'Annual Physical', subtitle: 'Health Exam', date: 'Mar 12, 2026', color: '#4CAF82' },
  { id: 'r2', title: 'Insurance Card', subtitle: 'BlueCross PPO', date: 'Jan 1, 2026', color: '#6B7FA8' },
  { id: 'r3', title: 'Rx #4892', subtitle: 'Medication', date: 'May 3, 2026', color: '#F5A623' },
  { id: 'r4', title: 'Lab Results', subtitle: 'Diagnostics', date: 'Apr 22, 2026', color: '#E05252' },
  { id: 'r5', title: 'Surgical Consent', subtitle: 'Consent Form', date: 'Jun 1, 2026', color: '#9B59B6' },
  { id: 'r6', title: 'Referral Letter', subtitle: 'Dr. Nguyen', date: 'Jun 10, 2026', color: '#3498DB' },
]

let _agentNum = 1

// ─── Main component ───────────────────────────────────────────────────────────

export default function Home() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [agents, setAgents] = useState<Agent[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoveredAgentId, setHoveredAgentId] = useState<string | null>(null)
  const [sendingIds, setSendingIds] = useState<Set<string>>(new Set())
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [ghost, setGhost] = useState<{ record: HealthRecord; x: number; y: number } | null>(null)
  const [activeTool, setActiveTool] = useState<'default' | 'lasso'>('default')
  const [, repaint] = useState(0)

  const canvasEl = useRef<HTMLDivElement>(null)
  const offset = useRef({ x: 0, y: 0 })
  const scale = useRef(1)
  const panning = useRef(false)
  const panOrigin = useRef({ x: 0, y: 0 })
  const agentDrag = useRef<{ id: string; mx0: number; my0: number; ax0: number; ay0: number } | null>(null)
  const recordDrag = useRef<{ record: HealthRecord } | null>(null)

  // ── Global mouse handlers (records cross sidebar→canvas boundary) ──────────
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (recordDrag.current) {
        setGhost({ record: recordDrag.current.record, x: e.clientX, y: e.clientY })
        // Find agent card under cursor (accounts for CSS transforms)
        let found: string | null = null
        for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
          const a = (el as HTMLElement).closest('[data-agent-id]')
          if (a) { found = a.getAttribute('data-agent-id'); break }
        }
        setDropTarget(found)
        return
      }
      if (agentDrag.current) {
        const d = agentDrag.current
        const dx = (e.clientX - d.mx0) / scale.current
        const dy = (e.clientY - d.my0) / scale.current
        setAgents(prev => prev.map(a => a.id === d.id ? { ...a, x: d.ax0 + dx, y: d.ay0 + dy } : a))
        return
      }
      if (panning.current) {
        offset.current = { x: e.clientX - panOrigin.current.x, y: e.clientY - panOrigin.current.y }
        repaint(n => n + 1)
      }
    }

    const onUp = (e: MouseEvent) => {
      if (recordDrag.current) {
        const record = recordDrag.current.record
        let agentId: string | null = null
        for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
          const a = (el as HTMLElement).closest('[data-agent-id]')
          if (a) { agentId = a.getAttribute('data-agent-id'); break }
        }
        if (agentId) {
          setAgents(prev => prev.map(a =>
            a.id === agentId && !a.equipped.includes(record.id)
              ? { ...a, equipped: [...a.equipped, record.id] }
              : a
          ))
        }
        recordDrag.current = null
        setGhost(null)
        setDropTarget(null)
        return
      }
      agentDrag.current = null
      panning.current = false
    }

    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
  }, [])

  // ── Wheel: pan (scroll) + zoom (Ctrl/pinch) ───────────────────────────────
  useEffect(() => {
    const el = canvasEl.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) {
        const rect = el.getBoundingClientRect()
        const mx = e.clientX - rect.left
        const my = e.clientY - rect.top
        const s0 = scale.current
        const s1 = Math.max(0.08, Math.min(5, s0 * Math.pow(0.999, e.deltaY)))
        offset.current = {
          x: mx - (mx - offset.current.x) * (s1 / s0),
          y: my - (my - offset.current.y) * (s1 / s0),
        }
        scale.current = s1
      } else {
        offset.current.x -= e.deltaX
        offset.current.y -= e.deltaY
      }
      repaint(n => n + 1)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // ── Canvas pan start ──────────────────────────────────────────────────────
  const onCanvasDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-agent-id]')) return
    if (e.button !== 0) return
    panning.current = true
    panOrigin.current = { x: e.clientX - offset.current.x, y: e.clientY - offset.current.y }
  }

  // ── Record drag start ─────────────────────────────────────────────────────
  const onRecordDown = (e: React.MouseEvent, record: HealthRecord) => {
    e.preventDefault()
    recordDrag.current = { record }
    setGhost({ record, x: e.clientX, y: e.clientY })
  }

  // ── Agent card drag start ─────────────────────────────────────────────────
  const onAgentDown = (e: React.MouseEvent, agent: Agent) => {
    e.stopPropagation()
    setSelectedId(agent.id)
    agentDrag.current = { id: agent.id, mx0: e.clientX, my0: e.clientY, ax0: agent.x, ay0: agent.y }
  }

  // ── Add agent (drops in visible viewport center) ──────────────────────────
  const addAgent = () => {
    const canvasRect = canvasEl.current?.getBoundingClientRect()
    const vcx = window.innerWidth / 2 - (canvasRect?.left ?? 0)
    const vcy = window.innerHeight / 2 - (canvasRect?.top ?? 0)
    const x = (vcx - offset.current.x) / scale.current - 140
    const y = (vcy - offset.current.y) / scale.current - 90
    const id = `ag-${Date.now()}`
    const name = `Agent ${_agentNum++}`
    setAgents(prev => [...prev, { id, name, x, y, equipped: [] }])
    setSelectedId(id)
  }

  // ── Delete agent ──────────────────────────────────────────────────────────
  const deleteAgent = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    e.preventDefault()
    setAgents(prev => prev.filter(a => a.id !== id))
    if (selectedId === id) setSelectedId(null)
  }

  // ── Send agent (animation then remove) ───────────────────────────────────
  const sendAgent = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    setSendingIds(prev => new Set([...prev, id]))
    setTimeout(() => {
      setAgents(prev => prev.filter(a => a.id !== id))
      setSendingIds(prev => { const s = new Set(prev); s.delete(id); return s })
      if (selectedId === id) setSelectedId(null)
    }, 780)
  }

  // ── Unequip a record from an agent ───────────────────────────────────────
  const unequip = (e: React.MouseEvent, agentId: string, recordId: string) => {
    e.stopPropagation()
    e.preventDefault()
    setAgents(prev => prev.map(a =>
      a.id === agentId ? { ...a, equipped: a.equipped.filter(r => r !== recordId) } : a
    ))
  }

  // ── Reset view to origin ──────────────────────────────────────────────────
  const resetView = () => {
    offset.current = { x: 0, y: 0 }
    scale.current = 1
    repaint(n => n + 1)
  }

  // ── Render values ─────────────────────────────────────────────────────────
  const ox = offset.current.x
  const oy = offset.current.y
  const s = scale.current
  const dotSpacing = 28 * s
  const SW = 280

  return (
    <>
      <Head>
        <title>SEDI Agent Canvas</title>
        <style>{`
          @keyframes sendOff {
            0%   { opacity:1; transform:scale(1) translateY(0); }
            20%  { opacity:1; transform:scale(1.06) translateY(-14px); }
            100% { opacity:0; transform:scale(0.72) translateY(-110px); }
          }
          @keyframes equipPop {
            0%   { transform:scale(0.3); opacity:0; }
            60%  { transform:scale(1.15); opacity:1; }
            100% { transform:scale(1);   opacity:1; }
          }
          @keyframes sendPulse {
            0%,100% { box-shadow: 0 2px 8px rgba(107,127,168,0.35); }
            50%     { box-shadow: 0 4px 20px rgba(107,127,168,0.7); }
          }
          .sending {
            animation: sendOff 0.78s cubic-bezier(0.4,0,0.2,1) forwards;
            pointer-events: none;
          }
          .equip-chip {
            animation: equipPop 0.26s cubic-bezier(0.4,0,0.2,1) both;
          }
          .send-btn:hover {
            filter: brightness(1.12);
          }
        `}</style>
      </Head>

      <div style={{
        display: 'flex', height: '100vh', overflow: 'hidden',
        fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, sans-serif',
        position: 'relative', background: '#F0F2F7',
      }}>

        {/* ── Dot grid: lives in root container so it never shifts on sidebar toggle ── */}
        <div style={{
          position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none',
          backgroundImage: 'radial-gradient(circle, rgba(100,116,139,0.2) 1.5px, transparent 1.5px)',
          backgroundSize: `${dotSpacing}px ${dotSpacing}px`,
          backgroundPosition: `${ox % dotSpacing}px ${oy % dotSpacing}px`,
        }} />

        {/* ── Sidebar ──────────────────────────────────────────────────────── */}
        <div style={{
          width: sidebarOpen ? SW : 0, overflow: 'hidden', flexShrink: 0,
          transition: 'width 0.28s cubic-bezier(0.4,0,0.2,1)',
          background: '#6B7FA8', position: 'relative', zIndex: 10,
        }}>
          <div style={{ width: SW, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '26px 16px 13px', borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
              <div style={{ color: 'white', fontWeight: 700, fontSize: 14, marginBottom: 2 }}>Health Records</div>
              <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11 }}>Drag onto an agent to equip</div>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {RECORDS.map(rec => (
                  <div
                    key={rec.id}
                    onMouseDown={(e) => onRecordDown(e, rec)}
                    style={{
                      background: 'white', borderRadius: 8, padding: '10px 10px 8px',
                      cursor: 'grab', userSelect: 'none',
                      boxShadow: '0 1px 4px rgba(0,0,0,0.1)',
                      opacity: ghost?.record.id === rec.id ? 0.35 : 1,
                      transition: 'opacity 0.12s',
                    }}
                  >
                    <div style={{ width: 28, height: 28, borderRadius: 6, background: rec.color, marginBottom: 7 }} />
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#1E293B', marginBottom: 2, lineHeight: 1.3 }}>{rec.title}</div>
                    <div style={{ fontSize: 9, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{rec.subtitle}</div>
                    <div style={{ fontSize: 9, color: '#94A3B8', marginTop: 3 }}>{rec.date}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ── Sidebar toggle tab ────────────────────────────────────────────── */}
        <div
          onClick={() => setSidebarOpen(v => !v)}
          style={{
            position: 'absolute', left: sidebarOpen ? SW : 0, top: '50%',
            transform: 'translateY(-50%)',
            transition: 'left 0.28s cubic-bezier(0.4,0,0.2,1)',
            zIndex: 20, width: 18, height: 52, background: '#6B7FA8',
            borderRadius: '0 8px 8px 0', display: 'flex', alignItems: 'center',
            justifyContent: 'center', cursor: 'pointer', color: 'white', fontSize: 13,
            boxShadow: '2px 0 8px rgba(0,0,0,0.12)', userSelect: 'none',
          }}
        >
          {sidebarOpen ? '‹' : '›'}
        </div>

        {/* ── Canvas ───────────────────────────────────────────────────────── */}
        <div
          ref={canvasEl}
          style={{ flex: 1, position: 'relative', overflow: 'hidden', background: 'transparent', cursor: 'grab', zIndex: 1 }}
          onMouseDown={onCanvasDown}
        >
          {/* Transform layer — all agents live here */}
          <div style={{
            position: 'absolute', left: 0, top: 0,
            transform: `translate(${ox}px,${oy}px) scale(${s})`,
            transformOrigin: '0 0',
          }}>
            {agents.map(agent => {
              const equippedRecs = agent.equipped.map(rid => RECORDS.find(r => r.id === rid)!).filter(Boolean)
              const isSending = sendingIds.has(agent.id)
              const isTarget = dropTarget === agent.id
              const isSelected = selectedId === agent.id
              const isHovered = hoveredAgentId === agent.id
              const fakeAID = `E${agent.id.replace('ag-', '').slice(-12).toUpperCase()}…KpSQ`

              return (
                <div
                  key={agent.id}
                  data-agent-id={agent.id}
                  className={isSending ? 'sending' : ''}
                  onMouseDown={(e) => onAgentDown(e, agent)}
                  onMouseEnter={() => setHoveredAgentId(agent.id)}
                  onMouseLeave={() => setHoveredAgentId(null)}
                  style={{
                    position: 'absolute', left: agent.x, top: agent.y, width: 280,
                    background: isTarget ? '#EFF2FF' : 'white',
                    borderRadius: 12, padding: '16px 16px 14px',
                    boxShadow: isTarget
                      ? '0 0 0 2.5px #6B7FA8, 0 8px 28px rgba(107,127,168,0.28)'
                      : isSelected
                        ? '0 0 0 2.5px #6B7FA8, 0 8px 28px rgba(0,0,0,0.13)'
                        : '0 2px 12px rgba(0,0,0,0.09)',
                    cursor: 'grab', userSelect: 'none',
                    transition: 'background 0.15s, box-shadow 0.15s',
                  }}
                >
                  {/* Delete × (shown on hover) */}
                  {isHovered && !isSending && (
                    <div
                      onMouseDown={(e) => deleteAgent(e, agent.id)}
                      style={{
                        position: 'absolute', top: 10, right: 10, width: 20, height: 20,
                        borderRadius: '50%', background: '#E05252', color: 'white',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 14, fontWeight: 700, cursor: 'pointer', zIndex: 2, lineHeight: 1,
                      }}
                    >×</div>
                  )}

                  {/* Agent header */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, paddingRight: isHovered ? 26 : 0 }}>
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#4CAF82', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>{agent.name}</div>
                      <div style={{ fontSize: 10, color: '#4CAF82', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em' }}>ACTIVE</div>
                    </div>
                  </div>

                  {/* Drop hint */}
                  {isTarget && equippedRecs.length === 0 && (
                    <div style={{
                      fontSize: 11, color: '#6B7FA8', textAlign: 'center',
                      padding: '8px 0 4px', borderTop: '1px dashed #C7D2FE', marginBottom: 8,
                    }}>
                      Drop to equip
                    </div>
                  )}

                  {/* Equipped record chips */}
                  {equippedRecs.length > 0 && (
                    <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: 8, marginBottom: 10 }}>
                      <div style={{ fontSize: 9, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5 }}>Equipped</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {equippedRecs.map(rec => (
                          <div
                            key={rec.id}
                            className="equip-chip"
                            style={{
                              display: 'flex', alignItems: 'center', gap: 4,
                              background: rec.color + '18', border: `1px solid ${rec.color}55`,
                              borderRadius: 4, padding: '3px 5px',
                              fontSize: 10, color: rec.color, fontWeight: 600,
                            }}
                          >
                            <span style={{ width: 7, height: 7, borderRadius: 2, background: rec.color, display: 'inline-block', flexShrink: 0 }} />
                            {rec.title}
                            <span
                              onMouseDown={(e) => unequip(e, agent.id, rec.id)}
                              style={{ marginLeft: 2, cursor: 'pointer', opacity: 0.45, fontSize: 12, lineHeight: 1 }}
                            >×</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* AID fingerprint */}
                  <div style={{
                    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                    fontSize: 9, color: '#94A3B8', background: '#F8FAFC',
                    borderRadius: 4, padding: '4px 7px',
                    marginBottom: equippedRecs.length > 0 ? 10 : 0,
                  }}>
                    AID: {fakeAID}
                  </div>

                  {/* Send button — appears when records are equipped */}
                  {equippedRecs.length > 0 && !isSending && (
                    <div
                      className="send-btn"
                      onMouseDown={(e) => sendAgent(e, agent.id)}
                      style={{
                        background: '#6B7FA8', color: 'white', borderRadius: 7,
                        padding: '8px 0', fontSize: 12, fontWeight: 600, textAlign: 'center',
                        cursor: 'pointer', letterSpacing: '0.04em',
                        boxShadow: '0 2px 8px rgba(107,127,168,0.35)',
                        transition: 'filter 0.15s',
                      }}
                    >
                      ↑ Send Agent
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* ── Floating ghost (record being dragged) ─────────────────────────── */}
        {ghost && (
          <div style={{
            position: 'fixed',
            left: ghost.x - 68, top: ghost.y - 20,
            pointerEvents: 'none', zIndex: 1000,
          }}>
            <div style={{
              background: ghost.record.color, color: 'white',
              borderRadius: 6, padding: '5px 12px',
              fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap',
              boxShadow: `0 6px 20px ${ghost.record.color}80`,
            }}>
              {ghost.record.title}
            </div>
          </div>
        )}

        {/* ── Bottom toolbar: fixed to viewport center ──────────────────────── */}
        <div style={{
          position: 'fixed', bottom: 32, left: '50%', transform: 'translateX(-50%)',
          zIndex: 50, display: 'flex', alignItems: 'center',
        }}>
          <div style={{
            display: 'flex', alignItems: 'center',
            background: 'white', borderRadius: 999,
            border: '1.5px solid #C5D0E0',
            boxShadow: '0 6px 28px rgba(0,0,0,0.11)',
          }}>

            {/* Left tool — Lasso selection */}
            <button
              onClick={() => setActiveTool(t => t === 'lasso' ? 'default' : 'lasso')}
              title="Lasso select"
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                gap: 4, padding: '10px 22px', border: 'none', cursor: 'pointer',
                background: activeTool === 'lasso' ? '#EEF2FF' : 'transparent',
                borderRadius: '999px 0 0 999px',
              }}
            >
              <LassoIcon active={activeTool === 'lasso'} />
              <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: activeTool === 'lasso' ? '#6B7FA8' : '#94A3B8' }}>Lasso</span>
            </button>

            {/* Divider */}
            <div style={{ width: 1, height: 28, background: '#E2E8F0', flexShrink: 0 }} />

            {/* Center — Add agent */}
            <div
              onClick={addAgent}
              title="Add agent"
              style={{
                width: 56, height: 56, borderRadius: '50%', background: '#6B7FA8',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', margin: '0 10px',
                boxShadow: '0 4px 18px rgba(107,127,168,0.55)',
                color: 'white', fontSize: 30, fontWeight: 300, lineHeight: 1,
                userSelect: 'none', flexShrink: 0,
              }}
            >+</div>

            {/* Divider */}
            <div style={{ width: 1, height: 28, background: '#E2E8F0', flexShrink: 0 }} />

            {/* Right tool — Fit to screen */}
            <button
              onClick={resetView}
              title="Reset view"
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                gap: 4, padding: '10px 22px', border: 'none', cursor: 'pointer',
                background: 'transparent', borderRadius: '0 999px 999px 0',
              }}
            >
              <FitIcon />
              <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: '#94A3B8' }}>Fit</span>
            </button>

          </div>
        </div>

        {/* Zoom % */}
        <div style={{
          position: 'fixed', bottom: 36, right: 20, background: 'white',
          border: '1px solid #E2E8F0', borderRadius: 6, padding: '4px 10px',
          fontSize: 11, color: '#64748B', userSelect: 'none', zIndex: 50,
          pointerEvents: 'none',
        }}>
          {Math.round(s * 100)}%
        </div>
      </div>
    </>
  )
}

// ─── Toolbar icons ────────────────────────────────────────────────────────────

function LassoIcon({ active }: { active: boolean }) {
  const c = active ? '#6B7FA8' : '#94A3B8'
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      {/* Dashed selection loop */}
      <path
        d="M9 3.5C6 3.5 3.5 5.8 3.5 8.5C3.5 11.2 6 13.5 9 13.5C12 13.5 14.5 11.2 14.5 8.5C14.5 7 13.7 5.7 12.5 4.8"
        stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2.6 1.6"
      />
      {/* Rope tail hanging from bottom */}
      <path d="M9 13.5 L8 16.5" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M8 16.5 L10.5 17" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function FitIcon() {
  const c = '#94A3B8'
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      {/* Four corner brackets — standard "fit to frame" icon */}
      <path d="M2 6V2h4" stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2 12v4h4" stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 6V2h-4" stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 12v4h-4" stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
