import { useState, type FormEvent } from 'react'
import { LoaderCircle, MessageCircle, RotateCcw, Send, Sparkles } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { asRecord, callAiTutor, pickString } from '../../lib/study'

type TutorMode = 'grammar' | 'reading' | 'writing'
type TutorMessage = { role: 'user' | 'assistant'; text: string }

const modeDetails: Record<TutorMode, { label: string; instruction: string; placeholder: string }> = {
  grammar: {
    label: 'Grammatik',
    instruction: 'Erkläre deutsche Grammatik klar und schrittweise. Behandle ausdrücklich den Schwerpunkt des Lernenden und gib passende Beispiele.',
    placeholder: 'Stelle eine Grammatikfrage, z. B. wann Akkusativ oder Dativ verwendet wird …',
  },
  reading: {
    label: 'Lesen',
    instruction: 'Hilf beim Verständnis deutscher Lesetexte. Erkläre schwierige Wörter, Satzbau, Bedeutung und Schlussfolgerungen auf dem Niveau des Lernenden.',
    placeholder: 'Stelle eine Frage zu einem Text oder füge einen kurzen deutschen Auszug ein …',
  },
  writing: {
    label: 'Schreiben',
    instruction: 'Hilf beim Schreiben auf Deutsch. Korrigiere auf Wunsch den Text, erkläre Fehler und schlage natürlichere Formulierungen vor.',
    placeholder: 'Füge deinen Satz oder Text ein und sage, wobei du Hilfe brauchst …',
  },
}

export default function AiTutorPage({
  client,
  targetLevel,
  onError,
}: {
  client: SupabaseClient
  targetLevel: string
  onError: (message: string) => void
}) {
  const [mode, setMode] = useState<TutorMode>('grammar')
  const [focus, setFocus] = useState('')
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<TutorMessage[]>([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  async function sendQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = input.trim()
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
            `Zielniveau: ${targetLevel}. Antworte in der Sprache, die der Lernende verwendet; erkläre deutsche Beispiele verständlich.`,
            focus.trim() ? `Gewünschter Schwerpunkt: ${focus.trim()}.` : '',
          ].filter(Boolean).join(' '),
          messages: nextMessages.slice(-30).map(({ role, text }) => ({ role, content: text })),
        },
        targetLevel,
      )
      const response = pickString(asRecord(data), 'reply_de', 'reply', 'response', 'message')
      if (!response) throw new Error('Der Tutor hat keine lesbare Antwort zurückgegeben.')
      setMessages((current) => [...current, { role: 'assistant', text: response }])
    } catch (reason) {
      const message = `Der AI-Tutor konnte nicht antworten: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="learning-module ai-tutor-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">Persönliche Hilfe · {targetLevel}</div>
          <h1>Frag deinen Deutsch-Tutor.</h1>
          <p>Übe Grammatik, verstehe Lesetexte oder verbessere deine deutschen Texte.</p>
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
          Schwerpunkt (optional)
          <input
            value={focus}
            onChange={(event) => setFocus(event.target.value)}
            placeholder="z. B. Dativ, trennbare Verben oder Nebensätze"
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

        <form className="tutor-question-form" onSubmit={(event) => void sendQuestion(event)}>
          <label htmlFor="tutor-question" className="eyebrow">Deine Frage oder dein Text</label>
          <textarea
            id="tutor-question"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={modeDetails[mode].placeholder}
            rows={4}
            disabled={sending}
          />
          <div className="tutor-form-actions">
            <span>Je Anfrage werden höchstens die letzten 30 Nachrichten als Kontext gesendet. Es gibt kein lokales Fragenlimit; technische Nutzungslimits des AI-Dienstes können gelten.</span>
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
              <button type="submit" className="button-primary" disabled={sending || !input.trim()}>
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
