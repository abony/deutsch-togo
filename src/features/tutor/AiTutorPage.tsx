import { useEffect, useRef, useState, type FormEvent } from 'react'
import { LoaderCircle, MessageCircle, Mic, MicOff, RotateCcw, Send, Sparkles, Volume2, VolumeX } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { asRecord, callAiTutor, pickString, recordStudyActivity, type StudyActivity } from '../../lib/study'

type TutorMode = 'grammar' | 'reading' | 'writing'
type TutorMessage = { role: 'user' | 'assistant'; text: string }
type RecognitionResult = ArrayLike<{ transcript: string }> & { isFinal: boolean }
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> }
type RecognitionError = { error?: string }
type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: RecognitionError) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike
type WindowWithRecognition = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

const modeDetails: Record<TutorMode, { label: string; instruction: string; placeholder: string }> = {
  grammar: {
    label: 'Grammatik',
    instruction: 'Erkläre deutsche Grammatik klar und schrittweise. Behandle ausdrücklich den Schwerpunkt des Lernenden und gib passende Beispiele.',
    placeholder: 'Stelle eine Grammatikfrage, z. B. wann Akkusativ oder Dativ verwendet wird …',
  },
  reading: {
    label: 'Lesen',
    instruction: 'Hilf beim Verständnis deutscher Lesetexte. Erkläre schwierige Wörter, Satzbau, Bedeutung und Schlussfolgerungen auf dem gewünschten Niveau.',
    placeholder: 'Stelle eine Frage zu einem Text oder füge einen kurzen deutschen Auszug ein …',
  },
  writing: {
    label: 'Schreiben',
    instruction: 'Hilf beim Schreiben auf Deutsch. Korrigiere auf Wunsch den Text, erkläre Fehler und schlage natürlichere Formulierungen vor.',
    placeholder: 'Füge deinen Satz oder Text ein und sage, wobei du Hilfe brauchst …',
  },
}

function speechConstructor(): SpeechRecognitionConstructor | undefined {
  const speechWindow = window as WindowWithRecognition
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
}

