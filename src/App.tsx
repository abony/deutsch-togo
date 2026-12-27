import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardList,
  Flame,
  Headphones,
  LayoutDashboard,
  LogOut,
  Mic2,
  PenLine,
  Sparkles,
  Target,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import { supabase } from './lib/supabase'

const GermanText = lazy(() => import('./components/WordToken').then(({ GermanText }) => ({ default: GermanText })))
const VocabularyPage = lazy(() => import('./features/vocabulary/VocabularyPage'))
const ListeningPage = lazy(() => import('./features/listening/ListeningPage'))
const ReadingPage = lazy(() => import('./features/reading/ReadingPage'))
const WritingPage = lazy(() => import('./features/writing/WritingPage'))
const SpeakingPage = lazy(() => import('./features/speaking/SpeakingPage'))
const AiTutorPage = lazy(() => import('./features/tutor/AiTutorPage'))
const MiniTestPage = lazy(() => import('./features/testing/MiniTestPage'))
const TelcPrepPage = lazy(() => import('./features/telc/TelcPrepPage'))
const FriendsRoomPage = lazy(() => import('./features/friends/FriendsRoomPage'))
const SharePackButton = lazy(() => import('./features/sharing/SharePackButton'))
const PackImportPage = lazy(() => import('./features/sharing/PackImportPage'))

type Theme = 'light' | 'warm' | 'dark'
type Level = 'A1' | 'A2' | 'B1' | 'B2'
type TelcLevel = 'B1' | 'B2'
type Profile = {
  display_name?: string | null
  current_level?: Level | null
  target_level?: Level | null
  target_exam_date?: string | null
  exam_date?: string | null
  daily_word_pace?: number | null
  words_learned?: number | null
  theme_pref?: Theme | null
}
type Activity = {
  module: string | null
  mode?: string | null
  accuracy: number | null
  created_at: string
}

type WordLookupStats = Record<string, number>
type WordLookupHistory = Record<string, string[]>

function wordLookupStatsKey(userId: string): string {
  return `deutsch-studio-word-lookups:${userId}`
}

function wordLookupHistoryKey(userId: string): string {
  return `deutsch-studio-word-lookup-history:${userId}`
}

function readWordLookupStats(userId: string): WordLookupStats {
  try {
    const stored = localStorage.getItem(wordLookupStatsKey(userId))
    if (!stored) return {}
    const parsed: unknown = JSON.parse(stored)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return Object.fromEntries(
      Object.entries(parsed)
        .filter((entry): entry is [string, number] =>
          /^\d{4}-\d{2}-\d{2}$/u.test(entry[0]) &&
          typeof entry[1] === 'number' &&
          Number.isFinite(entry[1]) &&
          entry[1] >= 0,
        )
        .sort(([first], [second]) => first.localeCompare(second))
        .slice(-90),
    )
  } catch (reason) {
    console.warn('Word lookup stats could not be restored from local storage.', reason)
    return {}
  }
}

function readWordLookupHistory(userId: string): WordLookupHistory {
  try {
    const stored = localStorage.getItem(wordLookupHistoryKey(userId))
    if (!stored) return {}
    const parsed: unknown = JSON.parse(stored)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return Object.fromEntries(
      Object.entries(parsed)
        .filter((entry): entry is [string, string[]] =>
          /^\d{4}-\d{2}-\d{2}$/u.test(entry[0]) &&
          Array.isArray(entry[1]) &&
          entry[1].every((word) => typeof word === 'string'),
        )
        .map(([date, words]): [string, string[]] => [
          date,
          [...new Set(words.map((word) => word.trim().toLocaleLowerCase('de-DE')))],
        ])
        .sort(([first], [second]) => first.localeCompare(second))
        .slice(-90),
    )
  } catch (reason) {
    console.warn('Word lookup history could not be restored from local storage.', reason)
    return {}
  }
}

type NavItem = {
  label: string
  icon: LucideIcon
  group: 'main' | 'practice'
}
type ExamTaskId = 'wortschatz' | 'hoeren' | 'lesen' | 'schreiben' | 'sprechen'
type ExamTimer = {
  remainingSeconds: number
  elapsedSeconds: number
  targetEndTime: number | null
  startedAt: number | null
  startedElapsedSeconds: number | null
}
type ExamPlanState = {
  selectedMinutes: 60 | 90 | 120
  completed: Record<ExamTaskId, boolean>
  timers: Record<ExamTaskId, ExamTimer>
}

const levels: Level[] = ['A1', 'A2', 'B1', 'B2']
const levelVocabulary: Record<Level, number> = {
  A1: 650,
  A2: 1300,
  B1: 2500,
  B2: 4500,
}
const themeLabels: Record<Theme, string> = {
  light: 'Light Mode',
  warm: 'Warm Light Mode',
  dark: 'Dark Mode',
}
const studyModules = [
  { label: 'Wortschatz', key: 'wortschatz', icon: BookOpen, dailyGoal: 10, unit: 'Wörter' },
  { label: 'Hören', key: 'hoeren', icon: Headphones, dailyGoal: 1, unit: 'Übung' },
  { label: 'Lesen', key: 'lesen', icon: BookOpen, dailyGoal: 1, unit: 'Geschichte' },
  { label: 'Schreiben', key: 'schreiben', icon: PenLine, dailyGoal: 1, unit: 'Text' },
  { label: 'Sprechen', key: 'sprechen', icon: Mic2, dailyGoal: 1, unit: 'Übung' },
  { label: 'AI Tutor', key: 'ai-tutor', icon: Sparkles, dailyGoal: 3, unit: 'Fragen' },
]
const navigation: NavItem[] = [
  { label: 'Dashboard', icon: LayoutDashboard, group: 'main' },
  { label: 'Wortschatz', icon: BookOpen, group: 'practice' },
  { label: 'telc Modelltest', icon: ClipboardList, group: 'practice' },
  { label: 'Hören', icon: Headphones, group: 'practice' },
  { label: 'Lesen', icon: BookOpen, group: 'practice' },
  { label: 'Schreiben', icon: PenLine, group: 'practice' },
  { label: 'Sprechen', icon: Mic2, group: 'practice' },
  { label: 'AI Tutor', icon: Sparkles, group: 'practice' },
  { label: 'Mini-Test', icon: ClipboardList, group: 'practice' },
  { label: 'Freundesraum', icon: UsersRound, group: 'practice' },
]
const trainingPages = navigation.filter(
  (item) => !['Dashboard', 'Wortschatz', 'telc Modelltest', 'Freundesraum'].includes(item.label),
)
const primaryNavigation: Array<{
  label: string
  mobileLabel: string
  icon: LucideIcon
  page?: string
}> = [
  { label: 'Dashboard', mobileLabel: 'Start', icon: LayoutDashboard, page: 'Dashboard' },
  { label: 'Wortschatz', mobileLabel: 'Wörter', icon: BookOpen, page: 'Wortschatz' },
  { label: 'telc Modelltest', mobileLabel: 'telc', icon: ClipboardList, page: 'telc Modelltest' },
  { label: 'Training', mobileLabel: 'Üben', icon: Headphones },
  { label: 'Freundesraum', mobileLabel: 'Raum', icon: UsersRound, page: 'Freundesraum' },
]

function getStoredTheme(): Theme {
  const savedTheme = localStorage.getItem('deutsch-studio-theme')
  return savedTheme === 'warm' || savedTheme === 'dark' ? savedTheme : 'light'
}

function getStoredTelcLevel(): TelcLevel {
  try {
    return localStorage.getItem('deutsch-togo-telc-level') === 'B2' ? 'B2' : 'B1'
  } catch {
    return 'B1'
  }
}

function getStoredActivePage(): string {
  try {
    const stored = sessionStorage.getItem('deutsch-studio-active-page')
    return navigation.some((item) => item.label === stored) ? stored! : 'Dashboard'
  } catch {
    return 'Dashboard'
  }
}

function getTodayStart(): string {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return today.toISOString()
}

function moduleKey(value: string | null | undefined): string {
  const normalized = (value ?? '').toLowerCase().replaceAll('ä', 'a').replaceAll('ö', 'o').replaceAll('ü', 'u')
  if (normalized.includes('wort') || normalized.includes('vocab')) return 'wortschatz'
  if (normalized.includes('hor') || normalized.includes('listen')) return 'hoeren'
  if (normalized.includes('les') || normalized.includes('read')) return 'lesen'
  if (normalized.includes('schreib') || normalized.includes('writ')) return 'schreiben'
  if (normalized.includes('sprech') || normalized.includes('speak')) return 'sprechen'
  if (normalized.includes('tutor')) return 'ai-tutor'
  return normalized
}

