import type * as en from '../chats.js'
import type { Words } from '../../data/words.js'
import { one } from './grammar.js'

export const CHATS: Words<typeof en.CHATS> = {
  head: 'Discussions',
  start: 'Nouvelle discussion',
  nChats: (n: number) => (one(n) ? `${n} discussion` : `${n} discussions`),
  nUnread: (n: number) => (one(n) ? `${n} non lue` : `${n} non lues`),
  left: 'Personnes parties',
  leftAbout:
    'Ces personnes ont été retirées de l’espace de travail ou ont supprimé leur compte. Vous pouvez toujours lire ces discussions.',
  direct: 'Message direct',
  unread: 'Non lus',
  markAllRead: 'Tout marquer comme lu',
  noUnread: 'Aucun message non lu',
}
