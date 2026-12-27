import { useEffect, useMemo, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
  ChevronDown,
  Clock3,
  ExternalLink,
  RotateCcw,
  Sparkles,
  Timer,
  X,
} from 'lucide-react'
import b1Starter from '../../data/telc-b1-starter.json'
import b2Starter from '../../data/telc-b2-starter.json'
import { GermanText } from '../../components/WordToken'
import { builtInStories } from '../../lib/builtin-learning'
import { asRecord, callAiTutor, pickArray, pickString } from '../../lib/study'

type TelcLevel = 'B1' | 'B2'
type WordEntry = {
  id: string
  word: string
  meaning: string
  example: string
  plural?: string
  forms?: string
  telcTrap?: string
}
type TelcData = {
  level: TelcLevel
  examTitle: string
  scoring: {
    written: { max: number; passMin: number; note: string }
    oral: { max: number; passMin: number; note: string }
  }
  timingsMinutes: Record<string, number>
  sectionVocabulary: Record<string, { label: string; words: WordEntry[] }>
  templates: Record<string, unknown>
  sampleModelTest: {
    id: string
    title: string
    sprachbausteineTeil1: {
      instruction: string
      text: string
      questions: Array<{
        gap: number
        options: Record<string, string>
        answer: string
        explanation?: string
      }>
    }
    sprachbausteineTeil2: {
      instruction: string
      wordBank: string[]
      text: string
      answers: Record<string, { word: string; explanation: string }>
    }
    schreibenTask: Record<string, unknown>
  }
}
type SrsRecord = { srs_stage: number; dueAt: string }
type SavedItem = {
  id: string
  kind: 'word' | 'paragraph'
  level: TelcLevel
  text: string
  detail: string
  tags: string[]
  note: string
  createdAt: string
}
type GeneratedQuestion = { prompt: string; options: string[]; answer: string; explanation?: string }
type Tab = 'vocabulary' | 'saved' | 'test'
type CountdownState = {
  seconds: number
  running: boolean
  setRunning: (running: boolean) => void
  reset: () => void
}
type WritingDraft = {
  choiceKey: string
  texts: Record<string, string>
  checklists: Record<string, Record<number, boolean>>
}

const sectionNames: Record<string, string> = {
  leseverstehen: 'Leseverstehen',
  sprachbausteine_grammatik: 'Sprachbausteine 1 · Grammatik',
  sprachbausteine_wortschatz: 'Sprachbausteine 2 · Wortschatz',
  hoerverstehen: 'Hörverstehen',
  schreiben: 'Schreiben',
  sprechen: 'Sprechen',
}
const presetTags = [
  'Check Later',
  'Sprachbausteine Trap',
  'Tricky Grammar',
  'Schreiben Must-Use',
  'Sprechen Phrase',
]
const reviewIntervals = [1, 7, 14, 30]
const reviewGroups = ['Yesterday', '1 Week', '2 Weeks', '1 Month']
const officialExamLinks: Record<TelcLevel, string> = {
  B1: 'https://www.telc.net/sprachpruefungen/deutsch/zertifikat-deutsch-telc-deutsch-b1/',
  B2: 'https://www.telc.net/sprachpruefungen/zertifikatspruefung/deutsch/telc-deutsch-b2/',
}
const levelData = { B1: b1Starter, B2: b2Starter }

function readStorage<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key)
    if (!stored) return fallback
    return JSON.parse(stored) as T
  } catch (reason) {
    console.warn(`Could not restore ${key} from local storage.`, reason)
    return fallback
  }
}

function readCountdownState(key: string, durationSeconds: number) {
  const saved = asRecord(readStorage<unknown>(key, null))
  const endAt = typeof saved.endAt === 'number' && Number.isFinite(saved.endAt) ? saved.endAt : null
  const seconds = typeof saved.seconds === 'number' && Number.isFinite(saved.seconds)
    ? Math.max(0, Math.min(durationSeconds, Math.floor(saved.seconds)))
    : durationSeconds
  if (saved.running === true && endAt !== null) {
    const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000))
    return { seconds: remaining, running: remaining > 0, endAt: remaining > 0 ? endAt : null }
  }
  return { seconds, running: false, endAt: null }
}

function readWritingDraft(key: string): WritingDraft {
  const saved = asRecord(readStorage<unknown>(key, null))
  const texts = Object.fromEntries(
    Object.entries(asRecord(saved.texts))
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  )
  const checklists: Record<string, Record<number, boolean>> = {}
  for (const [choiceKey, value] of Object.entries(asRecord(saved.checklists))) {
    const checklist: Record<number, boolean> = {}
    for (const [index, checked] of Object.entries(asRecord(value))) {
      const numericIndex = Number(index)
      if (Number.isInteger(numericIndex) && typeof checked === 'boolean') checklist[numericIndex] = checked
    }
    checklists[choiceKey] = checklist
  }
  return {
    choiceKey: typeof saved.choiceKey === 'string' ? saved.choiceKey : '',
    texts,
    checklists,
  }
}

function getSectionWords(data: TelcData): WordEntry[] {
  return Object.values(data.sectionVocabulary).flatMap((section) => section.words)
}

function getRecord(value: unknown): Record<string, unknown> {
  return asRecord(value)
}

function getString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function getStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function getWritingChoices(task: Record<string, unknown>) {
  return [
    { key: 'choiceA_Beschwerde', label: 'Beschwerde' },
    { key: 'choiceB_Informationen', label: 'Bitte um Informationen' },
  ].flatMap(({ key, label }) => {
    const choice = getRecord(task[key])
    return Object.keys(choice).length ? [{ key, label, title: getString(choice.title), prompt: getString(choice.prompt), points: getStringArray(choice.leitpunkte) }] : []
  })
}

