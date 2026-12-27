import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, BookOpen, Check, LoaderCircle, Volume2, X } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getErrorMessage } from '../lib/error-message'
import { lookupWord, type WordEntry } from '../lib/word-data'
import { speakGerman } from '../lib/speech'
import {
  getBuiltinTranslation,
  getStoredTranslation,
  loadVocabCacheEntry,
  storeTranslation,
} from '../lib/vocabulary-cache'

type WordTokenProps = {
  word: string
  client: SupabaseClient
  userId: string
  targetLevel: string
  entries?: WordEntry[]
  onSave?: (entry: WordEntry) => Promise<void | boolean>
  onError: (message: string) => void
  status?: 'correct' | 'incorrect' | 'missing'
}

export function WordVisual({ entry, className = '' }: { entry: WordEntry; className?: string }) {
  const [failedVideoUrl, setFailedVideoUrl] = useState<string>()
  const [failedImageUrl, setFailedImageUrl] = useState<string>()
  if (entry.videoUrl && failedVideoUrl !== entry.videoUrl) {
    return (
      <video
        className={`word-visual ${className}`}
        src={entry.videoUrl}
        poster={entry.imageUrl}
        autoPlay
        loop
        muted
        playsInline
        aria-label={`Visuelles Beispiel für ${entry.word}`}
        onError={() => setFailedVideoUrl(entry.videoUrl)}
      />
    )
  }
  if (entry.imageUrl && failedImageUrl !== entry.imageUrl) {
    return (
      <img
        className={`word-visual ${className}`}
        src={entry.imageUrl}
        alt={`Illustration für ${entry.word}`}
        onError={() => setFailedImageUrl(entry.imageUrl)}
      />
    )
  }
  if (entry.svgMarkup) {
    return (
      <img
        className={`word-visual ${className}`}
        src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(entry.svgMarkup)}`}
        alt={`Illustration für ${entry.word}`}
      />
    )
  }
  return (
    <div className={`word-visual word-visual-placeholder ${className}`} aria-hidden="true">
      {entry.article ? <span>{entry.article}</span> : <BookOpen size={25} />}
      <strong>{entry.word}</strong>
    </div>
  )
}

export function SpeakButton({
  text,
  audioUrl,
  label = 'Deutsche Aussprache abspielen',
}: {
  text: string
  audioUrl?: string
  label?: string
}) {
  const [playing, setPlaying] = useState(false)

  function play() {
    if (audioUrl) {
      const audio = new Audio(audioUrl)
      let fallbackStarted = false
      const useSpeechFallback = () => {
        if (fallbackStarted) return
        fallbackStarted = true
        setPlaying(false)
        speakGerman(text)
      }
      audio.onended = () => setPlaying(false)
      audio.onerror = useSpeechFallback
      setPlaying(true)
      void audio.play().then(
        () => undefined,
        useSpeechFallback,
      )
      return
    }
    if (typeof window.speechSynthesis === 'undefined') return
    setPlaying(true)
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'de-DE'
    utterance.rate = 0.9
    utterance.onend = () => setPlaying(false)
    utterance.onerror = () => setPlaying(false)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  }

  return (
    <button type="button" className="word-audio-button" onClick={play} aria-label={label} title={label}>
      <Volume2 size={15} className={playing ? 'audio-playing' : ''} />
    </button>
  )
}

export function GermanText({
  text,
  client,
  userId,
  targetLevel,
  entries = [],
  onSave,
  onError,
  statuses,
}: Omit<WordTokenProps, 'word'> & {
  text: string
  statuses?: Array<'correct' | 'incorrect' | 'missing'>
}) {
  const parts: ReactNode[] = []
  const matcher = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu
  let cursor = 0
  let match: RegExpExecArray | null
  let tokenIndex = 0

  while ((match = matcher.exec(text)) !== null) {
    if (match.index > cursor) parts.push(text.slice(cursor, match.index))
    const word = match[0]
    const entry = entries.find(
      (candidate) => candidate.word.toLocaleLowerCase('de-DE') === word.toLocaleLowerCase('de-DE'),
    )
    parts.push(
      <WordToken
        key={`${word}-${tokenIndex}`}
        word={word}
        client={client}
        userId={userId}
        targetLevel={targetLevel}
        entries={entries}
        onSave={onSave}
        onError={onError}
        status={statuses?.[tokenIndex]}
        {...(entry ? { knownEntry: entry } : {})}
      />,
    )
    cursor = match.index + word.length
    tokenIndex += 1
  }
  if (cursor < text.length) parts.push(text.slice(cursor))

  return <span className="german-sentence">{parts}</span>
}

export function WordToken({
  word,
  client,
  userId,
  targetLevel,
  entries = [],
  onSave,
  onError,
  knownEntry,
  status,
}: WordTokenProps & { knownEntry?: WordEntry }) {
  const [tooltipOpen, setTooltipOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [entry, setEntry] = useState<WordEntry | undefined>(knownEntry)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedWordStatus, setSavedWordStatus] = useState<{ word: string; saved: boolean } | null>(null)
  const [savedMessage, setSavedMessage] = useState('')
  const [shortTranslation, setShortTranslation] = useState(knownEntry?.meaning ?? '')
  const [translationResolved, setTranslationResolved] = useState(Boolean(knownEntry?.meaning))
  const tooltipId = useId()
  const hoverTimer = useRef<number | null>(null)
  const closeTimer = useRef<number | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const tooltipRef = useRef<HTMLSpanElement>(null)
  const [tooltipPosition, setTooltipPosition] = useState({ left: 8, top: 8 })
  const lastTouchAt = useRef(0)
  const deckCheckWord = entry?.word ?? word
  const alreadySaved = savedWordStatus?.word === deckCheckWord && savedWordStatus.saved

  useEffect(() => {
    if (!drawerOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  useLayoutEffect(() => {
    if (!tooltipOpen) return
    const trigger = triggerRef.current
    const tooltip = tooltipRef.current
    if (!trigger || !tooltip) return

    const updatePosition = () => {
      const anchor = trigger.getBoundingClientRect()
      const tooltipBox = tooltip.getBoundingClientRect()
      const viewport = window.visualViewport
      const viewportLeft = viewport?.offsetLeft ?? 0
      const viewportTop = viewport?.offsetTop ?? 0
      const viewportWidth = viewport?.width ?? window.innerWidth
      const viewportHeight = viewport?.height ?? window.innerHeight
      const gap = 8
      const margin = 8
      const centeredLeft = anchor.left + (anchor.width - tooltipBox.width) / 2
      const centeredTop = anchor.top + (anchor.height - tooltipBox.height) / 2
      const candidates = [
        { left: centeredLeft, top: anchor.top - tooltipBox.height - gap },
        { left: centeredLeft, top: anchor.bottom + gap },
        { left: anchor.left - tooltipBox.width - gap, top: centeredTop },
        { left: anchor.right + gap, top: centeredTop },
      ].map(({ left, top }) => ({
        left: Math.min(Math.max(viewportLeft + margin, left), viewportLeft + viewportWidth - tooltipBox.width - margin),
        top: Math.min(Math.max(viewportTop + margin, top), viewportTop + viewportHeight - tooltipBox.height - margin),
      }))
      const obstacles = Array.from(document.querySelectorAll<HTMLElement>(
        '.listening-subtitle-panel, .listening-scene-step, .telc-gap-row select',
      )).filter((element) => element.getClientRects().length > 0)
      const ranked = candidates.map((candidate, index) => {
        let collisions = 0
        let overlapArea = 0
        for (const obstacle of obstacles) {
          const rect = obstacle.getBoundingClientRect()
          const width = Math.max(0, Math.min(candidate.left + tooltipBox.width, rect.right) - Math.max(candidate.left, rect.left))
          const height = Math.max(0, Math.min(candidate.top + tooltipBox.height, rect.bottom) - Math.max(candidate.top, rect.top))
          const area = width * height
          if (area > 0) collisions += 1
          overlapArea += area
        }
        return { ...candidate, collisions, overlapArea, index }
      })
      ranked.sort((first, second) =>
        first.collisions - second.collisions ||
        first.overlapArea - second.overlapArea ||
        first.index - second.index,
      )
      const position = ranked[0]
      if (!position || position.collisions > 0) {
        setTooltipOpen(false)
        return
      }
      setTooltipPosition({ left: position.left, top: position.top })
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    window.visualViewport?.addEventListener('resize', updatePosition)
    window.visualViewport?.addEventListener('scroll', updatePosition)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      window.visualViewport?.removeEventListener('resize', updatePosition)
      window.visualViewport?.removeEventListener('scroll', updatePosition)
    }
  }, [loading, shortTranslation, tooltipOpen])

  useEffect(() => {
    if (!drawerOpen) return
    let active = true
    void client
      .from('user_deck')
      .select('id')
      .eq('user_id', userId)
      .eq('word', deckCheckWord)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          onError(`Deck-Status konnte nicht geladen werden: ${error.message}`)
          return
        }
        setSavedWordStatus({ word: deckCheckWord, saved: Boolean(data) })
      }, (reason: unknown) => {
        if (active) onError(`Deck-Status konnte nicht geladen werden: ${getErrorMessage(reason)}`)
      })
    return () => {
      active = false
    }
  }, [client, deckCheckWord, drawerOpen, onError, userId])

  async function lookupCachedEntry(): Promise<WordEntry | null> {
    try {
      return await loadVocabCacheEntry(client, word, targetLevel)
    } catch (reason) {
      onError(`Wörterbuch-Cache konnte nicht geladen werden: ${getErrorMessage(reason)}`)
      return null
    }
  }

  async function resolveTranslation() {
    const known =
      knownEntry ??
      entries.find((candidate) => candidate.word.toLocaleLowerCase('de-DE') === word.toLocaleLowerCase('de-DE'))
    if (known?.meaning) {
      setEntry(known)
      setShortTranslation(known.meaning)
      setTranslationResolved(true)
      return known
    }
    const stored = getStoredTranslation(word)
    if (stored) {
      setShortTranslation(stored)
      setTranslationResolved(true)
      return undefined
    }
    const cached = await lookupCachedEntry()
    if (cached?.meaning) {
      setEntry(cached)
      setShortTranslation(cached.meaning)
      setTranslationResolved(true)
      storeTranslation(word, cached.meaning)
      return cached
    }
    const builtin = getBuiltinTranslation(word)
    if (builtin) {
      setShortTranslation(builtin)
      setTranslationResolved(true)
      storeTranslation(word, builtin)
      return undefined
    }

    setLoading(true)
    try {
      const found = await lookupWord(client, word, targetLevel)
      setEntry(found)
      setShortTranslation(found.meaning ?? '')
      setTranslationResolved(true)
      if (found.meaning) storeTranslation(word, found.meaning)
      return found
    } catch (reason) {
      setTranslationResolved(true)
      onError(`„${word}“ konnte nicht nachgeschlagen werden: ${getErrorMessage(reason)}`)
      return undefined
    } finally {
      setLoading(false)
    }
  }

  async function resolveDetails() {
    const known =
      knownEntry ??
      entries.find((candidate) => candidate.word.toLocaleLowerCase('de-DE') === word.toLocaleLowerCase('de-DE'))
    if (known) {
      setEntry(known)
      if (known.meaning) setShortTranslation(known.meaning)
      const hasDetails = Boolean(
        known.article || known.partOfSpeech || known.exampleGerman || known.conjugations || known.videoUrl ||
        known.svgMarkup || known.relatedWords.length,
      )
      if (hasDetails) return known
    }
    if (entry) {
      const hasDetails = Boolean(
        entry.article || entry.partOfSpeech || entry.exampleGerman || entry.conjugations || entry.videoUrl ||
        entry.svgMarkup || entry.relatedWords.length,
      )
      if (hasDetails) return entry
    }

    setLoading(true)
    try {
      const cached = await lookupCachedEntry()
      if (cached) {
        setEntry(cached)
        if (cached.meaning) {
          setShortTranslation(cached.meaning)
          storeTranslation(word, cached.meaning)
        }
        if (
          cached.article || cached.partOfSpeech || cached.exampleGerman || cached.conjugations ||
          cached.videoUrl || cached.svgMarkup || cached.relatedWords.length
        ) return cached
      }
      const found = await lookupWord(client, word, targetLevel)
      setEntry(found)
      setShortTranslation(found.meaning ?? '')
      if (found.meaning) storeTranslation(word, found.meaning)
      return found
    } catch (reason) {
      onError(`„${word}“ konnte nicht nachgeschlagen werden: ${getErrorMessage(reason)}`)
      return undefined
    } finally {
      setLoading(false)
    }
  }

  function recordTouch() {
    const now = Date.now()
    if (now - lastTouchAt.current < 1000) return
    lastTouchAt.current = now
    window.dispatchEvent(new CustomEvent('word-token:touched', { detail: { userId, word } }))
    void client.from('touched_items').insert({ user_id: userId, word }).then(({ error }) => {
      if (error) onError(`Wortaufruf konnte nicht gespeichert werden: ${error.message}`)
    }, (reason: unknown) => {
      onError(`Wortaufruf konnte nicht gespeichert werden: ${getErrorMessage(reason)}`)
    })
    void client.from('touched_items').update({ pass_count: 0 }).eq('user_id', userId).eq('word', word).then(({ error }) => {
      if (error) onError(`Wiederholungsserie konnte nicht zurückgesetzt werden: ${error.message}`)
    }, (reason: unknown) => {
      onError(`Wiederholungsserie konnte nicht zurückgesetzt werden: ${getErrorMessage(reason)}`)
    })
  }

  async function openTooltip() {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
    if (tooltipOpen) return
    setTooltipOpen(true)
    recordTouch()
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current)
    hoverTimer.current = window.setTimeout(() => {
      hoverTimer.current = null
      void resolveTranslation()
    }, 300)
  }

  function scheduleTooltipClose() {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null
      setTooltipOpen(false)
      if (hoverTimer.current !== null) {
        window.clearTimeout(hoverTimer.current)
        hoverTimer.current = null
      }
    }, 180)
  }

  async function openDrawer() {
    if (hoverTimer.current !== null) {
      window.clearTimeout(hoverTimer.current)
      hoverTimer.current = null
    }
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
    setTooltipOpen(false)
    setDrawerOpen(true)
    recordTouch()
    await resolveDetails()
  }

  async function saveWord() {
    if (!entry) return
    setSaving(true)
    setSavedMessage('')
    try {
      let added = true
      if (onSave) {
        added = (await onSave(entry)) !== false
      } else {
        const { data: existing, error: existingError } = await client
          .from('user_deck')
          .select('id')
          .eq('user_id', userId)
          .eq('word', entry.word)
          .maybeSingle()
        if (existingError) throw existingError
        if (!existing) {
          const { error } = await client.from('user_deck').insert({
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
          })
          if (error) throw error
        } else added = false
      }
      setSavedWordStatus({ word: entry.word, saved: true })
      setSavedMessage(added ? 'Zum Deck hinzugefügt.' : 'Dieses Wort ist bereits in deinem Deck.')
    } catch (reason) {
      onError(`Wort konnte nicht zum Deck hinzugefügt werden: ${getErrorMessage(reason)}`)
    } finally {
      setSaving(false)
    }
  }

  async function openRelatedWord(relatedWord: string) {
    setLoading(true)
    try {
      const found = await lookupWord(client, relatedWord, targetLevel)
      setEntry(found)
      if (found.meaning) {
        setShortTranslation(found.meaning)
        storeTranslation(relatedWord, found.meaning)
      }
    } catch (reason) {
      onError(`„${relatedWord}“ konnte nicht nachgeschlagen werden: ${getErrorMessage(reason)}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => () => {
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current)
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
  }, [])

  const detailExamples = entry?.examples?.length
    ? entry.examples
    : entry?.exampleGerman
      ? [{ german: entry.exampleGerman, english: entry.exampleEnglish }]
      : []

  return (
    <>
      <span
        className="word-token"
        onMouseEnter={() => void openTooltip()}
        onMouseLeave={scheduleTooltipClose}
        onFocus={() => void openTooltip()}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setTooltipOpen(false)
            if (hoverTimer.current !== null) {
              window.clearTimeout(hoverTimer.current)
              hoverTimer.current = null
            }
            if (closeTimer.current !== null) {
              window.clearTimeout(closeTimer.current)
              closeTimer.current = null
            }
          }
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          className={`word-token-trigger ${status ? `token-${status}` : ''}`}
          aria-label={`Wortdetails öffnen: ${word}`}
          aria-haspopup="dialog"
          aria-describedby={tooltipOpen ? tooltipId : undefined}
          onClick={() => void openDrawer()}
        >
          {word}
        </button>
      </span>

      {tooltipOpen && createPortal(
        <span
          ref={tooltipRef}
          className="word-tooltip"
          role="tooltip"
          id={tooltipId}
          style={{ left: tooltipPosition.left, top: tooltipPosition.top }}
          onMouseEnter={() => {
            if (closeTimer.current !== null) {
              window.clearTimeout(closeTimer.current)
              closeTimer.current = null
            }
          }}
          onMouseLeave={scheduleTooltipClose}
        >
          {loading ? (
            <LoaderCircle size={14} className="word-spin" />
          ) : (
            <span className="tooltip-meaning">{word} — {shortTranslation || (translationResolved ? 'Keine Übersetzung verfügbar' : 'Übersetzung wird gesucht …')}</span>
          )}
        </span>,
        document.body,
      )}

      {drawerOpen && (
        <div className="word-drawer-backdrop" onMouseDown={() => setDrawerOpen(false)}>
          <aside
            className="word-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`Wortinformationen: ${entry?.word ?? word}`}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header className="word-drawer-header">
              <div><span className="eyebrow">Wortdetails</span><h2>{entry?.word ?? word}</h2></div>
              <button type="button" className="icon-button" onClick={() => setDrawerOpen(false)} aria-label="Schließen"><X size={17} /></button>
            </header>
            {loading && !entry ? (
              <div className="word-drawer-loading"><LoaderCircle size={20} className="word-spin" /> Wörterbuch wird geladen …</div>
            ) : entry ? (
              <>
                <WordVisual entry={entry} className="drawer-word-visual" />
                <div className="drawer-meaning">
                  <div className="tooltip-meta">
                    {entry.partOfSpeech && <span className={`pos-badge ${entry.partOfSpeech.toLowerCase().includes('verb') ? 'verb-pos' : ''}`}>{entry.partOfSpeech}</span>}
                    {entry.isSeparable && <span className="word-flag">trennbar</span>}
                    {entry.isIrregular && <span className="word-flag">unregelmäßig</span>}
                    {entry.cefrLevel && <span className="word-flag">{entry.cefrLevel}</span>}
                  </div>
                  <p>{entry.meaning ?? 'Keine Übersetzung verfügbar.'}</p>
                  <SpeakButton text={entry.word} audioUrl={entry.audioUrl} />
                </div>
                {(entry.article || entry.plural) && (
                  <div className="word-detail-row">
                    <strong>Nomen</strong>
                    <span>{[entry.article, entry.plural && `Plural: ${entry.plural}`].filter(Boolean).join(' · ')}</span>
                  </div>
                )}
                {entry.conjugations && Object.keys(entry.conjugations).length > 0 && (
                  <div className="word-detail-block">
                    <strong>Konjugation · Präsens, Präteritum & Perfekt</strong>
                    <div className="conjugation-grid">
                      {Object.entries(entry.conjugations).map(([person, form]) => (
                        <span key={person}><small>{person}</small>{form}</span>
                      ))}
                    </div>
                  </div>
                )}
                {detailExamples.length > 0 && (
                  <div className="word-detail-block">
                    <strong>Beispielsätze</strong>
                    {detailExamples.map((example, index) => (
                      <div className="drawer-example-item" key={`${index}-${example.german}`}>
                        <SpeakButton text={example.german} label="Beispielsatz anhören" />
                        <p className="drawer-example">
                          <GermanText
                            text={example.german}
                            client={client}
                            userId={userId}
                            targetLevel={targetLevel}
                            entries={[entry, ...entry.relatedWords]}
                            onSave={onSave}
                            onError={onError}
                          />
                        </p>
                        {example.english && <p className="drawer-translation">{example.english}</p>}
                      </div>
                    ))}
                  </div>
                )}
                {entry.relatedWords.length > 0 && (
                  <div className="word-detail-block">
                    <strong>Verwandte Wörter</strong>
                    <div className="word-family-chips">
                      {entry.relatedWords.map((related) => (
                        <button
                          type="button"
                          className="word-family-chip"
                          key={related.word}
                          onClick={() => void openRelatedWord(related.word)}
                        >
                          {related.word}<ArrowRight size={12} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button type="button" className="button-primary drawer-save-button" onClick={() => void saveWord()} disabled={saving || alreadySaved}>
                  {saving ? <LoaderCircle size={15} className="word-spin" /> : alreadySaved ? <Check size={15} /> : <BookOpen size={15} />}
                  {saving ? 'Speichern …' : alreadySaved ? 'Im Deck ✓' : 'Add to Mein Deck'}
                </button>
                {savedMessage && <div className="notice success-notice" role="status">{savedMessage}</div>}
              </>
            ) : (
              <div className="notice">Für dieses Wort sind noch keine Details verfügbar.</div>
            )}
          </aside>
        </div>
      )}
    </>
  )
}
