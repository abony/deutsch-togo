import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, ClipboardList, LoaderCircle, Timer } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { GermanText, SpeakButton } from '../../components/WordToken'
import {
  asRecord,
  callAiTutor,
  pickArray,
  pickString,
  recordStudyActivity,
  type StudyCard,
} from '../../lib/study'

type TestQuestion = {
  prompt: string
  options: string[]
  answer: string
  explanation?: string
  word?: string
  type: 'fill-in-blank' | 'translation' | 'audio-recognition'
  audioText?: string
}

type MiniTestPageProps = {
  client: SupabaseClient
  userId: string
  targetLevel: string
  onError: (message: string) => void
  onActivity: (activity: { module: string; accuracy: number; created_at: string }) => void
}

function parseQuestion(value: unknown): TestQuestion | null {
  const record = asRecord(value)
  const prompt = pickString(record, 'question')
  const answer = pickString(record, 'answer')
  const type = record.type
  const correctIndex = record.correct_index
  const options = pickArray(record, 'options').filter((option): option is string => typeof option === 'string')
  const audioText = pickString(record, 'audio_text')
  if (
    !prompt ||
    !answer ||
    options.length !== 4 ||
    typeof correctIndex !== 'number' ||
    !Number.isInteger(correctIndex) ||
    correctIndex < 0 ||
    correctIndex > 3 ||
    (type !== 'fill-in-blank' && type !== 'translation' && type !== 'audio-recognition') ||
    (type === 'audio-recognition' && !audioText)
  ) return null
  return {
    prompt,
    answer,
    options,
    explanation: pickString(record, 'explanation'),
    word: pickString(record, 'word'),
    type,
    audioText,
  }
}

function clean(value: string): string {
  return value.trim().toLocaleLowerCase('de-DE').replace(/[.!?]+$/, '')
}

