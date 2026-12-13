import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { BookOpen, Check, LoaderCircle, Sparkles } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { GermanText } from '../../components/WordToken'
import { builtInListening, builtInStories, getLearningLevel, type BuiltInStory } from '../../lib/builtin-learning'
import {
  asRecord,
  asString,
  callAiTutor,
  loadStudyDeck,
  pickArray,
  pickString,
  recordStudyActivity,
  type StudyActivity,
  type StudyCard,
} from '../../lib/study'

type Question = {
  prompt: string
  options: string[]
  answer: string
  explanation?: string
}

type ReadingPageProps = {
  client: SupabaseClient
  userId: string
  targetLevel: string
  onError: (message: string) => void
  onActivity: (activity: StudyActivity) => void
}

function normalized(value: string): string {
  return value.trim().toLocaleLowerCase('de-DE').replace(/[.!?]+$/, '')
}

function parseQuestion(value: unknown): Question | null {
  const record = asRecord(value)
  const prompt = pickString(record, 'question')
  const options = pickArray(record, 'options').filter((option): option is string => typeof option === 'string')
  const correctIndex = record.correct_index
  if (
    !prompt ||
    options.length !== 4 ||
    typeof correctIndex !== 'number' ||
    !Number.isInteger(correctIndex) ||
    correctIndex < 0 ||
    correctIndex > 3
  ) return null
  return {
    prompt,
    options,
    answer: options[correctIndex],
    explanation: pickString(record, 'explanation'),
  }
}

