import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addresses } from '@tracker/shared-schema'
import { api } from './api.js'
import type { Card } from '../ui/LinkCard.jsx'

/** The same span and destination the reader can actually press. */
export function previewUrl(text: string): string | null {
  const href = addresses(text)[0]?.href
  return href && href.length <= 2000 && URL.canParse(href) && new URL(href).origin !== location.origin ? href : null
}

/* How long a line already sent waits for its card. */
const SOON = 1500

/**
 * The card for the first address in a line being written, read by the
 * server a moment after the address stops changing; and the way to take it
 * off. None for this app's own addresses: the server reads them signed out,
 * and a card saying "Sign in" is no card.
 *
 * `soon` is for a line sent before its card came — pasted and sent at once:
 * the card if it is here within a second and a half, or null. Null itself
 * when there is none to wait for.
 */
export function useLinkCard(text: string): {
  card: Card | null
  /** Put away by its writer, with a way to bring it back. */
  hidden: boolean
  remove: () => void
  show: () => void
  reset: () => void
  soon: (url: string | null) => Promise<Card | null> | null
} {
  const url = useMemo(() => previewUrl(text), [text])
  const [card, setCard] = useState<Card | null>(null)
  const [removed, setRemoved] = useState<string | null>(null)
  const asked = useRef<{ url: string; card: Promise<Card | null> } | null>(null)
  const ask = useCallback((of: string) => {
    if (asked.current?.url !== of) {
      const card = api<Card>(`/preview?url=${encodeURIComponent(of)}`)
        .then((c) => (c.url === of ? c : null))
        .catch(() => null)
      asked.current = { url: of, card }
    }
    return asked.current.card
  }, [])
  useEffect(() => {
    if (!url || url === removed) return setCard(null)
    if (card?.url === url) return
    let live = true
    const wait = setTimeout(() => {
      void ask(url).then((c) => live && setCard(c))
    }, 400)
    return () => {
      live = false
      clearTimeout(wait)
    }
  }, [url, removed, card, ask])
  const wanted = url !== removed ? url : null
  return {
    card: wanted && card?.url === wanted ? card : null,
    hidden: Boolean(url) && url === removed,
    remove: () => setRemoved(url),
    show: () => setRemoved(null),
    reset: () => {
      setCard(null)
      setRemoved(null)
      asked.current = null
    },
    soon: (at) => (at && at !== removed ? Promise.race([ask(at), new Promise<null>((done) => setTimeout(() => done(null), SOON))]) : null),
  }
}