function useCountdown(storageKey: string, durationSeconds: number, onError: (message: string) => void) {
  const [initial] = useState(() => readCountdownState(storageKey, durationSeconds))
  const [seconds, setSeconds] = useState(initial.seconds)
  const [running, setRunningState] = useState(initial.running)
  const secondsRef = useRef(initial.seconds)
  const endAtRef = useRef(initial.endAt)

  function updateSeconds(value: number) {
    secondsRef.current = value
    setSeconds(value)
  }

  useEffect(() => {
    if (!running) return
    const tick = () => {
      if (endAtRef.current === null) {
        setRunningState(false)
        return
      }
      const remaining = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000))
      updateSeconds(remaining)
      if (remaining === 0) {
        endAtRef.current = null
        setRunningState(false)
      }
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [running])

  useEffect(() => {
    const remaining = running && endAtRef.current !== null
      ? Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000))
      : seconds
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        seconds: remaining,
        running: running && remaining > 0,
        endAt: running && remaining > 0 ? endAtRef.current : null,
      }))
    } catch (reason) {
      onError(`Timer konnte nicht lokal gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`)
    }
  }, [onError, running, seconds, storageKey])

  function setRunning(nextRunning: boolean) {
    if (nextRunning) {
      if (secondsRef.current <= 0) return
      endAtRef.current = Date.now() + secondsRef.current * 1000
      setRunningState(true)
      return
    }
    if (endAtRef.current !== null) {
      updateSeconds(Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000)))
      endAtRef.current = null
    }
    setRunningState(false)
  }

  function reset() {
    endAtRef.current = null
    updateSeconds(durationSeconds)
    setRunningState(false)
  }

  return { seconds, running, setRunning, reset }
}

function formatTime(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/u).length : 0
}

function renderTranslatedParagraph(text: string, entries: WordEntry[]) {
  return text.split(/(\s+)/u).map((token, index) => {
    const normalized = token.replace(/^[^\p{L}\p{M}]+|[^\p{L}\p{M}]+$/gu, '').toLocaleLowerCase('de-DE')
    const entry = entries.find((item) => {
      const candidates = item.word
        .split('/')
        .flatMap((alternative) => alternative.replace(/\([^)]*\)/gu, '').trim().split(/\s+/u))
        .map((word) => word.replace(/^(der|die|das|ein|eine|einer|eines|einem|einen)\s*/iu, '').toLocaleLowerCase('de-DE'))
        .filter((word) => word && !['der', 'die', 'das', 'ein', 'eine', 'einer', 'eines', 'einem', 'einen', 'sich', 'an', 'auf', 'über', 'für', 'mit', 'zu', 'und', 'oder'].includes(word))
      return candidates.some((word) => normalized === word || (word.length > 5 && normalized.startsWith(word)))
    })
    return entry
      ? <span className="telc-translatable" title={entry.meaning} aria-label={`${token}: ${entry.meaning}`} key={`${index}-${token}`}>{token}</span>
      : <span key={`${index}-${token}`}>{token}</span>
  })
}

function TimerControl({ label, timer }: { label?: string; timer: CountdownState }) {
  return (
    <div className="telc-timer">
      {label && <span>{label}</span>}
      <Clock3 size={16} /><strong>{formatTime(timer.seconds)}</strong>
      <button type="button" onClick={() => timer.setRunning(!timer.running)}>{timer.running ? 'Pause' : 'Start'}</button>
      <button type="button" aria-label={`${label ?? 'Timer'} zurücksetzen`} onClick={timer.reset}><RotateCcw size={14} /></button>
    </div>
  )
}

