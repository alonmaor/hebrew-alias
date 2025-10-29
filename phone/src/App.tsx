import { useEffect, useMemo, useState } from 'react'
import type { Socket } from 'socket.io-client'
import './App.css'

function App() {
  const [socket, setSocket] = useState<Socket | null>(null)
  const [name, setName] = useState('')
  const [groupId, setGroupId] = useState('')
  const [groups, setGroups] = useState<{ id: string; name: string }[]>([])
  const [word, setWord] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const [banner, setBanner] = useState<string | null>(null)
  const [joinedGroup, setJoinedGroup] = useState<string | null>(null)
  const [isSharedMode, setIsSharedMode] = useState(false)
  const [availableTeams, setAvailableTeams] = useState<{ id: string; name: string }[]>([])
  const [sharedQuestionsRemaining, setSharedQuestionsRemaining] = useState(0)

  useEffect(() => {
    import('socket.io-client').then(({ io }) => {
      const s = io(`http://${location.hostname}:4000`, { transports: ['websocket'] })
      setSocket(s)
      s.on('connect', () => { setConnected(true) })
      s.on('disconnect', () => { setConnected(false); setWord(null); setJoinedGroup(null) })
      s.on('state', (payload: { groups?: { id: string; name: string }[] }) => {
        setGroups((payload.groups || []).map((g: { id: string; name: string }) => ({ id: g.id, name: g.name })))
      })
      s.on('present_word', ({ word, isSharedMode: shared, availableTeams: teams, sharedQuestionsRemaining: remaining }: { word: string; isSharedMode?: boolean; availableTeams?: { id: string; name: string }[]; sharedQuestionsRemaining?: number }) => {
        setWord(word)
        setIsSharedMode(shared || false)
        setAvailableTeams(teams || [])
        setSharedQuestionsRemaining(remaining || 0)
      })
      s.on('turn_ended', () => {
        setWord(null)
        setIsSharedMode(false)
        setAvailableTeams([])
        setSharedQuestionsRemaining(0)
      })
      s.on('turn_started', ({ participantSocketId, isSharedMode }: { participantSocketId: string; isSharedMode?: boolean }) => {
        const sid = s.id
        if (sid && participantSocketId === sid) {
          // Set shared mode immediately when turn starts
          if (isSharedMode) {
            setIsSharedMode(true)
          }
          // ensure we have the current word in case we missed the initial event
          s.emit('get_current_word')
        }
      })
      s.on('join_ack', ({ ok, groupName }: { ok: boolean; groupName?: string | null }) => {
        if (ok) {
          setJoinedGroup(groupName || null)
          setBanner(groupName ? `הצטרפת לקבוצה: ${groupName}` : 'הצטרפת ללא קבוצה')
          setTimeout(() => setBanner(null), 2000)
        }
      })
      s.on('change_group_ack', ({ ok, groupName }: { ok: boolean; groupName?: string | null }) => {
        if (ok) {
          setJoinedGroup(groupName || null)
          setBanner(groupName ? `עברתם לקבוצה: ${groupName}` : 'עזבתם קבוצה')
          setTimeout(() => setBanner(null), 2000)
        }
      })
      s.emit('get_state')
    })
  }, [])

  function join() {
    if (!socket) return
    socket.emit('join', { name: name.trim() || 'ללא שם', groupId: groupId || null })
  }

  function changeGroup(next: string) {
    setGroupId(next)
    socket?.emit('change_group', { groupId: next })
  }

  function send(result: 'skip' | 'continue', teamId?: string) {
    socket?.emit('answer', { result, teamId })
  }

  const isReady = useMemo(() => connected && !!name.trim(), [connected, name])

  return (
    <div className="rtl container">
      <div className="header">
        <h1 style={{ margin: 0 }}>אליאס - טלפון</h1>
        {joinedGroup && (
          <div className="chip">
            <span style={{ width: 8, height: 8, background: '#4caf50', borderRadius: '50%' }} />
            <span>מחובר לקבוצה: {joinedGroup}</span>
          </div>
        )}
      </div>
      {banner && (
        <div className="chip" style={{ background: '#1976d2', color: '#fff' }}>{banner}</div>
      )}

      <div className="panel" style={{ marginTop: 8 }}>
        <div className="toolbar">
          <input className="input" placeholder="שם פרטי" value={name} onChange={(e) => setName(e.target.value)} />
          <select className="input" value={groupId} onChange={(e) => changeGroup(e.target.value)}>
            <option value="">בחרו קבוצה</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
          <button className="primary-btn" onClick={join} disabled={!isReady}>הצטרפות</button>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 12, textAlign: 'center' }}>
        {word ? (
          <div>
            <div className="word">{word}</div>
            {isSharedMode ? (
              <div>
                <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, color: '#ff9800' }}>
                  🎯 מצב שיתופי - {sharedQuestionsRemaining} שאלות נותרו
                </div>
                <div style={{ marginBottom: 12, fontSize: 14, opacity: 0.8 }}>
                  בחרו איזו קבוצה ענתה נכון:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, marginBottom: 16 }}>
                  {availableTeams.map((team) => (
                    <button 
                      key={team.id}
                      className="primary-btn" 
                      onClick={() => send('continue', team.id)}
                      style={{ fontSize: 14, padding: '12px 8px' }}
                    >
                      {team.name}
                    </button>
                  ))}
                </div>
                <button className="btn-skip" onClick={() => send('skip')}>דלג</button>
              </div>
            ) : (
              <div className="controls">
                <button className="btn-skip" onClick={() => send('skip')}>דלג</button>
                <button className="btn-continue" onClick={() => send('continue')}>המשך</button>
              </div>
            )}
          </div>
        ) : (
          <div style={{ opacity: 0.7 }}>כאשר התור שלכם יתחיל, המילה תופיע כאן</div>
        )}
      </div>

      <div style={{ marginTop: 12, fontSize: 12, opacity: 0.7, textAlign: 'center' }}>שרת: http://{location.hostname}:4000</div>
    </div>
  )
}

export default App
