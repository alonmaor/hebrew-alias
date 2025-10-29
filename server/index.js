import http from 'http'
import { existsSync, readFileSync } from 'node:fs'
import { Server } from 'socket.io'

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000

// Hebrew word decks by difficulty
const WORDS_EASY = [
  'חתול', 'כלב', 'שולחן', 'כיסא', 'טלפון', 'מחשב', 'ספר', 'חלון', 'דלת', 'עיפרון',
  'עכבר', 'מקלדת', 'טלויזיה', 'אוזניות', 'בקבוק', 'כדור', 'מיטה', 'כרית', 'שמיכה', 'מצלמה',
  'אוטובוס', 'מכונית', 'אופניים', 'רכבת', 'מטוס', 'סירה', 'עוגה', 'סלט', 'לחם', 'חמאה',
  'גבינה', 'חלב', 'קפה', 'תה', 'סוכר', 'מלח', 'פלפל', 'עגבניה', 'מלפפון', 'בצל',
  'שום', 'בננה', 'תפוח', 'אשכולית', 'ענבים', 'תות', 'מנגו', 'אפרסק', 'אבטיח', 'מלון',
  'שמש', 'ירח', 'כוכב', 'ים', 'הר', 'נהר', 'יער', 'מדבר', 'פרח', 'עץ',
  'בית', 'דירה', 'בניין', 'גג', 'קיר', 'רצפה', 'מרפסת', 'מטבח', 'מקרר', 'תנור',
  'כיריים', 'כיור', 'ארון', 'מגירה', 'ספה', 'מדף', 'מסדרון', 'חדר', 'סלון', 'שירותים',
  'מקלחת', 'אמבטיה', 'חצר', 'גינה', 'שער', 'שביל', 'כביש', 'מדרכה', 'רמזור', 'חנייה',
  'מעלית', 'מדרגות', 'חנות', 'סופרמרקט', 'שוק', 'מסעדה', 'בית קפה', 'מאפייה', 'דוכן', 'תחנת דלק',
  'שעון', 'משקפיים', 'מדפסת', 'מסך', 'רמקול', 'מיקרופון', 'סוללה', 'מטען', 'כבל', 'ראוטר',
  'כדורגל', 'כדורסל', 'טניס', 'שחייה', 'ריצה', 'גלישה', 'אגרוף', 'יוגה', 'פילאטיס', 'סקי',
  'אריה', 'נמר', 'זברה', 'ג׳ירפה', 'פיל', 'קוף', 'שועל', 'זאב', 'דוב', 'קיפוד',
  'צב', 'תנין', 'דג', 'כריש', 'דולפין', 'לווייתן', 'ציפור', 'נשר', 'יונה', 'ינשוף',
  'תרנגול', 'תרנגולת', 'טווס', 'ברווז', 'אווז', 'חסידה', 'יען', 'נמלה', 'דבורה', 'יתוש',
  'זבוב', 'פרפר', 'חיפושית', 'ג׳וק', 'לימון', 'קיווי', 'אננס', 'רימון', 'אגס', 'שזיף',
  'דובדבן', 'משמש', 'פפאיה', 'פסיפלורה', 'אבוקדו', 'סלק', 'גזר', 'כרוב', 'כרובית', 'ברוקולי',
  'קישוא', 'חציל', 'פלפל חריף'
]
const WORDS_MEDIUM = [
  'מגדל', 'שגרה', 'מסורת', 'שגרירות', 'עוגב', 'תזמורת', 'תבונה', 'גיאוגרפיה', 'אסטרונאוט', 'מעבדה',
  'אדרנלין', 'פסיכולוגיה', 'שמועה', 'אגדה', 'תיאבון', 'קונצנזוס', 'ניגוד', 'תמורה', 'מקבילה', 'עמימות',
  'מושבה', 'תהליך', 'אבחנה', 'תרחיש', 'היקש', 'עקיבה', 'פרשנות', 'חשדנות', 'מזכר', 'מחווה',
  'מנגנון', 'מדרון', 'פסגה', 'אופק', 'מחזור', 'קרינה', 'אינפלציה', 'מיזוג', 'נפח', 'תדר',
  'חדשנות', 'השראה', 'סינון', 'סנכרון', 'התמרה', 'אינטראקציה', 'התנגדות', 'עקיבות', 'רציונליות', 'אמינות',
  'מודולריות', 'תיאום', 'התייעלות', 'אופטימיזציה', 'סטטיסטיקה', 'מתאם', 'הסתברות', 'רגרסיה', 'וקטור', 'מטריצה',
  'שוויון', 'אקלים', 'ביולוגיה', 'כימיה', 'פיזיקה', 'גנטיקה', 'מטאורולוגיה', 'טקטיקה', 'אסטרטגיה', 'מומנטום',
  'תשתית', 'ארכיטקטורה', 'פרוטוקול', 'אבחון', 'דגימה', 'מיפוי', 'חיזוי', 'אימות', 'אינטגרציה', 'הטמעה'
]
const WORDS_HARD = [
  'דיכוטומיה', 'אנומליה', 'אפיסטמולוגיה', 'אורתוגונלי', 'אמביוולנטיות', 'היפרבולה', 'פרדיגמה', 'דויטיריום', 'אוטוקטליטי', 'סינרגיה',
  'קוהרנטיות', 'פרוליפרציה', 'קונסטלציה', 'מטריציונלי', 'אינטגרציה', 'אקסטרפולציה', 'אינטרפולציה', 'הומוגניות', 'אנאיזוטרופי', 'אקוויוולנטי',
  'דיפרנציאלי', 'איזומורפיזם', 'אלגוריתמיקה', 'אנתרופומורפי', 'המוגלובין', 'קרבוקסילציה', 'פוטוסינתזה', 'תרמודינמיקה', 'גאומטריה', 'טקטוניקה',
  'קריאטינין', 'פנומטיקה', 'הידרוסטטי', 'אלקטרומגנטיות', 'אנצפלוגרם', 'נוירופלסטיות', 'קריו-שימור', 'מיקרוסקופיה', 'כרומטוגרפיה', 'ספקטרוסקופיה',
  'הסתברותיות', 'קואבולנטי', 'אנציקלופדי', 'אוקסימורון', 'אנתרופוצנטריות', 'קוואנטיזציה', 'סינגולריות', 'דטרמיניזם', 'תורת המשחקים', 'אנאיזוטרופיה'
]
const WORDS_BY_DIFFICULTY = {
  easy: WORDS_EASY,
  medium: WORDS_MEDIUM,
  hard: WORDS_HARD
}

