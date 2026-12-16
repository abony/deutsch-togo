import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  CircleHelp,
  ExternalLink,
  LoaderCircle,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { GermanText, SpeakButton, WordVisual } from '../../components/WordToken'
import { getErrorMessage } from '../../lib/error-message'
import {
  cacheWordEntry,
  generateWordExample,
  lookupWord,
  normalizeWordEntry,
  type LookupDirection,
  type WordEntry,
  type WordExample,
} from '../../lib/word-data'
import { getBuiltinTranslation } from '../../lib/vocabulary-cache'

type DeckRecord = {
  id: string
  user_id: string
  word: string
  article?: string | null
  plural?: string | null
  meaning?: string | null
  part_of_speech?: string | null
  is_separable?: boolean | null
  is_irregular?: boolean | null
  example_sentence?: string | null
  example_translation?: string | null
  video_url?: string | null
  svg_markup?: string | null
  audio_url?: string | null
  conjugations?: Record<string, string> | null
  next_review_at: string
  interval_days?: number | null
  review_count?: number | null
  target_level?: string | null
}

type StudyActivity = {
  module: string
  accuracy: number
  created_at: string
}

type VocabularyPageProps = {
  client: SupabaseClient
  userId: string
  targetLevel: string
  onDeckCountChange: (count: number) => void
  onWordLookup: (word: string) => void
  onError: (message: string) => void
  onActivity: (activity: StudyActivity) => void
}

type VocabularySessionState = { query: string; result: WordEntry | null }

const suggestedWords: Record<string, string[]> = {
  A1: ['anfangen', 'aufstehen', 'einkaufen', 'die Einladung', 'der Bahnhof', 'wichtig', 'freundlich', 'das Wetter', 'die Wohnung', 'zusammenarbeiten', 'bezahlen', 'der Termin', 'spazieren gehen', 'die Nachricht', 'brauchen'],
  A2: ['vereinbaren', 'verabreden', 'erledigen', 'sich entschuldigen', 'die Gesundheit', 'die Umgebung', 'die Meinung', 'die Möglichkeit', 'sich entscheiden', 'die Nachricht', 'die Erfahrung', 'die Einladung', 'die Reise', 'beschreiben', 'die Entwicklung'],
  B1: ['entscheiden', 'vergleichen', 'vorbereiten', 'beantragen', 'erklären', 'stattfinden', 'teilnehmen', 'überzeugen', 'vermeiden', 'zusammenfassen', 'die Erfahrung', 'die Lösung', 'der Vorschlag', 'die Verantwortung', 'obwohl', 'trotzdem', 'die Voraussetzung', 'die Auswirkung', 'sich bewerben', 'die Gelegenheit'],
  B2: ['berücksichtigen', 'voraussetzen', 'beeinflussen', 'nachweisen', 'die Herausforderung', 'die Maßnahme', 'die Auswirkung', 'die Voraussetzung', 'die Entwicklung', 'die Verantwortung', 'der Kompromiss', 'die Stellungnahme', 'infolgedessen', 'dennoch', 'währenddessen', 'sich auseinandersetzen', 'die Umsetzung', 'die Erkenntnis', 'die Gesellschaft', 'nachhaltig'],
}

function readVocabularySession(userId: string): VocabularySessionState {
  try {
    const stored = sessionStorage.getItem(`deutsch-studio-vocabulary:${userId}`)
    if (!stored) return { query: '', result: null }
    const parsed: unknown = JSON.parse(stored)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return { query: '', result: null }
    const record = parsed as Record<string, unknown>
    const candidate = record.result
    const result = candidate !== null && typeof candidate === 'object' && !Array.isArray(candidate) &&
      typeof (candidate as Record<string, unknown>).word === 'string'
      ? normalizeWordEntry(candidate, String((candidate as Record<string, unknown>).word))
      : null
    return { query: typeof record.query === 'string' ? record.query : '', result }
  } catch (reason) {
    console.warn('Vocabulary lookup could not be restored from this browser session.', reason)
    return { query: '', result: null }
  }
}

function exampleKey(example: WordExample): string {
  return example.german.trim().toLocaleLowerCase('de-DE')
}

