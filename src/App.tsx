import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

type Group = { id: string; name: string; score: number; position?: number }
type TurnState = {
  groupId: string
  participantSocketId: string
  participantName: string | null
  startedAt: number
  endsAt?: number | null
  correctThisTurn?: number
  isSharedMode?: boolean
  sharedQuestionsRemaining?: number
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
  const [pendingTrackLength, setPendingTrackLength] = useState<number>(10)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false)
  const [gameOver, setGameOver] = useState<boolean>(false)
  const [winner, setWinner] = useState<{ id: string; name: string } | null>(null)
  const [sharedSpaces, setSharedSpaces] = useState<number[]>([])
  const [drinkSpaces, setDrinkSpaces] = useState<number[]>([])
  const soundEnabledRef = useRef<boolean>(false)
  const ytPlayerRef = useRef<any>(null)
  const ytReadyRef = useRef<boolean>(false)

  useEffect(() => {
    // Lazy import to avoid SSR bundling issues
    import('socket.io-client').then(({ io }) => {
      const s = io(`http://${location.hostname}:4000`, { transports: ['websocket'] })
      setSocket(s)
      s.emit('get_state')
      s.on('state', (payload: { groups: Group[]; participants: Record<string, { socketId: string; name: string }[]>; currentTurn: TurnState; difficulty?: 'easy'|'medium'|'hard'; trackLength?: number; gameOver?: boolean; winner?: { id: string; name: string } | null; sharedSpaces?: number[]; drinkSpaces?: number[] }) => {
        setGroups(payload.groups || [])
        setParticipantsByGroup(payload.participants || {})
        setCurrentTurn(payload.currentTurn || null)
        if (payload.difficulty) setDifficulty(payload.difficulty)
        if (typeof payload.trackLength === 'number') {
          setTrackLength(payload.trackLength)
          setPendingTrackLength(payload.trackLength)
        }
        if (typeof payload.gameOver === 'boolean') setGameOver(payload.gameOver)
        if (payload.winner) setWinner(payload.winner)
        if (payload.sharedSpaces) {
          console.log('Received shared spaces:', payload.sharedSpaces)
          setSharedSpaces(payload.sharedSpaces)
        }
        if (payload.drinkSpaces) {
          console.log('Received drink spaces:', payload.drinkSpaces)
          setDrinkSpaces(payload.drinkSpaces)
        }
      })
      s.on('score_update', ({ groups }: { groups: Group[] }) => setGroups(groups))
      s.on('turn_started', () => {})
      s.on('turn_ended', () => setCurrentTurn(null))
      s.on('set_turn_duration_ack', ({ seconds }: { seconds: number }) => setTurnSeconds(seconds))
      s.on('start_turn_ack', ({ ok, reason, endsAt }: { ok: boolean; reason?: string; endsAt?: number }) => {
        if (!ok) {
          if (reason === 'no_participants') setBanner('אין משתתפים בקבוצה זו')
          else if (reason === 'no_group') setBanner('הקבוצה לא קיימת')
          else if (reason === 'game_over') setBanner('המשחק הסתיים! יש לאתחל את המשחק')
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
      s.on('game_over', ({ winner }: { winner: { id: string; name: string } }) => {
        setGameOver(true)
        setWinner(winner)
        setBanner(`🎉 ${winner.name} ניצחה! 🎉`)
      })
      s.on('game_restarted', () => {
        setGameOver(false)
        setWinner(null)
        setBanner('המשחק אותחל מחדש')
        setTimeout(() => setBanner(null), 2000)
      })
      s.on('drink_event', ({ groupName }: { groupName: string }) => {
        setBanner(`🍺 ${groupName} - זמן לשתות! 🍺`)
        setTimeout(() => setBanner(null), 3000)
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

  function restartGame() {
    socket?.emit('restart_game')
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

  function getSpacePosition(spaceIndex: number, total: number) {
    // Create a rectangular track around the perimeter (wider than tall)
    const boardWidth = 900
    const boardHeight = 600
    const padding = 60
    const innerWidth = boardWidth - padding * 2
    const innerHeight = boardHeight - padding * 2
    
    // Distribute spaces evenly around perimeter
    const perimeter = 2 * (innerWidth + innerHeight)
    const spacingPerUnit = perimeter / total
    const distanceAlongTrack = spaceIndex * spacingPerUnit
    
    let x = 0, y = 0
    
    if (distanceAlongTrack <= innerWidth) {
      // Top side (left to right)
      x = padding + distanceAlongTrack
      y = padding
    } else if (distanceAlongTrack <= innerWidth + innerHeight) {
      // Right side (top to bottom)
      x = padding + innerWidth
      y = padding + (distanceAlongTrack - innerWidth)
    } else if (distanceAlongTrack <= 2 * innerWidth + innerHeight) {
      // Bottom side (right to left)
      x = padding + innerWidth - (distanceAlongTrack - innerWidth - innerHeight)
      y = padding + innerHeight
    } else {
      // Left side (bottom to top)
      x = padding
      y = padding + innerHeight - (distanceAlongTrack - 2 * innerWidth - innerHeight)
    }
    
    return { x, y }
  }

  return (
    <div className="rtl container">
      <div className="header">
        <h1 style={{ margin: 0 }}>אליאס - לוח בקרת המשחק</h1>
        {banner && <div className="chip">{banner}</div>}
      </div>
      <div id="yt-turn-music" style={{ width: 0, height: 0, overflow: 'hidden' }} />

      {gameOver && winner && (
        <div className="panel" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff', textAlign: 'center', padding: 24, marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 32 }}>🎉 {winner.name} ניצחה! 🎉</h2>
          <p style={{ marginTop: 8, opacity: 0.9 }}>הקבוצה הגיעה לסוף המסלול!</p>
          <button className="primary-btn" style={{ marginTop: 16, fontSize: 18, padding: '12px 24px' }} onClick={restartGame}>התחל משחק חדש</button>
        </div>
      )}

      {remainingSeconds !== null && (
        <div className="countdown-card" style={{ marginBottom: 16 }}>
          <div className="countdown-time">{formatMMSS(remainingSeconds)}</div>
          <div className="countdown-sub">ספירה לאחור לתום התור</div>
          {currentTurn?.correctThisTurn !== undefined && !currentTurn?.isSharedMode && (
            <div className="countdown-sub" style={{ marginTop: 4 }}>תשובות נכונות בתור זה: {currentTurn.correctThisTurn}</div>
          )}
          {currentTurn?.isSharedMode && (
            <div style={{ marginTop: 8, padding: '8px 16px', background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)', borderRadius: 12, color: 'white', fontWeight: 600 }}>
              🎯 מצב שיתופי - {currentTurn.sharedQuestionsRemaining || 0} שאלות נותרו
            </div>
          )}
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
          <input className="input" type="number" min={3} max={50} value={pendingTrackLength} onChange={(e) => setPendingTrackLength(Math.max(1, Math.min(50, Number(e.target.value) || 0)))} style={{ width: 90 }} />
          <button className="ghost-btn" onClick={() => {
            socket?.emit('set_track_length', { length: pendingTrackLength })
            setTrackLength(pendingTrackLength)
          }}>שמור מסלול</button>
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
                <strong>{g.name}</strong> — ניקוד: {g.score} | מיקום: {g.position || 0}/{trackLength}
                <div style={{ marginTop: 6, height: 8, background: 'rgba(255,255,255,0.08)', borderRadius: 8, overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, Math.max(0, ((g.position || 0) / Math.max(1, trackLength)) * 100))}%`, height: '100%', background: 'linear-gradient(90deg, #7c9cff, #5d7df2)' }} />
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
          <div className="board-center">
            <div className="board-logo">ALIAS</div>
          </div>
          <div className="board-track">
            {/* Render numbered spaces */}
            {Array.from({ length: trackLength + 1 }, (_, i) => {
              const pos = getSpacePosition(i, trackLength + 1)
              const isFinish = i === trackLength
              const isShared = sharedSpaces.includes(i)
              const isDrink = drinkSpaces.includes(i)
              return (
                <div
                  key={i}
                  className={`board-space ${isFinish ? 'finish' : ''} ${isShared ? 'shared' : ''} ${isDrink ? 'drink' : ''}`}
                  style={{ 
                    left: `${pos.x}px`, 
                    top: `${pos.y}px`,
                    transform: 'translate(-50%, -50%)'
                  }}
                  title={isShared ? `מרחב שיתופי` : isDrink ? `שתייה!` : undefined}
                >
                  {isFinish ? '🏁' : isShared ? '🎯' : isDrink ? '🍺' : i + 1}
                </div>
              )
            })}
            
            {/* Render team markers */}
            {groups.map((g, idx) => {
              const color = ['#ff6b6b', '#4dabf7', '#ffd43b', '#51cf66', '#e599f7', '#ffa94d'][idx % 6]
              const pos = getSpacePosition(g.position || 0, trackLength + 1)
              
              // Offset multiple teams on same space
              const teamsOnSameSpace = groups.filter(team => (team.position || 0) === (g.position || 0))
              const indexOnSpace = teamsOnSameSpace.findIndex(team => team.id === g.id)
              const offset = indexOnSpace * 12 - (teamsOnSameSpace.length - 1) * 6
              
              return (
                <div 
                  key={g.id} 
                  className="board-marker" 
                  style={{ 
                    background: color, 
                    left: `${pos.x}px`, 
                    top: `${pos.y + offset}px`,
                  }} 
                  title={`${g.name} (${g.position || 0}/${trackLength})`} 
                />
              )
            })}
          </div>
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
            {currentTurn.isSharedMode && (
              <div style={{ marginTop: 8, padding: '8px 12px', background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)', borderRadius: 8, color: 'white', display: 'inline-block' }}>
                🎯 מצב שיתופי - כל הקבוצות משתתפות!
              </div>
            )}
            {currentTurn.endsAt && (
              <div className="muted" style={{ marginTop: 6 }}>
                זמן נותר: {Math.max(0, Math.ceil((currentTurn.endsAt - nowTs) / 1000))} שניות
              </div>
            )}
            <div className="toolbar" style={{ marginTop: 8 }}>
              <button className="danger-btn" onClick={endTurn}>סיום תור</button>
            </div>
            <div style={{ fontSize: 12, opacity: 0.7, marginTop: 6 }}>
              {currentTurn.isSharedMode 
                ? 'הקלידו בטלפון של המציג/ה ובחרו איזו קבוצה ענתה נכון'
                : 'הקלידו בטלפון של המציג/ה כדי לדלג/להמשיך'
              }
            </div>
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
