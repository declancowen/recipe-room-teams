import type * as en from '../chats.js'
import type { Words } from '../../data/words.js'
import { one } from './grammar.js'

export const CHATS: Words<typeof en.CHATS> = {
  /* The place, every room — a project's tab is "Chat". */
  head: 'Conversazioni',
  start: 'Nuova chat',
  nChats: (n: number) => (one(n) ? `${n} conversazione` : `${n} conversazioni`),
  nUnread: (n: number) => (one(n) ? `${n} non letta` : `${n} non lette`),
  left: 'Persone che sono uscite',
  leftAbout: 'Sono state rimosse dall’area di lavoro o hanno eliminato il loro account. Puoi ancora leggere queste chat.',
  direct: 'Dirette',
  unread: 'Non letti',
  markAllRead: 'Segna tutto come letto',
  noUnread: 'Nessun messaggio non letto',
}