function entryToDeckRecord(entry: WordEntry, userId: string, targetLevel: string) {
  return {
    user_id: userId,
    word: entry.word,
    article: entry.article ?? null,
    plural: entry.plural ?? null,
    meaning: entry.meaning ?? null,
    part_of_speech: entry.partOfSpeech ?? null,
    is_separable: entry.isSeparable,
    is_irregular: entry.isIrregular,
    example_sentence: entry.exampleGerman ?? null,
    example_translation: entry.exampleEnglish ?? null,
    video_url: entry.videoUrl ?? null,
    svg_markup: entry.svgMarkup ?? null,
    audio_url: entry.audioUrl ?? null,
    conjugations: entry.conjugations ?? {},
    target_level: targetLevel,
    next_review_at: new Date().toISOString(),
    interval_days: 0,
    review_count: 0,
  }
}

function deckRecordToEntry(card: DeckRecord): WordEntry {
  return normalizeWordEntry({
    word: card.word,
    article: card.article,
    plural: card.plural,
    meaning: card.meaning,
    part_of_speech: card.part_of_speech,
    is_separable: card.is_separable,
    is_irregular: card.is_irregular,
    example_sentence: card.example_sentence,
    example_english: card.example_translation,
    video_url: card.video_url,
    svg_markup: card.svg_markup,
    audio_url: card.audio_url,
    conjugations: card.conjugations,
  }, card.word)
}