export default function TelcPrepPage({
  client,
  userId,
  level,
  onError,
}: {
  client: SupabaseClient
  userId: string
  level: TelcLevel
  onError: (message: string) => void
}) {
  const data = levelData[level] as TelcData
  const sections = Object.entries(data.sectionVocabulary)
  const writingTask = data.sampleModelTest.schreibenTask
  const writingChoices = getWritingChoices(writingTask)
  const defaultWritingChoiceKey = writingChoices[0]?.key ?? ''
  const allWords = useMemo(() => getSectionWords(data), [data])
  const [dueTimestamp, setDueTimestamp] = useState(() => Date.now())
  const [tab, setTab] = useState<Tab>('vocabulary')
  const [sectionKey, setSectionKey] = useState(sections[0]?.[0] ?? 'leseverstehen')
  const [search, setSearch] = useState('')
  const [flashcardMode, setFlashcardMode] = useState(false)
  const [flashcardIndex, setFlashcardIndex] = useState(0)
  const [flashcardRevealed, setFlashcardRevealed] = useState(false)
  const [selectedWords, setSelectedWords] = useState<string[]>([])
  const [paragraph, setParagraph] = useState('')
  const [paragraphWords, setParagraphWords] = useState<WordEntry[]>([])
  const [generatingParagraph, setGeneratingParagraph] = useState(false)
  const [generatedTest, setGeneratedTest] = useState('')
  const [generatedQuestions, setGeneratedQuestions] = useState<GeneratedQuestion[]>([])
  const [generatedAnswers, setGeneratedAnswers] = useState<Record<number, string>>({})
  const [generatingTest, setGeneratingTest] = useState(false)
  const [openLinks, setOpenLinks] = useState(false)
  const [srs, setSrs] = useState<Record<string, SrsRecord>>(() => readStorage(`deutsch-togo-telc-srs:${userId}:${level}`, {}))
  const [savedItems, setSavedItems] = useState<SavedItem[]>(() => readStorage(`deutsch-togo-telc-saved:${userId}`, []))
  const [customTag, setCustomTag] = useState('')
  const [writtenScore, setWrittenScore] = useState('')
  const [oralScore, setOralScore] = useState('')
  const [partOneAnswers, setPartOneAnswers] = useState<Record<number, string>>({})
  const [partTwoAnswers, setPartTwoAnswers] = useState<Record<string, string>>({})
  const writingDraftStorageKey = `deutsch-togo-telc-writing:${userId}:${level}`
  const [writingDraft, setWritingDraft] = useState(() => readWritingDraft(writingDraftStorageKey))
  const writingChoiceKey = writingChoices.some((choice) => choice.key === writingDraft.choiceKey)
    ? writingDraft.choiceKey
    : defaultWritingChoiceKey
  const writingDraftId = writingChoiceKey || 'default'
  const writingText = writingDraft.texts[writingDraftId] ?? ''
  const writingChecklist = writingDraft.checklists[writingDraftId] ?? {}
  const timerKey = `deutsch-togo-telc-timer:${userId}:${level}`
  const sharedTimer = useCountdown(`${timerKey}:lesen-sprachbausteine`, data.timingsMinutes.lesenUndSprachbausteine * 60, onError)
  const writingTimer = useCountdown(`${timerKey}:schreiben`, data.timingsMinutes.schreiben * 60, onError)
  const speakingPrepTimer = useCountdown(`${timerKey}:sprechen-vorbereitung`, data.timingsMinutes.sprechenPrep * 60, onError)
  const speakingExamTimer = useCountdown(`${timerKey}:sprechen-pruefung`, data.timingsMinutes.sprechenExam * 60, onError)
  const [readingAnswers, setReadingAnswers] = useState<Record<number, string>>({})
  const [readingSubmitted, setReadingSubmitted] = useState(false)

  useEffect(() => {
    const interval = window.setInterval(() => setDueTimestamp(Date.now()), 60_000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(`deutsch-togo-telc-srs:${userId}:${level}`, JSON.stringify(srs))
    } catch (reason) {
      onError(`Wiederholungen konnten nicht lokal gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`)
    }
  }, [level, onError, srs, userId])

  useEffect(() => {
    try {
      localStorage.setItem(`deutsch-togo-telc-saved:${userId}`, JSON.stringify(savedItems))
    } catch (reason) {
      onError(`Markierungen konnten nicht lokal gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`)
    }
  }, [onError, savedItems, userId])

  useEffect(() => {
    try {
      localStorage.setItem(writingDraftStorageKey, JSON.stringify(writingDraft))
    } catch (reason) {
      onError(`Schreibentwurf konnte nicht lokal gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`)
    }
  }, [onError, writingDraft, writingDraftStorageKey])

  function setWritingChoiceKey(choiceKey: string) {
    setWritingDraft((current: WritingDraft) => ({ ...current, choiceKey }))
  }

  function setWritingText(text: string) {
    setWritingDraft((current: WritingDraft) => ({
      ...current,
      texts: { ...current.texts, [writingDraftId]: text },
    }))
  }

  function setWritingChecklist(
    update: Record<number, boolean> | ((current: Record<number, boolean>) => Record<number, boolean>),
  ) {
    setWritingDraft((current: WritingDraft) => ({
      ...current,
      checklists: {
        ...current.checklists,
        [writingDraftId]: typeof update === 'function'
          ? update(current.checklists[writingDraftId] ?? {})
          : update,
      },
    }))
  }

  const visibleWords = (data.sectionVocabulary[sectionKey]?.words ?? []).filter((entry) => {
    const query = search.trim().toLocaleLowerCase('de-DE')
    return !query || [entry.word, entry.meaning, entry.example, entry.telcTrap ?? ''].some((value) => value.toLocaleLowerCase('de-DE').includes(query))
  })
  const activeFlashcard = visibleWords.length ? visibleWords[flashcardIndex % visibleWords.length] : undefined
  const activeFlashcardIndex = visibleWords.length ? flashcardIndex % visibleWords.length : 0
  const dueEntries = allWords.filter((entry) => {
    const record = srs[entry.id]
    return Boolean(record && record.srs_stage < 4 && new Date(record.dueAt).getTime() <= dueTimestamp)
  })
  const selectedWritingChoice = writingChoices.find((choice) => choice.key === writingChoiceKey) ?? writingChoices[0]
  const writingPrompt = selectedWritingChoice?.prompt || getString(writingTask.prompt)
  const writingPoints = selectedWritingChoice?.points ?? getStringArray(writingTask.leitpunkte)
  const writingChecklistItems = level === 'B1'
    ? writingPoints
    : data.templates.schreiben
      ? getStringArray(getRecord(data.templates.schreiben).checklist)
      : writingPoints
  const bankAnswers = data.sampleModelTest.sprachbausteineTeil2.answers
  const bankSource = data.sampleModelTest.sprachbausteineTeil2.wordBank
  const bankWords = useMemo(() => {
    const source = [
      ...bankSource,
      ...allWords.map((entry) => entry.word.replace(/^(der|die|das)\s+/iu, '').toLocaleUpperCase('de-DE')),
    ]
    return [...new Set(source.map((word) => word.trim().toLocaleUpperCase('de-DE')).filter(Boolean))].slice(0, 15)
  }, [allWords, bankSource])

  function startSrs(entry: WordEntry) {
    setSrs((current) => current[entry.id]
      ? current
      : { ...current, [entry.id]: { srs_stage: 0, dueAt: new Date(Date.now() + 86_400_000).toISOString() } })
  }

  function reviewWord(entry: WordEntry, remembered: boolean) {
    setSrs((current) => {
      const previousRecord = current[entry.id]
      const previousStage = previousRecord?.srs_stage ?? 0
      const stage = remembered ? previousRecord ? Math.min(4, previousStage + 1) : 0 : 0
      return {
        ...current,
        [entry.id]: {
          srs_stage: stage,
          dueAt: stage === 4 ? '' : new Date(Date.now() + reviewIntervals[stage] * 86_400_000).toISOString(),
        },
      }
    })
  }

  function saveWord(entry: WordEntry) {
    const id = `word:${level}:${entry.id}`
    setSavedItems((current) => current.some((item) => item.id === id)
      ? current
      : [...current, {
          id,
          kind: 'word',
          level,
          text: entry.word,
          detail: entry.meaning,
          tags: ['Check Later'],
          note: '',
          createdAt: new Date().toISOString(),
        }])
  }

  function toggleSelectedWord(id: string) {
    setSelectedWords((current) => current.includes(id)
      ? current.filter((wordId) => wordId !== id)
      : [...current, id])
  }

  async function createParagraph() {
    const selected = allWords.filter((entry) => selectedWords.includes(entry.id)).slice(0, 6)
    if (selected.length !== 6) {
      onError('Wähle genau sechs Wörter für den Absatz aus.')
      return
    }
    setGeneratingParagraph(true)
    setParagraph('')
    setParagraphWords(selected)
    try {
      const result = await callAiTutor(client, 'lesen-story', {
        words: selected.map(({ word }) => word),
      }, level)
      const response = pickString(asRecord(result), 'story_de', 'paragraph', 'text', 'content', 'reply_de', 'reply', 'response')
      if (!response) throw new Error('Die KI hat keinen lesbaren Absatz zurückgegeben.')
      setParagraph(response)
    } catch (reason) {
      const message = `Der Übungsabsatz konnte nicht erstellt werden: ${reason instanceof Error ? reason.message : String(reason)}`
      onError(message)
    } finally {
      setGeneratingParagraph(false)
    }
  }

  function saveParagraph() {
    if (!paragraph) return
    setSavedItems((current) => [...current, {
      id: `paragraph:${level}:${Date.now()}`,
      kind: 'paragraph',
      level,
      text: paragraph,
      detail: paragraphWords.map((entry) => entry.word).join(', '),
      tags: ['Check Later'],
      note: '',
      createdAt: new Date().toISOString(),
    }])
  }

  async function generateFreshTest() {
    setGeneratingTest(true)
    setGeneratedTest('')
    setGeneratedQuestions([])
    setGeneratedAnswers({})
    try {
      const result = await callAiTutor(client, 'mini-test', {
        items: allWords.slice(0, 30).map(({ word, meaning, example }) => ({
          word,
          meaning,
          sentence: example,
          due: false,
        })),
        exam: `telc Deutsch ${level}`,
        instructions: `Create fresh ${level} telc-style questions rather than copying the sample test. Include Sprachbausteine-style grammar and vocabulary choices.`,
      }, level)
      const root = asRecord(result)
      const questions = pickArray(root, 'questions').flatMap((value): GeneratedQuestion[] => {
        const question = asRecord(value)
        const prompt = pickString(question, 'question', 'prompt')
        const answer = pickString(question, 'answer')
        const options = Array.isArray(question.options)
          ? question.options.filter((option): option is string => typeof option === 'string')
          : []
        if (!prompt || !answer || options.length === 0) return []
        const explanation = pickString(question, 'explanation')
        return [{ prompt, answer, options, ...(explanation ? { explanation } : {}) }]
      })
      if (questions.length > 0) setGeneratedQuestions(questions)
      const response = pickString(root, 'test', 'text', 'content', 'reply_de', 'reply', 'response')
      setGeneratedTest(questions.length ? '' : response ?? JSON.stringify(root, null, 2))
      if (!response && Object.keys(root).length === 0) throw new Error('Die KI hat keinen Test zurückgegeben.')
    } catch (reason) {
      const message = `Ein neuer Modelltest konnte nicht erstellt werden: ${reason instanceof Error ? reason.message : String(reason)}`
      onError(message)
    } finally {
      setGeneratingTest(false)
    }
  }

  function updateSavedItem(id: string, update: Partial<SavedItem>) {
    setSavedItems((current) => current.map((item) => item.id === id ? { ...item, ...update } : item))
  }

  function addCustomTag(item: SavedItem) {
    const tag = customTag.trim()
    if (!tag) return
    updateSavedItem(item.id, { tags: [...new Set([...item.tags, tag])] })
    setCustomTag('')
  }

  const test = data.sampleModelTest
  const readingStory = builtInStories[level]
  const readingCorrectCount = readingStory.questions.reduce(
    (total, question, index) => total + (readingAnswers[index] === question.answer ? 1 : 0),
    0,
  )
  const dueCount = dueEntries.length
  const writtenValue = writtenScore === '' ? null : Number(writtenScore)
  const oralValue = oralScore === '' ? null : Number(oralScore)
  const writtenValid = writtenValue !== null && Number.isFinite(writtenValue) && writtenValue >= 0 && writtenValue <= data.scoring.written.max
  const oralValid = oralValue !== null && Number.isFinite(oralValue) && oralValue >= 0 && oralValue <= data.scoring.oral.max

  return (
    <div className="telc-page">
      <header className="telc-heading">
        <div>
          <div className="eyebrow">Prüfungsvorbereitung · telc Deutsch {level}</div>
          <h1>{data.examTitle}</h1>
          <p>Wortschatz, Prüfungsbausteine und Modelltest auf einem Niveau abgestimmt.</p>
        </div>
        <div className="telc-score-summary">
          <strong>300</strong><span>Punkte gesamt</span>
          <small>Schriftlich {data.scoring.written.passMin}/{data.scoring.written.max} · Mündlich {data.scoring.oral.passMin}/{data.scoring.oral.max}</small>
        </div>
      </header>

      <div className="telc-tabbar" role="tablist" aria-label="telc Lernbereich">
        <button type="button" role="tab" aria-selected={tab === 'vocabulary'} className={tab === 'vocabulary' ? 'selected' : ''} onClick={() => setTab('vocabulary')}>
          Wortschatz & Prüfungshilfen
        </button>
        <button type="button" role="tab" aria-selected={tab === 'saved'} className={tab === 'saved' ? 'selected' : ''} onClick={() => setTab('saved')}>
          <BookmarkCheck size={16} /> Saved & Tagged <span className="telc-count">{savedItems.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'test'} className={tab === 'test' ? 'selected' : ''} onClick={() => setTab('test')}>
          Modelltest
        </button>
      </div>

      {tab === 'vocabulary' && (
        <div className="telc-vocab-layout">
          <aside className="telc-section-list" aria-label="telc Prüfungsabschnitte">
            <div className="telc-section-heading">
              <span className="eyebrow">Prüfungsabschnitte</span>
              <span className="telc-due-badge"><Clock3 size={13} /> Due Today · {dueCount}</span>
            </div>
            {sections.map(([key, section]) => (
              <button type="button" key={key} className={sectionKey === key ? 'selected' : ''} onClick={() => setSectionKey(key)}>
                <span>{sectionNames[key] ?? section.label.split('(')[0].trim()}</span><small>{section.words.length}</small>
              </button>
            ))}
            <div className="telc-review-list">
              <strong>Fällige Wiederholungen</strong>
              {reviewGroups.map((label, stage) => {
                const entries = dueEntries.filter((entry) => srs[entry.id]?.srs_stage === stage)
                return (
                  <div className="telc-review-group" key={label}>
                    <span>{label}</span><b>{entries.length}</b>
                    {entries.length > 0 && entries.map((entry) => (
                      <div className="telc-review-card" key={entry.id}>
                        <span>{entry.word}</span>
                        <small>{entry.meaning}</small>
                        <div>
                          <button type="button" onClick={() => reviewWord(entry, true)} aria-label={`${entry.word} gewusst`}><Check size={14} /> Gewusst</button>
                          <button type="button" onClick={() => reviewWord(entry, false)} aria-label={`${entry.word} vergessen`}><RotateCcw size={14} /> Forgot</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              })}
              {dueCount === 0 && <p className="telc-muted">Heute ist nichts fällig. Neue Wörter starten mit +1 Tag.</p>}
            </div>
          </aside>

          <section className="telc-main-panel">
            <div className="telc-panel-heading">
              <div>
                <span className="eyebrow">{sectionNames[sectionKey] ?? 'Wortschatz'}</span>
                <h2>{data.sectionVocabulary[sectionKey]?.label.split('(')[0].trim()}</h2>
              </div>
              <div className="telc-vocab-controls">
                <input aria-label="Wortschatz durchsuchen" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Wort oder Bedeutung suchen" />
                <div className="telc-view-toggle" role="group" aria-label="Lernansicht">
                  <button type="button" className={!flashcardMode ? 'selected' : ''} aria-pressed={!flashcardMode} onClick={() => setFlashcardMode(false)}>Liste</button>
                  <button type="button" className={flashcardMode ? 'selected' : ''} aria-pressed={flashcardMode} onClick={() => setFlashcardMode(true)}>Flashcards</button>
                </div>
              </div>
            </div>
            {sectionKey === 'schreiben' || sectionKey === 'sprechen' ? (
              <TemplatePanel sectionKey={sectionKey} templates={data.templates} />
            ) : null}
            {flashcardMode ? (
              activeFlashcard ? (
                <div className="telc-flashcard-wrap">
                  <button type="button" className={`telc-flashcard ${flashcardRevealed ? 'revealed' : ''}`} onClick={() => setFlashcardRevealed((value) => !value)} aria-label={flashcardRevealed ? 'Karte umdrehen' : 'Antwort aufdecken'}>
                    <span className="eyebrow">{flashcardRevealed ? 'Antwort' : 'Wort'} · {activeFlashcardIndex + 1} / {visibleWords.length}</span>
                    <strong>{flashcardRevealed ? activeFlashcard.meaning : activeFlashcard.word}</strong>
                    {flashcardRevealed && <small>{activeFlashcard.example}</small>}
                    {!flashcardRevealed && <small>Antippen, um die Übersetzung aufzudecken</small>}
                  </button>
                  {flashcardRevealed && <div className="telc-flashcard-actions">
                    <button type="button" onClick={() => reviewWord(activeFlashcard, false)}><RotateCcw size={15} /> Forgot · +1 Tag</button>
                    <button type="button" onClick={() => reviewWord(activeFlashcard, true)}><Check size={15} /> Gewusst</button>
                    <button type="button" onClick={() => saveWord(activeFlashcard)}><BookmarkPlus size={15} /> Taggen</button>
                  </div>}
                  <div className="telc-flashcard-navigation">
                    <button type="button" onClick={() => { setFlashcardIndex((index) => (index - 1 + visibleWords.length) % visibleWords.length); setFlashcardRevealed(false) }}>Zurück</button>
                    <button type="button" onClick={() => { setFlashcardIndex((index) => (index + 1) % visibleWords.length); setFlashcardRevealed(false) }}>Weiter</button>
                  </div>
                </div>
              ) : <div className="telc-empty">Keine Karteikarten für diese Suche gefunden.</div>
            ) : (
              <div className="telc-word-list">
                {visibleWords.map((entry) => {
                const record = srs[entry.id]
                const isSaved = savedItems.some((item) => item.id === `word:${level}:${entry.id}`)
                return (
                  <article className="telc-word-card" key={entry.id}>
                    <div className="telc-word-main">
                      <label className="telc-word-select" title="Für Absatz auswählen">
                        <input type="checkbox" checked={selectedWords.includes(entry.id)} onChange={() => toggleSelectedWord(entry.id)} aria-label={`${entry.word} für Übungsabsatz auswählen`} />
                      </label>
                      <div>
                        <h3>{entry.word}</h3>
                        {entry.forms && <p className="telc-forms">{entry.forms}</p>}
                        {entry.plural && <p className="telc-forms">Plural: {entry.plural}</p>}
                        <p>{entry.meaning}</p>
                        <blockquote>{entry.example}</blockquote>
                        {entry.telcTrap && <small className="telc-trap">telc-Hinweis · {entry.telcTrap}</small>}
                      </div>
                    </div>
                    <div className="telc-word-actions">
                      <button type="button" className={isSaved ? 'is-saved' : ''} onClick={() => saveWord(entry)} title={isSaved ? 'Bereits gespeichert' : 'Wort taggen'}>
                        {isSaved ? <BookmarkCheck size={15} /> : <BookmarkPlus size={15} />} {isSaved ? 'Gespeichert' : 'Taggen'}
                      </button>
                      {!record ? (
                        <button type="button" onClick={() => startSrs(entry)}><Clock3 size={15} /> SRS starten</button>
                      ) : (
                        <span className={`telc-stage ${record.srs_stage === 4 ? 'mastered' : ''}`}>
                          {record.srs_stage === 4 ? 'Mastered' : `srs_stage ${record.srs_stage} · +${reviewIntervals[record.srs_stage]}d`}
                        </span>
                      )}
                    </div>
                  </article>
                )
              })}
              {visibleWords.length === 0 && <div className="telc-empty">Keine passenden Wörter in diesem Abschnitt.</div>}
              </div>
            )}
            {sectionKey !== 'schreiben' && sectionKey !== 'sprechen' && <TemplatePanel sectionKey={sectionKey} templates={data.templates} />}
          </section>

          <aside className="telc-practice-panel">
            <div className="telc-practice-title"><Sparkles size={17} /><strong>Practice in Paragraph</strong></div>
            <p>Wähle sechs Wörter aus der Liste und übe sie in einem neuen, zusammenhängenden Absatz.</p>
            <div className="telc-selection-count">{selectedWords.length}/6 ausgewählt</div>
            <button type="button" className="button-primary" disabled={generatingParagraph || selectedWords.length < 6} onClick={() => void createParagraph()}>
              {generatingParagraph ? 'Absatz wird erstellt …' : 'Absatz erstellen'}
            </button>
            {paragraph && (
              <div className="telc-generated-paragraph">
                <p>{renderTranslatedParagraph(paragraph, paragraphWords)}</p>
                <small>Markierte Wörter zeigen ihre Übersetzung beim Darüberfahren.</small>
                <button type="button" className="button-secondary" onClick={saveParagraph}><BookmarkPlus size={15} /> Absatz speichern</button>
              </div>
            )}
          </aside>
        </div>
      )}

      {tab === 'saved' && (
        <section className="telc-saved-panel">
          <div className="telc-panel-heading">
            <div><span className="eyebrow">Deine Sammlung</span><h2>Saved & Tagged</h2></div>
            <span className="telc-count">{savedItems.length} gespeichert</span>
          </div>
          {savedItems.length === 0 ? (
            <div className="telc-empty">Speichere Wörter oder Übungsabsätze mit „Taggen“ bzw. „Absatz speichern“.</div>
          ) : savedItems.map((item) => (
            <article className="telc-saved-item" key={item.id}>
              <div className="telc-saved-heading">
                <div><span className="eyebrow">{item.kind === 'word' ? 'Wort' : 'Absatz'} · telc {item.level}</span><h3>{item.text}</h3></div>
                <button type="button" className="telc-icon-button" aria-label="Eintrag entfernen" onClick={() => setSavedItems((current) => current.filter((saved) => saved.id !== item.id))}><X size={17} /></button>
              </div>
              <p>{item.detail}</p>
              {item.kind === 'paragraph' && <blockquote>{item.text}</blockquote>}
              <div className="telc-tags">
                {item.tags.map((tag) => (
                  <button type="button" key={tag} title={`${tag} entfernen`} onClick={() => updateSavedItem(item.id, { tags: item.tags.filter((value) => value !== tag) })}>{tag}<X size={12} /></button>
                ))}
              </div>
              <div className="telc-tag-controls">
                <label>
                  <span className="sr-only">Vorgefertigten Tag hinzufügen</span>
                  <select defaultValue="" onChange={(event) => {
                    if (event.target.value) updateSavedItem(item.id, { tags: [...new Set([...item.tags, event.target.value])] })
                    event.target.value = ''
                  }}>
                    <option value="">Tag hinzufügen …</option>
                    {presetTags.filter((tag) => !item.tags.includes(tag)).map((tag) => <option key={tag}>{tag}</option>)}
                  </select>
                </label>
                <input value={customTag} onChange={(event) => setCustomTag(event.target.value)} placeholder="Eigener Tag" aria-label="Eigenen Tag eingeben" />
                <button type="button" className="button-secondary" onClick={() => addCustomTag(item)}>Hinzufügen</button>
              </div>
              <label className="telc-note-label">Notiz<textarea value={item.note} onChange={(event) => updateSavedItem(item.id, { note: event.target.value })} placeholder="Eigene Notiz …" rows={2} /></label>
            </article>
          ))}
        </section>
      )}

      {tab === 'test' && (
        <div className="telc-test-layout">
          <div className="telc-test-main">
            <section className="telc-test-card">
              <div className="telc-panel-heading">
                <div><span className="eyebrow">Modelltest · {level}</span><h2>{test.title}</h2></div>
                <div className="telc-timer">
                  <Timer size={17} /><strong>{formatTime(sharedTimer.seconds)}</strong>
                  <button type="button" onClick={() => sharedTimer.setRunning(!sharedTimer.running)}>{sharedTimer.running ? 'Pause' : 'Start'}</button>
                  <button type="button" aria-label="Timer zurücksetzen" onClick={sharedTimer.reset}><RotateCcw size={15} /></button>
                </div>
              </div>
              <p className="telc-muted">Lesen + Sprachbausteine · 90 Minuten. Nach 80 Minuten erscheint die Erinnerung zur Antwortübertragung.</p>
              {sharedTimer.seconds <= 600 && sharedTimer.seconds > 0 && <div className="telc-transfer-alert" role="alert">10 Minuten verbleibend: Übertrage deine Antworten auf den Antwortbogen.</div>}
              {sharedTimer.seconds === 0 && <div className="telc-transfer-alert" role="alert">Die 90 Minuten sind abgelaufen.</div>}
            </section>

            <div className="telc-reading-language-split">
              <section className="telc-test-card telc-reading-pane">
                <div>
                  <div className="eyebrow">Lesen · {level}</div>
                  <h2>Lesetext verstehen</h2>
                </div>
                <p className="telc-muted">Lies den Text und beantworte anschließend die Fragen.</p>
                <div className="telc-reading-text">
                  <GermanText text={readingStory.text} client={client} userId={userId} targetLevel={level} onError={onError} />
                </div>
                <div className="telc-reading-questions">
                  {readingStory.questions.map((question, index) => (
                    <label className="telc-reading-question" key={question.prompt}>
                      <span>{index + 1}. {question.prompt}</span>
                      <select
                        aria-label={`Lesefrage ${index + 1}`}
                        value={readingAnswers[index] ?? ''}
                        onChange={(event) => {
                          setReadingAnswers((current) => ({ ...current, [index]: event.target.value }))
                          setReadingSubmitted(false)
                        }}
                      >
                        <option value="">Antwort wählen</option>
                        {question.options.map((option) => <option value={option} key={option}>{option}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
                <div className="telc-reading-result">
                  <button type="button" className="button-secondary" onClick={() => setReadingSubmitted(true)}>Lesen prüfen</button>
                  {readingSubmitted && (
                    <span role="status">{readingCorrectCount}/{readingStory.questions.length} richtig</span>
                  )}
                </div>
              </section>

              <div className="telc-language-pane">
                <section className="telc-test-card">
                  <div className="eyebrow">Sprachbausteine · Teil 1</div>
                  <h2>Grammatik: a / b / c</h2>
                  <p>{test.sprachbausteineTeil1.instruction}</p>
                  <pre className="telc-test-text">{test.sprachbausteineTeil1.text}</pre>
                  <div className="telc-gap-list">
                    {test.sprachbausteineTeil1.questions.map((question) => (
                      <label className="telc-gap-row" key={question.gap}>
                        <span>Lücke {question.gap}</span>
                        <select value={partOneAnswers[question.gap] ?? ''} onChange={(event) => setPartOneAnswers((current) => ({ ...current, [question.gap]: event.target.value }))}>
                          <option value="">Antwort wählen</option>
                          {Object.entries(question.options).map(([key, option]) => <option value={key} key={key}>{key}) {option}</option>)}
                        </select>
                        <details><summary>Hinweis</summary><span>{question.explanation}</span></details>
                      </label>
                    ))}
                  </div>
                </section>

                <section className="telc-test-card">
                  <div className="eyebrow">Sprachbausteine · Teil 2</div>
                  <h2>Wortschatz: Wortbank</h2>
                  <p>{test.sprachbausteineTeil2.instruction} Es stehen 15 Wörter zur Auswahl.</p>
                  <div className="telc-word-bank" aria-label="Wortbank">
                    {bankWords.map((word) => {
                      const used = Object.values(partTwoAnswers).includes(word)
                      return <span className={used ? 'used' : ''} key={word}>{word}</span>
                    })}
                  </div>
                  <pre className="telc-test-text">{test.sprachbausteineTeil2.text}</pre>
                  <div className="telc-gap-list">
                    {Object.keys(bankAnswers).sort((a, b) => Number(a) - Number(b)).map((gap) => (
                      <label className="telc-gap-row" key={gap}>
                        <span>Lücke {gap}</span>
                        <select value={partTwoAnswers[gap] ?? ''} onChange={(event) => setPartTwoAnswers((current) => ({ ...current, [gap]: event.target.value }))}>
                          <option value="">Wort wählen</option>
                          {bankWords.map((word) => (
                            <option value={word} key={word} disabled={Object.entries(partTwoAnswers).some(([otherGap, selected]) => otherGap !== gap && selected === word)}>
                              {word}
                            </option>
                          ))}
                        </select>
                        <details><summary>Lösung ansehen</summary><span>{bankAnswers[gap].word} · {bankAnswers[gap].explanation}</span></details>
                      </label>
                    ))}
                  </div>
                </section>
              </div>
            </div>

            <section className="telc-test-card">
              <div className="telc-panel-heading">
                <div><div className="eyebrow">Schreiben · 30 Minuten</div><h2>{level === 'B1' ? 'E-Mail mit vier Leitpunkten' : 'Formelle Aufgabe auswählen'}</h2></div>
                <TimerControl timer={writingTimer} />
              </div>
              {writingChoices.length > 0 && (
                <div className="telc-choice-tabs">
                  {writingChoices.map((choice) => <button type="button" key={choice.key} className={(selectedWritingChoice?.key ?? writingChoices[0]?.key) === choice.key ? 'selected' : ''} onClick={() => setWritingChoiceKey(choice.key)}>{choice.label}</button>)}
                </div>
              )}
              {selectedWritingChoice?.title && <h3>{selectedWritingChoice.title}</h3>}
              <p>{writingPrompt}</p>
              <div className="telc-writing-counter"><span>{wordCount(writingText)} Wörter</span>{level === 'B2' && <b className={wordCount(writingText) >= 150 ? 'passed' : ''}>Mindestens 150 Wörter</b>}</div>
              <textarea className="telc-writing-area" value={writingText} onChange={(event) => setWritingText(event.target.value)} placeholder="Schreibe deine Antwort hier …" rows={10} />
              <div className="telc-checklist">
                {writingChecklistItems.map((item, index) => (
                  <label key={`${index}-${item}`}>
                    <input type="checkbox" checked={Boolean(writingChecklist[index])} onChange={(event) => setWritingChecklist((current) => ({ ...current, [index]: event.target.checked }))} />
                    <span>{item}</span>
                  </label>
                ))}
              </div>
            </section>

            <section className="telc-test-card">
              <div className="telc-panel-heading">
                <div><div className="eyebrow">Sprechen</div><h2>Vorbereitung & 3-Teile-Drill</h2></div>
                <div className="telc-timer-pair">
                  <TimerControl label="Vorbereitung · 20m" timer={speakingPrepTimer} />
                  <TimerControl label="Prüfung · 15m" timer={speakingExamTimer} />
                </div>
              </div>
              <div className="telc-speaking-drill">
                {(['teil1', 'teil2', 'teil3'] as const).map((part) => {
                  const section = getRecord(getRecord(data.templates.sprechen)[part])
                  return (
                    <details key={part} open>
                      <summary>{getString(section.title) || part.toUpperCase()} <ChevronDown size={16} /></summary>
                      <ul>{getStringArray(section.phrases).map((phrase) => <li key={phrase}>{phrase}</li>)}</ul>
                    </details>
                  )
                })}
              </div>
            </section>
          </div>

          <aside className="telc-test-sidebar">
            <section className="telc-test-card telc-score-card">
              <span className="eyebrow">300-Punkte-Rechner</span>
              <h2>Getrennt bestehen</h2>
              <p>Schriftlich und mündlich werden separat bewertet.</p>
              <label>Schriftlich (max. {data.scoring.written.max})<input type="number" min="0" max={data.scoring.written.max} value={writtenScore} onChange={(event) => setWrittenScore(event.target.value)} /></label>
              <div className={`telc-score-result ${writtenValid && writtenValue >= data.scoring.written.passMin ? 'passed' : ''}`}>
                {writtenScore === '' ? 'Noch nicht berechnet' : !writtenValid ? `Wert zwischen 0 und ${data.scoring.written.max} eingeben` : writtenValue >= data.scoring.written.passMin ? 'Bestanden' : 'Noch nicht bestanden'}
                <small>Bestehen ab {data.scoring.written.passMin}/{data.scoring.written.max}</small>
              </div>
              <label>Mündlich (max. {data.scoring.oral.max})<input type="number" min="0" max={data.scoring.oral.max} value={oralScore} onChange={(event) => setOralScore(event.target.value)} /></label>
              <div className={`telc-score-result ${oralValid && oralValue >= data.scoring.oral.passMin ? 'passed' : ''}`}>
                {oralScore === '' ? 'Noch nicht berechnet' : !oralValid ? `Wert zwischen 0 und ${data.scoring.oral.max} eingeben` : oralValue >= data.scoring.oral.passMin ? 'Bestanden' : 'Noch nicht bestanden'}
                <small>Bestehen ab {data.scoring.oral.passMin}/{data.scoring.oral.max}</small>
              </div>
              <small className="telc-muted">{data.scoring.written.note}</small>
            </section>
            <section className="telc-test-card telc-ai-card">
              <div className="telc-practice-title"><Sparkles size={17} /><strong>Frischen Test erstellen</strong></div>
              <p>Die bestehende ai-tutor Edge Function wird gebeten, eine neue telc-{level}-Übung zu generieren.</p>
              <button type="button" className="button-primary" disabled={generatingTest} onClick={() => void generateFreshTest()}>
                {generatingTest ? 'Wird generiert …' : 'Neuen Test anfordern'}
              </button>
              {generatedQuestions.length > 0 && (
                <div className="telc-generated-questions">
                  {generatedQuestions.map((question, index) => (
                    <article key={`${index}-${question.prompt}`}>
                      <strong>{index + 1}. {question.prompt}</strong>
                      <select value={generatedAnswers[index] ?? ''} onChange={(event) => setGeneratedAnswers((current) => ({ ...current, [index]: event.target.value }))}>
                        <option value="">Antwort wählen</option>
                        {question.options.map((option) => <option value={option} key={option}>{option}</option>)}
                      </select>
                      <details><summary>Lösung ansehen</summary><p>{question.answer}{question.explanation ? ` · ${question.explanation}` : ''}</p></details>
                    </article>
                  ))}
                </div>
              )}
              {generatedTest && <pre className="telc-generated-test">{generatedTest}</pre>}
            </section>
            <section className="telc-test-card">
              <button type="button" className="telc-links-toggle" aria-expanded={openLinks} onClick={() => setOpenLinks((open) => !open)}>
                <span>Curated Online telc Exams</span><ChevronDown size={16} />
              </button>
              {openLinks && (
                <div className="telc-curated-links">
                  <a href={officialExamLinks[level]} target="_blank" rel="noreferrer">
                    telc: Prüfung telc Deutsch {level} <ExternalLink size={14} />
                  </a>
                  <a href="https://www.telc.net/sprachpruefungen/" target="_blank" rel="noreferrer">
                    telc: weitere Sprachprüfungen <ExternalLink size={14} />
                  </a>
                  <a href="https://www.vhs-lernportal.de/" target="_blank" rel="noreferrer">
                    vhs-Lernportal: kostenlose Deutschübungen <ExternalLink size={14} />
                  </a>
                  <p>Prüfungsformate und verfügbare Übungstests können sich ändern; prüfe die aktuellen Unterlagen auf telc.net.</p>
                </div>
              )}
            </section>
          </aside>
        </div>
      )}
    </div>
  )

}

function TemplatePanel({ sectionKey, templates }: { sectionKey: string; templates: Record<string, unknown> }) {
  const sectionName = sectionKey === 'schreiben' ? 'schreiben' : sectionKey === 'sprechen' ? 'sprechen' : ''
  if (!sectionName) return null
  const template = getRecord(templates[sectionName])
  const checklist = getStringArray(template.checklist)
  const redemittel = getRecord(template.redemittel)
  return (
    <section className="telc-template-card">
      <span className="eyebrow">{sectionName === 'schreiben' ? 'Schreibvorlage' : 'Redemittel'}</span>
      <h3>{getString(template.format) || 'Prüfungsvorbereitung'}</h3>
      {checklist.length > 0 && <ul>{checklist.map((item) => <li key={item}>{item}</li>)}</ul>}
      {Object.entries(redemittel).map(([group, phrases]) => (
        <details key={group}>
          <summary>{group.replaceAll('_', ' ')}</summary>
          <ul>{getStringArray(phrases).map((phrase) => <li key={phrase}>{phrase}</li>)}</ul>
        </details>
      ))}
      {sectionName === 'sprechen' && (['teil1', 'teil2', 'teil3'] as const).map((part) => {
        const detail = getRecord(template[part])
        return (
          <details key={part}>
            <summary>{getString(detail.title) || part.toUpperCase()}</summary>
            <ul>{getStringArray(detail.phrases).map((phrase) => <li key={phrase}>{phrase}</li>)}</ul>
          </details>
        )
      })}
    </section>
  )
}
