import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Headphones, Pause, Play, RotateCcw, Volume2 } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { GermanText } from '../../components/WordToken'
import { loadStudyDeck, recordStudyActivity, toWordEntry, type StudyActivity, type StudyCard } from '../../lib/study'
import {
  builtInDialogues,
  builtInListening,
  builtInPodcasts,
  builtInVisualStories,
  getLearningLevel,
  type BuiltInVisualStory,
} from '../../lib/builtin-learning'

type ListeningTab = 'dictation' | 'dialogues' | 'podcasts' | 'scenes'

type ListeningPageProps = {
  client: SupabaseClient
  userId: string
  targetLevel: string
  onError: (message: string) => void
  onActivity: (activity: StudyActivity) => void
}

function spokenWords(text: string): string[] {
  return text.toLocaleLowerCase('de-DE').match(/[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu) ?? []
}

function createGeneratedScene(
  template: BuiltInVisualStory,
  level: string,
  sequence: number,
): BuiltInVisualStory {
  const names = ['Mia', 'Ali', 'Lea', 'Jonas', 'Sara', 'Amir', 'Nora']
  const weekdays = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
  const name = names[(sequence - 1) % names.length]
  const weekday = weekdays[(sequence - 1) % weekdays.length]
  const additions = [
    [`${name} kommt am ${weekday} zu dieser Szene dazu.`, `${name} joins this scene on ${weekday}.`],
    [`${name} achtet darauf, dass alle gut vorbereitet sind.`, `${name} makes sure that everyone is well prepared.`],
    [`Am Ende erzählt ${name} einer Freundin von dem Erlebnis.`, `At the end, ${name} tells a friend about the experience.`],
  ]
  const palette = ['#dcebe6', '#e7e8d5', '#e5e6f0', '#e4e9e5']
  return {
    ...template,
    id: `${template.id}-generated-${sequence}`,
    title: `Neue Szene ${sequence} · ${level}: ${template.title}`,
    visual: {
      ...template.visual,
      sky: palette[(sequence - 1) % palette.length],
      accent: palette[sequence % palette.length],
    },
    steps: template.steps.map((step, index) => ({
      ...step,
      text: `${step.text} ${additions[index][0]}`,
      translation: `${step.translation} ${additions[index][1]}`,
    })),
  }
}

function SceneIllustration({ story }: { story: BuiltInVisualStory }) {
  const { place, sky, ground, accent } = story.visual
  const hasTrees = place === 'park' || place === 'garden'
  const hasBuilding = place === 'cafe' || place === 'home' || place === 'office' || place === 'city'
  const hasPlatform = place === 'station' || place === 'city'

  return (
    <figure className="listening-scene-visual">
      <svg viewBox="0 0 640 360" role="img" aria-label={`Illustration: ${story.title}`}>
        <rect width="640" height="360" rx="14" fill={sky} />
        <circle cx="518" cy="68" r="32" fill="#e6ba69" />
        <path d="M0 245 Q160 208 320 242 T640 235 V360 H0Z" fill={ground} />
        {hasBuilding && (
          <>
            <path d="M88 235V135h152v100M72 135l92-70 92 70" fill="#f3eee3" stroke="#71827c" strokeWidth="7" strokeLinejoin="round" />
            <rect x="112" y="158" width="36" height="38" rx="3" fill={accent} />
            <rect x="176" y="158" width="36" height="38" rx="3" fill={accent} />
            <rect x="145" y="198" width="38" height="37" rx="3" fill="#71827c" />
          </>
        )}
        {hasTrees && (
          <>
            <path d="M82 251V171m-19 28 19-30 20 30m-20 1-17 26m17-26 20 26" stroke="#665949" strokeWidth="8" strokeLinecap="round" />
            <circle cx="82" cy="163" r="32" fill={accent} />
            <path d="M556 251v-63m-16 21 16-25 16 25m-16 1-14 21m14-21 15 21" stroke="#665949" strokeWidth="7" strokeLinecap="round" />
            <circle cx="556" cy="181" r="25" fill="#8caf7c" />
          </>
        )}
        {place === 'market' && (
          <>
            <path d="M105 228h188v-77H105z" fill="#f2eee3" stroke="#796b5e" strokeWidth="5" />
            <path d="M92 153h214l-19-40H112z" fill={accent} stroke="#796b5e" strokeWidth="5" strokeLinejoin="round" />
            <path d="M145 116v37m56-37v37m57-37v37" stroke="#f8f2e7" strokeWidth="8" />
            <circle cx="151" cy="184" r="12" fill="#d87955" />
            <circle cx="190" cy="183" r="12" fill="#d9b84e" />
            <circle cx="229" cy="184" r="12" fill="#769765" />
          </>
        )}
        {hasPlatform && <path d="M0 281h640M68 291h505" stroke="#e9e3d8" strokeWidth="7" strokeLinecap="round" />}
        {place === 'office' && <path d="M330 236V102h145v134m-112-99h27m29 0h27m-83 40h27m29 0h27m-83 40h27m29 0h27" fill="#e5edf0" stroke="#738791" strokeWidth="7" />}
        {place === 'cafe' && <path d="M88 139h151v23H88z" fill={accent} />}
        <circle cx="390" cy="201" r="17" fill="#d99c79" />
        <path d="M390 220v62m0-42-25 21m25-21 25 19m-25 23-19 34m19-34 22 34" stroke="#344b45" strokeWidth="8" strokeLinecap="round" />
        <path d="M320 284h150" stroke="#516c63" strokeWidth="6" strokeLinecap="round" />
      </svg>
      <figcaption>{story.title}</figcaption>
    </figure>
  )
}

export default function ListeningPage({
  client,
  userId,
  targetLevel,
  onError,
  onActivity,
}: ListeningPageProps) {
  const [deck, setDeck] = useState<StudyCard[]>([])
  const [loading, setLoading] = useState(true)
  const [speed, setSpeed] = useState<0.75 | 1>(1)
  const [playing, setPlaying] = useState(false)
  const [cardIndex, setCardIndex] = useState(0)
  const [typed, setTyped] = useState('')
  const [dictationSubmitted, setDictationSubmitted] = useState(false)
  const [dictationScore, setDictationScore] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<ListeningTab>('dictation')
  const [dialogueIndex, setDialogueIndex] = useState(0)
  const [dialogueLineIndex, setDialogueLineIndex] = useState(0)
  const [dialoguePlaying, setDialoguePlaying] = useState(false)
  const [podcastPlaying, setPodcastPlaying] = useState(false)
  const [podcastSpeed, setPodcastSpeed] = useState<0.75 | 1 | 1.25>(1)
  const [podcastSentenceIndex, setPodcastSentenceIndex] = useState(0)
  const [podcastAnswers, setPodcastAnswers] = useState<string[]>(Array(3).fill(''))
  const [podcastSubmitted, setPodcastSubmitted] = useState(false)
  const [podcastScore, setPodcastScore] = useState<number | null>(null)
  const [scenePlaying, setScenePlaying] = useState(false)
  const [sceneStepIndex, setSceneStepIndex] = useState(0)
  const [sceneIndex, setSceneIndex] = useState(0)
  const [generatedScenes, setGeneratedScenes] = useState<Array<BuiltInVisualStory & { level: string }>>([])
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true)
  const [englishHintsEnabled, setEnglishHintsEnabled] = useState(false)
  const [activeSubtitle, setActiveSubtitle] = useState<{ text: string; translation: string; level: string } | null>(null)
  const loopActive = useRef(false)
  const loopId = useRef(0)
  const speedRef = useRef(speed)
  const dialogueSequence = useRef(0)
  const podcastSequence = useRef(0)
  const sceneSequence = useRef(0)
  const activePodcastRef = useRef(false)
  const dialoguePausedRef = useRef(false)
  const podcastPausedRef = useRef(false)
  const podcastSpeedRef = useRef(podcastSpeed)
  const dialogueList = builtInDialogues[getLearningLevel(targetLevel)]
  const activeDialogue = dialogueList[dialogueIndex % dialogueList.length]
  const podcast = builtInPodcasts[getLearningLevel(targetLevel)]
  const podcastSegments = podcast.segments
  const levelScenes = builtInVisualStories[getLearningLevel(targetLevel)]
  const visualStories = [
    ...levelScenes,
    ...generatedScenes.filter((scene) => scene.level === getLearningLevel(targetLevel)),
  ]
  const visualStory = visualStories[sceneIndex % visualStories.length]
  const currentSubtitle = activeSubtitle?.level === targetLevel ? activeSubtitle : null

  function showSubtitle(line: { text: string; translation: string } | null) {
    setActiveSubtitle(line ? { ...line, level: targetLevel } : null)
  }

  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  useEffect(() => {
    podcastSpeedRef.current = podcastSpeed
  }, [podcastSpeed])

  useEffect(() => {
    let active = true
    void loadStudyDeck(client, userId).then((cards) => {
      if (active) setDeck(cards)
    }).catch((reason: unknown) => {
      if (active) setError(`Dein Wortschatz-Deck konnte nicht geladen werden: ${reason instanceof Error ? reason.message : String(reason)}`)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
      loopActive.current = false
      activePodcastRef.current = false
      dialogueSequence.current += 1
      podcastSequence.current += 1
      sceneSequence.current += 1
      if (typeof window.speechSynthesis !== 'undefined') window.speechSynthesis.cancel()
    }
  }, [client, userId])

  const cardsWithSentences = useMemo(() => {
    const saved = deck.filter((card) => card.example_sentence?.trim())
    const existing = new Set(saved.map((card) => card.word.toLocaleLowerCase('de-DE')))
    const samples = builtInListening[getLearningLevel(targetLevel)].filter(
      (card) => !existing.has(card.word.toLocaleLowerCase('de-DE')),
    )
    return [...saved, ...samples]
  }, [deck, targetLevel])
  const activeCard = cardsWithSentences[cardIndex % Math.max(cardsWithSentences.length, 1)]
  const targetSentence = activeCard?.example_sentence ?? ''
  const targetTokens = useMemo(() => spokenWords(targetSentence), [targetSentence])
  const typedTokens = useMemo(() => spokenWords(typed), [typed])
  const correctCount = targetTokens.reduce(
    (count, word, index) => count + Number(typedTokens[index] === word),
    0,
  )
  const dictationPercent = targetTokens.length ? Math.round((correctCount / targetTokens.length) * 100) : 0

  function speak(text: string, rate: number, done: () => void, lang = 'de-DE', pitch = 1) {
    if (typeof window.speechSynthesis === 'undefined') {
      done()
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = lang
    utterance.rate = rate
    utterance.pitch = pitch
    utterance.onend = done
    utterance.onerror = done
    window.speechSynthesis.speak(utterance)
  }

  function stopListeningActivity() {
    dialogueSequence.current += 1
    podcastSequence.current += 1
    sceneSequence.current += 1
    activePodcastRef.current = false
    dialoguePausedRef.current = false
    podcastPausedRef.current = false
    setDialoguePlaying(false)
    setPodcastPlaying(false)
    setScenePlaying(false)
    if (typeof window.speechSynthesis !== 'undefined') window.speechSynthesis.cancel()
  }

  function playDialogueLine(index: number, sequence: number) {
    const lines = activeDialogue.lines
    if (sequence !== dialogueSequence.current) return
    if (index >= lines.length) {
      setDialoguePlaying(false)
      showSubtitle(null)
      void recordStudyActivity(client, userId, 'Hören', 100)
        .then(onActivity)
        .catch((reason: unknown) => {
          const message = `Dialogfortschritt konnte nicht gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`
          setError(message)
          onError(message)
        })
      return
    }
    const line = lines[index]
    setDialogueLineIndex(index)
    showSubtitle(line)
    speak(line.text, 0.96, () => {
      if (sequence !== dialogueSequence.current) return
      window.setTimeout(() => playDialogueLine(index + 1, sequence), 450)
    }, 'de-DE', index % 2 === 0 ? 1.08 : 0.9)
  }

  function toggleDialoguePlayback() {
    if (typeof window.speechSynthesis === 'undefined') {
      setError('Sprachausgabe wird von diesem Browser nicht unterstützt.')
      return
    }
    if (dialoguePlaying) {
      window.speechSynthesis.pause()
      setDialoguePlaying(false)
      dialoguePausedRef.current = true
      return
    }
    if (dialoguePausedRef.current && window.speechSynthesis.paused) {
      window.speechSynthesis.resume()
      setDialoguePlaying(true)
      dialoguePausedRef.current = false
      return
    }
    stopListeningActivity()
    const sequence = ++dialogueSequence.current
    setDialogueLineIndex(0)
    setDialoguePlaying(true)
    playDialogueLine(0, sequence)
  }

  function playPodcastSegment(index: number, sequence: number) {
    if (!activePodcastRef.current || sequence !== podcastSequence.current) return
    if (index >= podcastSegments.length) {
      activePodcastRef.current = false
      setPodcastPlaying(false)
      showSubtitle(null)
      return
    }
    const segment = podcastSegments[index]
    setPodcastSentenceIndex(index)
    showSubtitle(segment)
    speak(segment.text, podcastSpeedRef.current, () => {
      if (!activePodcastRef.current || sequence !== podcastSequence.current) return
      window.setTimeout(() => playPodcastSegment(index + 1, sequence), 250)
    })
  }

  function togglePodcastPlayback() {
    if (typeof window.speechSynthesis === 'undefined') {
      setError('Sprachausgabe wird von diesem Browser nicht unterstützt.')
      return
    }
    if (podcastPlaying) {
      window.speechSynthesis.pause()
      setPodcastPlaying(false)
      activePodcastRef.current = false
      podcastPausedRef.current = true
      return
    }
    if (podcastPausedRef.current && window.speechSynthesis.paused) {
      activePodcastRef.current = true
      window.speechSynthesis.resume()
      setPodcastPlaying(true)
      podcastPausedRef.current = false
      return
    }
    stopListeningActivity()
    const sequence = ++podcastSequence.current
    activePodcastRef.current = true
    setPodcastSentenceIndex(0)
    setPodcastPlaying(true)
    playPodcastSegment(0, sequence)
  }

  function playSceneStep(index: number, sequence: number) {
    if (sequence !== sceneSequence.current) return
    if (index >= visualStory.steps.length) {
      setScenePlaying(false)
      showSubtitle(null)
      return
    }
    const sentence = visualStory.steps[index]
    setSceneStepIndex(index)
    showSubtitle(sentence)
    speak(sentence.text, 0.95, () => {
      if (sequence !== sceneSequence.current) return
      window.setTimeout(() => playSceneStep(index + 1, sequence), 500)
    })
  }

  function toggleScenePlayback() {
    if (scenePlaying) {
      stopListeningActivity()
      return
    }
    stopListeningActivity()
    const sequence = ++sceneSequence.current
    setSceneStepIndex(0)
    setScenePlaying(true)
    playSceneStep(0, sequence)
  }

  function selectSceneStep(index: number) {
    stopListeningActivity()
    setSceneStepIndex(index)
    showSubtitle(visualStory.steps[index])
  }

  function playEntry(index: number, sequence = loopId.current) {
    if (!loopActive.current || sequence !== loopId.current || cardsWithSentences.length === 0) return
    const safeIndex = index % cardsWithSentences.length
    const card = cardsWithSentences[safeIndex]
    const entry = toWordEntry(card)
    setCardIndex(safeIndex)
    const meaning = entry.meaning ?? ''
    const wait = (milliseconds: number, next: () => void) => window.setTimeout(next, milliseconds)

    speak(entry.word, speedRef.current, () => {
      if (!loopActive.current || sequence !== loopId.current) return
      wait(850, () => {
        if (!loopActive.current || sequence !== loopId.current) return
        speak(entry.exampleGerman ?? '', speedRef.current, () => {
          if (!loopActive.current || sequence !== loopId.current) return
          wait(850, () => {
            if (!loopActive.current || sequence !== loopId.current) return
            speak(meaning, speedRef.current, () => {
              if (!loopActive.current || sequence !== loopId.current) return
              wait(900, () => playEntry((safeIndex + 1) % cardsWithSentences.length, sequence))
            }, 'en-US')
          })
        })
      })
    })
  }

  function toggleLoop() {
    if (loopActive.current) {
      loopActive.current = false
      loopId.current += 1
      setPlaying(false)
      if (typeof window.speechSynthesis !== 'undefined') window.speechSynthesis.cancel()
      return
    }
    loopActive.current = true
    loopId.current += 1
    setPlaying(true)
    playEntry(cardIndex, loopId.current)
  }

  function changeSpeed(nextSpeed: 0.75 | 1) {
    speedRef.current = nextSpeed
    setSpeed(nextSpeed)
    if (loopActive.current && typeof window.speechSynthesis !== 'undefined') {
      loopId.current += 1
      window.speechSynthesis.cancel()
      playEntry(cardIndex, loopId.current)
    }
  }

  function restartDictation() {
    setTyped('')
    setDictationScore(null)
    setDictationSubmitted(false)
  }

  async function submitDictation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!targetTokens.length) return
    const score = Math.round((correctCount / targetTokens.length) * 100)
    setDictationScore(score)
    setDictationSubmitted(true)
    try {
      const activity = await recordStudyActivity(client, userId, 'Hören', score)
      onActivity(activity)
    } catch (reason) {
      const message = `Diktat-Ergebnis konnte nicht gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    }
  }

  async function submitPodcastAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const correctCount = podcast.questions.reduce(
      (count, question, index) => count + (podcastAnswers[index] === question.answer ? 1 : 0),
      0,
    )
    const score = Math.round((correctCount / podcast.questions.length) * 100)
    setPodcastScore(score)
    setPodcastSubmitted(true)
    try {
      const activity = await recordStudyActivity(client, userId, 'Hören', score)
      onActivity(activity)
    } catch (reason) {
      const message = `Podcast-Ergebnis konnte nicht gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    }
  }

  function changeTab(nextTab: ListeningTab) {
    stopListeningActivity()
    if (loopActive.current) {
      loopActive.current = false
      loopId.current += 1
      setPlaying(false)
    }
    setTab(nextTab)
    const firstLine =
      nextTab === 'dialogues'
        ? activeDialogue.lines[0]
        : nextTab === 'podcasts'
          ? podcastSegments[0]
          : nextTab === 'scenes'
            ? visualStory.steps[0]
            : null
    showSubtitle(firstLine ?? null)
  }

  const subtitleBox = (
    <div className="listening-subtitle-panel">
      <div className="listening-subtitle-settings">
        <button type="button" className="listening-subtitle-toggle" aria-pressed={subtitlesEnabled} onClick={() => setSubtitlesEnabled((enabled) => !enabled)}>
          Untertitel {subtitlesEnabled ? 'ein' : 'aus'}
        </button>
        <button type="button" className="listening-subtitle-toggle" aria-pressed={englishHintsEnabled} onClick={() => setEnglishHintsEnabled((enabled) => !enabled)}>
          English hint {englishHintsEnabled ? 'ein' : 'aus'}
        </button>
      </div>
      {subtitlesEnabled && (
        <div className="listening-live-subtitle" aria-live="polite">
          {currentSubtitle
            ? <GermanText text={currentSubtitle.text} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
            : <span>Die gesprochenen Untertitel erscheinen hier.</span>}
        </div>
      )}
      {subtitlesEnabled && englishHintsEnabled && currentSubtitle && (
        <div className="listening-english-hint">{currentSubtitle.translation}</div>
      )}
    </div>
  )

  return (
    <div className="learning-module">
      <div className="page-heading">
        <div><div className="eyebrow">Hören · {targetLevel}</div><h1>Hör genau hin.</h1><p>Trainiere mit deinem Wortschatz und lass Sätze Schritt für Schritt sichtbar werden.</p></div>
        <div className="module-icon"><Headphones size={20} /></div>
      </div>
      {error && <div className="notice" role="alert">{error}</div>}
      <div className="listening-tabs" role="tablist" aria-label="Hörübungen">
        <button type="button" role="tab" aria-selected={tab === 'dictation'} className={tab === 'dictation' ? 'selected' : ''} onClick={() => changeTab('dictation')}>Diktat</button>
        <button type="button" role="tab" aria-selected={tab === 'dialogues'} className={tab === 'dialogues' ? 'selected' : ''} onClick={() => changeTab('dialogues')}>Gespräche</button>
        <button type="button" role="tab" aria-selected={tab === 'podcasts'} className={tab === 'podcasts' ? 'selected' : ''} onClick={() => changeTab('podcasts')}>Mini-Podcasts</button>
        <button type="button" role="tab" aria-selected={tab === 'scenes'} className={tab === 'scenes' ? 'selected' : ''} onClick={() => changeTab('scenes')}>Erklär-Szenen</button>
      </div>
      {tab === 'dictation' ? (
        <>
          <section className="learning-panel listening-loop-panel">
            <div className="module-panel-heading">
              <div><div className="eyebrow">Hands-Free Audio Loop</div><h2>Dein heutiger Hörkreis</h2><p>{loading ? 'Dein Deck wird geladen. Beispielsätze sind bereits verfügbar.' : 'Wort → Beispielsatz → Bedeutung. Danach geht es automatisch weiter.'}</p></div>
              <div className="audio-speed-toggle" aria-label="Wiedergabegeschwindigkeit">
                <button type="button" className={speed === 0.75 ? 'selected' : ''} onClick={() => changeSpeed(0.75)}>0.75×</button>
                <button type="button" className={speed === 1 ? 'selected' : ''} onClick={() => changeSpeed(1)}>1.0×</button>
              </div>
            </div>
            <div className="listening-controls">
              <button type="button" className="button-primary" onClick={toggleLoop} disabled={cardsWithSentences.length === 0}>
                {playing ? <Pause size={15} /> : <Play size={15} />}
                {playing ? 'Audio-Loop pausieren' : 'Audio-Loop starten'}
              </button>
              <span><Volume2 size={14} /> {cardsWithSentences.length} Beispielsätze verfügbar</span>
            </div>
            {activeCard && (
              <div className="listening-current">
                <div className="listening-current-word">
                  <strong><GermanText text={`${activeCard.article ? `${activeCard.article} ` : ''}${activeCard.word}`} client={client} userId={userId} targetLevel={targetLevel} entries={[toWordEntry(activeCard)]} onError={onError} /></strong>
                  <span>{activeCard.meaning}</span>
                </div>
                <p><GermanText text={activeCard.example_sentence ?? ''} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></p>
              </div>
            )}
          </section>

          {cardsWithSentences.length > 0 && activeCard ? (
            <section className="learning-panel dictation-panel">
              <div className="module-panel-heading">
                <div><div className="eyebrow">Audio-Diktat</div><h2>Hör den Satz und schreib mit</h2><p>Höre den Satz in deinem Tempo und prüfe deine Eingabe Wort für Wort.</p></div>
                <div className="dictation-percent">{dictationPercent}% korrekt</div>
              </div>
              <div className="dictation-audio-card">
                <div className="dictation-audio-word">
                  <span className="eyebrow">Aktives Hörbeispiel</span>
                  <strong><GermanText text={activeCard.word} client={client} userId={userId} targetLevel={targetLevel} entries={[toWordEntry(activeCard)]} onError={onError} /></strong>
                </div>
                <div className="dictation-audio-actions">
                  <div className="audio-speed-toggle" aria-label="Diktatgeschwindigkeit">
                    <button type="button" className={speed === 0.75 ? 'selected' : ''} onClick={() => changeSpeed(0.75)}>0.75×</button>
                    <button type="button" className={speed === 1 ? 'selected' : ''} onClick={() => changeSpeed(1)}>1.0×</button>
                  </div>
                  <button type="button" className="button-primary" onClick={() => speak(targetSentence, speed, () => undefined)}>
                    <Volume2 size={14} /> Satz anhören
                  </button>
                </div>
              </div>
              <form className="dictation-form" onSubmit={(event) => void submitDictation(event)}>
                <label htmlFor="dictation-input">Dein gehörtes Diktat</label>
                <input
                  id="dictation-input"
                  value={typed}
                  onChange={(event) => {
                    setTyped(event.target.value)
                    setDictationSubmitted(false)
                    setDictationScore(null)
                  }}
                  placeholder="Schreib den deutschen Satz hier …"
                  autoComplete="off"
                />
                <div className="dictation-word-diff" aria-live="polite">
                  {targetTokens.map((word, index) => {
                    const status = typedTokens[index] === word ? 'correct' : typedTokens[index] ? 'incorrect' : 'missing'
                    return (
                      <span className={`dictation-token ${status}`} key={`${word}-${index}`}>
                        <GermanText text={word} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
                      </span>
                    )
                  })}
                  {typedTokens.slice(targetTokens.length).map((word, index) => (
                    <span className="dictation-token incorrect" key={`extra-${index}-${word}`}>
                      <GermanText text={word} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
                    </span>
                  ))}
                </div>
                <div className="dictation-actions">
                  <button type="button" className="button-secondary" onClick={restartDictation}><RotateCcw size={14} /> Neu beginnen</button>
                  <button type="submit" className="button-primary">Antwort prüfen</button>
                </div>
              </form>
              {dictationSubmitted && dictationScore !== null && (
                <div className="dictation-feedback">
                  <div className="notice success-notice" role="status">Ergebnis: {dictationScore}%</div>
                  <p><strong>Vorlage:</strong> <GermanText text={targetSentence} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></p>
                </div>
              )}
            </section>
          ) : <div className="module-empty">Für dieses Niveau sind keine Beispielsätze verfügbar.</div>}
        </>
      ) : tab === 'dialogues' ? (
        <section className="learning-panel listening-activity-panel">
          <div className="module-panel-heading">
            <div>
              <div className="eyebrow">Gespräche · {targetLevel}</div>
              <h2>{activeDialogue.title}</h2>
              <p>{activeDialogue.setting} · Ein realistischer Dialog, Zeile für Zeile gesprochen.</p>
            </div>
            <select
              aria-label="Dialog auswählen"
              value={dialogueIndex % dialogueList.length}
              onChange={(event) => {
                stopListeningActivity()
                setDialogueIndex(Number(event.target.value))
                setDialogueLineIndex(0)
                showSubtitle(dialogueList[Number(event.target.value) % dialogueList.length]?.lines[0] ?? null)
              }}
            >
              {dialogueList.map((dialogue, index) => (
                <option key={dialogue.id} value={index}>{dialogue.title}</option>
              ))}
            </select>
          </div>
          <div className="listening-controls">
            <button type="button" className="button-primary" onClick={toggleDialoguePlayback}>
              {dialoguePlaying ? <Pause size={15} /> : <Play size={15} />}
              {dialoguePlaying ? 'Pause' : 'Gespräch abspielen'}
            </button>
            <span>{activeDialogue.lines.length} Gesprächszeilen</span>
          </div>
          <div className="listening-dialogue-lines">
            {activeDialogue.lines.map((line, index) => (
              <article className={`listening-dialogue-line ${dialogueLineIndex === index ? 'active' : ''}`} key={`${activeDialogue.id}-${index}`}>
                <span>{line.speaker}</span>
                <GermanText text={line.text} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
              </article>
            ))}
          </div>
          {subtitleBox}
        </section>
      ) : tab === 'podcasts' ? (
        <section className="learning-panel listening-activity-panel">
          <div className="module-panel-heading">
            <div><div className="eyebrow">Mini-Podcast · {targetLevel}</div><h2>{podcast.title}</h2><p>Höre den Beitrag und beantworte danach drei Fragen.</p></div>
            <div className="audio-speed-toggle" aria-label="Podcast-Wiedergabegeschwindigkeit">
              {([0.75, 1, 1.25] as const).map((value) => (
                <button
                  type="button"
                  key={value}
                  className={podcastSpeed === value ? 'selected' : ''}
                  onClick={() => {
                    podcastSpeedRef.current = value
                    setPodcastSpeed(value)
                    if (podcastPlaying) {
                      stopListeningActivity()
                      const sequence = ++podcastSequence.current
                      activePodcastRef.current = true
                      setPodcastPlaying(true)
                      playPodcastSegment(podcastSentenceIndex, sequence)
                    }
                  }}
                >
                  {value}×
                </button>
              ))}
            </div>
          </div>
          <div className="listening-controls">
            <button type="button" className="button-primary" onClick={togglePodcastPlayback}>
              {podcastPlaying ? <Pause size={15} /> : <Play size={15} />}
              {podcastPlaying ? 'Pause' : 'Podcast abspielen'}
            </button>
            <span>{Math.min(podcastSentenceIndex + 1, podcastSegments.length)} / {podcastSegments.length} Sätze</span>
          </div>
          {subtitleBox}
          <form className="comprehension-form listening-podcast-quiz" onSubmit={(event) => void submitPodcastAnswers(event)}>
            <div className="module-panel-heading"><div><div className="eyebrow">Verständnis</div><h2>Drei Fragen zum Podcast</h2></div></div>
            {podcast.questions.map((question, index) => (
              <fieldset className="question-card" key={`${index}-${question.prompt}`}>
                <legend><span>{index + 1}</span><GermanText text={question.prompt} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></legend>
                <div className="answer-options">
                  {question.options.map((option) => (
                    <label className="answer-option" key={option}>
                      <input
                        type="radio"
                        name={`podcast-answer-${index}`}
                        value={option}
                        checked={podcastAnswers[index] === option}
                        onChange={() => {
                          setPodcastAnswers((current) => current.map((answer, position) => position === index ? option : answer))
                          setPodcastSubmitted(false)
                          setPodcastScore(null)
                        }}
                        disabled={podcastSubmitted}
                        required
                      />
                      <GermanText text={option} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            {podcastSubmitted && podcastScore !== null && <div className="notice success-notice" role="status">Ergebnis: {podcastScore}%</div>}
            {!podcastSubmitted && <button type="submit" className="button-primary">Antworten prüfen</button>}
          </form>
        </section>
      ) : (
        <section className="learning-panel listening-activity-panel">
          <div className="module-panel-heading">
            <div><div className="eyebrow">Erklär-Szene · {targetLevel}</div><h2>{visualStory.title}</h2><p>Szene {sceneIndex + 1} von {visualStories.length} · Niveauangepasste Erzählung mit interaktiven Untertiteln.</p></div>
            <div className="scene-navigation">
              <button
                type="button"
                className="button-secondary"
                onClick={() => {
                  stopListeningActivity()
                  const index = (sceneIndex + visualStories.length - 1) % visualStories.length
                  setSceneIndex(index)
                  setSceneStepIndex(0)
                  showSubtitle(visualStories[index].steps[0])
                }}
              >
                Vorherige Szene
              </button>
              <button
                type="button"
                className="button-secondary"
                onClick={() => {
                  stopListeningActivity()
                  const index = (sceneIndex + 1) % visualStories.length
                  setSceneIndex(index)
                  setSceneStepIndex(0)
                  showSubtitle(visualStories[index].steps[0])
                }}
              >
                Nächste Szene <Play size={13} />
              </button>
              <button
                type="button"
                className="button-primary"
                onClick={() => {
                  const level = getLearningLevel(targetLevel)
                  const nextNumber = generatedScenes.filter((scene) => scene.level === level).length + 1
                  const template = levelScenes[(nextNumber - 1) % levelScenes.length]
                  const freshScene = createGeneratedScene(template, level, nextNumber)
                  const nextScenes = [...generatedScenes, { ...freshScene, level }]
                  setGeneratedScenes(nextScenes)
                  stopListeningActivity()
                  setSceneIndex(levelScenes.length + nextScenes.filter((scene) => scene.level === level).length - 1)
                  setSceneStepIndex(0)
                  showSubtitle(freshScene.steps[0])
                }}
              >
                Neue KI-Szene generieren
              </button>
              <button type="button" className="button-secondary" onClick={toggleScenePlayback}>
                {scenePlaying ? <Pause size={15} /> : <Play size={15} />}
                {scenePlaying ? 'Erzählung stoppen' : 'Szene erzählen'}
              </button>
            </div>
          </div>
          <div className="listening-scene-layout">
            <SceneIllustration story={visualStory} />
            <div
              className="listening-scene-steps"
              style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}
            >
              {visualStory.steps.map((step, index) => (
                <div
                  className={`listening-scene-step ${sceneStepIndex === index ? 'active' : ''}`}
                  key={`${visualStory.id}-${index}`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={sceneStepIndex === index}
                  onClick={() => selectSceneStep(index)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      selectSceneStep(index)
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px',
                    width: '100%',
                    height: 'auto',
                    minHeight: '48px',
                    padding: '12px 14px',
                    textAlign: 'left',
                    overflow: 'visible',
                    boxSizing: 'border-box',
                  }}
                >
                  <span className="listening-scene-step-number" style={{ flexShrink: 0 }}>{index + 1}</span>
                  <span
                    className="listening-scene-step-sentence"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      display: 'block',
                      textAlign: 'left',
                      lineHeight: 1.55,
                      whiteSpace: 'normal',
                    }}
                  >
                    <GermanText text={step.text} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
                  </span>
                </div>
              ))}
            </div>
          </div>
          {subtitleBox}
        </section>
      )}
    </div>
  )
}