function shuffle(array) {
  const copy = array.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

const server = http.createServer((req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Alias realtime server is running.')
    return
  }
  res.writeHead(404)
  res.end()
})

const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      // Allow any origin during development (Vite on different ports)
      callback(null, true)
    },
    methods: ['GET', 'POST']
  }
})

// In-memory game state
let groups = [] // [{id, name, score, position}]
const participantsBySocket = new Map() // socket.id -> { name, groupId }
const groupToParticipantIds = new Map() // groupId -> Set<socketId>
let currentTurn = {
  groupId: null,
  participantSocketId: null,
  word: null,
  startedAt: null,
  endsAt: null,
  correctThisTurn: 0,
  isSharedMode: false,
  sharedQuestionsRemaining: 0
}
let difficulty = 'medium'
let wordMultiplier = 10 // repeat deck to increase size without new files
let deck = buildDeck(difficulty) // fallback/global deck when no per-turn selection
let currentTurnDeck = []
let currentTurnDifficulty = null
let turnDurationSec = 60
let turnTimeout = null
let trackLength = 10
let turnHistory = [] // history of turns
let gameOver = false
let winner = null
let sharedSpaces = [] // positions that trigger shared question mode
let drinkSpaces = [] // positions that trigger drink events

// Initialize shared spaces
sharedSpaces = generateSharedSpaces(trackLength)
drinkSpaces = generateDrinkSpaces(trackLength)

function loadExtraWords(level) {
  const path = new URL(`./words.extra.${level}.txt`, import.meta.url).pathname
  if (!existsSync(path)) return []
  try {
    const raw = readFileSync(path, { encoding: 'utf-8' })
    return raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'))
  } catch {
    return []
  }
}

function buildDeck(level) {
  const base = WORDS_BY_DIFFICULTY[level] || []
  const extra = loadExtraWords(level)
  // Merge unique, preserve order preference: base first, then extra
  const seen = new Set()
  const merged = []
  for (const w of [...base, ...extra]) {
    if (!seen.has(w)) { seen.add(w); merged.push(w) }
  }
  // Repeat to increase total deck size
  const repeated = []
  const times = Math.max(1, Math.min(20, wordMultiplier))
  for (let i = 0; i < times; i++) {
    repeated.push(...merged)
  }
  return shuffle(repeated)
}

