import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Clock3, Copy, LoaderCircle, Radio, Send, UsersRound } from 'lucide-react'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { GermanText, WordVisual } from '../../components/WordToken'
import { lookupWord, type WordEntry } from '../../lib/word-data'

type PresenceMember = {
  user_id?: string
  display_name?: string
  pillar?: string
  online_at?: string
  progress?: number
}

type RoomMessage = {
  user_id: string
  value: number
}

type FriendsRoomPageProps = {
  client: SupabaseClient
  userId: string
  displayName: string
  targetLevel: string
  activePillar: string
  onError: (message: string) => void
}

const inviteAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const studyPillars = ['Wortschatz', 'Hören', 'Lesen', 'Schreiben', 'Sprechen']

function createInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return Array.from(bytes, (byte) => inviteAlphabet[byte % inviteAlphabet.length]).join('')
}

function errorText(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason)
}

export default function FriendsRoomPage({
  client,
  userId,
  displayName,
  targetLevel,
  activePillar,
  onError,
}: FriendsRoomPageProps) {
  const [inviteInput, setInviteInput] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [members, setMembers] = useState<PresenceMember[]>([])
  const [progressByUser, setProgressByUser] = useState<Record<string, number>>({})
  const [localProgress, setLocalProgress] = useState(20)
  const [pomodoroEnd, setPomodoroEnd] = useState<number | null>(null)
  const [secondsRemaining, setSecondsRemaining] = useState(0)
  const [wordInput, setWordInput] = useState('')
  const [wordLoading, setWordLoading] = useState(false)
  const [droppedWord, setDroppedWord] = useState<{ entry: WordEntry; from: string } | null>(null)
  const [error, setError] = useState('')
  const [pillar, setPillar] = useState(studyPillars.includes(activePillar) ? activePillar : 'Wortschatz')
  const channelRef = useRef<RealtimeChannel | null>(null)
  const localProgressRef = useRef(localProgress)
  const roomJoinedRef = useRef(false)

  useEffect(() => {
    if (!roomCode) return
    const channel = client.channel(`study-room:${roomCode}`, {
      config: { presence: { key: userId } },
    })
    channelRef.current = channel
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<PresenceMember>()
        const nextMembers = Object.entries(state).flatMap(([key, presences]) =>
          presences.map((presence) => ({ ...presence, user_id: presence.user_id ?? key })),
        )
        setMembers(nextMembers)
        setProgressByUser((current) => ({
          ...current,
          ...Object.fromEntries(nextMembers.flatMap((member) =>
            member.user_id && typeof member.progress === 'number' ? [[member.user_id, member.progress]] : [],
          )),
        }))
        const onlineUsers = new Set(nextMembers.map((member) => member.user_id).filter((value): value is string => Boolean(value)))
        setProgressByUser((current) =>
          Object.fromEntries(Object.entries(current).filter(([id]) => onlineUsers.has(id))),
        )
      })
      .on('broadcast', { event: 'progress' }, ({ payload }) => {
        const message = payload as RoomMessage
        if (typeof message.user_id === 'string' && typeof message.value === 'number') {
          setProgressByUser((current) => ({ ...current, [message.user_id]: message.value }))
        }
      })
      .on('broadcast', { event: 'pomodoro' }, ({ payload }) => {
        const message = payload as { end_at: number | null }
        setPomodoroEnd(typeof message.end_at === 'number' ? message.end_at : null)
        setSecondsRemaining(typeof message.end_at === 'number' ? Math.max(0, Math.ceil((message.end_at - Date.now()) / 1000)) : 0)
      })
      .on('broadcast', { event: 'drop-word' }, ({ payload }) => {
        const message = payload as { entry: WordEntry; from: string }
        if (message.entry?.word) setDroppedWord({ entry: message.entry, from: message.from })
      })
      .subscribe((status, subscribeError) => {
        if (status === 'SUBSCRIBED') {
          roomJoinedRef.current = true
          void channel.track({
            user_id: userId,
            display_name: displayName,
            pillar,
            progress: localProgressRef.current,
            online_at: new Date().toISOString(),
          }).then((trackStatus) => {
            if (trackStatus !== 'ok') setError(`Room-Status konnte nicht gesendet werden: ${trackStatus}`)
          })
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          const message = subscribeError?.message ?? `Realtime-Verbindung fehlgeschlagen: ${status}`
          setError(message)
          onError(message)
        }
      })

    return () => {
      roomJoinedRef.current = false
      channelRef.current = null
      void client.removeChannel(channel)
    }
  }, [client, roomCode, userId, displayName, onError, pillar])

  useEffect(() => {
    const channel = channelRef.current
    if (!channel || !roomJoinedRef.current) return
    void channel.track({
      user_id: userId,
      display_name: displayName,
      pillar,
      progress: localProgressRef.current,
      online_at: new Date().toISOString(),
    }).then((status) => {
      if (status !== 'ok') setError(`Lernstatus konnte nicht aktualisiert werden: ${status}`)
    })
  }, [pillar, displayName, userId])

  useEffect(() => {
    if (!pomodoroEnd) return
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((pomodoroEnd - Date.now()) / 1000))
      setSecondsRemaining(remaining)
      if (remaining === 0) setPomodoroEnd(null)
    }
    const timer = window.setInterval(updateRemaining, 1000)
    return () => window.clearInterval(timer)
  }, [pomodoroEnd])

  const collectiveProgress = useMemo(() => {
    const values = Object.values(progressByUser)
    return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0
  }, [progressByUser])

  async function sendBroadcast(event: string, payload: Record<string, unknown>) {
    const channel = channelRef.current
    if (!channel) throw new Error('Du bist nicht mit einem Lernraum verbunden.')
    const status = await channel.send({ type: 'broadcast', event, payload })
    if (status !== 'ok') throw new Error(`Realtime-Nachricht konnte nicht gesendet werden: ${status}`)
  }

  function createRoom() {
    const code = createInviteCode()
    setError('')
    setRoomCode(code)
    setInviteInput(code)
  }

  function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = inviteInput.trim().toUpperCase()
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
      setError('Einladungscodes bestehen aus genau sechs Zeichen.')
      return
    }
    setError('')
    setRoomCode(code)
  }

  async function changeProgress(value: number) {
    localProgressRef.current = value
    setLocalProgress(value)
    setProgressByUser((current) => ({ ...current, [userId]: value }))
    try {
      await sendBroadcast('progress', { user_id: userId, value })
    } catch (reason) {
      setError(errorText(reason))
    }
  }

  async function togglePomodoro() {
    const endAt = pomodoroEnd ? null : Date.now() + 25 * 60_000
    setPomodoroEnd(endAt)
    setSecondsRemaining(endAt ? 25 * 60 : 0)
    try {
      await sendBroadcast('pomodoro', { end_at: endAt })
    } catch (reason) {
      setError(errorText(reason))
    }
  }

  async function dropWord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!wordInput.trim()) return
    setWordLoading(true)
    setError('')
    try {
      const entry = await lookupWord(client, wordInput.trim(), targetLevel)
      setDroppedWord({ entry, from: displayName })
      await sendBroadcast('drop-word', { entry, from: displayName })
      setWordInput('')
    } catch (reason) {
      const message = `Wort konnte nicht geteilt werden: ${errorText(reason)}`
      setError(message)
      onError(message)
    } finally {
      setWordLoading(false)
    }
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(roomCode)
    } catch (reason) {
      setError(`Code konnte nicht kopiert werden: ${errorText(reason)}`)
    }
  }

  const minutes = Math.floor(secondsRemaining / 60).toString().padStart(2, '0')
  const seconds = (secondsRemaining % 60).toString().padStart(2, '0')

  return (
    <div className="learning-module">
      <div className="page-heading">
        <div><div className="eyebrow">Freundesraum</div><h1>Lernt zusammen.</h1><p>Ein gemeinsamer Raum für Fokus, kleine Erfolge und neue Wörter.</p></div>
        <div className="module-icon"><UsersRound size={20} /></div>
      </div>
      {error && <div className="notice" role="alert">{error}</div>}
      {!roomCode ? (
        <section className="learning-panel room-entry-panel">
          <div className="room-entry-card"><div className="room-entry-icon"><UsersRound size={22} /></div><h2>Einen Raum starten</h2><p>Erstelle einen sechsstelligen Einladungscode und teile ihn mit deiner Lerngruppe.</p><button type="button" className="button-primary" onClick={createRoom}>Raum erstellen</button></div>
          <form className="room-entry-card" onSubmit={(event) => void joinRoom(event)}>
            <div className="room-entry-icon"><Radio size={22} /></div><h2>Raum beitreten</h2><p>Gib den Einladungscode deiner Gruppe ein.</p>
            <input className="room-code-input" value={inviteInput} onChange={(event) => setInviteInput(event.target.value.toUpperCase().slice(0, 6))} placeholder="ABC234" maxLength={6} required aria-label="Sechsstelliger Einladungscode" />
            <button type="submit" className="button-secondary">Beitreten</button>
          </form>
        </section>
      ) : (
        <>
          <section className="learning-panel room-header-panel">
            <div><div className="eyebrow">Dein Einladungscode</div><strong className="room-code">{roomCode}</strong><span>Teile diesen Code mit deinen Freunden.</span></div>
            <div className="room-header-actions">
              <label className="room-pillar-label">Ich übe gerade
                <select className="room-pillar-select" value={pillar} onChange={(event) => setPillar(event.target.value)}>
                  {studyPillars.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <button type="button" className="button-secondary" onClick={() => void copyInvite()}><Copy size={14} /> Code kopieren</button>
              <button type="button" className="text-button" onClick={() => setRoomCode('')}>Raum verlassen</button>
            </div>
          </section>
          <div className="room-grid">
            <section className="learning-panel room-members-panel">
              <div className="module-panel-heading"><div><div className="eyebrow">Gerade hier</div><h2>{members.length} {members.length === 1 ? 'Lernende:r' : 'Lernende'}</h2></div><span className="live-indicator"><i /> Live</span></div>
              <div className="room-members-list">
                {members.map((member) => (
                  <div className="room-member" key={member.user_id}>
                    <span className="avatar">{(member.display_name ?? '?').slice(0, 1).toUpperCase()}</span>
                    <div><strong>{member.display_name ?? 'Lernende:r'}{member.user_id === userId ? ' (du)' : ''}</strong><span>Übt gerade: <GermanText text={member.pillar ?? 'Wortschatz'} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></span></div>
                    <i className="online-dot" />
                  </div>
                ))}
                {members.length === 0 && <div className="module-empty"><LoaderCircle size={16} className="word-spin" /> Verbinde mit dem Raum …</div>}
              </div>
            </section>
            <section className="learning-panel room-tools-panel">
              <div className="module-panel-heading"><div><div className="eyebrow">Gemeinsamer Fokus</div><h2>Fortschritt im Raum</h2></div></div>
              <div className="collective-progress-track"><div style={{ width: `${collectiveProgress}%` }} /></div>
              <div className="collective-progress-copy"><strong>{collectiveProgress}%</strong><span>Durchschnittlicher Lernfortschritt</span></div>
              <label className="module-field-label" htmlFor="room-progress">Dein Beitrag: {localProgress}%</label>
              <input id="room-progress" type="range" min="0" max="100" step="5" value={localProgress} onChange={(event) => void changeProgress(Number(event.target.value))} />
              <div className="pomodoro-card">
                <Clock3 size={19} /><div><strong>{pomodoroEnd ? `${minutes}:${seconds}` : '25:00'}</strong><span>Gemeinsamer Pomodoro</span></div>
                <button type="button" className="button-secondary" onClick={() => void togglePomodoro()}>{pomodoroEnd ? 'Timer stoppen' : 'Starten'}</button>
              </div>
              <form className="drop-word-form" onSubmit={(event) => void dropWord(event)}>
                <label htmlFor="drop-word">Drop Word to Room</label>
                <div><input id="drop-word" value={wordInput} onChange={(event) => setWordInput(event.target.value)} placeholder="Deutsches Wort …" /><button type="submit" className="button-primary" disabled={wordLoading || !wordInput.trim()}>{wordLoading ? <LoaderCircle size={14} className="word-spin" /> : <Send size={14} />}</button></div>
              </form>
            </section>
          </div>
          {droppedWord && (
            <section className="learning-panel room-word-challenge">
              <div className="eyebrow">{droppedWord.from} hat ein Wort geteilt</div>
              <div className="room-challenge-content">
                <WordVisual entry={droppedWord.entry} className="room-word-visual" />
                <div><h2>{droppedWord.entry.article && <span className="article-label">{droppedWord.entry.article} </span>}<GermanText text={droppedWord.entry.word} client={client} userId={userId} targetLevel={targetLevel} entries={[droppedWord.entry]} onError={onError} /></h2><p>{droppedWord.entry.meaning}</p>{droppedWord.entry.exampleGerman && <p className="room-example"><GermanText text={droppedWord.entry.exampleGerman} client={client} userId={userId} targetLevel={targetLevel} entries={[droppedWord.entry]} onError={onError} /></p>}</div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
