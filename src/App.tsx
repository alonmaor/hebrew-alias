import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

type Group = { id: string; name: string; score: number; progress?: number }
type TurnState = {
  groupId: string
  participantSocketId: string
  participantName: string | null
  startedAt: number
  endsAt?: number | null
} | null

function App() {
  const [socket, setSocket] = useState<ReturnType<typeof import('socket.io-client').io> | null>(null)
  const [groups, setGroups] = useState<Group[]>([])
  const [newGroupName, setNewGroupName] = useState('')
  const [currentTurn, setCurrentTurn] = useState<TurnState>(null)
  const [participantsByGroup, setParticipantsByGroup] = useState<Record<string, { socketId: string; name: string }[]>>({})
  const [turnSeconds, setTurnSeconds] = useState<number>(60)
  const [nowTs, setNowTs] = useState<number>(Date.now())
  const [banner, setBanner] = useState<string | null>(null)
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium')
  const [nextTurnDifficultyByGroup, setNextTurnDifficultyByGroup] = useState<Record<string, 'easy' | 'medium' | 'hard'>>({})
  const [trackLength, setTrackLength] = useState<number>(10)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false)
  const soundEnabledRef = useRef<boolean>(false)
  const ytPlayerRef = useRef<any>(null)
  const ytReadyRef = useRef<boolean>(false)

  useEffect(() => {
    // Lazy import to avoid SSR bundling issues
    import('socket.io-client').then(({ io }) => {
      const s = io(`http://${location.hostname}:4000`, { transports: ['websocket'] })
      setSocket(s)
      s.emit('get_state')
      s.on('state', (payload: { groups: Group[]; participants: Record<string, { socketId: string; name: string }[]>; currentTurn: TurnState; difficulty?: 'easy'|'medium'|'hard'; trackLength?: number }) => {
        setGroups(payload.groups || [])
        setParticipantsByGroup(payload.participants || {})
        setCurrentTurn(payload.currentTurn || null)
        if (payload.difficulty) setDifficulty(payload.difficulty)
        if (typeof payload.trackLength === 'number') setTrackLength(payload.trackLength)
      })
      s.on('score_update', ({ groups }: { groups: Group[] }) => setGroups(groups))
      s.on('turn_started', () => {})
      s.on('turn_ended', () => setCurrentTurn(null))
      s.on('set_turn_duration_ack', ({ seconds }: { seconds: number }) => setTurnSeconds(seconds))
      s.on('start_turn_ack', ({ ok, reason, endsAt }: { ok: boolean; reason?: string; endsAt?: number }) => {
        if (!ok) {
          if (reason === 'no_participants') setBanner('אין משתתפים בקבוצה זו')
          else if (reason === 'no_group') setBanner('הקבוצה לא קיימת')
          else setBanner('לא ניתן להתחיל תור')
          setTimeout(() => setBanner(null), 2000)
        } else if (endsAt) {
          setCurrentTurn((prev) => prev ? { ...prev, endsAt } : prev)
        }
      })
      s.on('reset_group_score_ack', ({ ok, groupId, score }: { ok: boolean; groupId?: string; score?: number }) => {
        if (ok && groupId && typeof score === 'number') {
          setGroups((prev) => prev.map((g) => g.id === groupId ? { ...g, score } : g))
        }
        setBanner(ok ? 'הניקוד אופס' : 'איפוס נכשל')
        setTimeout(() => setBanner(null), 1500)
      })
      s.on('turn_started', () => {
        if (soundEnabledRef.current) {
          try { playTurnMusic() } catch { /* ignore */ }
        }
      })
      s.on('turn_ended', () => {
        try { stopTurnMusic() } catch { /* ignore */ }
      })
      ensureYouTubeApi()
    })
  }, [])

  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 250)
    return () => clearInterval(id)
  }, [])

  function addGroup() {
    const trimmed = newGroupName.trim()
    if (!trimmed) return
    const next: Group[] = [...groups, { id: (Date.now()).toString(), name: trimmed, score: 0 }]
    setGroups(next)
    setNewGroupName('')
    socket?.emit('create_groups', next)
  }

  function removeGroup(id: string) {
    const next = groups.filter((g) => g.id !== id)
    setGroups(next)
    socket?.emit('create_groups', next)
  }

  function startTurn(groupId: string) {
    const perTurn = nextTurnDifficultyByGroup[groupId] || difficulty
    socket?.emit('start_turn', { groupId, difficulty: perTurn })
  }

  function endTurn() {
    socket?.emit('end_turn')
    stopTurnMusic()
  }

  function saveTurnSeconds() {
    if (!socket) return
    socket.emit('set_turn_duration', { seconds: turnSeconds })
  }

  function saveDifficulty() {
    socket?.emit('set_difficulty', { level: difficulty })
  }

  // YouTube IFrame API for turn music
  function ensureYouTubeApi() {
    if ((window as any).YT && (window as any).YT.Player) {
      ytReadyRef.current = true
      if (!ytPlayerRef.current) initYouTubePlayer()
      return
    }
    if (document.getElementById('youtube-iframe-api')) return
    const tag = document.createElement('script')
    tag.id = 'youtube-iframe-api'
    tag.src = 'https://www.youtube.com/iframe_api'
    document.body.appendChild(tag)
    ;(window as any).onYouTubeIframeAPIReady = () => {
      ytReadyRef.current = true
      initYouTubePlayer()
    }
  }

  function initYouTubePlayer() {
    const YT = (window as any).YT
    if (!YT || !YT.Player) return
    if (ytPlayerRef.current) return
    ytPlayerRef.current = new YT.Player('yt-turn-music', {
      height: '0',
      width: '0',
      videoId: '3OuQ_bzpWZQ',
      playerVars: { controls: 0, modestbranding: 1, rel: 0, playsinline: 1 },
      events: {
        onReady: () => {
          // Prime the player quietly to satisfy autoplay policies
          try { ytPlayerRef.current.mute() } catch { /* ignore */ }
        }
      }
    })
  }

  function playTurnMusic() {
    const player = ytPlayerRef.current
    if (player && typeof player.playVideo === 'function') {
      try { player.unMute() } catch { /* ignore */ }
      try { player.seekTo(0, true) } catch { /* ignore */ }
      player.playVideo()
    }
  }

  function stopTurnMusic() {
    const player = ytPlayerRef.current
    if (player && typeof player.pauseVideo === 'function') {
      player.pauseVideo()
    }
  }

  

  const remainingSeconds = useMemo(() => {
    if (!currentTurn || !currentTurn.endsAt) return null
    return Math.max(0, Math.ceil((currentTurn.endsAt - nowTs) / 1000))
  }, [currentTurn, nowTs])

  function formatMMSS(totalSeconds: number) {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0')
    const seconds = (totalSeconds % 60).toString().padStart(2, '0')
    return `${minutes}:${seconds}`
  }

  const sortedGroups = useMemo(() => groups.slice().sort((a, b) => b.score - a.score), [groups])

  function getMarkerPosition(progress: number, total: number) {
    const p = Math.max(0, Math.min(total, progress))
    const side = Math.max(1, Math.floor(total / 4))
    // perimeter: top -> right -> bottom -> left
    if (p <= side) return { top: 16, left: 16 + ((p / side) * (520 - 32 - 20)) }
    if (p <= 2 * side) return { top: 16 + (((p - side) / side) * (520 - 32 - 20)), left: 520 - 16 - 20 }
    if (p <= 3 * side) return { top: 520 - 16 - 20, left: 520 - 16 - 20 - (((p - 2 * side) / side) * (520 - 32 - 20)) }
    return { top: 520 - 16 - 20 - (((p - 3 * side) / side) * (520 - 32 - 20)), left: 16 }
  }

  return (
    <div className="rtl container">
      <div className="header">
        <h1 style={{ margin: 0 }}>אליאס - לוח בקרת המשחק</h1>
        {banner && <div className="chip">{banner}</div>}
      </div>
      <div id="yt-turn-music" style={{ width: 0, height: 0, overflow: 'hidden' }} />

      {remainingSeconds !== null && (
        <div className="countdown-card" style={{ marginBottom: 16 }}>
          <div className="countdown-time">{formatMMSS(remainingSeconds)}</div>
          <div className="countdown-sub">ספירה לאחור לתום התור</div>
        </div>
      )}

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>קבוצות</h2>
        <div className="toolbar" style={{ marginBottom: 8 }}>
          <label>משך תור (שניות):</label>
          <input className="input" type="number" min={10} max={600} value={turnSeconds} onChange={(e) => setTurnSeconds(Math.max(1, Math.min(600, Number(e.target.value) || 0)))} style={{ width: 90 }} />
          <button className="primary-btn" onClick={saveTurnSeconds}>שמירה</button>
          <div style={{ width: 12 }} />
          <label>רמת קושי:</label>
          <select className="input" value={difficulty} onChange={(e) => {
            const v = e.target.value
            const next: 'easy' | 'medium' | 'hard' = v === 'easy' || v === 'medium' || v === 'hard' ? v : 'medium'
            setDifficulty(next)
          }}>
            <option value="easy">קל</option>
            <option value="medium">בינוני</option>
            <option value="hard">קשה</option>
          </select>
          <button className="ghost-btn" onClick={saveDifficulty}>שמירה</button>
          <div style={{ width: 12 }} />
          <label>אורך מסלול:</label>
          <input className="input" type="number" min={3} max={50} value={trackLength} onChange={(e) => setTrackLength(Math.max(1, Math.min(50, Number(e.target.value) || 0)))} style={{ width: 90 }} />
          <button className="ghost-btn" onClick={() => socket?.emit('set_track_length', { length: trackLength })}>שמור מסלול</button>
          <div style={{ width: 12 }} />
          <label>צליל תור:</label>
          <input
            type="checkbox"
            checked={soundEnabled}
            onChange={async (e) => {
              const en = e.target.checked
              setSoundEnabled(en)
              soundEnabledRef.current = en
              if (en) {
                ensureYouTubeApi()
              } else {
                stopTurnMusic()
              }
            }}
          />
        </div>
        <div className="toolbar" style={{ marginBottom: 12 }}>
          <input className="input" placeholder="שם קבוצה חדשה" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} />
          <button className="success-btn" onClick={addGroup}>הוסף קבוצה</button>
        </div>
        <div className="grid">
          {sortedGroups.map((g) => (
            <div key={g.id} className="card-row">
              <div>
                <strong>{g.name}</strong> — ניקוד: {g.score}
                <div style={{ marginTop: 6, height: 8, background: 'rgba(255,255,255,0.08)', borderRadius: 8, overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, Math.max(0, ((g.progress || 0) / Math.max(1, trackLength)) * 100))}%`, height: '100%', background: 'linear-gradient(90deg, #7c9cff, #5d7df2)' }} />
                </div>
                <div className="muted">
                  משתתפים: {(participantsByGroup[g.id]?.map((p) => p.name).join(', ')) || '—'}
                </div>
              </div>
              <div className="toolbar" style={{ justifyContent: 'flex-end' }}>
                <select className="input" value={nextTurnDifficultyByGroup[g.id] || difficulty} onChange={(e) => {
                  const v = e.target.value
                  const val: 'easy' | 'medium' | 'hard' = v === 'easy' || v === 'medium' || v === 'hard' ? v : 'medium'
                  setNextTurnDifficultyByGroup((prev) => ({ ...prev, [g.id]: val }))
                }}>
                  <option value="easy">קל</option>
                  <option value="medium">בינוני</option>
                  <option value="hard">קשה</option>
                </select>
                <button className="primary-btn" onClick={() => startTurn(g.id)}>התחל תור</button>
                <button className="ghost-btn" onClick={() => {
                  socket?.emit('reset_group_score', { groupId: g.id })
                }}>אפס ניקוד</button>
              </div>
              <button className="danger-btn" onClick={() => removeGroup(g.id)}>מחק</button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>לוח מסלול</h2>
        <div className="board">
          <div className="board-track" />
          {groups.map((g, idx) => {
            const color = ['#ff6b6b', '#4dabf7', '#ffd43b', '#51cf66', '#e599f7', '#ffa94d'][idx % 6]
            const pos = getMarkerPosition(g.progress || 0, trackLength)
            return (
              <div key={g.id} className="board-marker" style={{ background: color, top: pos.top, left: pos.left }} title={`${g.name} (${g.progress || 0}/${trackLength})`} />
            )
          })}
        </div>
        <div className="board-legend">
          {groups.map((g, idx) => {
            const color = ['#ff6b6b', '#4dabf7', '#ffd43b', '#51cf66', '#e599f7', '#ffa94d'][idx % 6]
            return (
              <div key={g.id} className="legend-item"><span className="legend-dot" style={{ background: color }} />{g.name}</div>
            )
          })}
        </div>
      </section>

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>תור נוכחי</h2>
        {currentTurn ? (
          <div>
            <div>קבוצה: {groups.find((g) => g.id === currentTurn.groupId)?.name || currentTurn.groupId}</div>
            <div>מציג/ה: {currentTurn.participantName || currentTurn.participantSocketId}</div>
            {currentTurn.endsAt && (
              <div className="muted" style={{ marginTop: 6 }}>
                זמן נותר: {Math.max(0, Math.ceil((currentTurn.endsAt - nowTs) / 1000))} שניות
              </div>
            )}
            <div className="toolbar" style={{ marginTop: 8 }}>
              <button className="danger-btn" onClick={endTurn}>סיום תור</button>
            </div>
            <div style={{ fontSize: 12, opacity: 0.7, marginTop: 6 }}>הקלידו בטלפון של המציג/ה כדי לדלג/להמשיך</div>
          </div>
        ) : (
          <div>אין תור פעיל</div>
        )}
      </section>
      <div className="muted" style={{ marginTop: 16 }}>שרת: http://{location.hostname}:4000 | טלפונים: פתחו את אפליקציית ה-Phone ב-LAN</div>
      </div>
  )
}

export default App
