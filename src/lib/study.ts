import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeWordEntry, type WordEntry } from './word-data'
import { edgeFunctionErrorMessage } from './edge-function-error'

export type StudyCard = {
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
  next_review_at?: string | null
  interval_days?: number | null
  review_count?: number | null
  target_level?: string | null
}

export type StudyActivity = {
  module: string
  accuracy: number
  created_at: string
}

export function toWordEntry(card: StudyCard): WordEntry {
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

export async function loadStudyDeck(
  client: SupabaseClient,
  userId: string,
  dueOnly = false,
): Promise<StudyCard[]> {
  let query = client
    .from('user_deck')
    .select('*')
    .eq('user_id', userId)
    .order('next_review_at', { ascending: true })
  if (dueOnly) query = query.lte('next_review_at', new Date().toISOString())
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as StudyCard[]
}

export async function recordStudyActivity(
  client: SupabaseClient,
  userId: string,
  module: string,
  accuracy: number,
): Promise<StudyActivity> {
  const { data, error } = await client
    .from('study_activity')
    .insert({ user_id: userId, module, accuracy })
    .select('module, accuracy, created_at')
    .single()
  if (error) throw error
  return data as StudyActivity
}

export async function callAiTutor(
  client: SupabaseClient,
  mode: string,
  payload: unknown,
  targetLevel: string,
): Promise<unknown> {
  const { data, error } = await client.functions.invoke('ai-tutor', {
    body: { mode, payload, targetLevel },
  })
  if (error) throw new Error(await edgeFunctionErrorMessage(error))
  return data
}

export function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

export function asString(value: unknown): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined
  return undefined
}

export function pickString(record: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = asString(record[key])
    if (value) return value
  }
  return undefined
}

export function pickArray(record: Record<string, unknown>, ...keys: string[]): unknown[] {
  for (const key of keys) {
    if (Array.isArray(record[key])) return record[key]
  }
  return []
}