export default function VocabularyPage({
  client,
  userId,
  targetLevel,
  onDeckCountChange,
  onWordLookup,
  onError,
  onActivity,
}: VocabularyPageProps) {
  const [sessionState] = useState(() => readVocabularySession(userId))
  const [query, setQuery] = useState(sessionState.query)
  const [result, setResult] = useState<WordEntry | null>(sessionState.result)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [lookupError, setLookupError] = useState('')
  const [deck, setDeck] = useState<DeckRecord[]>([])
  const [deckCount, setDeckCount] = useState<number | null>(null)
  const [deckLoading, setDeckLoading] = useState(true)
  const [savingDeck, setSavingDeck] = useState(false)
  const [deckMessage, setDeckMessage] = useState('')
  const [studyOpen, setStudyOpen] = useState(false)
  const [cardIndex, setCardIndex] = useState(0)
  const [answerRevealed, setAnswerRevealed] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [suggestionOffset, setSuggestionOffset] = useState(0)
  const [lookupDirection, setLookupDirection] = useState<LookupDirection>('de-en')
  const [exampleIndex, setExampleIndex] = useState(0)
  const [requestingExample, setRequestingExample] = useState(false)
  const [exampleMessage, setExampleMessage] = useState('')
  const debounceTimer = useRef<number | null>(null)
  const requestId = useRef(0)

  useEffect(() => {
    try {
      sessionStorage.setItem(`deutsch-studio-vocabulary:${userId}`, JSON.stringify({ query, result }))
    } catch (reason) {
      console.warn('Vocabulary lookup could not be saved for this browser session.', reason)
    }
  }, [query, result, userId])

  const fetchDeck = useCallback(() => {
    return client
      .from('user_deck')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('next_review_at', { ascending: true })
  }, [client, userId])

  const loadDeck = useCallback(async (showLoading = false) => {
    if (showLoading) setDeckLoading(true)
    try {
      const { data, error, count } = await fetchDeck()
      if (error) {
        onError(`Dein Wortschatz-Deck konnte nicht geladen werden: ${error.message}`)
      } else {
        setDeck((data ?? []) as DeckRecord[])
        const total = count ?? (data ?? []).length
        setDeckCount(total)
        onDeckCountChange(total)
      }
    } catch (reason) {
      onError(`Dein Wortschatz-Deck konnte nicht geladen werden: ${getErrorMessage(reason)}`)
    } finally {
      setDeckLoading(false)
    }
  }, [fetchDeck, onDeckCountChange, onError])

  useEffect(() => {
    let active = true
    void fetchDeck().then(({ data, error, count }) => {
      if (!active) return
      if (error) {
        onError(`Dein Wortschatz-Deck konnte nicht geladen werden: ${error.message}`)
      } else {
        setDeck((data ?? []) as DeckRecord[])
        const total = count ?? (data ?? []).length
        setDeckCount(total)
        onDeckCountChange(total)
      }
      setDeckLoading(false)
    }, (reason: unknown) => {
      if (!active) return
      onError(`Dein Wortschatz-Deck konnte nicht geladen werden: ${getErrorMessage(reason)}`)
      setDeckLoading(false)
    })
    return () => {
      active = false
    }
  }, [fetchDeck, onDeckCountChange, onError])

  useEffect(() => {
    return () => {
      if (debounceTimer.current !== null) window.clearTimeout(debounceTimer.current)
    }
  }, [])

  const runLookup = useCallback(async (
    value: string,
    direction = lookupDirection,
  ) => {
    const word = value.trim()
    if (!word) return
    onWordLookup(word)
    const currentRequest = ++requestId.current
    setLookupLoading(true)
    setLookupError('')
    setDeckMessage('')
    setExampleMessage('')
    setResult(null)
    try {
      let found: WordEntry
      try {
        found = await lookupWord(client, word, targetLevel, { direction })
      } catch (reason) {
        const canUseOfflineEntry = direction === 'de-en' &&
          /^[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*$/u.test(word)
        if (!canUseOfflineEntry) throw reason
        found = normalizeWordEntry({ word, meaning: getBuiltinTranslation(word) }, word)
        setLookupError(`Wörterbuchdienst nicht erreichbar: ${getErrorMessage(reason)} Du kannst das deutsche Wort trotzdem einzeln zum Deck hinzufügen; weitere Wörterbuchdaten benötigen die Verbindung.`)
      }
      if (currentRequest !== requestId.current) return
      if (!found.examples?.length && !found.exampleGerman) {
        try {
          const example = await generateWordExample(client, found.word, found.meaning, targetLevel)
          found = { ...found, exampleGerman: example.german, exampleEnglish: example.english, examples: [example] }
          cacheWordEntry(found, targetLevel, direction)
        } catch (reason) {
          if (currentRequest === requestId.current) {
            setExampleMessage(`Für dieses Wort konnte kein Beispiel geladen werden: ${getErrorMessage(reason)}`)
          }
        }
      }
      if (currentRequest === requestId.current) {
        setExampleIndex(0)
        if (found.examples?.length || found.exampleGerman) setExampleMessage('')
        setResult(found)
      }
    } catch (reason) {
      if (currentRequest === requestId.current) {
        setLookupError(`Wort konnte nicht nachgeschlagen werden: ${getErrorMessage(reason)}`)
      }
    } finally {
      if (currentRequest === requestId.current) setLookupLoading(false)
    }
  }, [client, lookupDirection, onWordLookup, targetLevel])

  const wordsAvailable = useMemo(() => {
    const learned = new Set(deck.map((card) => card.word.toLocaleLowerCase('de-DE')))
    return (suggestedWords[targetLevel] ?? suggestedWords.A2).filter(
      (word) => !learned.has(word.toLocaleLowerCase('de-DE')),
    )
  }, [deck, targetLevel])
  const visibleSuggestions = useMemo(() => {
    if (!wordsAvailable.length) return []
    return Array.from({ length: Math.min(5, wordsAvailable.length) }, (_, index) =>
      wordsAvailable[(suggestionOffset + index) % wordsAvailable.length],
    )
  }, [suggestionOffset, wordsAvailable])

  function rotateSuggestions() {
    if (wordsAvailable.length > 0) setSuggestionOffset((current) => (current + 5) % wordsAvailable.length)
  }

  function changeQuery(value: string) {
    requestId.current += 1
    setLookupLoading(false)
    setQuery(value)
    setLookupError('')
    if (debounceTimer.current !== null) window.clearTimeout(debounceTimer.current)
    const word = value.trim()
    if (/^[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*$/u.test(word)) {
      debounceTimer.current = window.setTimeout(() => void runLookup(word), 550)
    }
  }

  function submitLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (debounceTimer.current !== null) window.clearTimeout(debounceTimer.current)
    void runLookup(query)
  }

  async function requestAnotherExample() {
    if (!result || requestingExample) return
    const requestAtStart = requestId.current
    setRequestingExample(true)
    setExampleMessage('')
    try {
      let updated: WordEntry | undefined
      try {
        updated = await lookupWord(client, result.word, targetLevel, {
          direction: lookupDirection,
          refreshExample: true,
        })
      } catch {
        updated = undefined
      }
      if (requestAtStart !== requestId.current) return
      const currentExamples = result.examples?.length
        ? result.examples
        : result.exampleGerman
          ? [{ german: result.exampleGerman, english: result.exampleEnglish }]
          : []
      const uniqueCurrentExamples = Array.from(
        new Map(currentExamples.map((example) => [exampleKey(example), example])).values(),
      )
      const incomingExamples = updated?.examples?.length
        ? updated.examples
        : updated?.exampleGerman
          ? [{ german: updated.exampleGerman, english: updated.exampleEnglish }]
          : []
      const seen = new Set(uniqueCurrentExamples.map(exampleKey))
      const newExamples = incomingExamples.filter(
        (example) => {
          const key = exampleKey(example)
          if (seen.has(key)) return false
          seen.add(key)
          return true
        },
      )
      if (!newExamples.length) {
        const generatedExample = await generateWordExample(
          client,
          result.word,
          result.meaning,
          targetLevel,
          uniqueCurrentExamples,
        )
        if (seen.has(exampleKey(generatedExample))) {
          setExampleMessage('Es wurde kein neues Beispiel erstellt. Das vorhandene Beispiel bleibt unverändert.')
          return
        }
        newExamples.push(generatedExample)
      }
      const examples = [...uniqueCurrentExamples, ...newExamples]
      const updatedResult = { ...result, examples }
      cacheWordEntry(updatedResult, targetLevel, lookupDirection)
      setResult(updatedResult)
      setExampleIndex(uniqueCurrentExamples.length)
    } catch (reason) {
      setExampleMessage(`Weiteres Beispiel konnte nicht geladen werden: ${getErrorMessage(reason)}`)
    } finally {
      setRequestingExample(false)
    }
  }

  async function saveEntriesToDeck(entries: WordEntry[]): Promise<boolean> {
    setSavingDeck(true)
    setDeckMessage('')
    try {
      const enrichmentFailures: string[] = []
      const completeEntries = await Promise.all(
        entries.map(async (entry) => {
          if (entry.meaning || entry.word === entries[0]?.word) return entry
          try {
            return await lookupWord(client, entry.word, targetLevel, { direction: lookupDirection })
          } catch (reason) {
            enrichmentFailures.push(`${entry.word}: ${getErrorMessage(reason)}`)
            return entry
          }
        }),
      )
      const uniqueEntries = Array.from(
        new Map(completeEntries.map((entry) => [entry.word.toLocaleLowerCase('de-DE'), entry])).values(),
      )
      const { data: existingWords, error: existingError } = await client
        .from('user_deck')
        .select('word')
        .eq('user_id', userId)
        .in('word', uniqueEntries.map((entry) => entry.word))
      if (existingError) throw existingError
      const existing = new Set((existingWords ?? []).map((row: { word: string }) => row.word.toLocaleLowerCase('de-DE')))
      const newEntries = uniqueEntries.filter((entry) => !existing.has(entry.word.toLocaleLowerCase('de-DE')))

      if (newEntries.length > 0) {
        const { error } = await client
          .from('user_deck')
          .insert(newEntries.map((entry) => entryToDeckRecord(entry, userId, targetLevel)))
        if (error) throw error
      }
      setDeckMessage(
        [
          newEntries.length
            ? `${newEntries.length} ${newEntries.length === 1 ? 'Wort' : 'Wörter'} zum Deck hinzugefügt.`
            : 'Diese Wörter sind bereits in deinem Deck.',
          enrichmentFailures.length ? 'Einige Wörter wurden ohne zusätzliche Wörterbuchdaten gespeichert.' : '',
        ].filter(Boolean).join(' '),
      )
      if (enrichmentFailures.length) {
        onError(`Wörterbuchdaten konnten für einige Einträge nicht geladen werden: ${enrichmentFailures.join('; ')}`)
      }
      await loadDeck(true)
      return newEntries.length > 0
    } finally {
      setSavingDeck(false)
    }
  }

  async function saveResult() {
    if (!result) return
    try {
      await saveEntriesToDeck([result])
    } catch (reason) {
      const message = `Wörter konnten nicht gespeichert werden: ${getErrorMessage(reason)}`
      setLookupError(message)
    }
  }

  const activeCard = deck[cardIndex]
  const activeEntry = useMemo(
    () => activeCard ? deckRecordToEntry(activeCard) : null,
    [activeCard],
  )
  const savedWords = useMemo(
    () => new Set(deck.map((card) => card.word.toLocaleLowerCase('de-DE'))),
    [deck],
  )

  useEffect(() => {
    if (!studyOpen || !activeEntry) return
    let active = true
    let timeout = 0
    if (typeof window.speechSynthesis !== 'undefined') {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(activeEntry.word)
      utterance.lang = 'de-DE'
      utterance.rate = 0.9
      utterance.onend = () => {
        if (active) setAnswerRevealed(true)
      }
      utterance.onerror = () => {
        if (active) setAnswerRevealed(true)
      }
      window.speechSynthesis.speak(utterance)
      timeout = window.setTimeout(() => {
        if (active) setAnswerRevealed(true)
      }, Math.max(4500, activeEntry.word.length * 250))
    } else {
      timeout = window.setTimeout(() => setAnswerRevealed(true), 1200)
    }
    return () => {
      active = false
      window.clearTimeout(timeout)
      if (typeof window.speechSynthesis !== 'undefined') window.speechSynthesis.cancel()
    }
  }, [studyOpen, cardIndex, activeEntry])

  async function rateCard(rating: 'again' | 'good' | 'easy') {
    if (!activeCard) return
    setReviewing(true)
    try {
      const intervalDays = activeCard.interval_days ?? 0
      const days =
        rating === 'again'
          ? 0
          : rating === 'easy'
            ? Math.max(4, Math.ceil(intervalDays ? intervalDays * 2.5 : 4))
            : Math.max(1, Math.round(intervalDays ? intervalDays * 2 : 1))
      const nextReview = new Date(Date.now() + (rating === 'again' ? 10 * 60_000 : days * 86_400_000))
      const { data: updated, error: updateError } = await client
        .from('user_deck')
        .update({
          next_review_at: nextReview.toISOString(),
          interval_days: days,
          review_count: (activeCard.review_count ?? 0) + 1,
        })
        .eq('id', activeCard.id)
        .eq('user_id', userId)
        .select('id')
        .maybeSingle()
      if (updateError || !updated) {
        onError(`Wiederholung konnte nicht gespeichert werden: ${updateError?.message ?? 'Wort im Deck nicht gefunden.'}`)
        return
      }

      const accuracy = rating === 'again' ? 0 : rating === 'good' ? 0.7 : 1
      try {
        const { data: activity, error: activityError } = await client
          .from('study_activity')
          .insert({ user_id: userId, module: 'Wortschatz', accuracy })
          .select('module, accuracy, created_at')
          .single()
        if (activityError) {
          onError(`Wiederholung gespeichert, aber Lernaktivität konnte nicht protokolliert werden: ${activityError.message}`)
        } else {
          onActivity(activity as StudyActivity)
        }
      } catch (reason) {
        onError(`Wiederholung gespeichert, aber Lernaktivität konnte nicht protokolliert werden: ${getErrorMessage(reason)}`)
      }

      setDeck((current) =>
        current.map((card) =>
          card.id === activeCard.id
            ? { ...card, next_review_at: nextReview.toISOString(), interval_days: days, review_count: (card.review_count ?? 0) + 1 }
            : card,
        ),
      )
      setAnswerRevealed(false)
      if (cardIndex + 1 < deck.length) {
        setCardIndex((current) => current + 1)
      } else {
        setStudyOpen(false)
        setDeckMessage('Wiederholung abgeschlossen — gut gemacht!')
      }
    } catch (reason) {
      onError(`Wiederholung konnte nicht gespeichert werden: ${getErrorMessage(reason)}`)
    } finally {
      setReviewing(false)
    }
  }

  function startStudy() {
    if (!deck.length) return
    setAnswerRevealed(false)
    setCardIndex(0)
    setStudyOpen(true)
  }

  const resultEntries = result ? [result, ...result.relatedWords] : []
  const resultAlreadySaved = result !== null &&
    savedWords.has(result.word.toLocaleLowerCase('de-DE'))
  const resultExamples: WordExample[] = result?.examples?.length
    ? result.examples
    : result?.exampleGerman
      ? [{ german: result.exampleGerman, english: result.exampleEnglish }]
      : []
  const activeWordExample = resultExamples[exampleIndex]

  return (
    <div className="vocabulary-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">Dein Wortschatz</div>
          <h1>Wörter, die bleiben.</h1>
          <p>Schlag ein Wort nach, entdecke seine Wortfamilie und übe mit visuellen Karteikarten.</p>
        </div>
      </div>

      <section className="vocab-search-panel">
        <form className="vocab-search-form" onSubmit={submitLookup}>
          <label htmlFor="word-lookup" className="eyebrow">Schnell nachschlagen</label>
          <label className="lookup-direction">
            Suchrichtung
            <select
              value={lookupDirection}
              onChange={(event) => {
                const direction = event.target.value as LookupDirection
                setLookupDirection(direction)
                if (query.trim()) void runLookup(query, direction)
              }}
            >
              <option value="de-en">Deutsch → Englisch</option>
              <option value="en-de">English → Deutsch</option>
            </select>
          </label>
          <div className="vocab-search-input-row">
            <input
              id="word-lookup"
              type="search"
              value={query}
              onChange={(event) => changeQuery(event.target.value)}
              placeholder={lookupDirection === 'de-en' ? 'Deutsches Wort, z. B. aufstehen' : 'English word, e.g. appointment'}
              autoComplete="off"
            />
            <button type="submit" className="button-primary" disabled={lookupLoading || !query.trim()}>
              {lookupLoading ? <LoaderCircle size={15} className="word-spin" /> : <Sparkles size={15} />}
              Nachschlagen
            </button>
          </div>
          <div className="vocab-search-hint"><CircleHelp size={13} /> Die Suche ist nicht ans Zielniveau gebunden. Falls das Wörterbuch kein Beispiel liefert, fragt die App den vorhandenen AI-Tutor.</div>
        </form>
      </section>

      {lookupError && <div className="notice" role="alert">{lookupError}</div>}
      {deckMessage && <div className="notice success-notice" role="status">{deckMessage}</div>}

      {result && (
        <section className="lookup-result">
          <div className="lookup-result-heading">
            <div><div className="eyebrow">Wörterbucheintrag</div><h2>Dein Fund</h2></div>
            <button type="button" className="icon-button" onClick={() => { requestId.current += 1; setResult(null) }} aria-label="Ergebnis schließen"><X size={17} /></button>
          </div>
          <div className="lookup-card">
            <section className="lookup-visual-section">
              <span className="lookup-section-label">Visual</span>
              <WordVisual entry={result} className="lookup-visual" />
            </section>
            <div className="lookup-word-copy">
              <section className="lookup-word-section lookup-header-section">
                <span className="lookup-section-label">Header & Audio</span>
                <div className="lookup-word-heading">
                  {result.article && <span className="article-label">{result.article}</span>}
                  <h3><GermanText text={result.word} client={client} userId={userId} targetLevel={targetLevel} entries={resultEntries} onSave={(entry) => saveEntriesToDeck([entry])} onError={onError} /></h3>
                  <SpeakButton text={result.word} audioUrl={result.audioUrl} />
                </div>
                <div className="dictionary-links">
                  <a
                    href={`https://www.verbformen.com/?w=${encodeURIComponent(result.word)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Netzverb / Verbformen <ExternalLink size={12} />
                  </a>
                  <a
                    href={`https://www.dwds.de/wb/${encodeURIComponent(result.word)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    DWDS Wörterbuch <ExternalLink size={12} />
                  </a>
                </div>
              </section>
              <section className="lookup-word-section lookup-meaning-section">
                <span className="lookup-section-label">Meaning & Grammar</span>
                {result.partOfSpeech && <span className="pos-badge">{result.partOfSpeech}</span>}
                <p className="lookup-meaning">{result.meaning ?? 'Noch keine Übersetzung verfügbar.'}</p>
                {result.plural && <div className="plural-line">Plural: <strong>{result.plural}</strong></div>}
                {result.conjugations && Object.keys(result.conjugations).length > 0 && (
                  <div className="lookup-conjugations">
                    {Object.entries(result.conjugations).map(([tense, form]) => (
                      <span key={tense}><strong>{tense}</strong> {form}</span>
                    ))}
                  </div>
                )}
              </section>
              <section className="lookup-word-section lookup-examples-section">
                <div className="lookup-section-heading">
                  <span className="lookup-section-label">Examples</span>
                  {activeWordExample && <span className="example-count">Beispiel {exampleIndex + 1} von {resultExamples.length}</span>}
                </div>
                {activeWordExample ? (
                  <div className="lookup-example">
                    <div className="example-label">
                      {activeWordExample.source === 'ai' ? 'KI-Beispiel' : `Beispiel zu ${result.word}`}
                      <SpeakButton text={activeWordExample.german} />
                    </div>
                    <p><GermanText text={activeWordExample.german} client={client} userId={userId} targetLevel={targetLevel} entries={resultEntries} onSave={(entry) => saveEntriesToDeck([entry])} onError={onError} /></p>
                    {activeWordExample.english && <span>{activeWordExample.english}</span>}
                  </div>
                ) : <p className="vocab-search-hint">Für dieses Wort sind noch keine Beispielsätze verfügbar.</p>}
                <button
                  type="button"
                  className="button-secondary more-examples-button"
                  disabled={requestingExample || !result}
                  onClick={() => {
                    if (exampleIndex + 1 < resultExamples.length) setExampleIndex((index) => index + 1)
                    else void requestAnotherExample()
                  }}
                >
                  {requestingExample ? <LoaderCircle size={14} className="word-spin" /> : <ArrowRight size={14} />}
                  {requestingExample ? 'Beispiel wird geladen …' : exampleIndex + 1 < resultExamples.length ? 'Nächstes Beispiel' : 'Weiteres Beispiel anfragen'}
                </button>
                {exampleMessage && <p className="vocab-search-hint" role="status">{exampleMessage}</p>}
              </section>
              <section className="lookup-word-section lookup-family-section">
                <span className="lookup-section-label">Wortfamilie</span>
              {result.relatedWords.length > 0 && (
                <div className="word-family">
                  <div className="word-family-chips">
                    {result.relatedWords.map((related) => (
                      <button
                        type="button"
                        key={related.word}
                        className="word-family-chip"
                        onClick={() => {
                          setQuery(related.word)
                          void runLookup(related.word)
                        }}
                      >
                        {related.word}<ArrowRight size={12} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              </section>
              <button type="button" className="button-primary save-all-button" onClick={() => void saveResult()} disabled={savingDeck || resultAlreadySaved}>
                {savingDeck ? <LoaderCircle size={15} className="word-spin" /> : resultAlreadySaved ? <Check size={15} /> : <Plus size={15} />}
                {savingDeck ? 'Wird gespeichert …' : resultAlreadySaved ? 'Im Deck ✓' : 'Zum Deck hinzufügen'}
              </button>
            </div>
          </div>
        </section>
      )}

      <section className="suggested-words-panel">
        <div className="deck-section-heading">
          <div><div className="eyebrow">Für dein Niveau · {targetLevel}</div><h2>Wortvorschläge für dein Niveau</h2></div>
          <button type="button" className="button-secondary" onClick={rotateSuggestions} disabled={wordsAvailable.length <= 5}>
            <RotateCcw size={14} /> 5 neue Wörter vorschlagen
          </button>
        </div>
        {visibleSuggestions.length > 0 ? (
          <div className="suggested-word-list">
            {visibleSuggestions.map((word) => (
              <button
                type="button"
                className="suggested-word-chip"
                key={word}
                onClick={() => {
                  setQuery(word)
                  void runLookup(word)
                }}
              >
                {word}<ArrowRight size={12} />
              </button>
            ))}
          </div>
        ) : (
          <p className="suggested-words-empty">Alle kuratierten Wörter für dieses Niveau sind bereits in deinem Deck.</p>
        )}
      </section>

      <section className="deck-section">
        <div className="deck-section-heading">
          <div><div className="eyebrow">Deine Sammlung</div><h2>Mein Deck <span>{deckCount ?? deck.length}</span></h2></div>
          <button type="button" className="button-secondary" onClick={startStudy} disabled={!deck.length || deckLoading}>
            <Play size={14} /> Karteikarten üben
          </button>
        </div>
        {deckLoading ? (
          <div className="deck-empty"><LoaderCircle size={19} className="word-spin" /> Deck wird geladen …</div>
        ) : deck.length === 0 ? (
          <div className="deck-empty"><BookOpen size={21} /><strong>Dein Deck ist noch leer.</strong><span>Schlage ein Wort nach und speichere es, um deine erste Karteikarte anzulegen.</span></div>
        ) : (
          <div className="deck-grid">
            {deck.map((card) => {
              const entry = deckRecordToEntry(card)
              return (
                <article className="deck-word-card" key={card.id}>
                  <WordVisual entry={entry} className="deck-word-visual" />
                  <div className="deck-word-content">
                    <div className="deck-word-title">
                      {card.article && <span className="article-label">{card.article}</span>}
                      <strong><GermanText text={card.word} client={client} userId={userId} targetLevel={targetLevel} entries={[entry]} onSave={(item) => saveEntriesToDeck([item])} onError={onError} /></strong>
                      <SpeakButton text={card.word} audioUrl={card.audio_url ?? undefined} />
                    </div>
                    <p>{card.meaning || 'Übersetzung nicht verfügbar'}</p>
                    {card.plural && <span className="deck-plural">Plural: {card.plural}</span>}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {studyOpen && activeCard && activeEntry && (
        <div className="flashcard-backdrop" role="presentation">
          <section className="flashcard-study" role="dialog" aria-modal="true" aria-labelledby="flashcard-title">
            <header className="flashcard-header">
              <span className="eyebrow">Visuelle Karteikarten</span>
              <span className="flashcard-progress">{cardIndex + 1} / {deck.length}</span>
              <button type="button" className="icon-button" onClick={() => setStudyOpen(false)} aria-label="Übung schließen"><X size={17} /></button>
            </header>
            <WordVisual entry={activeEntry} className="flashcard-visual" />
            <div className="flashcard-word-row">
              {activeEntry.article && <span className="article-label">{activeEntry.article}</span>}
              <h2 id="flashcard-title"><GermanText text={activeEntry.word} client={client} userId={userId} targetLevel={targetLevel} entries={[activeEntry]} onSave={(entry) => saveEntriesToDeck([entry])} onError={onError} /></h2>
              <SpeakButton text={activeEntry.word} audioUrl={activeEntry.audioUrl} />
            </div>
            <p className={`flashcard-meaning ${answerRevealed ? 'revealed' : ''}`}>
              {answerRevealed ? activeEntry.meaning ?? 'Keine Übersetzung gespeichert.' : 'Höre zuerst zu und präge dir das Bild ein …'}
            </p>
            {answerRevealed && activeEntry.exampleGerman && (
              <div className="flashcard-example">
                <GermanText text={activeEntry.exampleGerman} client={client} userId={userId} targetLevel={targetLevel} entries={[activeEntry]} onError={onError} />
                {activeEntry.exampleEnglish && <small>{activeEntry.exampleEnglish}</small>}
              </div>
            )}
            {answerRevealed ? (
              <div className="flashcard-ratings">
                <button type="button" className="rating-button again" onClick={() => void rateCard('again')} disabled={reviewing}><RotateCcw size={15} /> Again</button>
                <button type="button" className="rating-button good" onClick={() => void rateCard('good')} disabled={reviewing}><Check size={15} /> Good</button>
                <button type="button" className="rating-button easy" onClick={() => void rateCard('easy')} disabled={reviewing}><Sparkles size={15} /> Easy</button>
              </div>
            ) : (
              <div className="flashcard-audio-state"><Volume2 size={15} /> Bild und deutsche Aussprache kommen zuerst</div>
            )}
            {reviewing && <div className="flashcard-saving"><LoaderCircle size={14} className="word-spin" /> Wird gespeichert …</div>}
            <button type="button" className="flashcard-close-link" onClick={() => setStudyOpen(false)}>Später weitermachen</button>
          </section>
        </div>
      )}
    </div>
  )
}
