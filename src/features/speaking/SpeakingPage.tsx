import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, LoaderCircle, Mic, MicOff, RotateCcw, Send, Speech, Volume2, VolumeX } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { GermanText, SpeakButton } from '../../components/WordToken'
import {
  builtInDialogues,
  getLearningLevel,
  type BuiltInDialogue,
} from '../../lib/builtin-learning'
import { callAiTutor, asRecord, pickArray, pickString, recordStudyActivity, type StudyActivity } from '../../lib/study'
import { speakGerman } from '../../lib/speech'

type RecognitionAlternative = { transcript: string }
type RecognitionResult = ArrayLike<RecognitionAlternative> & { isFinal: boolean }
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
type GrammarFeedback = { corrected?: string; tip?: string; isCorrect: boolean }
type RoleMessage = { role: 'user' | 'assistant'; text: string; feedback?: GrammarFeedback }
type SavedLine = { transcript: string; answered: boolean }
type SpeakingProgress = Record<string, Record<string, SavedLine>>

const allDialogues = Object.values(builtInDialogues).flat()
const roleplayScenarios = [
  { id: 'free', label: 'Freies Gespräch (AI Tutor)', prompt: 'Führe ein offenes, freundliches Gespräch über das Thema, das der Lernende auswählt. Reagiere natürlich auf Fragen zu Grammatik, Akkusativ, Dativ oder Prüfungsvorbereitung.', opening: 'Hallo! Schön, dass du da bist. Worüber möchtest du heute sprechen?' },
  { id: 'cafe', label: 'Café / Restaurant', prompt: 'Der Lernende bestellt in einem Café oder Restaurant. Führe ein höfliches, realistisches Gespräch über Getränke, Essen und Wünsche.', opening: 'Guten Tag! Schön, dass Sie da sind. Was darf es heute für Sie sein?' },
  { id: 'doctor', label: 'Arzttermin', prompt: 'Spiele ein realistisches Gespräch in einer Arztpraxis. Frage höflich nach Beschwerden, Terminen und den nächsten Schritten.', opening: 'Guten Tag. Was führt Sie heute zu uns?' },
  { id: 'station', label: 'Am Bahnhof', prompt: 'Spiele ein realistisches Gespräch am Bahnhof über Verbindungen, Fahrkarten oder Verspätungen.', opening: 'Guten Tag! Wohin möchten Sie heute fahren?' },
  { id: 'interview', label: 'Vorstellungsgespräch', prompt: 'Führe ein höfliches Vorstellungsgespräch. Frage nach Erfahrung, Motivation und beruflichen Zielen.', opening: 'Guten Tag, schön, dass Sie da sind. Erzählen Sie doch etwas über sich.' },
  { id: 'everyday', label: 'Alltag & Grammatik', prompt: 'Führe ein Alltagsthema-Gespräch und unterstütze den Lernenden bei Grammatikfragen, etwa Akkusativ, Dativ oder Satzstellung.', opening: 'Hallo! Was möchtest du heute im Alltag üben?' },
]

function speechConstructor(): SpeechRecognitionConstructor | undefined {
  const speechWindow = window as WindowWithRecognition
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
}