export default function ReadingPage({
  client,
  userId,
  targetLevel,
  onError,
  onActivity,
}: ReadingPageProps) {
  const [deck, setDeck] = useState<StudyCard[]>([])
  const [deckLoading, setDeckLoading] = useState(true)
  const [generatedStory, setGeneratedStory] = useState<{ level: string; story: BuiltInStory } | null>(null)
  const [quizState, setQuizState] = useState<{
    level: string
    answers: string[]
    submitted: boolean
    score: number | null
  }>({ level: targetLevel, answers: Array(3).fill(''), submitted: false, score: null })
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const [referenceTime] = useState(() => new Date().toISOString())
  const quiz = quizState.level === targetLevel
    ? quizState
    : { level: targetLevel, answers: Array(3).fill('') as string[], submitted: false, score: null }
  const storyData = generatedStory?.level === targetLevel
    ? generatedStory.story
    : builtInStories[getLearningLevel(targetLevel)]
  const story = storyData.text
  const questions = storyData.questions

  useEffect(() => {
    let active = true
    void loadStudyDeck(client, userId).then((cards) => {
      if (active) setDeck(cards)
    }).catch((reason: unknown) => {
      if (active) setError(`Dein Wortschatz konnte nicht geladen werden: ${reason instanceof Error ? reason.message : String(reason)}`)
    }).finally(() => {
      if (active) setDeckLoading(false)
    })
    return () => {
      active = false
    }
  }, [client, userId])

  const storyWords = useMemo(() => {
    const dueWords = deck.filter((card) => !card.next_review_at || card.next_review_at <= referenceTime)
    return (dueWords.length ? dueWords : deck).slice(0, 20)
  }, [deck, referenceTime])

  async function generateStory() {
    setGenerating(true)
    setError('')
    setQuizState({ level: targetLevel, answers: Array(3).fill(''), submitted: false, score: null })
    try {
      const data = await callAiTutor(
        client,
        'lesen-story',
        {
          words: storyWords.length
            ? storyWords.map(({ word }) => word)
            : builtInListening[getLearningLevel(targetLevel)].slice(0, 6).map(({ word }) => word),
        },
        targetLevel,
      )
      const root = asRecord(data)
      const nextStory = asString(root.story_de)
      const rawQuestions = pickArray(root, 'questions')
      const parsedQuestions = rawQuestions.map(parseQuestion).filter((item): item is Question => item !== null).slice(0, 3)
      if (!nextStory || nextStory.trim().split(/\s+/).length !== 150 || parsedQuestions.length !== 3) {
        throw new Error('Die Antwort braucht einen Lesetext und genau drei auswertbare Verständnisfragen.')
      }
      setGeneratedStory({
        level: targetLevel,
        story: { text: nextStory, questions: parsedQuestions },
      })
      setQuizState({ level: targetLevel, answers: Array(3).fill(''), submitted: false, score: null })
    } catch (reason) {
      setError(`Lesetext konnte nicht erstellt werden: ${reason instanceof Error ? reason.message : String(reason)}`)
    } finally {
      setGenerating(false)
    }
  }

  async function submitAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const correctCount = questions.reduce(
      (count, question, index) => count + (normalized(quiz.answers[index] ?? '') === normalized(question.answer) ? 1 : 0),
      0,
    )
    const scorePercent = Math.round((correctCount / questions.length) * 100)
    setQuizState({ ...quiz, level: targetLevel, score: scorePercent, submitted: true })
    try {
      const activity = await recordStudyActivity(client, userId, 'Lesen', scorePercent)
      onActivity(activity)
    } catch (reason) {
      const message = `Lesefortschritt konnte nicht protokolliert werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    }
  }

  return (
    <div className="learning-module">
      <div className="page-heading">
        <div><div className="eyebrow">Lesen · {targetLevel}</div><h1>Eine Geschichte für dich</h1><p>Übe mit deinen gespeicherten Wörtern in einem Text auf deinem Niveau.</p></div>
        <div className="module-icon"><BookOpen size={20} /></div>
      </div>
      <section className="learning-panel">
        <div className="module-panel-heading">
          <div><div className="eyebrow">Lesetraining</div><h2>Dein CEFR-Lesetext</h2><p>{deckLoading ? 'Dein Deck wird geladen …' : `${deck.length} Wörter aus deinem Deck stehen als Inspiration bereit.`}</p></div>
          <button type="button" className="button-primary" onClick={() => void generateStory()} disabled={generating}>
            {generating ? <LoaderCircle size={15} className="word-spin" /> : <Sparkles size={15} />}
            {generating ? 'Geschichte entsteht …' : 'Neue Geschichte generieren'}
          </button>
        </div>
        {error && <div className="notice" role="alert">{error}</div>}
        <>
            <article className="reading-story">
              <div className="story-meta"><span className="module-tag">Niveau {targetLevel}</span><span>{story.trim().split(/\s+/).length} Wörter</span></div>
              <p className="story-text">
                <GermanText text={story} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
              </p>
            </article>
            <form className="comprehension-form" onSubmit={(event) => void submitAnswers(event)}>
              <div className="module-panel-heading"><div><div className="eyebrow">Verständnis</div><h2>Drei Fragen zum Text</h2></div></div>
              {questions.map((question, index) => (
                <fieldset className="question-card" key={`${index}-${question.prompt}`}>
                  <legend><span>{index + 1}</span><GermanText text={question.prompt} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></legend>
                  {question.options.length > 0 ? (
                    <div className="answer-options">
                      {question.options.map((option) => (
                        <label className="answer-option" key={option}>
                          <input
                            type="radio"
                            name={`reading-answer-${index}`}
                            value={option}
                            checked={quiz.answers[index] === option}
                            onChange={() => setQuizState((current) => {
                              const sameLevel = current.level === targetLevel
                              const answers = sameLevel ? current.answers : Array(3).fill('')
                              return {
                                level: targetLevel,
                                answers: answers.map((value, position) => position === index ? option : value),
                                submitted: sameLevel ? current.submitted : false,
                                score: sameLevel ? current.score : null,
                              }
                            })}
                            disabled={quiz.submitted}
                            required
                          />
                          <GermanText text={option} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
                        </label>
                      ))}
                    </div>
                  ) : (
                    <input
                      className="answer-text-input"
                      value={quiz.answers[index] ?? ''}
                      onChange={(event) => setQuizState((current) => {
                        const sameLevel = current.level === targetLevel
                        const answers = sameLevel ? current.answers : Array(3).fill('')
                        return {
                          level: targetLevel,
                          answers: answers.map((value, position) => position === index ? event.target.value : value),
                          submitted: sameLevel ? current.submitted : false,
                          score: sameLevel ? current.score : null,
                        }
                      })}
                      disabled={quiz.submitted}
                      required
                      aria-label={`Antwort ${index + 1}`}
                    />
                  )}
                  {quiz.submitted && (
                    <div className={`answer-feedback ${normalized(quiz.answers[index] ?? '') === normalized(question.answer) ? 'correct' : 'incorrect'}`}>
                      {normalized(quiz.answers[index] ?? '') === normalized(question.answer) ? <Check size={14} /> : null}
                      Richtige Antwort: <GermanText text={question.answer} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
                      {question.explanation && <span><GermanText text={question.explanation} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></span>}
                    </div>
                  )}
                </fieldset>
              ))}
              {quiz.score !== null && <div className="notice success-notice" role="status">Dein Ergebnis: {quiz.score}%</div>}
              {!quiz.submitted && <button type="submit" className="button-primary">Antworten prüfen</button>}
            </form>
        </>
      </section>
    </div>
  )
}