export default function AiTutorPage({
  client,
  userId,
  targetLevel,
  onError,
  onActivity,
}: {
  client: SupabaseClient
  userId: string
  targetLevel: string
  onError: (message: string) => void
  onActivity: (activity: StudyActivity) => void
}) {
  const [mode, setMode] = useState<TutorMode>('grammar')
  const [focus, setFocus] = useState('')
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<TutorMessage[]>([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [speechLanguage, setSpeechLanguage] = useState<'en-US' | 'de-DE'>('en-US')
  const [listening, setListening] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(true)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const transcriptRef = useRef('')

  useEffect(() => () => {
    recognitionRef.current?.stop()
    if (typeof window.speechSynthesis !== 'undefined') window.speechSynthesis.cancel()
  }, [])

  function speakAnswer(text: string) {
    if (typeof window.speechSynthesis === 'undefined') {
      setError('Sprachausgabe ist in diesem Browser nicht verfügbar.')
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = speechLanguage
    utterance.rate = 0.95
    window.speechSynthesis.speak(utterance)
  }

  async function sendQuestion(questionText: string) {
    const question = questionText.trim()
    if (!question || sending) return

    const nextMessages = [...messages, { role: 'user' as const, text: question }]
    setMessages(nextMessages)
    setInput('')
    setError('')
    setSending(true)
    try {
      const data = await callAiTutor(
        client,
        'sprechen-roleplay',
        {
          scenario: [
            `Du bist ein hilfreicher Deutsch-Lern-Tutor. ${modeDetails[mode].instruction}`,
            'Das übermittelte Zielniveau ist nur für die technische Anfrage nötig und schränkt dich nicht ein. Erkläre auf jedem gewünschten Niveau und behandle auch Fragen ohne CEFR-Niveauangabe.',
            'Antworte in der Sprache, die der Lernende gerade verwendet, einschließlich Englisch. Wenn der Lernende während eines Gesprächs um Korrektur bittet, korrigiere seine deutschen Äußerungen direkt im Gespräch und erkläre kurz warum. Wenn er einen Text zur Korrektur gibt, zeige die korrigierte Fassung und erkläre die Änderungen. Korrigiere auf ausdrückliche Bitte, nicht nur wegen eines niedrigen Niveaus.',
            focus.trim() ? `Gewünschter Schwerpunkt: ${focus.trim()}.` : '',
          ].filter(Boolean).join(' '),
          messages: nextMessages.slice(-30).map(({ role, text }) => ({ role, content: text })),
        },
        targetLevel,
      )
      const response = pickString(asRecord(data), 'reply_de', 'reply_en', 'reply', 'response', 'message')
      if (!response) throw new Error('Der Tutor hat keine lesbare Antwort zurückgegeben.')
      setMessages((current) => [...current, { role: 'assistant', text: response }])
      if (autoSpeak) speakAnswer(response)
      try {
        const activity = await recordStudyActivity(client, userId, 'AI Tutor', 1)
        onActivity(activity)
      } catch (reason) {
        const message = `Tutor-Antwort erhalten, aber Lernfortschritt konnte nicht gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`
        setError(message)
        onError(message)
      }
    } catch (reason) {
      const message = `Der AI-Tutor konnte nicht antworten: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    } finally {
      setSending(false)
    }
  }

  function startVoiceInput() {
    const Constructor = speechConstructor()
    if (!Constructor) {
      setError('Spracherkennung ist in diesem Browser nicht verfügbar. Verwende die Texteingabe oder einen unterstützten Browser.')
      return
    }
    setError('')
    const recognition = new Constructor()
    recognition.lang = speechLanguage
    recognition.continuous = false
    recognition.interimResults = true
    transcriptRef.current = ''
    recognition.onresult = (event) => {
      let transcript = ''
      for (let index = 0; index < event.results.length; index += 1) {
        transcript += `${event.results[index][0]?.transcript ?? ''} `
      }
      transcriptRef.current = transcript.trim()
      setInput(transcriptRef.current)
    }
    recognition.onerror = (event) => {
      setListening(false)
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError(`Spracherkennung fehlgeschlagen: ${event.error ?? 'Mikrofon nicht verfügbar.'}`)
      }
    }
    recognition.onend = () => {
      setListening(false)
      const question = transcriptRef.current.trim()
      if (question) {
        setInput('')
        void sendQuestion(question)
      }
    }
    recognitionRef.current = recognition
    setListening(true)
    try {
      recognition.start()
    } catch (reason) {
      setListening(false)
      setError(`Mikrofon konnte nicht gestartet werden: ${reason instanceof Error ? reason.message : String(reason)}`)
    }
  }

  function toggleVoiceInput() {
    if (listening) {
      recognitionRef.current?.stop()
      return
    }
    startVoiceInput()
  }

  function submitTypedQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendQuestion(input)
  }

  return (
    <div className="learning-module ai-tutor-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">Persönliche Hilfe · alle Niveaus</div>
          <h1>Frag deinen Deutsch-Tutor.</h1>
          <p>Sprich oder schreibe auf Deutsch oder Englisch. Wähle jedes Niveau, und bitte den Tutor jederzeit um Korrektur.</p>
        </div>
        <div className="module-icon"><Sparkles size={20} /></div>
      </div>

      <section className="learning-panel ai-tutor-panel">
        <div className="tutor-mode-tabs" role="tablist" aria-label="Tutor-Thema">
          {(Object.keys(modeDetails) as TutorMode[]).map((value) => (
            <button
              type="button"
              role="tab"
              aria-selected={mode === value}
              className={mode === value ? 'selected' : ''}
              key={value}
              disabled={sending}
              onClick={() => setMode(value)}
            >
              {modeDetails[value].label}
            </button>
          ))}
        </div>

        <label className="tutor-focus">
          Schwerpunkt oder Niveau (optional)
          <input
            value={focus}
            onChange={(event) => setFocus(event.target.value)}
            placeholder="z. B. Dativ, B2-Niveau, Konjunktiv II oder ein bestimmtes Wort"
            disabled={sending}
          />
        </label>

        <div className="tutor-conversation" aria-live="polite">
          {messages.length === 0 ? (
            <div className="tutor-welcome">
              <MessageCircle size={20} />
              <strong>Womit möchtest du anfangen?</strong>
              <span>{modeDetails[mode].placeholder}</span>
            </div>
          ) : messages.map((message, index) => (
            <article key={`${index}-${message.role}`} className={`tutor-message ${message.role}`}>
              <span>{message.role === 'user' ? 'Du' : 'Tutor'}</span>
              <p>{message.text}</p>
            </article>
          ))}
          {sending && <div className="tutor-pending"><LoaderCircle size={15} className="word-spin" /> Der Tutor denkt nach …</div>}
        </div>
        {error && <div className="notice" role="alert">{error}</div>}

        <form className="tutor-question-form" onSubmit={submitTypedQuestion}>
          <label htmlFor="tutor-question" className="eyebrow">Deine Frage oder dein Text</label>
          <textarea
            id="tutor-question"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={modeDetails[mode].placeholder}
            rows={4}
            disabled={sending || listening}
          />
          <div className="tutor-voice-controls">
            <label>
              Sprache für Mikrofon und Vorlesen
              <select value={speechLanguage} onChange={(event) => setSpeechLanguage(event.target.value as 'en-US' | 'de-DE')} disabled={listening || sending}>
                <option value="en-US">English</option>
                <option value="de-DE">Deutsch</option>
              </select>
            </label>
            <button type="button" className="button-secondary" onClick={toggleVoiceInput} disabled={sending}>
              {listening ? <MicOff size={15} /> : <Mic size={15} />}
              {listening ? 'Aufnahme beenden' : 'Frage sprechen'}
            </button>
            <button
              type="button"
              className="button-secondary"
              aria-pressed={autoSpeak}
              onClick={() => setAutoSpeak((enabled) => !enabled)}
            >
              {autoSpeak ? <Volume2 size={15} /> : <VolumeX size={15} />}
              {autoSpeak ? 'Antwort vorlesen' : 'Vorlesen aus'}
            </button>
            <button
              type="button"
              className="button-secondary"
              onClick={() => {
                const lastAnswer = [...messages].reverse().find((message) => message.role === 'assistant')
                if (lastAnswer) speakAnswer(lastAnswer.text)
              }}
              disabled={!messages.some((message) => message.role === 'assistant')}
            >
              <Volume2 size={15} /> Letzte Antwort anhören
            </button>
          </div>
          <div className="tutor-form-actions">
            <span>Je Anfrage werden höchstens die letzten 30 Nachrichten als Kontext gesendet. Es gibt kein lokales Fragenlimit; technische Limits des AI-Dienstes können gelten. Die Spracherkennung verarbeitet Audio über den Browserdienst; an den Tutor wird der erkannte Text gesendet.</span>
            <div>
              <button
                type="button"
                className="button-secondary"
                onClick={() => {
                  setMessages([])
                  setError('')
                }}
                disabled={!messages.length || sending}
              >
                <RotateCcw size={14} /> Neuer Chat
              </button>
              <button type="submit" className="button-primary" disabled={sending || listening || !input.trim()}>
                {sending ? <LoaderCircle size={15} className="word-spin" /> : <Send size={15} />}
                Senden
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}