function generateSharedSpaces(length) {
  // Generate ~10% shared spaces, avoiding start (0) and finish
  const count = Math.max(1, Math.floor(length * 0.1))
  const spaces = new Set()
  const maxAttempts = length * 2
  let attempts = 0
  while (spaces.size < count && attempts < maxAttempts) {
    const pos = Math.floor(Math.random() * (length - 1)) + 1 // 1 to length-1
    if (pos !== length) spaces.add(pos)
    attempts++
  }
  return Array.from(spaces).sort((a, b) => a - b)
}

function generateDrinkSpaces(length) {
  // Generate ~30% drink spaces, avoiding start (0), finish, and shared spaces
  const count = Math.max(1, Math.floor(length * 0.3))
  const spaces = new Set()
  const maxAttempts = length * 2
  let attempts = 0
  while (spaces.size < count && attempts < maxAttempts) {
    const pos = Math.floor(Math.random() * (length - 1)) + 1 // 1 to length-1
    if (pos !== length && !sharedSpaces.includes(pos)) spaces.add(pos)
    attempts++
  }
  return Array.from(spaces).sort((a, b) => a - b)
}

function drawWordFromTurnDeck() {
  if (!currentTurnDifficulty) currentTurnDifficulty = difficulty
  if (!currentTurnDeck || currentTurnDeck.length === 0) {
    currentTurnDeck = buildDeck(currentTurnDifficulty)
  }
  if (currentTurnDeck.length === 0) {
    // fallback to global deck
    if (deck.length === 0) deck = buildDeck(difficulty)
    return deck.pop()
  }
  return currentTurnDeck.pop()
}

function emitState() {
  const participants = {}
  for (const [groupId, set] of groupToParticipantIds.entries()) {
    participants[groupId] = Array.from(set).map((sid) => {
      const p = participantsBySocket.get(sid)
      return p ? { socketId: sid, name: p.name } : null
    }).filter(Boolean)
  }
  io.emit('state', {
    groups,
    participants,
    difficulty,
    trackLength,
    sharedSpaces,
    drinkSpaces,
    turnHistory: turnHistory.slice(-30),
    gameOver,
    winner,
    currentTurn: currentTurn.participantSocketId
      ? {
          groupId: currentTurn.groupId,
          participantSocketId: currentTurn.participantSocketId,
          participantName: participantsBySocket.get(currentTurn.participantSocketId)?.name || null,
          startedAt: currentTurn.startedAt,
          endsAt: currentTurn.endsAt,
          correctThisTurn: currentTurn.correctThisTurn,
          isSharedMode: currentTurn.isSharedMode,
          sharedQuestionsRemaining: currentTurn.sharedQuestionsRemaining
        }
      : null
  })
}

function ensureGroupMap(groupId) {
  if (!groupToParticipantIds.has(groupId)) {
    groupToParticipantIds.set(groupId, new Set())
  }
}

function checkWinCondition(group) {
  if (group.position >= trackLength && !gameOver) {
    gameOver = true
    winner = { id: group.id, name: group.name }
    io.emit('game_over', { winner })
    emitState()
  }
}