function words(value: string): string[] {
  return value.toLocaleLowerCase('de-DE').match(/[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu) ?? []
}

function diffStatuses(target: string, spoken: string): Array<'correct' | 'incorrect' | 'missing'> {
  const targetWords = words(target)
  const spokenWords = words(spoken)
  return targetWords.map((word, index) =>
    spokenWords[index] === undefined ? 'missing' : spokenWords[index] === word ? 'correct' : 'incorrect',
  )
}

function readSpeakingProgress(userId: string): SpeakingProgress {
  try {
    const stored = localStorage.getItem(`deutsch-studio-speaking-dialogues:${userId}`)
    if (!stored) return {}
    const parsed: unknown = JSON.parse(stored)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return parsed as SpeakingProgress
  } catch (reason) {
    console.warn('Speaking progress could not be restored from local storage.', reason)
    return {}
  }
}

function isDialogueComplete(dialogue: BuiltInDialogue, progress: SpeakingProgress): boolean {
  return dialogue.lines.every((_, index) => progress[dialogue.id]?.[String(index)]?.answered)
}

export default function SpeakingPage({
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
  const level = getLearningLevel(targetLevel)
  const [mode, setMode] = useState<'guided' | 'roleplay'>('guided')
  const [selectedDialogueId, setSelectedDialogueId] = useState(builtInDialogues[level][0]?.id ?? '')
  const [lineIndex, setLineIndex] = useState(0)
  const [recitations, setRecitations] = useState<Record<string, string>>({})
  const [roleplayMessages, setRoleplayMessages] = useState<RoleMessage[]>([])
  const [roleplayInput, setRoleplayInput] = useState('')
  const [listening, setListening] = useState(false)
  const [mediaRecording, setMediaRecording] = useState(false)
  const [startingRecording, setStartingRecording] = useState(false)
  const [savingRecitation, setSavingRecitation] = useState(false)
  const [sending, setSending] = useState(false)
  const [roleplayStarted, setRoleplayStarted] = useState(false)
  const [recitationLogged, setRecitationLogged] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState<SpeakingProgress>(() => readSpeakingProgress(userId))
  const [recordedAudios, setRecordedAudios] = useState<Record<string, string>>({})
  const [nextDialogueNotice, setNextDialogueNotice] = useState('')
  const [showAllLevels, setShowAllLevels] = useState(false)
  const [scenarioId, setScenarioId] = useState('free')
  const [roleplayMuted, setRoleplayMuted] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const isRecordingRef = useRef(false)
  const restartTimerRef = useRef<number | null>(null)
  const finalTranscriptRef = useRef('')
  const interimTranscriptRef = useRef('')
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const audioUrlsRef = useRef<Record<string, string>>({})
  const progressRef = useRef(progress)
  const progressUserIdRef = useRef(userId)
  const unmountedRef = useRef(false)

  const savedSelection = allDialogues.find((dialogue) => dialogue.id === selectedDialogueId)
  const activeDialogue =
    savedSelection && (showAllLevels || savedSelection.id.slice(0, 2).toUpperCase() === level)
      ? savedSelection
      : builtInDialogues[level][0]
  const activeLineIndex = Math.min(lineIndex, activeDialogue.lines.length - 1)
  const activeLine = activeDialogue.lines[activeLineIndex]
  const lineKey = `${activeDialogue.id}:${activeLineIndex}`
  const recitation = recitations[lineKey] ?? progress[activeDialogue.id]?.[String(activeLineIndex)]?.transcript ?? ''
  function setRecitation(value: string) {
    setRecitations((current) => ({ ...current, [lineKey]: value }))
  }
  const recognitionSupported = Boolean(speechConstructor())
  const mediaRecorderSupported = typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  const statuses = diffStatuses(activeLine.text, recitation)
  const unansweredDialogueCount = allDialogues.filter((dialogue) => !isDialogueComplete(dialogue, progress)).length
  const activeDialogueComplete = isDialogueComplete(activeDialogue, progress)
  const visibleDialogues = showAllLevels
    ? allDialogues
    : allDialogues.filter((dialogue) => dialogue.id.slice(0, 2).toUpperCase() === level)
  const selectedScenario = roleplayScenarios.find((scenario) => scenario.id === scenarioId) ?? roleplayScenarios[0]

  useEffect(() => {
    if (progressUserIdRef.current !== userId) {
      const nextProgress = readSpeakingProgress(userId)
      progressUserIdRef.current = userId
      progressRef.current = nextProgress
      setProgress(nextProgress)
      setRecitations({})
      setLineIndex(0)
      Object.values(audioUrlsRef.current).forEach((url) => URL.revokeObjectURL(url))
      audioUrlsRef.current = {}
      setRecordedAudios({})
      return
    }
    progressRef.current = progress
    try {
      localStorage.setItem(`deutsch-studio-speaking-dialogues:${userId}`, JSON.stringify(progress))
    } catch (reason) {
      console.warn('Speaking progress could not be saved to local storage.', reason)
      onError('Sprechfortschritt konnte nicht lokal gespeichert werden.')
    }
  }, [onError, progress, userId])

  useEffect(() => {
    unmountedRef.current = false
    return () => {
      unmountedRef.current = true
      isRecordingRef.current = false
      if (restartTimerRef.current !== null) window.clearTimeout(restartTimerRef.current)
      recognitionRef.current?.stop()
      if (mediaRecorderRef.current?.state === 'recording') mediaRecorderRef.current.stop()
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop())
      Object.values(audioUrlsRef.current).forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])

  function updateLineProgress(dialogueId: string, index: number, transcript: string): SpeakingProgress {
    const next = {
      ...progressRef.current,
      [dialogueId]: {
        ...progressRef.current[dialogueId],
        [String(index)]: { transcript, answered: Boolean(transcript.trim()) },
      },
    }
    progressRef.current = next
    setProgress(next)
    setRecitations((current) => ({ ...current, [`${dialogueId}:${index}`]: transcript }))
    try {
      localStorage.setItem(`deutsch-studio-speaking-dialogues:${userId}`, JSON.stringify(next))
    } catch (reason) {
      console.warn('Speaking progress could not be saved to local storage.', reason)
      onError('Sprechfortschritt konnte nicht lokal gespeichert werden.')
    }
    return next
  }

  function startRecognition(
    onTranscript: (value: string) => void,
    initialText = '',
    onStopped?: (value: string) => void,
  ) {
    const Constructor = speechConstructor()
    if (!Constructor) {
      setError('Spracherkennung ist in diesem Browser nicht verfügbar. Nutze das Texteingabefeld als Alternative.')
      return false
    }

    if (restartTimerRef.current !== null) window.clearTimeout(restartTimerRef.current)
    const previousWasRecording = isRecordingRef.current
    isRecordingRef.current = false
    if (previousWasRecording && recognitionRef.current) {
      recognitionRef.current.onresult = null
      recognitionRef.current.onerror = null
      recognitionRef.current.onend = null
      recognitionRef.current.stop()
    }
    const recognition = new Constructor()
    recognition.lang = 'de-DE'
    recognition.continuous = true
    recognition.interimResults = true
    finalTranscriptRef.current = initialText.trim()
    interimTranscriptRef.current = ''

    const publishTranscript = () => {
      const transcript = [finalTranscriptRef.current, interimTranscriptRef.current]
        .filter(Boolean)
        .join(' ')
        .trim()
      onTranscript(transcript)
    }

    recognition.onresult = (event) => {
      let interim = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        const chunk = result[0]?.transcript?.trim()
        if (!chunk) continue
        if (result.isFinal) {
          finalTranscriptRef.current = [finalTranscriptRef.current, chunk].filter(Boolean).join(' ').trim()
        } else {
          interim = [interim, chunk].filter(Boolean).join(' ').trim()
        }
      }
      interimTranscriptRef.current = interim
      publishTranscript()
    }
    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return
      isRecordingRef.current = false
      setListening(false)
      setError(`Spracherkennung fehlgeschlagen: ${event.error ?? 'Mikrofon nicht verfügbar.'}`)
    }
    recognition.onend = () => {
      if (interimTranscriptRef.current) {
        finalTranscriptRef.current = [finalTranscriptRef.current, interimTranscriptRef.current]
          .filter(Boolean)
          .join(' ')
          .trim()
        interimTranscriptRef.current = ''
        publishTranscript()
      }
      if (isRecordingRef.current) {
        restartTimerRef.current = window.setTimeout(() => {
          if (!isRecordingRef.current) return
          try {
            recognition.start()
          } catch (reason) {
            isRecordingRef.current = false
            setListening(false)
            setError(`Spracherkennung konnte nicht neu gestartet werden: ${reason instanceof Error ? reason.message : String(reason)}`)
          }
        }, 150)
        return
      }
      setListening(false)
      onStopped?.(finalTranscriptRef.current.trim())
    }

    recognitionRef.current = recognition
    isRecordingRef.current = true
    setError('')
    setListening(true)
    try {
      recognition.start()
      return true
    } catch (reason) {
      isRecordingRef.current = false
      setListening(false)
      setError(`Mikrofon konnte nicht gestartet werden: ${reason instanceof Error ? reason.message : String(reason)}`)
      return false
    }
  }

  function stopRecognition() {
    const wasRecording = isRecordingRef.current
    isRecordingRef.current = false
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current)
      restartTimerRef.current = null
    }
    if (wasRecording && recognitionRef.current) recognitionRef.current.stop()
    else setListening(false)
  }

  async function saveGuidedAnswer(
    transcript: string,
    dialogue = activeDialogue,
    index = activeLineIndex,
  ) {
    const answer = transcript.trim()
    if (!answer) return
    setSavingRecitation(true)
    setError('')
    const nextProgress = updateLineProgress(dialogue.id, index, answer)
    const answerStatuses = diffStatuses(dialogue.lines[index].text, answer)
    const accuracy = answerStatuses.length
      ? Math.round((answerStatuses.filter((status) => status === 'correct').length / answerStatuses.length) * 100)
      : 0
    try {
      const activity = await recordStudyActivity(client, userId, 'Sprechen', accuracy)
      onActivity(activity)
      setRecitationLogged(true)
      const completed = isDialogueComplete(dialogue, nextProgress)
      if (completed) {
        const nextDialogue =
          builtInDialogues[level].find((candidate) =>
            candidate.id !== dialogue.id && !isDialogueComplete(candidate, nextProgress),
          ) ??
          allDialogues.find((candidate) =>
            candidate.id !== dialogue.id && !isDialogueComplete(candidate, nextProgress),
          )
        if (nextDialogue) {
          const nextLineIndex = nextDialogue.lines.findIndex(
            (_, line) => !nextProgress[nextDialogue.id]?.[String(line)]?.answered,
          )
          const nextIndex = Math.max(0, nextLineIndex)
          setNextDialogueNotice(`Gespräch abgeschlossen. „${nextDialogue.title}“ wurde als Nächstes geladen.`)
          setSelectedDialogueId(nextDialogue.id)
          setLineIndex(nextIndex)
          setRecitation(nextProgress[nextDialogue.id]?.[String(nextIndex)]?.transcript ?? '')
          setRecitationLogged(false)
        } else {
          setNextDialogueNotice('Alle Gespräche wurden beantwortet. Du kannst sie links jederzeit wiederholen.')
        }
      }
    } catch (reason) {
      const message = `Sprechfortschritt konnte nicht gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    } finally {
      setSavingRecitation(false)
    }
  }

  async function startGuidedRecording() {
    if (isRecordingRef.current || mediaRecorderRef.current?.state === 'recording') {
      stopGuidedRecording()
      return
    }
    setStartingRecording(true)
    try {
      let audioCaptureError = ''
      if (mediaRecorderSupported) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          if (unmountedRef.current) {
            stream.getTracks().forEach((track) => track.stop())
            return
          }
          mediaStreamRef.current = stream
          const recorder = new MediaRecorder(stream)
          const recordingKey = lineKey
          const chunks: BlobPart[] = []
          recorder.ondataavailable = (event) => {
            if (event.data.size > 0) chunks.push(event.data)
          }
          recorder.onerror = () => setError('Die Audioaufnahme ist fehlgeschlagen. Bitte prüfe den Mikrofonzugriff.')
          recorder.onstop = () => {
            const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
            const url = URL.createObjectURL(blob)
            const oldUrl = audioUrlsRef.current[recordingKey]
            if (oldUrl) URL.revokeObjectURL(oldUrl)
            audioUrlsRef.current = { ...audioUrlsRef.current, [recordingKey]: url }
            if (!unmountedRef.current) setRecordedAudios(audioUrlsRef.current)
            stream.getTracks().forEach((track) => track.stop())
            if (mediaStreamRef.current === stream) mediaStreamRef.current = null
            if (!unmountedRef.current) setMediaRecording(false)
          }
          mediaRecorderRef.current = recorder
          recorder.start()
          setMediaRecording(true)
        } catch (reason) {
          audioCaptureError = `Audioaufnahme konnte nicht gestartet werden: ${reason instanceof Error ? reason.message : String(reason)}`
        }
      } else {
        audioCaptureError = 'Audioaufnahme wird von diesem Browser nicht unterstützt. Du kannst die Zeile weiterhin per Text beantworten.'
      }

      if (recognitionSupported) {
        startRecognition(
          (value) => {
            setRecitation(value)
            setRecitationLogged(false)
          },
          recitation,
          (value) => {
            if (value) void saveGuidedAnswer(value, activeDialogue, activeLineIndex)
          },
        )
        if (audioCaptureError) setError(audioCaptureError)
      } else {
        setListening(true)
        setError([
          audioCaptureError,
          'Spracherkennung nicht verfügbar. Die Audioaufnahme läuft; gib den erkannten Satz anschließend unten ein.',
        ].filter(Boolean).join(' '))
      }
    } finally {
      setStartingRecording(false)
    }
  }

  function stopGuidedRecording() {
    const shouldSaveAfterStop = !isRecordingRef.current
    stopRecognition()
    const recorder = mediaRecorderRef.current
    if (recorder?.state === 'recording') recorder.stop()
    else setMediaRecording(false)
    if (shouldSaveAfterStop && recitation.trim()) {
      void saveGuidedAnswer(recitation, activeDialogue, activeLineIndex)
    }
  }

  function toggleRoleplayRecognition() {
    if (isRecordingRef.current) {
      stopRecognition()
      return
    }
    startRecognition((value) => setRoleplayInput(value), roleplayInput)
  }

  function beginRoleplay() {
    setRoleplayStarted(true)
    if (roleplayMessages.length === 0) {
      const firstMessage: RoleMessage = { role: 'assistant', text: selectedScenario.opening }
      setRoleplayMessages([firstMessage])
      if (!roleplayMuted) speakGerman(firstMessage.text)
    }
  }

  async function sendRoleplay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const reply = roleplayInput.trim()
    if (!reply || sending || isRecordingRef.current) return
    setSending(true)
    setError('')
    const history: RoleMessage[] = [...roleplayMessages, { role: 'user', text: reply }]
    const tutorMessages = history.slice(-30).map(({ role, text }) => ({ role, content: text }))
    let feedback: GrammarFeedback = {
      isCorrect: false,
      tip: 'Das Grammatikfeedback konnte nicht erstellt werden.',
    }
    let response = ''
    try {
      const data = await callAiTutor(
        client,
        'sprechen-roleplay',
        {
          scenario: selectedScenario.prompt,
          messages: tutorMessages,
        },
        targetLevel,
      )
      const root = asRecord(data)
      response = pickString(root, 'reply_de') ?? ''
      if (!response) throw new Error('Die Antwort des Tutors enthält keinen Gesprächstext.')

      try {
        const gradingData = await callAiTutor(
          client,
          'schreiben-grade',
          {
            text: reply,
            prompt: 'Prüfe den deutschen Satz auf Grammatik und korrigiere Satzstellung, Kasus und Verbformen.',
          },
          targetLevel,
        )
        const grading = asRecord(gradingData)
        const mistakes = pickArray(grading, 'mistakes').map(asRecord)
        const firstMistake = mistakes[0]
        const correctedText = pickString(grading, 'corrected_text')
        const naturalVersion = pickString(grading, 'natural_version')
        const correction = mistakes.length > 0 && correctedText && correctedText.trim() !== reply
          ? correctedText
          : mistakes.length > 0 && naturalVersion && naturalVersion.trim() !== reply
            ? naturalVersion
            : undefined
        const tutorTip = pickString(root, 'feedback_tip')
        const tip = firstMistake
          ? pickString(firstMistake, 'reason')
          : tutorTip ?? 'Satzstellung und Verbform sind korrekt.'
        feedback = {
          isCorrect: mistakes.length === 0,
          ...(correction ? { corrected: correction } : {}),
          tip,
        }
      } catch (reason) {
        const message = `Grammatikfeedback konnte nicht erstellt werden: ${reason instanceof Error ? reason.message : String(reason)}`
        setError(message)
        onError(message)
      }

      const assistantMessage: RoleMessage = { role: 'assistant', text: response }
      setRoleplayMessages([...history.slice(0, -1), { ...history[history.length - 1], feedback }, assistantMessage])
      setRoleplayInput('')
      if (!roleplayMuted) speakGerman(response)
      try {
        const activity = await recordStudyActivity(
          client,
          userId,
          'Sprechen',
          feedback.isCorrect ? 100 : feedback.corrected ? 65 : 50,
        )
        onActivity(activity)
      } catch (reason) {
        const message = `Sprechfortschritt konnte nicht gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`
        setError(message)
        onError(message)
      }
    } catch (reason) {
      const message = `Der Live-Tutor konnte nicht antworten: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    } finally {
      setSending(false)
    }
  }

  function selectDialogue(dialogue: BuiltInDialogue) {
    if (isRecordingRef.current || mediaRecorderRef.current?.state === 'recording') stopGuidedRecording()
    setSelectedDialogueId(dialogue.id)
    const firstUnanswered = dialogue.lines.findIndex(
      (_, index) => !progress[dialogue.id]?.[String(index)]?.answered,
    )
    const nextIndex = firstUnanswered < 0 ? 0 : firstUnanswered
    setLineIndex(nextIndex)
    setRecitations((current) => ({
      ...current,
      [`${dialogue.id}:${nextIndex}`]: progress[dialogue.id]?.[String(nextIndex)]?.transcript ?? '',
    }))
    setRecitationLogged(false)
    setNextDialogueNotice('')
  }

  function selectLine(index: number) {
    if (isRecordingRef.current || mediaRecorderRef.current?.state === 'recording') stopGuidedRecording()
    setLineIndex(index)
    setRecitations((current) => ({
      ...current,
      [`${activeDialogue.id}:${index}`]: progress[activeDialogue.id]?.[String(index)]?.transcript ?? '',
    }))
    setRecitationLogged(false)
  }

  const activeLineAnswer = progress[activeDialogue.id]?.[String(activeLineIndex)]
  const selectedAudio = recordedAudios[lineKey]

  return (
    <div className="learning-module">
      <div className="page-heading">
        <div><div className="eyebrow">Sprechen · {targetLevel}</div><h1>Sprich mit mehr Sicherheit.</h1><p>Höre zu, sprich nach und probiere ein echtes Gespräch aus.</p></div>
        <div className="module-icon"><Speech size={20} /></div>
      </div>
      <section className="learning-panel speaking-panel">
        <div className="writing-mode-toggle" role="tablist" aria-label="Sprechmodus">
          <button type="button" role="tab" aria-selected={mode === 'guided'} className={mode === 'guided' ? 'selected' : ''} onClick={() => { if (isRecordingRef.current || mediaRecording) stopGuidedRecording(); setMode('guided') }}>A · Guided Recitation</button>
          <button type="button" role="tab" aria-selected={mode === 'roleplay'} className={mode === 'roleplay' ? 'selected' : ''} onClick={() => { if (isRecordingRef.current || mediaRecording) stopGuidedRecording(); setMode('roleplay') }}>B · Live Roleplay</button>
        </div>
        {error && <div className="notice" role="alert">{error}</div>}

        {mode === 'guided' ? (
          <div className="recitation-layout">
            <div className="dialogue-list">
              <div className="module-panel-heading">
                <div>
                  <div className="eyebrow">Geführtes Nachsprechen</div>
                  <h2>Deine Gespräche</h2>
                  <p>{unansweredDialogueCount} von {allDialogues.length} Gesprächen noch nicht beantwortet</p>
                </div>
                <div className="dialogue-list-controls">
                  <button type="button" className={`button-secondary ${showAllLevels ? 'selected' : ''}`} aria-pressed={showAllLevels} onClick={() => setShowAllLevels((show) => !show)}>
                    {showAllLevels ? 'Nur mein Niveau anzeigen' : 'Alle Niveaus anzeigen'}
                  </button>
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => {
                      const next = builtInDialogues[level].find((dialogue) => !isDialogueComplete(dialogue, progress))
                      if (next) selectDialogue(next)
                      else setNextDialogueNotice(`Alle Gespräche auf Niveau ${level} sind beantwortet.`)
                    }}
                  >
                    Neues Gespräch laden
                  </button>
                </div>
              </div>
              {nextDialogueNotice && <div className="notice success-notice" role="status">{nextDialogueNotice}</div>}
              <div className="dialogue-conversation-list">
                {visibleDialogues.map((dialogue) => {
                  const complete = isDialogueComplete(dialogue, progress)
                  const dialogueLevel = dialogue.id.slice(0, 2).toUpperCase()
                  return (
                    <button
                      type="button"
                      key={dialogue.id}
                      className={`dialogue-select ${activeDialogue.id === dialogue.id ? 'selected' : ''}`}
                      onClick={() => selectDialogue(dialogue)}
                    >
                      <span><strong>{dialogue.title}</strong><small>{dialogue.setting} · {dialogue.id.slice(0, 2).toUpperCase()}</small></span>
                      <span className="dialogue-select-meta">
                        <span className="level-pill">{dialogueLevel}</span>
                        <span className={`status-badge ${complete ? 'answered' : 'unanswered'}`}>{complete ? 'Beantwortet' : 'Noch nicht beantwortet'}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className="module-panel-heading dialogue-active-heading">
                <div>                <div className="eyebrow">{activeDialogue.setting} · {activeDialogue.id.slice(0, 2).toUpperCase()}</div><h2>{activeDialogue.title}</h2><p>Höre jede Zeile und sprich sie anschließend nach.</p></div>
                <span className={`status-badge ${activeDialogueComplete ? 'answered' : 'unanswered'}`}>
                  {activeDialogueComplete ? 'Beantwortet' : 'Noch nicht beantwortet'}
                </span>
              </div>
              <div className="dialogue-lines">
                {activeDialogue.lines.map((line, index) => {
                  const saved = progress[activeDialogue.id]?.[String(index)]
                  const audioUrl = recordedAudios[`${activeDialogue.id}:${index}`]
                  return (
                    <article key={`${activeDialogue.id}-${index}`} className={`dialogue-line-card ${activeLineIndex === index ? 'selected' : ''}`}>
                      <div className="dialogue-line-copy">
                        <span className="dialogue-speaker">{line.speaker}</span>
                        <p><GermanText text={line.text} client={client} userId={userId} targetLevel={activeDialogue.id.slice(0, 2).toUpperCase()} onError={onError} /></p>
                      </div>
                      <div className="dialogue-line-actions">
                        <span className={`status-badge ${saved?.answered ? 'answered' : 'unanswered'}`}>
                          {saved?.answered ? 'Beantwortet' : 'Noch nicht beantwortet'}
                        </span>
                        <SpeakButton text={line.text} />
                        <button type="button" className="text-button" onClick={() => selectLine(index)}>
                          {activeLineIndex === index ? 'Aktive Zeile' : 'Zeile üben'}
                        </button>
                      </div>
                      {saved?.answered && (
                        <div className="dialogue-saved-answer">
                          <span>Deine Antwort</span>
                          <GermanText text={saved.transcript} client={client} userId={userId} targetLevel={activeDialogue.id.slice(0, 2).toUpperCase()} onError={onError} />
                        </div>
                      )}
                      {audioUrl && <audio className="dialogue-recorded-audio" controls src={audioUrl}>Deine Aufnahme abspielen</audio>}
                    </article>
                  )
                })}
              </div>
            </div>

            <section className="recitation-practice">
              <div className="eyebrow">Deine Zeile · {activeLine.speaker}</div>
              <h2><GermanText text={activeLine.text} client={client} userId={userId} targetLevel={activeDialogue.id.slice(0, 2).toUpperCase()} onError={onError} /></h2>
              <div className="recitation-controls">
                <SpeakButton text={activeLine.text} label="Beispielzeile anhören" />
                <button
                  type="button"
                  className={`button-primary ${listening || mediaRecording ? 'recording' : ''}`}
                  onClick={() => void startGuidedRecording()}
                  disabled={startingRecording || (!recognitionSupported && !mediaRecorderSupported)}
                >
                  {startingRecording ? <LoaderCircle size={15} className="word-spin" /> : listening || mediaRecording ? <MicOff size={15} /> : <Mic size={15} />}
                  {startingRecording ? 'Mikrofon wird geöffnet …' : listening || mediaRecording ? 'Stopp' : 'Jetzt nachsprechen'}
                </button>
              </div>
              {(listening || mediaRecording || startingRecording) && (
                <div className="recording-indicator" role="status">
                  <span className="recording-dot" />
                  {startingRecording ? 'Mikrofon wird geöffnet …' : 'Aufnahme läuft — zum Beenden klicken'}
                </div>
              )}
              <label className="module-field-label" htmlFor="recitation-text">{recognitionSupported ? 'Erkanntes Sprechen (kann bearbeitet werden)' : 'Schreibe, was du gesagt hast'}</label>
              <textarea
                id="recitation-text"
                rows={3}
                value={recitation}
                onChange={(event) => { setRecitation(event.target.value); setRecitationLogged(false) }}
                placeholder="Deine Aussprache erscheint hier …"
              />
              {selectedAudio && <audio className="dialogue-recorded-audio active-recording-audio" controls src={selectedAudio}>Deine Aufnahme abspielen</audio>}
              {recitation && (
                <div className="pronunciation-result">
                  <span className="eyebrow">Wort-für-Wort-Abgleich</span>
                  <p><GermanText text={activeLine.text} client={client} userId={userId} targetLevel={activeDialogue.id.slice(0, 2).toUpperCase()} statuses={statuses} onError={onError} /></p>
                  <small>Grün = getroffen · Rot = anders ausgesprochen · Amber = ausgelassen</small>
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => void saveGuidedAnswer(recitation)}
                    disabled={savingRecitation || recitationLogged}
                  >
                    {savingRecitation ? <LoaderCircle size={14} className="word-spin" /> : <Check size={14} />}
                    {savingRecitation ? 'Wird gespeichert …' : activeLineAnswer?.answered && recitationLogged ? 'Fortschritt gespeichert' : 'Antwort speichern'}
                  </button>
                </div>
              )}
              <div className="line-navigation">
                <button type="button" className="button-secondary" onClick={() => selectLine((activeLineIndex + activeDialogue.lines.length - 1) % activeDialogue.lines.length)}><RotateCcw size={14} /> Vorige Zeile</button>
                <button type="button" className="button-secondary" onClick={() => selectLine((activeLineIndex + 1) % activeDialogue.lines.length)}>Nächste Zeile <Send size={14} /></button>
              </div>
            </section>
          </div>
        ) : (
          <div className="roleplay-panel">
            <div className="module-panel-heading">
              <div><div className="eyebrow">Live Roleplay · {targetLevel}</div><h2>Live mit dem Tutor sprechen</h2><p>Deine Zeile bleibt privat — der Tutor reagiert auf deine Antwort.</p></div>
              <div className="roleplay-header-actions">
                <button type="button" className={`button-secondary ${roleplayMuted ? 'selected' : ''}`} aria-pressed={!roleplayMuted} onClick={() => setRoleplayMuted((muted) => {
                  if (!muted) window.speechSynthesis?.cancel()
                  return !muted
                })}>
                  {roleplayMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  {roleplayMuted ? 'Tutor stumm' : 'Tutor spricht'}
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => {
                    stopRecognition()
                    window.speechSynthesis?.cancel()
                    setRoleplayMessages([])
                    setRoleplayInput('')
                    setRoleplayStarted(false)
                    setError('')
                  }}
                >
                  Neues Gespräch
                </button>
              </div>
            </div>
            <div className="roleplay-scenario-picker" aria-label="Gesprächsszenario">
              {roleplayScenarios.map((scenario) => (
                <button
                  type="button"
                  key={scenario.id}
                  className={`roleplay-scenario-pill ${scenarioId === scenario.id ? 'selected' : ''}`}
                  aria-pressed={scenarioId === scenario.id}
                  onClick={() => {
                    if (scenarioId === scenario.id) return
                    stopRecognition()
                    window.speechSynthesis?.cancel()
                    setScenarioId(scenario.id)
                    setRoleplayMessages([])
                    setRoleplayStarted(false)
                  }}
                >
                  {scenario.label}
                </button>
              ))}
            </div>
            {!roleplayStarted ? (
              <div className="roleplay-start">
                <p><GermanText text={selectedScenario.opening} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></p>
                <button type="button" className="button-primary" onClick={beginRoleplay}><Volume2 size={15} /> Gespräch starten</button>
              </div>
            ) : (
              <>
                <div className="roleplay-chat-controls">
                  <span>{selectedScenario.label}</span>
                </div>
                <div className="roleplay-conversation">
                  {roleplayMessages.map((message, index) => (
                    <article className={`roleplay-message ${message.role}`} key={`${message.role}-${index}`}>
                      <span>{message.role === 'assistant' ? 'Tutor' : 'Du'}</span>
                      <p><GermanText text={message.text} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></p>
                      {message.role === 'user' && message.feedback && (
                        <div className="roleplay-grammar-feedback">
                          {message.feedback.isCorrect ? (
                            <div className="grammar-correct"><GermanText text="Perfekt! Keine Fehler." client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></div>
                          ) : (
                            <>
                              <div className="grammar-original"><GermanText text={message.text} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></div>
                              {message.feedback.corrected && (
                                <div className="grammar-correction"><GermanText text={message.feedback.corrected} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></div>
                              )}
                              {!message.feedback.corrected && <div className="grammar-correction">Keine Korrektur im Tutor-Ergebnis enthalten.</div>}
                            </>
                          )}
                          {message.feedback.tip && (
                            <div className="grammar-tip"><GermanText text={message.feedback.tip} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></div>
                          )}
                        </div>
                      )}
                      {message.role === 'assistant' && <SpeakButton text={message.text} />}
                    </article>
                  ))}
                  {sending && <div className="module-empty"><LoaderCircle size={16} className="word-spin" /> Der Tutor denkt nach …</div>}
                </div>
                <form className="roleplay-reply-form" onSubmit={(event) => void sendRoleplay(event)}>
                  <label htmlFor="roleplay-reply">Deine Antwort</label>
                  <textarea id="roleplay-reply" rows={3} maxLength={3000} value={roleplayInput} onChange={(event) => setRoleplayInput(event.target.value)} placeholder="Antworte auf Deutsch …" />
                  <div className="roleplay-form-actions">
                    {recognitionSupported && (
                      <button type="button" className={`button-secondary ${listening ? 'recording' : ''}`} onClick={toggleRoleplayRecognition}>
                        {listening ? <MicOff size={14} /> : <Mic size={14} />}
                        {listening ? 'Stopp' : 'Antwort diktieren'}
                      </button>
                    )}
                    <button type="submit" className="button-primary" disabled={sending || !roleplayInput.trim() || listening}>
                      <Send size={14} /> Antwort senden
                    </button>
                  </div>
                  {listening && (
                    <div className="recording-indicator" role="status">
                      <span className="recording-dot" />
                      Aufnahme läuft — zum Beenden klicken
                    </div>
                  )}
                </form>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