export default function MiniTestPage({
  client,
  userId,
  targetLevel,
  onError,
  onActivity,
}: MiniTestPageProps) {
  const [questions, setQuestions] = useState<TestQuestion[]>([])
  const [answers, setAnswers] = useState<string[]>([])
  const [starting, setStarting] = useState(false)
  const [running, setRunning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(240)
  const [finished, setFinished] = useState(false)
  const [score, setScore] = useState<number | null>(null)
  const [error, setError] = useState('')
  const finishRef = useRef<() => void>(() => undefined)
  const openedDuringQuiz = useRef(new Set<string>())
  const secondsRef = useRef(240)

  useEffect(() => {
    const handleTouched = (event: Event) => {
      const detail = (event as CustomEvent<{ userId: string; word: string }>).detail
      if (detail?.userId === userId && detail.word) {
        openedDuringQuiz.current.add(detail.word.toLocaleLowerCase('de-DE'))
      }
    }
    window.addEventListener('word-token:touched', handleTouched)
    return () => window.removeEventListener('word-token:touched', handleTouched)
  }, [userId])

  useEffect(() => {
    if (!running || finished) return
    const timer = window.setInterval(() => {
      const remaining = secondsRef.current - 1
      secondsRef.current = Math.max(0, remaining)
      setSecondsLeft(secondsRef.current)
      if (remaining <= 0) {
        window.clearInterval(timer)
        finishRef.current()
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [running, finished])

  async function startTest() {
    setStarting(true)
    setError('')
    setFinished(false)
    setScore(null)
    openedDuringQuiz.current.clear()
    try {
      const [touchedResult, dueCardsResult] = await Promise.all([
        client.from('touched_items').select('*').eq('user_id', userId).eq('mastered', false),
        client
          .from('user_deck')
          .select('*')
          .eq('user_id', userId)
          .lte('next_review_at', new Date().toISOString())
          .order('next_review_at', { ascending: true }),
      ])
      if (touchedResult.error) throw touchedResult.error
      if (dueCardsResult.error) throw dueCardsResult.error
      const touchedItems = touchedResult.data ?? []
      const dueCards = (dueCardsResult.data ?? []) as StudyCard[]
      if (touchedItems.length === 0 && dueCards.length === 0) {
        throw new Error('Es gibt noch keine berührten Wörter oder fälligen Karteikarten.')
      }
      const data = await callAiTutor(
        client,
        'mini-test',
        {
          items: [
            ...touchedItems.flatMap((item) => {
              const word = asRecord(item).word
              return typeof word === 'string' && word.trim() ? [{ word, due: false }] : []
            }),
            ...dueCards.map(({ word, meaning, example_sentence }) => ({
              word,
              meaning: meaning ?? undefined,
              sentence: example_sentence ?? undefined,
              due: true,
            })),
          ].slice(0, 50),
        },
        targetLevel,
      )
      const root = asRecord(data)
      const sourceWords = [
        ...touchedItems.flatMap((item) => {
          const word = asRecord(item).word
          return typeof word === 'string' && word.trim() ? [word] : []
        }),
        ...dueCards.map(({ word }) => word),
      ]
      const parsed = pickArray(root, 'questions')
        .map(parseQuestion)
        .filter((item): item is TestQuestion => item !== null)
        .map((question) => {
          const visibleText = [question.prompt, question.answer, question.audioText ?? '', ...question.options]
            .join(' ')
            .toLocaleLowerCase('de-DE')
          const word = sourceWords.find((candidate) => {
            const escaped = candidate.toLocaleLowerCase('de-DE').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            return new RegExp(`(^|[^\\p{L}\\p{M}])${escaped}($|[^\\p{L}\\p{M}])`, 'u').test(visibleText)
          })
          return { ...question, word }
        })
      const includedTypes = new Set(parsed.map((question) => question.type))
      if (
        parsed.length !== 5 ||
        !includedTypes.has('fill-in-blank') ||
        !includedTypes.has('translation') ||
        !includedTypes.has('audio-recognition')
      ) {
        throw new Error('Der Tutor muss genau fünf Fragen mit allen drei Testtypen zurückgeben.')
      }
      setQuestions(parsed)
      setAnswers(Array(parsed.length).fill(''))
      setSecondsLeft(240)
      secondsRef.current = 240
      setRunning(true)
    } catch (reason) {
      const message = `Mini-Test konnte nicht gestartet werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    } finally {
      setStarting(false)
    }
  }

  const finishTest = useCallback(async () => {
    if (finished || questions.length === 0) return
    setRunning(false)
    setFinished(true)
    const correctCount = questions.reduce(
      (count, question, index) => count + (clean(answers[index] ?? '') === clean(question.answer) ? 1 : 0),
      0,
    )
    const scorePercent = Math.round((correctCount / questions.length) * 100)
    setScore(scorePercent)

    try {
      const touchedResult = await client.from('touched_items').select('word, pass_count').eq('user_id', userId).eq('mastered', false)
      if (touchedResult.error) throw touchedResult.error
      const touchedRows = touchedResult.data ?? []
      const touchedWords = new Set(touchedRows.map((item) => item.word?.toLocaleLowerCase('de-DE')))
      const processedWords = new Set<string>()
      for (let index = 0; index < questions.length; index += 1) {
        const question = questions[index]
        const word = question.word?.trim()
        const normalizedWord = word?.toLocaleLowerCase('de-DE')
        if (
          !word ||
          !normalizedWord ||
          processedWords.has(normalizedWord) ||
          !touchedWords.has(normalizedWord) ||
          openedDuringQuiz.current.has(normalizedWord) ||
          clean(answers[index] ?? '') !== clean(question.answer)
        ) continue
        processedWords.add(normalizedWord)

        const previousPasses = Math.max(
          0,
          ...touchedRows
            .filter((item) => item.word?.toLocaleLowerCase('de-DE') === normalizedWord)
            .map((item) => Number(item.pass_count ?? 0)),
        )
        const passes = previousPasses + 1
        const { error: masteryError } = await client
            .from('touched_items')
            .update({ pass_count: passes, mastered: passes >= 2 })
            .eq('user_id', userId)
            .eq('word', word)
        if (masteryError) throw masteryError
        touchedRows
          .filter((item) => item.word?.toLocaleLowerCase('de-DE') === normalizedWord)
          .forEach((item) => { item.pass_count = passes })
      }
    } catch (reason) {
      const message = `Wort-Meisterschaft konnte nicht aktualisiert werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    }

    try {
      const activity = await recordStudyActivity(client, userId, 'Mini-Test', scorePercent)
      onActivity(activity)
    } catch (reason) {
      const message = `Testergebnis konnte nicht protokolliert werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    }
  }, [answers, client, finished, onActivity, onError, questions, userId])

  useEffect(() => {
    finishRef.current = () => void finishTest()
  }, [finishTest])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void finishTest()
  }

  const minutes = Math.floor(secondsLeft / 60).toString().padStart(2, '0')
  const seconds = (secondsLeft % 60).toString().padStart(2, '0')

  return (
    <div className="learning-module">
      <div className="page-heading">
        <div><div className="eyebrow">Mini-Test · {targetLevel}</div><h1>Ein kurzer Check-in.</h1><p>Ein vierminütiger Mix aus berührten Wörtern und fälligen Karteikarten.</p></div>
        <div className="module-icon"><ClipboardList size={20} /></div>
      </div>
      {error && <div className="notice" role="alert">{error}</div>}
      {!running && !finished ? (
        <section className="learning-panel mini-test-start">
          <div className="test-timer-icon"><Timer size={23} /></div>
          <div className="eyebrow">3–5 Minuten</div>
          <h2>Bereit für einen schnellen Wissenstest?</h2>
          <p>Der Test verwendet Wörter, die du bereits nachgeschlagen hast, und Karteikarten, die jetzt wiederholt werden möchten.</p>
          <button type="button" className="button-primary" onClick={() => void startTest()} disabled={starting}>
            {starting ? <LoaderCircle size={15} className="word-spin" /> : <ClipboardList size={15} />}
            {starting ? 'Test wird vorbereitet …' : 'Mini-Test starten'}
          </button>
        </section>
      ) : finished ? (
        <section className="learning-panel mini-test-result">
          <div className="eyebrow">Test abgeschlossen</div>
          <strong>{score}%</strong>
          <p>{score !== null && score >= 60 ? 'Gut gemacht — du hast die Bestehensgrenze erreicht.' : 'Ein paar Wiederholungen helfen dir, sicherer zu werden.'}</p>
          <button type="button" className="button-primary" onClick={() => { setQuestions([]); setAnswers([]); setFinished(false); setScore(null) }}>Noch einmal üben</button>
        </section>
      ) : (
        <form className="learning-panel mini-test-form" onSubmit={submit}>
          <div className="module-panel-heading">
            <div><div className="eyebrow">Dein Test</div><h2>{questions.length} Fragen</h2></div>
            <div className={`test-countdown ${secondsLeft < 30 ? 'urgent' : ''}`}><Timer size={15} /> {minutes}:{seconds}</div>
          </div>
          {questions.map((question, index) => (
            <fieldset className="question-card" key={`${index}-${question.prompt}`}>
              <legend>
                <span>{index + 1}</span>
                <GermanText text={question.prompt} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
                {question.type === 'audio-recognition' && question.audioText && <SpeakButton text={question.audioText} label="Audiofrage anhören" />}
              </legend>
              {question.options.length ? (
                <div className="answer-options">
                  {question.options.map((option) => (
                    <label className="answer-option" key={option}>
                      <input type="radio" name={`mini-answer-${index}`} required value={option} checked={answers[index] === option} onChange={() => setAnswers((current) => current.map((value, position) => position === index ? option : value))} />
                      <GermanText text={option} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
                    </label>
                  ))}
                </div>
              ) : (
                <input className="answer-text-input" value={answers[index] ?? ''} required onChange={(event) => setAnswers((current) => current.map((value, position) => position === index ? event.target.value : value))} />
              )}
            </fieldset>
          ))}
          <button type="submit" className="button-primary">Test abgeben <Check size={15} /></button>
        </form>
      )}
    </div>
  )
}
