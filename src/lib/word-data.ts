import type { SupabaseClient } from '@supabase/supabase-js'
import { edgeFunctionErrorMessage } from './edge-function-error'

export type WordExample = { german: string; english?: string }
export type LookupDirection = 'de-en' | 'en-de'

export type WordEntry = {
  word: string
  article?: string
  plural?: string
  meaning?: string
  partOfSpeech?: string
  isSeparable: boolean
  isIrregular: boolean
  exampleGerman?: string
  exampleEnglish?: string
  examples?: WordExample[]
  videoUrl?: string
  svgMarkup?: string
  audioUrl?: string
  cefrLevel?: string
  conjugations?: Record<string, string>
  relatedWords: WordEntry[]
}

const lookupCache = new Map<string, Promise<WordEntry>>()

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

function text(value: unknown): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined
  const object = asRecord(value)
  if (!object) return undefined
  for (const key of ['en', 'english', 'translation', 'meaning', 'text', 'sentence', 'de', 'german']) {
    if (typeof object[key] === 'string' && object[key].trim()) return object[key].trim()
  }
  return undefined
}

function firstValue(record: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key]
  }
  return undefined
}

function parseEntry(value: unknown, fallbackWord: string, includeFamily: boolean): WordEntry {
  const root = asRecord(value) ?? {}
  const nested = ['result', 'data', 'lookup', 'entry']
    .map((key) => asRecord(root[key]))
    .find((candidate) => candidate !== undefined)
  const record = nested ?? root
  const example = asRecord(firstValue(record, 'example_sentence', 'exampleSentence', 'example'))
  const exampleText = firstValue(record, 'example_sentence', 'exampleSentence', 'example')
  const exampleFromArray = Array.isArray(record.examples) ? asRecord(record.examples[0]) : undefined
  const examples = (Array.isArray(record.examples) ? record.examples : [])
    .slice(0, 5)
    .map((item) => {
      const exampleRecord = asRecord(item)
      const german = text(exampleRecord?.german) ?? text(exampleRecord?.de) ??
        text(exampleRecord?.sentence) ?? (typeof item === 'string' ? item.trim() : undefined)
      const english = text(exampleRecord?.english) ?? text(exampleRecord?.en) ??
        text(exampleRecord?.translation)
      return german ? { german, ...(english ? { english } : {}) } : undefined
    })
    .filter((item): item is WordExample => item !== undefined)
  const video = firstValue(record, 'video', 'pixabay_video', 'pixabayVideo')
  const videoRecord = asRecord(video)
  const conjugationsValue = asRecord(firstValue(record, 'conjugations', 'verb_conjugations', 'verbConjugations'))
  const conjugations = conjugationsValue
    ? Object.fromEntries(
        Object.entries(conjugationsValue)
          .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
          .map(([key, form]) => [key, form.trim()]),
      )
    : Object.fromEntries(
        [
          ['Präsens', firstValue(record, 'praesens', 'present_tense', 'presentTense', 'present')],
          ['Präteritum', firstValue(record, 'praeteritum', 'präteritum', 'preterite', 'past_tense', 'pastTense')],
          ['Perfekt', firstValue(record, 'perfekt', 'perfect_tense', 'perfectTense')],
        ].filter((entry): entry is [string, string] => typeof entry[1] === 'string' && Boolean(entry[1].trim())),
      )
  const relatedValue = firstValue(record, 'related_words', 'relatedWords', 'word_family', 'wordFamily', 'family')
  const family = Array.isArray(relatedValue) ? relatedValue : []
  const relatedWords = includeFamily
    ? family.slice(0, 5).map((related) => {
        if (typeof related === 'string') {
          return parseEntry({ word: related }, related, false)
        }
        const relatedRecord = asRecord(related)
        return parseEntry(related, text(relatedRecord?.word) ?? fallbackWord, false)
      })
    : []
  const flags = asRecord(record.flags) ?? {}
  const word = text(record.word) ?? text(root.word) ?? fallbackWord
  const exampleGerman =
    text(example?.german) ??
    text(example?.de) ??
    text(example?.sentence) ??
    (typeof exampleText === 'string' ? exampleText : undefined) ??
    text(exampleFromArray?.german) ??
    text(exampleFromArray?.de) ??
    text(exampleFromArray?.sentence)
  const exampleEnglish =
    text(example?.english) ??
    text(example?.en) ??
    text(example?.translation) ??
    text(firstValue(record, 'example_english', 'exampleEnglish', 'example_translation', 'exampleTranslation')) ??
    text(exampleFromArray?.english) ??
    text(exampleFromArray?.en) ??
    text(exampleFromArray?.translation)
  const allExamples = examples.length
    ? examples
    : exampleGerman
      ? [{ german: exampleGerman, ...(exampleEnglish ? { english: exampleEnglish } : {}) }]
      : []

  return {
    word,
    article: text(firstValue(record, 'article', 'grammatical_article')),
    plural: text(firstValue(record, 'plural', 'plural_form', 'pluralForm')),
    meaning: text(firstValue(record, 'meaning', 'translation', 'english_translation', 'definition')),
    partOfSpeech: text(firstValue(record, 'part_of_speech', 'partOfSpeech', 'pos')),
    isSeparable: Boolean(firstValue(record, 'is_separable', 'isSeparable') ?? flags.separable),
    isIrregular: Boolean(firstValue(record, 'is_irregular', 'isIrregular') ?? flags.irregular),
    exampleGerman,
    exampleEnglish,
    examples: allExamples,
    videoUrl:
      text(firstValue(record, 'video_url', 'videoUrl', 'pixabay_video_url', 'pixabayVideoUrl')) ??
      text(videoRecord?.url) ??
      (typeof video === 'string' ? video : undefined),
    svgMarkup: text(firstValue(record, 'svg_markup', 'svgMarkup')),
    audioUrl: text(firstValue(record, 'audio_url', 'audioUrl', 'pronunciation_audio_url')),
    cefrLevel: text(firstValue(record, 'cefr_level', 'cefrLevel', 'level')),
    conjugations: Object.keys(conjugations).length ? conjugations : undefined,
    relatedWords,
  }
}

export function normalizeWordEntry(value: unknown, fallbackWord: string): WordEntry {
  return parseEntry(value, fallbackWord, true)
}

export async function lookupWord(
  client: SupabaseClient,
  word: string,
  targetLevel: string,
  options: { direction?: LookupDirection; refreshExample?: boolean } = {},
): Promise<WordEntry> {
  const cleanWord = word.trim()
  const direction = options.direction ?? 'de-en'
  const cacheKey = `${direction}:${targetLevel}:${cleanWord.toLocaleLowerCase('de-DE')}`
  const cached = lookupCache.get(cacheKey)
  if (!options.refreshExample && cached) return cached

  const body = {
    word: cleanWord,
    targetLevel,
    ...(direction === 'en-de' ? { sourceLanguage: 'en', targetLanguage: 'de' } : {}),
    ...(options.refreshExample ? { refreshExample: true } : {}),
  }
  const request = client.functions
    .invoke('lookup-word', { body })
    .then(async ({ data, error }) => {
      if (error) throw new Error(await edgeFunctionErrorMessage(error))
      return normalizeWordEntry(data, cleanWord)
    })
    .catch((error: unknown) => {
      lookupCache.delete(cacheKey)
      throw error
    })
  if (!options.refreshExample) lookupCache.set(cacheKey, request)
  return request
}
