import { useEffect, useState } from 'react'
import { ArrowLeft, Download, LoaderCircle, PackageOpen } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { GermanText } from '../../components/WordToken'
import { asRecord, type StudyCard } from '../../lib/study'

type SharedPack = {
  id: string
  target_level?: string | null
  words: unknown
}

export default function PackImportPage({
  client,
  userId,
  targetLevel,
  packId,
  onBack,
  onError,
}: {
  client: SupabaseClient
  userId: string
  targetLevel: string
  packId: string
  onBack: () => void
  onError: (message: string) => void
}) {
  const [pack, setPack] = useState<SharedPack | null>(null)
  const [loading, setLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    void client
      .from('shared_packs')
      .select('*')
      .eq('id', packId)
      .maybeSingle()
      .then(({ data, error: loadError }) => {
        if (!active) return
        if (loadError) {
          setError(`Geteiltes Paket konnte nicht geladen werden: ${loadError.message}`)
        } else if (!data) {
          setError('Dieses Wörterpaket wurde nicht gefunden oder ist nicht mehr verfügbar.')
        } else {
          setPack(data as SharedPack)
        }
        setLoading(false)
      }, (reason: unknown) => {
        if (!active) return
        setError(`Geteiltes Paket konnte nicht geladen werden: ${reason instanceof Error ? reason.message : String(reason)}`)
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [client, packId])

  const words = Array.isArray(pack?.words)
    ? pack.words.map((word) => asRecord(word) as Partial<StudyCard>).filter((word) => typeof word.word === 'string')
    : []

  async function importWords() {
    if (!pack || words.length === 0) return
    setImporting(true)
    setError('')
    setNotice('')
    try {
      const { data: existing, error: existingError } = await client
        .from('user_deck')
        .select('word')
        .eq('user_id', userId)
        .in('word', words.map((word) => word.word as string))
      if (existingError) throw existingError
      const existingWords = new Set((existing ?? []).map((item: { word: string }) => item.word.toLocaleLowerCase('de-DE')))
      const newWords = words.filter((word) => !existingWords.has((word.word as string).toLocaleLowerCase('de-DE')))
      if (newWords.length > 0) {
        const rows = newWords.map((word) => ({
          user_id: userId,
          word: word.word,
          article: word.article ?? null,
          plural: word.plural ?? null,
          meaning: word.meaning ?? null,
          part_of_speech: word.part_of_speech ?? null,
          is_separable: word.is_separable ?? false,
          is_irregular: word.is_irregular ?? false,
          example_sentence: word.example_sentence ?? null,
          example_translation: word.example_translation ?? null,
          video_url: word.video_url ?? null,
          svg_markup: word.svg_markup ?? null,
          audio_url: word.audio_url ?? null,
          conjugations: word.conjugations ?? {},
          target_level: targetLevel,
          next_review_at: new Date().toISOString(),
          interval_days: 0,
          review_count: 0,
        }))
        const { error: insertError } = await client.from('user_deck').insert(rows)
        if (insertError) throw insertError
      }
      setNotice(newWords.length ? `${newWords.length} Wörter wurden in dein Deck importiert.` : 'Alle Wörter aus diesem Paket sind bereits in deinem Deck.')
    } catch (reason) {
      const message = `Wörter konnten nicht importiert werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setError(message)
      onError(message)
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="learning-module pack-import-page">
      <button type="button" className="text-button pack-back-button" onClick={onBack}><ArrowLeft size={14} /> Zurück zum Dashboard</button>
      <div className="page-heading">
        <div><div className="eyebrow">Geteiltes Wörterpaket</div><h1>Ein paar neue Wörter warten.</h1><p>Importiere das Paket mit einem Klick in dein persönliches Deck.</p></div>
        <div className="module-icon"><PackageOpen size={20} /></div>
      </div>
      {error && <div className="notice" role="alert">{error}</div>}
      {notice && <div className="notice success-notice" role="status">{notice}</div>}
      {loading ? (
        <div className="module-empty"><LoaderCircle size={18} className="word-spin" /> Paket wird geladen …</div>
      ) : pack && (
        <section className="learning-panel">
          <div className="module-panel-heading"><div><div className="eyebrow">Niveau {pack.target_level ?? targetLevel}</div><h2>{words.length} Wörter im Paket</h2></div></div>
          <div className="shared-pack-word-list">
            {words.map((word, index) => (
              <article className="shared-word-row" key={`${String(word.word)}-${index}`}>
                <strong><GermanText text={`${word.article ? `${word.article} ` : ''}${word.word}`} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></strong>
                <span>{word.meaning}</span>
                {word.example_sentence && <small><GermanText text={word.example_sentence} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></small>}
              </article>
            ))}
          </div>
          <button type="button" className="button-primary pack-import-button" onClick={() => void importWords()} disabled={importing || words.length === 0}>
            {importing ? <LoaderCircle size={15} className="word-spin" /> : <Download size={15} />}
            {importing ? 'Wird importiert …' : 'Wörter ins Deck importieren'}
          </button>
        </section>
      )}
    </div>
  )
}
