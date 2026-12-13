import { useRef, useState } from 'react'
import { Download, Link, LoaderCircle, Share2, X } from 'lucide-react'
import html2canvas from 'html2canvas'
import type { SupabaseClient } from '@supabase/supabase-js'
import { GermanText } from '../../components/WordToken'
import { loadStudyDeck, type StudyCard } from '../../lib/study'

export default function SharePackButton({
  client,
  userId,
  targetLevel,
  onError,
}: {
  client: SupabaseClient
  userId: string
  targetLevel: string
  onError: (message: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [cards, setCards] = useState<StudyCard[]>([])
  const [loading, setLoading] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [shareUrl, setShareUrl] = useState('')
  const [message, setMessage] = useState('')
  const cardRef = useRef<HTMLDivElement>(null)

  async function openDialog() {
    setOpen(true)
    setLoading(true)
    setMessage('')
    setShareUrl('')
    try {
      const dueCards = await loadStudyDeck(client, userId, true)
      setCards(dueCards.slice(0, 12))
    } catch (reason) {
      const error = `Tagespaket konnte nicht geladen werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setMessage(error)
      onError(error)
    } finally {
      setLoading(false)
    }
  }

  async function exportAndShare() {
    if (!cardRef.current || cards.length === 0) return
    setSharing(true)
    setMessage('')
    try {
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        logging: false,
      })
      const png = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob)
          else reject(new Error('PNG-Bild konnte nicht erstellt werden.'))
        }, 'image/png')
      })

      const words = cards.map((card) => ({
        word: card.word,
        article: card.article,
        plural: card.plural,
        meaning: card.meaning,
        part_of_speech: card.part_of_speech,
        is_separable: card.is_separable,
        is_irregular: card.is_irregular,
        example_sentence: card.example_sentence,
        example_translation: card.example_translation,
        video_url: card.video_url,
        svg_markup: card.svg_markup,
        audio_url: card.audio_url,
        conjugations: card.conjugations,
      }))
      const { data, error } = await client
        .from('shared_packs')
        .insert({ user_id: userId, target_level: targetLevel, words })
        .select('id')
        .single()
      if (error) throw error
      const url = new URL(`/pack/${data.id}`, window.location.origin).toString()
      setShareUrl(url)

      const objectUrl = URL.createObjectURL(png)
      const download = document.createElement('a')
      download.href = objectUrl
      download.download = `deutsch-studio-tagespaket-${new Date().toISOString().slice(0, 10)}.png`
      download.click()
      URL.revokeObjectURL(objectUrl)
      setMessage('PNG exportiert und Paket-Link erstellt.')
    } catch (reason) {
      const error = `Paket konnte nicht geteilt werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setMessage(error)
      onError(error)
    } finally {
      setSharing(false)
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setMessage('Link in die Zwischenablage kopiert.')
    } catch (reason) {
      const error = `Link konnte nicht kopiert werden: ${reason instanceof Error ? reason.message : String(reason)}`
      setMessage(error)
      onError(error)
    }
  }

  return (
    <>
      <button type="button" className="button-secondary dashboard-share-button" onClick={() => void openDialog()}>
        <Share2 size={15} /> Share Today's Pack
      </button>
      {open && (
        <div className="modal-backdrop" onMouseDown={() => setOpen(false)}>
          <section className="modal share-pack-modal" role="dialog" aria-modal="true" aria-labelledby="share-pack-title" onMouseDown={(event) => event.stopPropagation()}>
            <header className="share-modal-header">
              <div><div className="eyebrow">Freunde & Teilen</div><h2 id="share-pack-title">Dein heutiges Wörterpaket</h2></div>
              <button type="button" className="icon-button" onClick={() => setOpen(false)} aria-label="Schließen"><X size={17} /></button>
            </header>
            {loading ? (
              <div className="module-empty"><LoaderCircle size={18} className="word-spin" /> Fällige Wörter werden geladen …</div>
            ) : cards.length === 0 ? (
              <div className="module-empty">Du hast gerade keine fälligen Wörter. Füge Wörter hinzu oder übe dein Deck, bevor du ein Paket teilst.</div>
            ) : (
              <>
                <div className="share-pack-card" ref={cardRef}>
                  <div className="share-pack-brand"><span className="brand-mark">D</span><span>Deutsch ToGo · {targetLevel}</span></div>
                  <h3>Wörter für heute</h3>
                  <div className="share-pack-word-list">
                    {cards.map((card) => (
                      <article key={card.id}>
                        <strong><GermanText text={`${card.article ? `${card.article} ` : ''}${card.word}`} client={client} userId={userId} targetLevel={targetLevel} onError={onError} /></strong>
                        <span>{card.meaning}</span>
                      </article>
                    ))}
                  </div>
                  <small>Gemeinsam Deutsch lernen</small>
                </div>
                {shareUrl ? (
                  <div className="share-link-result">
                    <label htmlFor="share-url">Dein Import-Link</label>
                    <div><input id="share-url" readOnly value={shareUrl} /><button type="button" className="button-secondary" onClick={() => void copyLink()}><Link size={14} /> Kopieren</button></div>
                  </div>
                ) : (
                  <button type="button" className="button-primary share-export-button" onClick={() => void exportAndShare()} disabled={sharing}>
                    {sharing ? <LoaderCircle size={15} className="word-spin" /> : <Download size={15} />}
                    {sharing ? 'PNG und Link werden erstellt …' : 'PNG exportieren & Link erstellen'}
                  </button>
                )}
              </>
            )}
            {message && <div className={`notice ${message.startsWith('PNG') || message.startsWith('Link in') ? 'success-notice' : ''}`} role="status">{message}</div>}
          </section>
        </div>
      )}
    </>
  )
}
