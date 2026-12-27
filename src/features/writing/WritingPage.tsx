import { useEffect, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, FileText, LoaderCircle, Sparkles } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { GermanText, WordVisual } from '../../components/WordToken'
import {
  asRecord,
  callAiTutor,
  loadStudyDeck,
  recordStudyActivity,
  toWordEntry,
  type StudyActivity,
  type StudyCard,
} from '../../lib/study'
import { builtInListening, getLearningLevel, writingPrompts } from '../../lib/builtin-learning'

type WritingCorrection = {
  original: string
  corrected: string
  explanation: string
}

type WritingPageProps = {
  client: SupabaseClient
  userId: string
  targetLevel: string
  onError: (message: string) => void
  onActivity: (activity: StudyActivity) => void
}

type WritingProgress = {
  mode: 'free' | 'guided'
  promptIndex: number
  drafts: Record<string, string>
}

function readWritingProgress(key: string): WritingProgress {
  try {
    const stored = localStorage.getItem(key)
    if (!stored) return { mode: 'free', promptIndex: 0, drafts: {} }
    const parsed: unknown = JSON.parse(stored)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { mode: 'free', promptIndex: 0, drafts: {} }
    }
    const value = asRecord(parsed)
    const drafts = value.drafts !== null && typeof value.drafts === 'object' && !Array.isArray(value.drafts)
      ? Object.fromEntries(Object.entries(value.drafts).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
      : {}
    return {
      mode: value.mode === 'guided' ? 'guided' : 'free',
      promptIndex: typeof value.promptIndex === 'number' && Number.isInteger(value.promptIndex) && value.promptIndex >= 0
        ? value.promptIndex
        : 0,
      drafts,
    }
  } catch (reason) {
    console.warn('Writing drafts could not be restored from local storage.', reason)
    return { mode: 'free', promptIndex: 0, drafts: {} }
  }
}