function formatDate(dateString?: string | null): string {
  if (!dateString) return 'Noch nicht festgelegt'
  return new Intl.DateTimeFormat('de-DE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${dateString}T12:00:00`))
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getExamDate(profile: Profile | null): string | null {
  if (profile && Object.prototype.hasOwnProperty.call(profile, 'exam_date')) {
    return profile.exam_date ?? null
  }
  return profile?.target_exam_date ?? null
}

function getExamDateColumn(profile: Profile | null): 'exam_date' | 'target_exam_date' {
  return profile && Object.prototype.hasOwnProperty.call(profile, 'exam_date')
    ? 'exam_date'
    : 'target_exam_date'
}

const examTaskIds: ExamTaskId[] = ['wortschatz', 'hoeren', 'lesen', 'schreiben', 'sprechen']
const examTaskBaseMinutes: Record<ExamTaskId, number> = {
  wortschatz: 20,
  hoeren: 25,
  lesen: 25,
  schreiben: 25,
  sprechen: 25,
}

function examTaskSeconds(id: ExamTaskId, selectedMinutes: number): number {
  return Math.round(examTaskBaseMinutes[id] * selectedMinutes * 60 / 120)
}

function createExamPlan(selectedMinutes: 60 | 90 | 120 = 120): ExamPlanState {
  return {
    selectedMinutes,
    completed: { wortschatz: false, hoeren: false, lesen: false, schreiben: false, sprechen: false },
    timers: Object.fromEntries(examTaskIds.map((id) => [
      id,
      {
        remainingSeconds: examTaskSeconds(id, selectedMinutes),
        elapsedSeconds: 0,
        targetEndTime: null,
        startedAt: null,
        startedElapsedSeconds: null,
      },
    ])) as Record<ExamTaskId, ExamTimer>,
  }
}

function getTimerRemaining(timer: ExamTimer, now: number): number {
  return timer.targetEndTime === null
    ? timer.remainingSeconds
    : Math.max(0, Math.ceil((timer.targetEndTime - now) / 1000))
}

function getTimerElapsed(timer: ExamTimer, now: number): number {
  if (timer.targetEndTime === null || timer.startedAt === null || timer.startedElapsedSeconds === null) {
    return timer.elapsedSeconds
  }
  const runLimit = Math.ceil((timer.targetEndTime - timer.startedAt) / 1000)
  return timer.startedElapsedSeconds + Math.min(runLimit, Math.floor((now - timer.startedAt) / 1000))
}

function pauseExamTimer(timer: ExamTimer, now: number): ExamTimer {
  return {
    remainingSeconds: getTimerRemaining(timer, now),
    elapsedSeconds: getTimerElapsed(timer, now),
    targetEndTime: null,
    startedAt: null,
    startedElapsedSeconds: null,
  }
}

function examPlanStorageKey(userId: string, dateKey: string): string {
  return `deutsch-studio-exam-plan:${userId}:${dateKey}`
}

function loadExamPlan(storageKey: string): ExamPlanState {
  const fallback = createExamPlan()
  try {
    const stored = localStorage.getItem(storageKey)
    if (!stored) return fallback
    const parsed: unknown = JSON.parse(stored)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback
    const record = parsed as Partial<ExamPlanState>
    const selectedMinutes = record.selectedMinutes === 60 || record.selectedMinutes === 90
      ? record.selectedMinutes
      : 120
    const plan = createExamPlan(selectedMinutes)
    if (record.completed && typeof record.completed === 'object') {
      for (const id of examTaskIds) {
        if (typeof record.completed[id] === 'boolean') plan.completed[id] = record.completed[id]
      }
    }
    if (record.timers && typeof record.timers === 'object') {
      const now = Date.now()
      for (const id of examTaskIds) {
        const saved = record.timers[id]
        if (!saved || typeof saved !== 'object') continue
        const isRunning = Number.isFinite(saved.targetEndTime) &&
          Number.isFinite(saved.startedAt) &&
          Number.isFinite(saved.startedElapsedSeconds)
        const timer = isRunning
          ? {
              ...saved,
              remainingSeconds: getTimerRemaining(saved, now),
              elapsedSeconds: getTimerElapsed(saved, now),
            }
          : {
              ...plan.timers[id],
              ...saved,
              remainingSeconds: Math.max(0, Number.isFinite(saved.remainingSeconds) ? saved.remainingSeconds : plan.timers[id].remainingSeconds),
              elapsedSeconds: Math.max(0, Number.isFinite(saved.elapsedSeconds) ? saved.elapsedSeconds : 0),
              targetEndTime: null,
              startedAt: null,
              startedElapsedSeconds: null,
            }
        plan.timers[id] = timer
        if (isRunning && timer.remainingSeconds === 0) {
          plan.completed[id] = true
          plan.timers[id] = pauseExamTimer(timer, now)
        }
      }
    }
    return plan
  } catch (reason) {
    console.warn('Exam plan could not be restored from local storage.', reason)
    return fallback
  }
}

function formatTimer(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

function playCompletionChime(contextRef: { current: AudioContext | null }) {
  try {
    const context = contextRef.current ?? new window.AudioContext()
    contextRef.current = context
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const start = context.currentTime
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(660, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.11, start + 0.04)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(start)
    oscillator.stop(start + 0.56)
  } catch (reason) {
    console.warn('The exam timer completion chime could not be played.', reason)
  }
}

function getPackIdFromPath(): string | null {
  const match = window.location.pathname.match(/^\/pack\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

function App() {
  const [theme, setTheme] = useState<Theme>(getStoredTheme)
  const [telcLevel, setTelcLevel] = useState<TelcLevel>(getStoredTelcLevel)
  const [user, setUser] = useState<User | null>(null)
  const userIdRef = useRef<string | null>(null)
  const targetLevelRequest = useRef(0)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [deckWordCount, setDeckWordCount] = useState<number | null>(null)
  const [wordLookupStats, setWordLookupStats] = useState<WordLookupStats>({})
  const wordLookupStatsRef = useRef<WordLookupStats>({})
  const wordLookupHistoryRef = useRef<WordLookupHistory>({})
  const [activities, setActivities] = useState<Activity[]>([])
  const [activePage, setActivePage] = useState(getStoredActivePage)
  const [trainingMenuOpen, setTrainingMenuOpen] = useState(false)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [loadingProfile, setLoadingProfile] = useState(Boolean(supabase))
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [onboardingOpen, setOnboardingOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [profileEditing, setProfileEditing] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [today] = useState(() => new Date())
  const [yesterdayKey] = useState(() => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    return getLocalDateKey(yesterday)
  })
  const [packId, setPackId] = useState(getPackIdFromPath)

  useEffect(() => {
    const handlePopState = () => setPackId(getPackIdFromPath())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (!trainingMenuOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTrainingMenuOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [trainingMenuOpen])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('deutsch-studio-theme', theme)
  }, [theme])

  useEffect(() => {
    try {
      localStorage.setItem('deutsch-togo-telc-level', telcLevel)
    } catch (reason) {
      console.warn('telc exam level could not be saved to local storage.', reason)
    }
  }, [telcLevel])

  useEffect(() => {
    try {
      sessionStorage.setItem('deutsch-studio-active-page', activePage)
    } catch (reason) {
      console.warn('Active page could not be saved for this browser session.', reason)
    }
  }, [activePage])

  useEffect(() => {
    if (!supabase) return

    function applySessionUser(nextUser: User | null) {
      if (userIdRef.current === (nextUser?.id ?? null)) return
      targetLevelRequest.current += 1
      userIdRef.current = nextUser?.id ?? null
      setUser(nextUser)
      setLoadingProfile(Boolean(nextUser))
      setProfile(null)
      setDeckWordCount(null)
      const nextLookupStats = nextUser ? readWordLookupStats(nextUser.id) : {}
      wordLookupStatsRef.current = nextLookupStats
      setWordLookupStats(nextLookupStats)
      wordLookupHistoryRef.current = nextUser ? readWordLookupHistory(nextUser.id) : {}
      setActivities([])
      setOnboardingOpen(false)
      setError('')
      if (!nextUser) setActivePage('Dashboard')
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      applySessionUser(session?.user ?? null)
    })

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message)
      applySessionUser(data.session?.user ?? null)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!supabase || !user) return

    let active = true

    async function loadUserData() {
      const [profileResult, activityResult, deckCountResult] = await Promise.all([
        supabase!
          .from('profiles')
          .select('*')
          .eq('id', user!.id)
          .maybeSingle(),
        supabase!
          .from('study_activity')
          .select('module, mode, accuracy, created_at')
          .eq('user_id', user!.id)
          .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
          .order('created_at', { ascending: false }),
        supabase!
          .from('user_deck')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user!.id),
      ])

      if (!active) return
      if (profileResult.error) {
        setError(`Profil konnte nicht geladen werden: ${profileResult.error.message}`)
      } else {
        const nextProfile = profileResult.data as Profile | null
        setProfile(nextProfile)
        if (nextProfile?.theme_pref === 'light' || nextProfile?.theme_pref === 'warm' || nextProfile?.theme_pref === 'dark') {
          setTheme(nextProfile.theme_pref)
        }
        setOnboardingOpen(!nextProfile?.display_name)
      }

      if (activityResult.error) {
        setError((current) =>
          current
            ? `${current} · Lernaktivitäten konnten nicht geladen werden: ${activityResult.error.message}`
            : `Lernaktivitäten konnten nicht geladen werden: ${activityResult.error.message}`,
        )
      } else {
        setActivities((activityResult.data ?? []) as Activity[])
      }
      if (deckCountResult.error) {
        setError((current) =>
          current
            ? `${current} · Wortschatzzahl konnte nicht geladen werden: ${deckCountResult.error.message}`
            : `Wortschatzzahl konnte nicht geladen werden: ${deckCountResult.error.message}`,
        )
      } else {
        setDeckWordCount(deckCountResult.count ?? 0)
      }
      setLoadingProfile(false)
    }

    void loadUserData()
    return () => {
      active = false
    }
  }, [user])

  const dailyActivities = useMemo(() => {
    const dayStart = getTodayStart()
    return activities.reduce<Record<string, number>>((totals, activity) => {
      if (activity.created_at >= dayStart) {
        const key = moduleKey(activity.module ?? activity.mode)
        totals[key] = (totals[key] ?? 0) + 1
      }
      return totals
    }, {})
  }, [activities])
  const dailyGoalTotal = studyModules.reduce((total, module) => total + module.dailyGoal, 0)
  const dailyProgressCount = studyModules.reduce(
    (total, module) => total + Math.min(dailyActivities[module.key] ?? 0, module.dailyGoal),
    0,
  )
  const dailyProgressPercent = Math.round((dailyProgressCount / dailyGoalTotal) * 100)
  const lookupsToday = wordLookupStats[getLocalDateKey()] ?? 0
  const lookupsYesterday = wordLookupStats[yesterdayKey] ?? 0

  function recordWordLookup(word: string) {
    if (!user) return
    const todayKey = getLocalDateKey()
    const normalizedWord = word.trim().toLocaleLowerCase('de-DE')
    if (!normalizedWord) return
    const todayWords = wordLookupHistoryRef.current[todayKey] ?? []
    if (todayWords.includes(normalizedWord)) return

    const nextHistory = {
      ...wordLookupHistoryRef.current,
      [todayKey]: [...todayWords, normalizedWord],
    }
    const prunedHistory = Object.fromEntries(
      Object.entries(nextHistory).sort(([first], [second]) => first.localeCompare(second)).slice(-90),
    )
    wordLookupHistoryRef.current = prunedHistory

    const nextStats = {
      ...wordLookupStatsRef.current,
      [todayKey]: (wordLookupStatsRef.current[todayKey] ?? 0) + 1,
    }
    const prunedStats = Object.fromEntries(Object.entries(nextStats).sort(([first], [second]) => first.localeCompare(second)).slice(-90))
    wordLookupStatsRef.current = prunedStats
    setWordLookupStats(prunedStats)
    try {
      localStorage.setItem(wordLookupStatsKey(user.id), JSON.stringify(prunedStats))
      localStorage.setItem(wordLookupHistoryKey(user.id), JSON.stringify(prunedHistory))
    } catch (reason) {
      console.warn('Word lookup statistics could not be saved to local storage.', reason)
    }
  }

  const readiness = useMemo(() => {
    return studyModules.map((module) => {
      const scores = activities
        .filter((activity) => moduleKey(activity.module ?? activity.mode) === module.key && activity.accuracy !== null)
        .map((activity) => {
          const value = Number(activity.accuracy)
          return value <= 1 ? value * 100 : value
        })
      const average = scores.length
        ? Math.round(scores.reduce((total, score) => total + score, 0) / scores.length)
        : null
      return { ...module, average, attempts: scores.length }
    })
  }, [activities])

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setError('')
    setNotice('')
    const formData = new FormData(event.currentTarget)
    const email = String(formData.get('email') ?? '').trim()
    const password = String(formData.get('password') ?? '')

    const result =
      authMode === 'signup'
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password })

    if (result.error) {
      setError(result.error.message)
    } else if (authMode === 'signup' && !result.data.session) {
      setNotice('Fast geschafft! Bitte bestätige deine E-Mail-Adresse über den Link in deinem Postfach.')
    }
  }

  async function saveOnboarding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !user) return
    setError('')
    const data = new FormData(event.currentTarget)
    const displayName = String(data.get('displayName') ?? '').trim()
    const currentLevel = String(data.get('currentLevel')) as Level
    const targetLevel = String(data.get('targetLevel')) as Level
    const targetExamDate = String(data.get('targetExamDate') ?? '')
    const daysRemaining = Math.max(
      1,
      Math.ceil((new Date(`${targetExamDate}T12:00:00`).getTime() - Date.now()) / 86_400_000),
    )
    const remainingWords = Math.max(
      0,
      levelVocabulary[targetLevel] - levelVocabulary[currentLevel],
    )
    const dailyWordPace = Math.ceil(remainingWords / daysRemaining)
    const values: Profile = {
      display_name: displayName,
      current_level: currentLevel,
      target_level: targetLevel,
      daily_word_pace: dailyWordPace,
      theme_pref: theme,
    }
    values[getExamDateColumn(profile)] = targetExamDate

    const { error: saveError } = await supabase
      .from('profiles')
      .upsert({ id: user.id, ...values }, { onConflict: 'id' })
    if (saveError) {
      setError(`Dein Profil konnte nicht gespeichert werden: ${saveError.message}`)
      return
    }
    setProfile(values)
    setOnboardingOpen(false)
    setNotice('Dein Lernziel ist gespeichert. Viel Erfolg!')
  }

  async function saveProfileEdits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !user) return
    setSavingProfile(true)
    setError('')
    const data = new FormData(event.currentTarget)
    const displayName = String(data.get('displayName') ?? '').trim()
    const currentLevel = String(data.get('currentLevel')) as Level
    const targetLevel = String(data.get('targetLevel')) as Level
    const targetExamDate = String(data.get('targetExamDate') ?? '') || null
    const daysRemaining = targetExamDate
      ? Math.max(1, Math.ceil((new Date(`${targetExamDate}T12:00:00`).getTime() - Date.now()) / 86_400_000))
      : 1
    const remainingWords = Math.max(0, levelVocabulary[targetLevel] - levelVocabulary[currentLevel])
    const values: Profile = {
      display_name: displayName,
      current_level: currentLevel,
      target_level: targetLevel,
      daily_word_pace: Math.ceil(remainingWords / daysRemaining),
    }
    values[getExamDateColumn(profile)] = targetExamDate

    const { error: saveError } = await supabase
      .from('profiles')
      .update(values)
      .eq('id', user.id)
    if (saveError) {
      setError(`Dein Profil konnte nicht gespeichert werden: ${saveError.message}`)
      setSavingProfile(false)
      return
    }

    setProfile((current) => ({ ...current, ...values }))
    setProfileEditing(false)
    setAccountOpen(true)
    setNotice('Dein Profil wurde aktualisiert.')
    setSavingProfile(false)
  }

  async function changeTheme(nextTheme: Theme) {
    setTheme(nextTheme)
    setError('')
    if (!supabase || !user || !profile?.display_name) return
    const { error: saveError } = await supabase
      .from('profiles')
      .upsert({ id: user.id, theme_pref: nextTheme }, { onConflict: 'id' })
    if (saveError) setError(`Theme-Einstellung konnte nicht gespeichert werden: ${saveError.message}`)
    else setProfile((current) => (current ? { ...current, theme_pref: nextTheme } : current))
  }

  async function changeTargetLevel(nextLevel: Level) {
    if (!supabase || !user || !profile) return
    const previousLevel = profile.target_level ?? 'A2'
    if (nextLevel === previousLevel) return

    const currentLevel = profile.current_level ?? 'A1'
    const examDate = getExamDate(profile)
    const remainingDays = examDate
      ? Math.max(1, Math.ceil((new Date(`${examDate}T12:00:00`).getTime() - Date.now()) / 86_400_000))
      : 1
    const remainingWords = Math.max(0, levelVocabulary[nextLevel] - levelVocabulary[currentLevel])
    const dailyWordPace = Math.ceil(remainingWords / remainingDays)
    const requestId = ++targetLevelRequest.current
    const requestUserId = user.id
    setError('')
    setProfile((current) => current ? { ...current, target_level: nextLevel, daily_word_pace: dailyWordPace } : current)

    const { error: saveError } = await supabase
      .from('profiles')
      .update({ target_level: nextLevel, daily_word_pace: dailyWordPace })
      .eq('id', user.id)
    if (saveError && requestId === targetLevelRequest.current && userIdRef.current === requestUserId) {
      setProfile((current) => current
        ? { ...current, target_level: previousLevel, daily_word_pace: profile.daily_word_pace }
        : current)
      setError(`Zielniveau konnte nicht gespeichert werden: ${saveError.message}`)
    }
  }

  async function signOut() {
    if (!supabase) return
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) setError(`Abmelden fehlgeschlagen: ${signOutError.message}`)
  }

  async function switchAccount() {
    setAccountOpen(false)
    setProfileEditing(false)
    setAuthMode('login')
    setNotice('')
    await signOut()
  }

  function addActivity(activity: Activity) {
    setActivities((current) => [activity, ...current])
  }

  function navigateTo(page: string) {
    setActivePage(page)
    setNotice('')
    setTrainingMenuOpen(false)
  }

  function renderPrimaryNavigation(mobile: boolean) {
    return primaryNavigation.map((item) => {
      const Icon = item.icon
      const isTraining = !item.page
      const isActive = isTraining
        ? trainingPages.some((page) => page.label === activePage)
        : activePage === item.page
      const renderTrainingPages = () => trainingPages.map((page) => {
        const PageIcon = page.icon
        return (
          <button
            type="button"
            className={`nav-item nav-subitem ${activePage === page.label ? 'active' : ''}`}
            key={page.label}
            onClick={() => navigateTo(page.label)}
            aria-current={activePage === page.label ? 'page' : undefined}
          >
            <PageIcon size={16} strokeWidth={1.8} />
            <span>{page.label}</span>
          </button>
        )
      })

      return (
        <div className={`primary-nav-group ${isTraining && trainingMenuOpen ? 'expanded' : ''}`} key={item.label}>
          <button
            type="button"
            className={`nav-item ${mobile ? 'mobile-nav-item' : ''} ${isActive ? 'active' : ''}`}
            onClick={() => {
              if (isTraining) setTrainingMenuOpen((open) => !open)
              else if (item.page) navigateTo(item.page)
            }}
            aria-current={!isTraining && isActive ? 'page' : undefined}
            aria-expanded={isTraining ? trainingMenuOpen : undefined}
            aria-controls={isTraining && trainingMenuOpen ? `training-menu-${mobile ? 'mobile' : 'desktop'}` : undefined}
            aria-label={mobile && isTraining ? `Training ${trainingMenuOpen ? 'schließen' : 'öffnen'}` : undefined}
          >
            <Icon size={17} strokeWidth={1.8} />
            <span>{mobile ? item.mobileLabel : item.label}</span>
          </button>
          {isTraining && trainingMenuOpen && (
            mobile ? (
              <div className="training-submenu mobile-training-menu" id="training-menu-mobile" role="group" aria-label="Training">
                <div className="mobile-training-heading">
                  <strong>Training</strong>
                  <button type="button" className="icon-button" onClick={() => setTrainingMenuOpen(false)} aria-label="Training schließen">
                    <X size={15} />
                  </button>
                </div>
                {renderTrainingPages()}
              </div>
            ) : (
              <div className="training-submenu" id="training-menu-desktop" role="group" aria-label="Training">
                {renderTrainingPages()}
              </div>
            )
          )}
        </div>
      )
    })
  }

  if (loading) {
    return <div className="loading-page"><div className="spinner" aria-label="Lädt" /></div>
  }

  if (!supabase) {
    return (
      <div className="auth-page">
        <section className="auth-card">
          <Brand />
          <h1>Supabase verbinden</h1>
          <p>Für die Anmeldung fehlen die Supabase-Konfigurationswerte.</p>
          <div className="notice" style={{ marginTop: 20 }}>
            Setze <code>VITE_SUPABASE_URL</code> und <code>VITE_SUPABASE_ANON_KEY</code> in deiner lokalen <code>.env</code>.
          </div>
        </section>
      </div>
    )
  }

  if (!user) {
    return (
      <AuthScreen
        mode={authMode}
        setMode={setAuthMode}
        onSubmit={submitAuth}
        error={error}
        notice={notice}
      />
    )
  }

  if (loadingProfile) {
    return <div className="loading-page"><div className="spinner" aria-label="Profil wird geladen" /></div>
  }

  const displayName = profile?.display_name || user.email?.split('@')[0] || 'Lernende:r'
  const currentLevel = profile?.current_level ?? 'A1'
  const targetLevel = profile?.target_level ?? 'A2'
  const examDate = getExamDate(profile)
  const currentWords = deckWordCount ?? Number(profile?.words_learned ?? 0)
  const targetWords = levelVocabulary[targetLevel]
  const totalDays = examDate
    ? Math.max(
        1,
        Math.ceil(
          (new Date(`${examDate}T12:00:00`).getTime() -
            new Date(user.created_at).getTime()) /
            86_400_000,
        ),
      )
    : 1
  const elapsedDays = examDate
    ? Math.max(0, Math.ceil((today.getTime() - new Date(user.created_at).getTime()) / 86_400_000))
    : 0
  const expectedWords = Math.round(
    Math.max(0, targetWords - levelVocabulary[currentLevel]) * Math.min(1, elapsedDays / totalDays),
  )
  const paceDifference = currentWords - expectedWords
  const paceStatus = currentWords === 0 && expectedWords === 0
    ? 'on-track'
    : paceDifference > 25
      ? 'ahead'
      : paceDifference < -25
        ? 'behind'
        : 'on-track'
  const paceStatusText =
    paceStatus === 'ahead' ? 'Du liegst vor deinem Zeitplan' :
      paceStatus === 'behind' ? 'Dein Lernziel braucht etwas mehr Fokus' :
        'Du bist auf einem guten Weg'
  const examDateLabel = formatDate(examDate)
  const wordGoal = profile?.daily_word_pace ?? 0

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <div className="nav-label">Dein Lernbereich</div>
        <nav className="nav-list" aria-label="Hauptnavigation">
          {renderPrimaryNavigation(false)}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-progress-card">
            <div className="sidebar-progress-heading"><strong>Tagesfortschritt</strong><span>{dailyProgressCount}/{dailyGoalTotal}</span></div>
            <div className="sidebar-progress-track" role="progressbar" aria-label="Tagesfortschritt" aria-valuenow={dailyProgressPercent} aria-valuemin={0} aria-valuemax={100}>
              <div style={{ width: `${dailyProgressPercent}%` }} />
            </div>
            <small>{dailyProgressPercent}% des Tagesziels</small>
          </div>
          <div className="streak-card">
            <div className="eyebrow">Deine Routine</div>
            <div className="streak-row"><Flame size={17} /> Heute ist ein guter Tag zum Üben</div>
          </div>
          <div className="sidebar-user">
            <button
              type="button"
              className="account-avatar-button"
              onClick={() => setAccountOpen(true)}
              aria-label="Konto öffnen"
              aria-haspopup="dialog"
            >
              <span className="avatar">{getInitials(displayName)}</span>
            </button>
            <div className="user-copy">
              <strong>{displayName}</strong>
              <span>{currentLevel} · Ziel {targetLevel}</span>
            </div>
            <button type="button" className="icon-button" onClick={() => void signOut()} title="Abmelden" aria-label="Abmelden">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">Deutsch ToGo <ChevronRight size={13} /> <strong>{activePage}</strong></div>
          <div className="top-actions">
            <div className="telc-level-switch" role="group" aria-label="telc Prüfungsniveau">
              {(['B1', 'B2'] as const).map((level) => (
                <button
                  type="button"
                  key={level}
                  className={telcLevel === level ? 'active' : ''}
                  aria-pressed={telcLevel === level}
                  onClick={() => setTelcLevel(level)}
                >
                  telc {level}
                </button>
              ))}
            </div>
            <select
              className="level-select"
              value={targetLevel}
              onChange={(event) => void changeTargetLevel(event.target.value as Level)}
              aria-label="Zielniveau ändern"
            >
              {levels.map((level) => <option key={level} value={level}>{level}</option>)}
            </select>
            <select
              className="theme-select"
              value={theme}
              onChange={(event) => void changeTheme(event.target.value as Theme)}
              aria-label="Farbschema wählen"
            >
              {(Object.keys(themeLabels) as Theme[]).map((themeName) => (
                <option key={themeName} value={themeName}>{themeLabels[themeName]}</option>
              ))}
            </select>
            <button
              type="button"
              className="account-avatar-button"
              onClick={() => setAccountOpen(true)}
              aria-label="Konto öffnen"
              aria-haspopup="dialog"
            >
              <span className="avatar">{getInitials(displayName)}</span>
            </button>
          </div>
        </header>

        <div className="content">
          <section className="learning-stats-bar" aria-label="Persönliche Lernstatistik">
            <div><span>Suchanfragen gestern</span><strong>{lookupsYesterday}</strong></div>
            <div><span>Suchanfragen heute</span><strong>{lookupsToday}</strong></div>
            <div><span>Im Wortschatz</span><strong>{currentWords}</strong></div>
            <div><span>Fortschritt heute</span><strong>{dailyProgressCount}/{dailyGoalTotal} · {dailyProgressPercent}%</strong></div>
            <small>Jedes unterschiedliche Wort wird pro Tag einmal gezählt.</small>
          </section>
          {error && <div className="notice" role="alert">{error}</div>}
          {notice && <div className="notice success-notice" role="status">{notice}</div>}
          <Suspense fallback={<div className="module-empty"><span className="spinner" /> Lernbereich wird geladen …</div>}>
          {packId ? (
            <PackImportPage
              client={supabase}
              userId={user.id}
              targetLevel={targetLevel}
              packId={packId}
              onBack={() => {
                window.history.pushState(null, '', '/')
                setPackId(null)
                setActivePage('Dashboard')
              }}
              onError={setError}
            />
          ) : activePage === 'Dashboard' ? (
            <Dashboard
              key={user.id}
              client={supabase}
              userId={user.id}
              displayName={displayName}
              targetLevel={targetLevel}
              targetWords={targetWords}
              currentWords={currentWords}
              wordGoal={wordGoal}
              examDateLabel={examDateLabel}
              paceStatus={paceStatus}
              paceStatusText={paceStatusText}
              dailyActivities={dailyActivities}
              dailyProgressCount={dailyProgressCount}
              dailyGoalTotal={dailyGoalTotal}
              dailyProgressPercent={dailyProgressPercent}
              readiness={readiness}
              today={today}
              examDate={examDate}
              examDateColumn={getExamDateColumn(profile)}
              onExamDateChange={(nextDate) => setProfile((current) => {
                if (!current) return current
                const dateColumn = getExamDateColumn(current)
                return { ...current, [dateColumn]: nextDate }
              })}
              onNavigate={setActivePage}
              onError={setError}
              onStart={() => setActivePage('Wortschatz')}
            />
          ) : activePage === 'Wortschatz' ? (
            <VocabularyPage
              client={supabase}
              userId={user.id}
              targetLevel={targetLevel}
              onDeckCountChange={setDeckWordCount}
              onWordLookup={recordWordLookup}
              onError={setError}
              onActivity={addActivity}
            />
          ) : activePage === 'telc Modelltest' ? (
            <TelcPrepPage
              key={`${user.id}-${telcLevel}`}
              client={supabase}
              userId={user.id}
              level={telcLevel}
              onError={setError}
            />
          ) : activePage === 'Hören' ? (
            <ListeningPage key={`${user.id}-${targetLevel}`} client={supabase} userId={user.id} targetLevel={targetLevel} onError={setError} onActivity={addActivity} />
          ) : activePage === 'Lesen' ? (
            <ReadingPage client={supabase} userId={user.id} targetLevel={targetLevel} onError={setError} onActivity={addActivity} />
          ) : activePage === 'Schreiben' ? (
            <WritingPage key={`${user.id}-${targetLevel}`} client={supabase} userId={user.id} targetLevel={targetLevel} onError={setError} onActivity={addActivity} />
          ) : activePage === 'Sprechen' ? (
            <SpeakingPage key={`${user.id}-${targetLevel}`} client={supabase} userId={user.id} targetLevel={targetLevel} onError={setError} onActivity={addActivity} />
          ) : activePage === 'AI Tutor' ? (
            <AiTutorPage
              key={user.id}
              client={supabase}
              userId={user.id}
              targetLevel={targetLevel}
              onError={setError}
              onActivity={addActivity}
            />
          ) : activePage === 'Mini-Test' ? (
            <MiniTestPage client={supabase} userId={user.id} targetLevel={targetLevel} onError={setError} onActivity={addActivity} />
          ) : activePage === 'Freundesraum' ? (
            <FriendsRoomPage client={supabase} userId={user.id} displayName={displayName} targetLevel={targetLevel} activePillar={activePage} onError={setError} />
          ) : (
            <div className="module-empty">Dieser Bereich wurde nicht gefunden.</div>
          )}
          </Suspense>
        </div>
      </main>

      <nav className="mobile-nav" aria-label="Mobile Hauptnavigation">
        {renderPrimaryNavigation(true)}
      </nav>

      {onboardingOpen && (
        <div className="modal-backdrop">
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
            <div className="eyebrow">Dein Lernplan</div>
            <h2 id="onboarding-title">Schön, dass du da bist!</h2>
            <p>Ein paar Details helfen uns, deinen Weg zum nächsten Deutsch-Zertifikat zu planen.</p>
            <form className="onboarding-form" onSubmit={(event) => void saveOnboarding(event)}>
              <div className="field">
                <label htmlFor="displayName">Anzeigename</label>
                <input id="displayName" name="displayName" autoComplete="name" required maxLength={70} placeholder="Wie sollen wir dich nennen?" />
              </div>
              <div className="form-row">
                <div className="field">
                  <label htmlFor="currentLevel">Aktuelles Niveau</label>
                  <select id="currentLevel" name="currentLevel" defaultValue="A1">
                    {levels.filter((level) => level !== 'B2').map((level) => <option key={level}>{level}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="targetLevel">Zielniveau</label>
                  <select id="targetLevel" name="targetLevel" defaultValue="A2">
                    {levels.filter((level) => level !== 'A1').map((level) => <option key={level}>{level}</option>)}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="targetExamDate">Geplanter Prüfungstermin</label>
                <input
                  id="targetExamDate"
                  name="targetExamDate"
                  type="date"
                  min={today.toISOString().slice(0, 10)}
                  required
                />
              </div>
              {error && <div className="notice" role="alert">{error}</div>}
              <button type="submit" className="button-primary">Lernplan erstellen <ArrowRight size={15} /></button>
            </form>
          </section>
        </div>
      )}
      {accountOpen && (
        <div className="modal-backdrop" onClick={() => setAccountOpen(false)}>
          <section
            className="modal account-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="account-modal-heading">
              <div>
                <div className="eyebrow">Mein Konto</div>
                <h2 id="account-title">Konto verwalten</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Schließen" onClick={() => setAccountOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="account-identity">
              <div className="avatar">{getInitials(displayName)}</div>
              <div><strong>{displayName}</strong><span>{user.email}</span></div>
            </div>
            <div className="account-profile-summary">
              <span>Aktuelles Niveau <strong>{currentLevel}</strong></span>
              <span>Zielniveau <strong>{targetLevel}</strong></span>
              <span>Prüfungstermin <strong>{examDateLabel}</strong></span>
            </div>
            <div className="account-actions">
              <button
                type="button"
                className="button-secondary account-action"
                onClick={() => {
                  setAccountOpen(false)
                  setProfileEditing(true)
                }}
              >
                <UserRound size={15} /> Profil bearbeiten
              </button>
              <button
                type="button"
                className="button-secondary account-action"
                onClick={() => {
                  setAccountOpen(false)
                  void signOut()
                }}
              >
                <LogOut size={15} /> Abmelden (Sign Out)
              </button>
              <button type="button" className="button-secondary account-action" onClick={() => void switchAccount()}>
                Konto wechseln / Neues Konto erstellen
              </button>
            </div>
          </section>
        </div>
      )}
      {profileEditing && (
        <div className="modal-backdrop" onClick={() => setProfileEditing(false)}>
          <section
            className="modal account-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-edit-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="account-modal-heading">
              <div>
                <div className="eyebrow">Kontoeinstellungen</div>
                <h2 id="profile-edit-title">Profil bearbeiten</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Schließen" onClick={() => setProfileEditing(false)}>
                <X size={16} />
              </button>
            </div>
            <form className="onboarding-form" onSubmit={(event) => void saveProfileEdits(event)}>
              <div className="field">
                <label htmlFor="account-display-name">Anzeigename</label>
                <input id="account-display-name" name="displayName" autoComplete="name" required maxLength={70} defaultValue={displayName} />
              </div>
              <div className="form-row">
                <div className="field">
                  <label htmlFor="account-current-level">Aktuelles Niveau</label>
                  <select id="account-current-level" name="currentLevel" defaultValue={currentLevel}>
                    {levels.map((level) => <option key={level}>{level}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="account-target-level">Zielniveau</label>
                  <select id="account-target-level" name="targetLevel" defaultValue={targetLevel}>
                    {levels.map((level) => <option key={level}>{level}</option>)}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="account-target-exam-date">Geplanter Prüfungstermin</label>
                <input
                  id="account-target-exam-date"
                  name="targetExamDate"
                  type="date"
                  defaultValue={getExamDate(profile) ?? ''}
                />
              </div>
              {error && <div className="notice" role="alert">{error}</div>}
              <div className="account-form-actions">
                <button type="button" className="button-secondary" onClick={() => {
                  setProfileEditing(false)
                  setAccountOpen(true)
                }}>
                  Abbrechen
                </button>
                <button type="submit" className="button-primary" disabled={savingProfile}>
                  {savingProfile ? 'Wird gespeichert …' : 'Änderungen speichern'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

function Brand() {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">D</div>
      <span>Deutsch ToGo</span>
    </div>
  )
}

function AuthScreen({
  mode,
  setMode,
  onSubmit,
  error,
  notice,
}: {
  mode: 'login' | 'signup'
  setMode: (mode: 'login' | 'signup') => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  error: string
  notice: string
}) {
  return (
    <div className="auth-page">
      <section className="auth-card">
        <Brand />
        <div className="auth-mode-toggle" role="tablist" aria-label="Anmeldeoption">
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'selected' : ''} onClick={() => setMode('login')}>
            Anmelden
          </button>
          <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'selected' : ''} onClick={() => setMode('signup')}>
            Konto erstellen
          </button>
        </div>
        <div className="eyebrow">Dein Deutsch. Dein Tempo.</div>
        <h1>{mode === 'login' ? 'Willkommen zurück' : 'Starte deine Lernreise'}</h1>
        <p>{mode === 'login' ? 'Melde dich an und mach dort weiter, wo du aufgehört hast.' : 'Erstelle dein Konto und plane deinen Weg zum nächsten Niveau.'}</p>
        {error && <div className="notice" role="alert" style={{ marginTop: 17 }}>{error}</div>}
        {notice && <div className="notice success-notice" role="status" style={{ marginTop: 17 }}>{notice}</div>}
        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="email">E-Mail-Adresse</label>
            <input id="email" name="email" type="email" autoComplete="email" required placeholder="du@beispiel.de" />
          </div>
          <div className="field">
            <label htmlFor="password">Passwort</label>
            <input id="password" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={6} required placeholder="Mindestens 6 Zeichen" />
          </div>
          <button type="submit" className="button-primary">
            {mode === 'login' ? 'Anmelden' : 'Konto erstellen'} <ArrowRight size={15} />
          </button>
        </form>
      </section>
    </div>
  )
}

function Dashboard({
  client,
  userId,
  displayName,
  targetLevel,
  targetWords,
  currentWords,
  wordGoal,
  examDateLabel,
  paceStatus,
  paceStatusText,
  dailyActivities,
  dailyProgressCount,
  dailyGoalTotal,
  dailyProgressPercent,
  readiness,
  today,
  examDate,
  examDateColumn,
  onExamDateChange,
  onNavigate,
  onError,
  onStart,
}: {
  client: SupabaseClient
  userId: string
  displayName: string
  targetLevel: Level
  targetWords: number
  currentWords: number
  wordGoal: number
  examDateLabel: string
  paceStatus: 'ahead' | 'on-track' | 'behind'
  paceStatusText: string
  dailyActivities: Record<string, number>
  dailyProgressCount: number
  dailyGoalTotal: number
  dailyProgressPercent: number
  readiness: {
    label: string
    key: string
    icon: LucideIcon
    average: number | null
    attempts: number
  }[]
  today: Date
  examDate: string | null
  examDateColumn: 'exam_date' | 'target_exam_date'
  onExamDateChange: (date: string | null) => void
  onNavigate: (page: string) => void
  onError: (message: string) => void
  onStart: () => void
}) {
  const [todayKey, setTodayKey] = useState(getLocalDateKey)
  const storageKey = examPlanStorageKey(userId, todayKey)
  const [plan, setPlan] = useState(() => loadExamPlan(examPlanStorageKey(userId, todayKey)))
  const [clockNow, setClockNow] = useState(() => Date.now())
  const planRef = useRef(plan)
  const storageErrorReported = useRef(false)
  const audioContextRef = useRef<AudioContext | null>(null)
  const examDateInputRef = useRef<HTMLInputElement>(null)
  const [savingExamDate, setSavingExamDate] = useState(false)
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false)
  const persistPlan = useCallback((nextPlan: ExamPlanState) => {
    planRef.current = nextPlan
    setPlan(nextPlan)
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextPlan))
    } catch (reason) {
      if (!storageErrorReported.current) {
        storageErrorReported.current = true
        onError(`Tagesplan konnte nicht lokal gespeichert werden: ${reason instanceof Error ? reason.message : String(reason)}`)
      }
    }
  }, [onError, storageKey])

  useEffect(() => {
    const checkForNewDay = () => {
      const nextDateKey = getLocalDateKey()
      if (nextDateKey === todayKey) return
      const nextPlan = loadExamPlan(examPlanStorageKey(userId, nextDateKey))
      planRef.current = nextPlan
      setPlan(nextPlan)
      setTodayKey(nextDateKey)
      storageErrorReported.current = false
    }
    const interval = window.setInterval(checkForNewDay, 30_000)
    window.addEventListener('focus', checkForNewDay)
    document.addEventListener('visibilitychange', checkForNewDay)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', checkForNewDay)
      document.removeEventListener('visibilitychange', checkForNewDay)
    }
  }, [todayKey, userId])

  useEffect(() => {
    const refreshRunningTimer = () => {
      const now = Date.now()
      const current = planRef.current
      if (examTaskIds.some((id) => current.timers[id].targetEndTime !== null)) {
        setClockNow((previous) => Math.floor(previous / 1000) === Math.floor(now / 1000) ? previous : now)
      }
      const timers = { ...current.timers }
      const completed = { ...current.completed }
      let changed = false
      let timerFinished = false

      for (const id of examTaskIds) {
        const timer = current.timers[id]
        if (timer.targetEndTime === null) continue
        const remainingSeconds = getTimerRemaining(timer, now)
        const elapsedSeconds = getTimerElapsed(timer, now)
        if (remainingSeconds === timer.remainingSeconds && elapsedSeconds === timer.elapsedSeconds) continue
        changed = true
        if (remainingSeconds === 0) {
          timers[id] = pauseExamTimer(timer, now)
          completed[id] = true
          timerFinished ||= !current.completed[id]
        } else {
          timers[id] = { ...timer, remainingSeconds, elapsedSeconds }
        }
      }

      if (changed) persistPlan({ ...current, timers, completed })
      if (timerFinished) playCompletionChime(audioContextRef)
    }
    const interval = window.setInterval(refreshRunningTimer, 250)
    window.addEventListener('focus', refreshRunningTimer)
    document.addEventListener('visibilitychange', refreshRunningTimer)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshRunningTimer)
      document.removeEventListener('visibilitychange', refreshRunningTimer)
    }
  }, [persistPlan])

  function prepareTimerAudio() {
    try {
      const context = audioContextRef.current ?? new window.AudioContext()
      audioContextRef.current = context
      if (context.state === 'suspended') {
        void context.resume().catch((reason: unknown) => {
          console.warn('Exam timer audio could not be resumed.', reason)
        })
      }
    } catch (reason) {
      console.warn('Exam timer audio is unavailable.', reason)
    }
  }

  function toggleExamTimer(id: ExamTaskId) {
    const now = Date.now()
    const current = planRef.current
    const timer = current.timers[id]
    if (timer.targetEndTime !== null) {
      persistPlan({
        ...current,
        timers: { ...current.timers, [id]: pauseExamTimer(timer, now) },
      })
      return
    }
    if (current.completed[id] || timer.remainingSeconds <= 0) return

    prepareTimerAudio()
    const timers = { ...current.timers }
    for (const taskId of examTaskIds) {
      if (taskId !== id && timers[taskId].targetEndTime !== null) {
        timers[taskId] = pauseExamTimer(timers[taskId], now)
      }
    }
    timers[id] = {
      ...timer,
      targetEndTime: now + timer.remainingSeconds * 1000,
      startedAt: now,
      startedElapsedSeconds: timer.elapsedSeconds,
    }
    setClockNow(now)
    persistPlan({ ...current, timers })
  }

  function resetExamTimer(id: ExamTaskId) {
    const current = planRef.current
    persistPlan({
      ...current,
      completed: { ...current.completed, [id]: false },
      timers: {
        ...current.timers,
        [id]: {
          remainingSeconds: examTaskSeconds(id, current.selectedMinutes),
          elapsedSeconds: 0,
          targetEndTime: null,
          startedAt: null,
          startedElapsedSeconds: null,
        },
      },
    })
  }

  function setTaskCompleted(id: ExamTaskId, completed: boolean, now: number) {
    const current = planRef.current
    const timer = current.timers[id]
    persistPlan({
      ...current,
      completed: { ...current.completed, [id]: completed },
      timers: timer.targetEndTime === null
        ? current.timers
        : { ...current.timers, [id]: pauseExamTimer(timer, now) },
    })
  }

  function changeDailyMinutes(minutes: 60 | 90 | 120) {
    const current = planRef.current
    if (minutes === current.selectedMinutes) return
    const now = Date.now()
    const scale = minutes / current.selectedMinutes
    const timers = { ...current.timers }
    for (const id of examTaskIds) {
      const timer = current.timers[id]
      const remainingSeconds = Math.ceil(getTimerRemaining(timer, now) * scale)
      const elapsedSeconds = getTimerElapsed(timer, now)
      timers[id] = timer.targetEndTime === null || remainingSeconds === 0
        ? {
            ...pauseExamTimer(timer, now),
            remainingSeconds,
            elapsedSeconds,
          }
        : {
            ...timer,
            remainingSeconds,
            elapsedSeconds,
            targetEndTime: now + remainingSeconds * 1000,
            startedAt: now,
            startedElapsedSeconds: elapsedSeconds,
          }
    }
    persistPlan({ ...current, selectedMinutes: minutes, timers })
  }

  async function saveExamDate() {
    const date = examDateInputRef.current?.value || null
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      onError('Bitte gib einen gültigen Prüfungstermin ein.')
      return
    }
    setSavingExamDate(true)
    const { error: saveError } = await client
      .from('profiles')
      .update({ [examDateColumn]: date })
      .eq('id', userId)
    if (saveError) {
      onError(`Prüfungstermin konnte nicht gespeichert werden: ${saveError.message}`)
    } else {
      onExamDateChange(date)
    }
    setSavingExamDate(false)
  }

  const taskDescriptions: Record<ExamTaskId, string> = {
    wortschatz: `Aktives Abrufen von Redemitteln und Konnektoren (weil, obwohl, deshalb, trotzdem) für ${targetLevel}.`,
    hoeren: `${targetLevel}: Dialog oder Podcast zuerst ohne Untertitel hören, danach mit Untertiteln und Schlüsselwörtern prüfen.`,
    lesen: `${targetLevel}: Einen zeitgebundenen Text lesen, Fragen beantworten und Textbelege für die Antworten finden.`,
    schreiben: targetLevel === 'B1'
      ? 'B1: E-Mail (80 Wörter), Meinung (80 Wörter) oder formelle Nachricht (40 Wörter) schreiben.'
      : targetLevel === 'B2'
        ? 'B2: Forumsbeitrag oder formelle Nachricht mit Argumenten, Beispielen und passendem Schluss schreiben.'
        : targetLevel === 'A2'
          ? 'A2: Eine kurze E-Mail, Meinung oder Bitte verfassen und wichtige Informationen nennen.'
          : 'A1: Eine kurze Nachricht oder E-Mail mit einfachen Sätzen und passenden Grußformeln verfassen.',
    sprechen: targetLevel === 'B1'
      ? 'B1: Gemeinsam planen und eine kurze Präsentation laut üben; danach mit dem KI-Tutor sprechen.'
      : targetLevel === 'B2'
        ? 'B2: Einen kurzen Vortrag strukturieren, laut üben und anschließend eine Diskussion führen.'
        : `Auf Niveau ${targetLevel}: Alltagssituationen laut üben und anschließend mit dem KI-Tutor antworten.`,
  }
  const examTasks = [
    { id: 'wortschatz' as const, title: 'Wortschatz & Redemittel', Icon: BookOpen, page: 'Wortschatz' },
    { id: 'hoeren' as const, title: 'Hören — Aktives Verstehen', Icon: Headphones, page: 'Hören' },
    { id: 'lesen' as const, title: 'Lesen — Paraphrasen & Textbeweise', Icon: BookOpen, page: 'Lesen' },
    { id: 'schreiben' as const, title: 'Schreiben — Prüfungsaufgabe', Icon: PenLine, page: 'Schreiben' },
    { id: 'sprechen' as const, title: 'Sprechen — Laut üben & KI-Tutor', Icon: Mic2, page: 'Sprechen' },
  ]
  const completedTasks = examTaskIds.filter((id) => plan.completed[id]).length
  const examDateValue = examDate
  const todayMidnight = new Date(`${todayKey}T00:00:00`)
  const examMidnight = examDateValue ? new Date(`${examDateValue}T00:00:00`) : null
  const daysUntilExam = examMidnight
    ? Math.max(0, Math.ceil((examMidnight.getTime() - todayMidnight.getTime()) / 86_400_000))
    : null
  const prepPhase = daysUntilExam === null || daysUntilExam > 28
    ? 'Aufbauphase'
    : daysUntilExam > 14
      ? 'Prüfungsformat & Redemittel'
      : 'Endspurt & Simulation'
  const dailyTimeHours = Math.floor(plan.selectedMinutes / 60)
  const dailyTimeMinutes = plan.selectedMinutes % 60

  const percentComplete = Math.min(100, Math.round((currentWords / targetWords) * 100))
  const greeting = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }).format(today)
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Deutsch ToGo · Dein Überblick</div>
          <h1>Guten Tag, {displayName}</h1>
          <p>Ein kleiner Schritt heute bringt dich deinem Ziel näher.</p>
        </div>
        <div className="date-chip"><CalendarDays size={14} /> {greeting}</div>
      </div>

      <section className="pace-card">
        <div>
          <span className={`status-chip ${paceStatus}`}>{paceStatus === 'ahead' ? 'Vor dem Zeitplan' : paceStatus === 'behind' ? 'Zeitplan im Blick' : 'Auf Kurs'} <Check size={13} /></span>
          <h2>{paceStatusText}</h2>
          <p>Deine Prüfung für {targetLevel} ist am {examDateLabel}. Für dein Ziel sind etwa {wordGoal} neue Wörter pro Tag eingeplant.</p>
        </div>
        <div className="pace-number">
          <strong>{currentWords.toLocaleString('de-DE')} / {targetWords.toLocaleString('de-DE')}</strong>
          <span>Wörter gelernt · {percentComplete}%</span>
        </div>
      </section>

      <section className="panel exam-plan-panel">
        <header className="exam-plan-header">
          <div className="exam-plan-title">
            <div className="eyebrow">Prüfungsplan & Tages-Timer</div>
            <h2>Dein täglicher Prüfungsplan</h2>
            <p>Kurze, aktive Übungseinheiten verbinden Abruftraining, zeitgebundene Aufgaben und gezielte Prüfungssimulation.</p>
          </div>
          <div className="exam-date-control">
            <label htmlFor="exam-plan-date">Prüfungstermin</label>
            <div className="exam-date-inline">
              <input
                key={examDateValue ?? 'no-exam-date'}
                id="exam-plan-date"
                ref={examDateInputRef}
                type="date"
                defaultValue={examDateValue ?? ''}
                aria-label="Prüfungstermin auswählen"
              />
              <button type="button" className="button-secondary" onClick={() => void saveExamDate()} disabled={savingExamDate}>
                {savingExamDate ? 'Speichert …' : 'Speichern'}
              </button>
            </div>
          </div>
        </header>

        <div className="exam-plan-summary">
          <div className="exam-countdown-card">
            <span className="eyebrow">Dein Countdown</span>
            <strong>
              {daysUntilExam === null
                ? 'Prüfungstermin festlegen'
                : `Noch ${daysUntilExam} Tage bis zur ${targetLevel}-Prüfung`}
            </strong>
            <span className="exam-phase">{prepPhase}</span>
          </div>
          <div className="exam-daily-time">
            <div className="exam-daily-time-copy">
              <span className="eyebrow">Tägliche Lernzeit</span>
              <strong>{dailyTimeHours} Std. {dailyTimeMinutes} Min. / Tag</strong>
            </div>
            <div className="exam-time-presets" role="group" aria-label="Tägliche Lernzeit auswählen">
              {([60, 90, 120] as const).map((minutes) => (
                <button
                  type="button"
                  key={minutes}
                  className={plan.selectedMinutes === minutes ? 'selected' : ''}
                  aria-pressed={plan.selectedMinutes === minutes}
                  onClick={() => changeDailyMinutes(minutes)}
                >
                  {minutes} Min.
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="exam-plan-progress">
          <div className="exam-plan-progress-heading">
            <strong>Heutige Checkliste</strong>
            <span>{completedTasks} / 5 Aufgaben · {Math.round(completedTasks / 5 * 100)}%</span>
          </div>
          <div
            className="exam-plan-progress-track"
            role="progressbar"
            aria-label="Prüfungsplan heute"
            aria-valuenow={Math.round(completedTasks / 5 * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div style={{ width: `${completedTasks / 5 * 100}%` }} />
          </div>
        </div>

        <div className="exam-task-list">
          {examTasks.map(({ id, title, Icon, page }) => {
            const timer = plan.timers[id]
            const remainingSeconds = getTimerRemaining(timer, clockNow)
            const elapsedSeconds = getTimerElapsed(timer, clockNow)
            const isRunning = timer.targetEndTime !== null
            const taskSeconds = examTaskSeconds(id, plan.selectedMinutes)
            return (
              <article className={`exam-task-row ${plan.completed[id] ? 'completed' : ''}`} key={id}>
                <label className="exam-task-checkbox">
                  <input
                    type="checkbox"
                    checked={plan.completed[id]}
                    onChange={(event) => setTaskCompleted(id, event.target.checked, Date.now())}
                    aria-label={`${title} als erledigt markieren`}
                  />
                  <span className="exam-task-checkmark" />
                </label>
                <div className="exam-task-copy">
                  <h3><Icon size={15} />{title}</h3>
                  <p>{taskDescriptions[id]}</p>
                  <small>Geplant: {Math.floor(taskSeconds / 60)} Min. {taskSeconds % 60 ? `${taskSeconds % 60} Sek.` : ''}</small>
                </div>
                <div className="exam-task-timer">
                  <strong className={remainingSeconds === 0 ? 'timer-complete' : ''} aria-live="polite">{formatTimer(remainingSeconds)}</strong>
                  <small>Geübt {formatTimer(elapsedSeconds)}</small>
                  <div className="exam-task-timer-actions">
                    <button
                      type="button"
                      onClick={() => toggleExamTimer(id)}
                      disabled={plan.completed[id] && !isRunning}
                      aria-label={`${isRunning ? 'Pause' : 'Start'} Timer für ${title}`}
                    >
                      {isRunning ? 'Pause' : plan.completed[id] ? 'Fertig' : 'Start'}
                    </button>
                    <button type="button" onClick={() => resetExamTimer(id)} aria-label={`Timer für ${title} zurücksetzen`}>
                      Reset
                    </button>
                  </div>
                </div>
                <button type="button" className="button-secondary exam-task-practice" onClick={() => onNavigate(page)}>
                  Jetzt üben <ChevronRight size={14} />
                </button>
              </article>
            )
          })}
        </div>

        <section className="redemittel-card">
          <button
            type="button"
            className="redemittel-toggle"
            aria-expanded={cheatSheetOpen}
            onClick={() => setCheatSheetOpen((open) => !open)}
          >
            <span><strong>Prüfungs-Redemittel</strong><small>Goethe B1 & B2 · Formulierungen für klare, strukturierte Antworten</small></span>
            <ChevronRight className={cheatSheetOpen ? 'expanded' : ''} size={17} />
          </button>
          {cheatSheetOpen && (
            <Suspense fallback={<div className="redemittel-loading">Redemittel werden geladen …</div>}>
              <div className="redemittel-groups">
                {[
                {
                  title: 'Meinung äußern',
                  phrases: [
                    { level: 'B1', text: 'Meiner Meinung nach ist das eine gute Lösung.' },
                    { level: 'B2', text: 'Aus meiner Sicht sollte man die Vor- und Nachteile sorgfältig abwägen.' },
                  ],
                },
                {
                  title: 'Vorschläge machen',
                  phrases: [
                    { level: 'B1', text: 'Wir könnten zuerst die wichtigsten Punkte sammeln.' },
                    { level: 'B2', text: 'Ich schlage vor, dass wir verschiedene Möglichkeiten vergleichen.' },
                  ],
                },
                {
                  title: 'Vor- & Nachteile',
                  phrases: [
                    { level: 'B1', text: 'Ein Vorteil ist, dass alle flexibel bleiben.' },
                    { level: 'B2', text: 'Während diese Lösung Vorteile bietet, dürfen mögliche Nachteile nicht außer Acht gelassen werden.' },
                  ],
                },
                {
                  title: 'E-Mail / Schluss',
                  phrases: [
                    { level: 'B1', text: 'Ich freue mich auf Ihre Antwort. Vielen Dank im Voraus.' },
                    { level: 'B2', text: 'Für Rückfragen stehe ich Ihnen gern zur Verfügung. Mit freundlichen Grüßen' },
                  ],
                },
                ].map((group) => (
                  <article className="redemittel-group" key={group.title}>
                    <h3>{group.title}</h3>
                    {group.phrases.map((phrase) => (
                      <div className="redemittel-phrase" key={phrase.text}>
                        <span className="level-pill">{phrase.level}</span>
                        <GermanText text={phrase.text} client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
                      </div>
                    ))}
                  </article>
                ))}
              </div>
            </Suspense>
          )}
        </section>
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div><h2>Dein Fortschritt heute</h2><p>Deine fünf Lernbereiche auf einen Blick</p></div>
            <span className="module-tag">Tagesziel</span>
          </div>
          <div className="overall-daily-goal">
            <div className="overall-daily-goal-heading">
              <strong>Gesamtes Tagesziel</strong>
              <span>{dailyProgressCount} / {dailyGoalTotal} Schritte · {dailyProgressPercent}%</span>
            </div>
            <div className="overall-daily-goal-track" role="progressbar" aria-label="Gesamtes Tagesziel" aria-valuenow={dailyProgressPercent} aria-valuemin={0} aria-valuemax={100}>
              <div style={{ width: `${dailyProgressPercent}%` }} />
            </div>
          </div>
          <div className="progress-list">
            {studyModules.map((module) => {
              const Icon = module.icon
              const count = dailyActivities[module.key] ?? 0
              const progress = Math.min(100, Math.round((count / module.dailyGoal) * 100))
              return (
                <div className="progress-item" key={module.key}>
                  <div className="progress-name"><Icon size={14} /> {module.label}</div>
                  <div className="progress-track" role="progressbar" aria-label={`${module.label} heute`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                    <div className="progress-fill" style={{ width: `${progress}%` }} />
                  </div>
                  <div className="progress-count">{count} / {module.dailyGoal} {module.unit}</div>
                </div>
              )
            })}
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div><h2>Prüfungsbereitschaft</h2><p>Durchschnittliche Genauigkeit · letzte 30 Tage</p></div>
            <Target size={17} color="var(--muted)" />
          </div>
          <div className="readiness-list">
            {readiness.map((item) => {
              const Icon = item.icon
              const score = item.average ?? 0
              const readinessClass = item.average === null ? 'low' : score >= 70 ? 'green' : score >= 60 ? 'amber' : 'low'
              return (
                <div className="readiness-item" key={item.key}>
                  <strong><Icon size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />{item.label}</strong>
                  <div className="readiness-track" role="progressbar" aria-label={`${item.label} Prüfungsbereitschaft`} aria-valuenow={score} aria-valuemin={0} aria-valuemax={100}>
                    <div className={`readiness-fill ${readinessClass}`} style={{ width: `${score}%` }} />
                  </div>
                  <span className="readiness-score">{item.average === null ? '—' : `${score}%`}</span>
                </div>
              )
            })}
          </div>
          <div className="threshold-note"><b>60% bestanden</b> · 70%+ gibt dir einen sicheren Puffer. Ohne Übungsdaten wird noch kein Wert angezeigt.</div>
        </section>
      </div>

      <div className="bottom-grid">
        <section className="goal-card">
          <div>
            <div className="eyebrow">Dein nächster Schritt</div>
            <h2>Mach heute eine kurze Übung</h2>
            <p>Auch zehn Minuten bringen dich deinem {targetLevel}-Ziel näher.</p>
          </div>
          <button type="button" className="button-primary" onClick={onStart}>Los geht's <ArrowRight size={14} /></button>
        </section>
        <section className="goal-card">
          <div className="goal-icon"><Sparkles size={19} /></div>
          <div>
            <div className="eyebrow">Lernziel</div>
            <h2>{targetLevel} erreichen</h2>
            <p>Prüfung: {examDateLabel}</p>
          </div>
        </section>
      </div>
      <Suspense fallback={null}>
        <SharePackButton client={client} userId={userId} targetLevel={targetLevel} onError={onError} />
      </Suspense>
    </>
  )
}

export default App