io.on('connection', (socket) => {
  socket.on('get_state', () => emitState())

  socket.on('create_groups', (payload) => {
    if (!Array.isArray(payload)) return
    const prevById = new Map(groups.map((g) => [g.id, g]))
    groups = payload.map((g) => {
      const id = String(g.id)
      const prev = prevById.get(id)
      return {
        id,
        name: String(g.name),
        score: prev ? Number(prev.score) : Number(g.score ?? 0),
        position: prev ? Number(prev.position ?? 0) : Number(g.position ?? 0) || 0
      }
    })
    // Rebuild group participant mapping for only existing groups
    const allowed = new Set(groups.map((g) => g.id))
    for (const [sid, p] of participantsBySocket.entries()) {
      if (!allowed.has(p.groupId)) {
        participantsBySocket.set(sid, { ...p, groupId: null })
      }
    }
    groupToParticipantIds.clear()
    for (const gid of allowed) groupToParticipantIds.set(gid, new Set())
    for (const [sid, p] of participantsBySocket.entries()) {
      if (p.groupId && allowed.has(p.groupId)) groupToParticipantIds.get(p.groupId)?.add(sid)
    }
    emitState()
  })

  socket.on('join', ({ name, groupId }) => {
    const groupExists = groups.some((g) => g.id === String(groupId))
    participantsBySocket.set(socket.id, {
      name: name ? String(name) : 'ללא שם',
      groupId: groupExists ? String(groupId) : null
    })
    if (groupExists) {
      ensureGroupMap(String(groupId))
      groupToParticipantIds.get(String(groupId)).add(socket.id)
    }
    const joinedGroup = groupExists ? groups.find((g) => g.id === String(groupId)) : null
    socket.emit('join_ack', {
      ok: true,
      groupId: joinedGroup ? joinedGroup.id : null,
      groupName: joinedGroup ? joinedGroup.name : null
    })
    emitState()
  })

  socket.on('change_group', ({ groupId }) => {
    const p = participantsBySocket.get(socket.id)
    if (!p) return
    const groupExists = groups.some((g) => g.id === String(groupId))
    // remove from previous group
    if (p.groupId && groupToParticipantIds.has(p.groupId)) {
      groupToParticipantIds.get(p.groupId).delete(socket.id)
    }
    p.groupId = groupExists ? String(groupId) : null
    if (p.groupId) {
      ensureGroupMap(p.groupId)
      groupToParticipantIds.get(p.groupId).add(socket.id)
    }
    participantsBySocket.set(socket.id, p)
    const newGroup = groupExists ? groups.find((g) => g.id === String(groupId)) : null
    socket.emit('change_group_ack', {
      ok: true,
      groupId: newGroup ? newGroup.id : null,
      groupName: newGroup ? newGroup.name : null
    })
    emitState()
  })

  socket.on('start_turn', ({ groupId, difficulty: perTurnDifficulty }) => {
    if (gameOver) {
      socket.emit('start_turn_ack', { ok: false, reason: 'game_over' })
      return
    }
    const gid = String(groupId)
    const group = groups.find((g) => g.id === gid)
    if (!group) {
      socket.emit('start_turn_ack', { ok: false, reason: 'no_group' })
      return
    }
    const set = groupToParticipantIds.get(gid)
    if (!set || set.size === 0) {
      socket.emit('start_turn_ack', { ok: false, reason: 'no_participants' })
      return
    }
    const participantSocketId = Array.from(set)[Math.floor(Math.random() * set.size)]
    // Configure per-turn difficulty and deck
    const candidate = typeof perTurnDifficulty === 'string' ? perTurnDifficulty : null
    currentTurnDifficulty = (candidate && ['easy', 'medium', 'hard'].includes(candidate)) ? candidate : difficulty
    currentTurnDeck = buildDeck(currentTurnDifficulty)
    
    // Check if landing on shared space or drink space
    const currentPosition = group.position || 0
    const isSharedSpace = sharedSpaces.includes(currentPosition)
    const isDrinkSpace = drinkSpaces.includes(currentPosition)
    
    currentTurn.groupId = gid
    currentTurn.participantSocketId = participantSocketId
    currentTurn.startedAt = Date.now()
    currentTurn.endsAt = currentTurn.startedAt + turnDurationSec * 1000
    currentTurn.word = drawWordFromTurnDeck()
    currentTurn.correctThisTurn = 0
    currentTurn.isSharedMode = isSharedSpace
    currentTurn.sharedQuestionsRemaining = isSharedSpace ? 5 : 0
    
    // Notify if on drink space
    if (isDrinkSpace) {
      io.emit('drink_event', { groupId: gid, groupName: group.name })
    }
    
    if (turnTimeout) clearTimeout(turnTimeout)
    turnTimeout = setTimeout(() => {
      // End turn automatically - update position to match score
      if (currentTurn.groupId) {
        const grp = groups.find((g) => g.id === currentTurn.groupId)
        if (grp) {
          // Position always equals score (capped at track length)
          grp.position = Math.min(trackLength, Math.max(0, grp.score))
          checkWinCondition(grp)
        }
      }
      currentTurn = { groupId: null, participantSocketId: null, word: null, startedAt: null, endsAt: null, correctThisTurn: 0, isSharedMode: false, sharedQuestionsRemaining: 0 }
      io.emit('turn_ended')
      // update history end
      if (turnHistory.length) turnHistory[turnHistory.length - 1].endedAt = Date.now()
      emitState()
    }, turnDurationSec * 1000)
    io.to(participantSocketId).emit('present_word', { word: currentTurn.word, isSharedMode: isSharedSpace, availableTeams: isSharedSpace ? groups : [] })
    io.emit('turn_started', {
      groupId: gid,
      participantSocketId,
      participantName: participantsBySocket.get(participantSocketId)?.name || null,
      isSharedMode: isSharedSpace
    })
    // record history start
    turnHistory.push({
      id: turnHistory.length + 1,
      groupId: gid,
      participantSocketId,
      participantName: participantsBySocket.get(participantSocketId)?.name || null,
      startedAt: currentTurn.startedAt,
      endedAt: null,
      correct: 0,
      skip: 0,
      difficulty: currentTurnDifficulty,
      isSharedMode: isSharedSpace
    })
    socket.emit('start_turn_ack', { ok: true, endsAt: currentTurn.endsAt, difficulty: currentTurnDifficulty, isSharedMode: isSharedSpace })
    emitState()
  })

  socket.on('end_turn', () => {
    if (turnTimeout) {
      clearTimeout(turnTimeout)
      turnTimeout = null
    }
    // Update position to match score
    if (currentTurn.groupId) {
      const grp = groups.find((g) => g.id === currentTurn.groupId)
      if (grp) {
        // Position always equals score (capped at track length)
        grp.position = Math.min(trackLength, Math.max(0, grp.score))
        checkWinCondition(grp)
      }
    }
    currentTurn = { groupId: null, participantSocketId: null, word: null, startedAt: null, endsAt: null, correctThisTurn: 0, isSharedMode: false, sharedQuestionsRemaining: 0 }
    io.emit('turn_ended')
    // update history end
    if (turnHistory.length) turnHistory[turnHistory.length - 1].endedAt = Date.now()
    emitState()
  })

  socket.on('answer', ({ result, teamId }) => {
    // Only accept from current presenter
    if (socket.id !== currentTurn.participantSocketId) return
    const grp = groups.find((g) => g.id === currentTurn.groupId)
    if (!grp) return
    
    if (currentTurn.isSharedMode) {
      // Shared mode: award points to specified team
      if (result === 'continue' && teamId) {
        const targetTeam = groups.find((g) => g.id === String(teamId))
        if (targetTeam) {
          targetTeam.score += 1
          // Update position immediately to match score
          targetTeam.position = Math.min(trackLength, Math.max(0, targetTeam.score))
          currentTurn.correctThisTurn += 1
          currentTurn.sharedQuestionsRemaining = Math.max(0, currentTurn.sharedQuestionsRemaining - 1)
          if (turnHistory.length > 0) turnHistory[turnHistory.length - 1].correct += 1
          // Check for win condition
          checkWinCondition(targetTeam)
        }
      } else if (result === 'skip') {
        currentTurn.sharedQuestionsRemaining = Math.max(0, currentTurn.sharedQuestionsRemaining - 1)
        if (turnHistory.length > 0) turnHistory[turnHistory.length - 1].skip += 1
      }
      
      // Check if shared questions are done
      if (currentTurn.sharedQuestionsRemaining <= 0) {
        // End turn automatically
        if (turnTimeout) {
          clearTimeout(turnTimeout)
          turnTimeout = null
        }
        currentTurn = { groupId: null, participantSocketId: null, word: null, startedAt: null, endsAt: null, correctThisTurn: 0, isSharedMode: false, sharedQuestionsRemaining: 0 }
        io.emit('turn_ended')
        if (turnHistory.length) turnHistory[turnHistory.length - 1].endedAt = Date.now()
        emitState()
        return
      }
    } else {
      // Normal mode: award points to current team
      if (result === 'continue') {
        grp.score += 1
        currentTurn.correctThisTurn += 1
        if (turnHistory.length > 0) turnHistory[turnHistory.length - 1].correct += 1
      } else if (result === 'skip') {
        grp.score -= 1
        if (turnHistory.length > 0) turnHistory[turnHistory.length - 1].skip += 1
      }
    }
    
    io.emit('score_update', { groups })
    // Next word from current turn deck/difficulty
    currentTurn.word = drawWordFromTurnDeck()
    io.to(socket.id).emit('present_word', { 
      word: currentTurn.word, 
      isSharedMode: currentTurn.isSharedMode,
      availableTeams: currentTurn.isSharedMode ? groups : [],
      sharedQuestionsRemaining: currentTurn.sharedQuestionsRemaining
    })
    emitState()
  })

  socket.on('reset_group_score', ({ groupId }) => {
    const gid = String(groupId)
    const group = groups.find((g) => g.id === gid)
    if (!group) {
      socket.emit('reset_group_score_ack', { ok: false, groupId: gid })
      return
    }
    group.score = 0
    group.position = 0  // Reset position when score is reset
    io.emit('score_update', { groups })
    emitState()
    // Also send a follow-up full state to ensure host updates
    setTimeout(() => emitState(), 10)
    socket.emit('reset_group_score_ack', { ok: true, groupId: gid, score: group.score })
  })

  socket.on('get_current_word', () => {
    if (socket.id !== currentTurn.participantSocketId) return
    if (currentTurn.word) {
      socket.emit('present_word', { 
        word: currentTurn.word, 
        isSharedMode: currentTurn.isSharedMode,
        availableTeams: currentTurn.isSharedMode ? groups : [],
        sharedQuestionsRemaining: currentTurn.sharedQuestionsRemaining
      })
    }
  })

  socket.on('disconnect', () => {
    const p = participantsBySocket.get(socket.id)
    if (p) {
      if (p.groupId && groupToParticipantIds.has(p.groupId)) {
        groupToParticipantIds.get(p.groupId).delete(socket.id)
      }
      participantsBySocket.delete(socket.id)
      if (currentTurn.participantSocketId === socket.id) {
        // End the turn if presenter disconnected
        if (turnTimeout) {
          clearTimeout(turnTimeout)
          turnTimeout = null
        }
        currentTurn = { groupId: null, participantSocketId: null, word: null, startedAt: null, endsAt: null }
        io.emit('turn_ended')
      }
      emitState()
    }
  })

  socket.on('set_turn_duration', ({ seconds }) => {
    const sec = Number(seconds)
    if (!Number.isFinite(sec) || sec <= 0 || sec > 600) return // guard: 1..600 seconds
    turnDurationSec = Math.floor(sec)
    socket.emit('set_turn_duration_ack', { ok: true, seconds: turnDurationSec })
  })

  socket.on('set_difficulty', ({ level }) => {
    const lv = String(level)
    if (!['easy', 'medium', 'hard'].includes(lv)) {
      socket.emit('set_difficulty_ack', { ok: false })
      return
    }
    difficulty = lv
    deck = buildDeck(difficulty)
    socket.emit('set_difficulty_ack', { ok: true, level: difficulty })
    emitState()
  })

  socket.on('set_track_length', ({ length }) => {
    const L = Number(length)
    if (!Number.isFinite(L) || L < 1 || L > 50) {
      socket.emit('set_track_length_ack', { ok: false })
      return
    }
    trackLength = Math.floor(L)
    sharedSpaces = generateSharedSpaces(trackLength)
    drinkSpaces = generateDrinkSpaces(trackLength)
    socket.emit('set_track_length_ack', { ok: true, length: trackLength })
    emitState()
  })

  socket.on('set_word_multiplier', ({ times }) => {
    const t = Number(times)
    if (!Number.isFinite(t) || t < 1 || t > 20) {
      socket.emit('set_word_multiplier_ack', { ok: false })
      return
    }
    wordMultiplier = Math.floor(t)
    // Rebuild current turn deck to reflect new size next draws
    currentTurnDeck = buildDeck(currentTurnDifficulty || difficulty)
    socket.emit('set_word_multiplier_ack', { ok: true, times: wordMultiplier })
  })

  socket.on('restart_game', () => {
    // Reset all positions and scores
    groups = groups.map((g) => ({ ...g, position: 0, score: 0 }))
    gameOver = false
    winner = null
    turnHistory = []
    sharedSpaces = generateSharedSpaces(trackLength)
    drinkSpaces = generateDrinkSpaces(trackLength)
    // Clear current turn if any
    if (turnTimeout) {
      clearTimeout(turnTimeout)
      turnTimeout = null
    }
    currentTurn = { groupId: null, participantSocketId: null, word: null, startedAt: null, endsAt: null, correctThisTurn: 0, isSharedMode: false, sharedQuestionsRemaining: 0 }
    io.emit('turn_ended')
    io.emit('game_restarted')
    emitState()
    socket.emit('restart_game_ack', { ok: true })
  })
})

server.listen(PORT, () => {
  console.log(`Alias realtime server on http://0.0.0.0:${PORT}`)
})