export default function WritingPage({
  client,
  userId,
  targetLevel,
  onError,
  onActivity,
}: WritingPageProps) {
  const progressKey = `deutsch-togo-writing:${userId}:${targetLevel}`
  const [progress, setProgress] = useState(() => readWritingProgress(progressKey))
  const { mode, promptIndex, drafts } = progress
  const [deck, setDeck] = useState<StudyCard[]>([])
  const [showModelAnswer, setShowModelAnswer] = useState(false)
  const [grading, setGrading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{
    score: number
    corrections: WritingCorrection[]
    correctedText: string
    natural: string
  } | null>(null)

  const draftId = mode === 'free' ? 'free' : `guided:${promptIndex}`
  const text = drafts[draftId] ?? ''

  function setMode(nextMode: 'free' | 'guided') {
    setProgress((current) => ({ ...current, mode: nextMode }))
  }

  function setPromptIndex(update: number | ((current: number) => number)) {
    setProgress((current) => ({
      ...current,
      promptIndex: typeof update === 'function' ? update(current.promptIndex) : update,
    }))
  }

  function setText(nextText: string) {
    setProgress((current) => ({
      ...current,
      drafts: { ...current.drafts, [draftId]: nextText },
    }))
  }

  useEffect(() => {
    try {
      localStorage.setItem(progressKey, JSON.stringify(progress))
    } catch (reason) {
      onError(`Schreibentwurf konnte nicht lokal gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`)
    }
  }, [onError, progress, progressKey])

  useEffect(() => {
    let active = true
    void loadStudyDeck(client, userId).then((cards) => {
      if (active) setDeck(cards)
    }).catch((reason: unknown) => {
      if (active) setError(`Dein Wortschatz konnte nicht geladen werden: ${reason instanceof Error ? reason.message : String(reason)}`)
    })
    return () => {
      active = false
    }
  }, [client, userId])

  const levelPrompts = writingPrompts[getLearningLevel(targetLevel)]
  const selectedPrompt = levelPrompts[promptIndex] ?? levelPrompts[0]
  const clipCard = deck.find((card) => card.video_url || card.svg_markup) ?? builtInListening[getLearningLevel(targetLevel)][0]
  const prompt = mode === 'free'
    ? 'Schreibe frei über deinen Tag, deine Pläne oder ein Thema, das dich interessiert.'
    : selectedPrompt.prompt

  async function submitWriting(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setGrading(true)
    setError('')
    setResult(null)
    try {
      const data = await callAiTutor(
        client,
        'schreiben-grade',
        mode === 'guided' ? { text, prompt } : { text },
        targetLevel,
      )
      const root = asRecord(data)
      if (!Array.isArray(root.mistakes)) throw new Error('Die Tutor-Antwort enthält keine Korrekturliste.')
      const rawCorrections = root.mistakes
      const corrections = rawCorrections.map((item) => {
        const correction = asRecord(item)
        return {
          original: typeof correction.original === 'string' ? correction.original : '',
          corrected: typeof correction.fix === 'string' ? correction.fix : '',
          explanation: typeof correction.reason === 'string' ? correction.reason : '',
        }
      })
      const scoreValue = root.score_percent
      if (typeof scoreValue !== 'number' || !Number.isFinite(scoreValue) || scoreValue < 0 || scoreValue > 100) {
        throw new Error('Die Tutor-Antwort enthält keinen gültigen score_percent.')
      }
      const correctedText = root.corrected_text
      const natural = root.natural_version
      if (
        typeof correctedText !== 'string' ||
        typeof natural !== 'string' ||
        rawCorrections.some((item) => {
          const correction = asRecord(item)
          return typeof correction.original !== 'string' ||
            typeof correction.fix !== 'string' ||
            typeof correction.reason !== 'string'
        })
      ) {
        throw new Error('Die Tutor-Antwort enthält keine vollständige Korrektur.')
      }
      const score = Math.round(scoreValue)
      setResult({ score, corrections, correctedText, natural })

      const activity = await recordStudyActivity(client, userId, 'Schreiben', score)
      onActivity(activity)
    } catch (reason) {
      const message = `Dein Text konnte nicht ausgewertet werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    } finally {
      setGrading(false)
    }
  }

  return (
    <div className="learning-module">
      <div className="page-heading">
        <div><div className="eyebrow">Schreiben · {targetLevel}</div><h1>Finde deine Worte.</h1><p>Schreibe frei oder übe eine typische Aufgabe für deine Prüfung.</p></div>
        <div className="module-icon"><FileText size={20} /></div>
      </div>
      <section className="learning-panel writing-panel">
        <div className="writing-mode-toggle" role="tablist" aria-label="Schreibmodus">
          <button type="button" role="tab" aria-selected={mode === 'free'} className={mode === 'free' ? 'selected' : ''} onClick={() => { setMode('free'); setResult(null) }}>Free-Write Sandbox</button>
          <button type="button" role="tab" aria-selected={mode === 'guided'} className={mode === 'guided' ? 'selected' : ''} onClick={() => { setMode('guided'); setResult(null) }}>Guided Exam / Video Clip Prompt</button>
        </div>
        <div className="writing-prompt">
          {mode === 'guided' && clipCard && <WordVisual entry={toWordEntry(clipCard)} className="writing-clip" />}
          <div className="writing-prompt-copy"><div className="eyebrow">{mode === 'guided' ? 'Prüfungsaufgabe' : 'Freies Schreiben'}</div><p><GermanText text={prompt} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></p></div>
        </div>
        {mode === 'guided' && (
          <div className="writing-prompt-controls">
            <label htmlFor="writing-prompt-select">Aufgabe auswählen</label>
            <select
              id="writing-prompt-select"
              value={promptIndex}
              onChange={(event) => {
                setPromptIndex(Number(event.target.value))
                setShowModelAnswer(false)
                setResult(null)
              }}
            >
              {levelPrompts.map((item, index) => <option key={item.title} value={index}>{item.title}</option>)}
            </select>
            <div className="writing-prompt-navigation">
              <button
                type="button"
                className="button-secondary"
                onClick={() => {
                  setPromptIndex((index) => (index + levelPrompts.length - 1) % levelPrompts.length)
                  setShowModelAnswer(false)
                  setResult(null)
                }}
              >
                <ChevronLeft size={14} /> Vorherige Aufgabe
              </button>
              <span>Aufgabe {promptIndex + 1} von {levelPrompts.length}</span>
              <button
                type="button"
                className="button-secondary"
                onClick={() => {
                  setPromptIndex((index) => (index + 1) % levelPrompts.length)
                  setShowModelAnswer(false)
                  setResult(null)
                }}
              >
                Nächste Aufgabe <ChevronRight size={14} />
              </button>
            </div>
            <button type="button" className="button-secondary" onClick={() => setShowModelAnswer((current) => !current)}>
              {showModelAnswer ? 'Beispielantwort ausblenden' : 'Beispielantwort anzeigen'}
            </button>
            {showModelAnswer && (
              <div className="writing-model-answer">
                <strong>Beispielantwort · {selectedPrompt.title}</strong>
                <p><GermanText text={selectedPrompt.modelAnswer} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></p>
              </div>
            )}
          </div>
        )}
        <form className="writing-form" onSubmit={(event) => void submitWriting(event)}>
          <label htmlFor="writing-text">Dein Text</label>
          <textarea
            id="writing-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={mode === 'guided' ? 'Beschreibe den Clip auf Deutsch …' : 'Schreibe hier frei auf Deutsch …'}
            rows={9}
            minLength={8}
            maxLength={10000}
            required
          />
          <div className="writing-form-footer">
            <span>{text.trim() ? text.trim().split(/\s+/).length : 0} Wörter</span>
            <button type="submit" className="button-primary" disabled={grading || text.trim().length < 8}>
              {grading ? <LoaderCircle size={15} className="word-spin" /> : <Sparkles size={15} />}
              {grading ? 'Dein Text wird geprüft …' : 'Mit KI auswerten'}
            </button>
          </div>
        </form>
        {error && <div className="notice" role="alert">{error}</div>}
      </section>

      {result && (
        <section className="learning-panel writing-feedback">
          <div className="writing-score"><div className="eyebrow">Dein Ergebnis</div><strong>{result.score}%</strong><span>Prüfungsgenauigkeit</span></div>
          {result.correctedText.trim() && <div className="natural-phrasing"><h2>Korrigierte Fassung</h2><p><GermanText text={result.correctedText} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></p></div>}
          {result.corrections.length > 0 && (
            <div className="correction-list">
              <h2>Verbesserungen</h2>
              {result.corrections.map((correction, index) => (
                <article className="correction-item" key={`${index}-${correction.original}`}>
                  <div className="correction-before"><span>Dein Text</span><GermanText text={correction.original} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></div>
                  <div className="correction-after"><span>Natürlicher</span><GermanText text={correction.corrected} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></div>
                  {correction.explanation && <p><GermanText text={correction.explanation} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></p>}
                </article>
              ))}
            </div>
          )}
          {result.natural && (
            <div className="natural-phrasing"><h2>Natürlichere Formulierung</h2><p><GermanText text={result.natural} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></p></div>
          )}
        </section>
      )}
    </div>
  )
}
