import type * as en from '../chats.js'
import type { Words } from '../../data/words.js'
import { count, plural } from './grammar.js'

export const CHATS: Words<typeof en.CHATS> = {
  head: 'Czaty',
  start: 'Nowy czat',
  nChats: (n: number) => `${count(n)} ${plural(n, { one: 'czat', few: 'czaty', many: 'czatów', other: 'czatu' })}`,
  nUnread: (n: number) => `Nieprzeczytane: ${n}`,
  left: 'Osoby, które odeszły',
  leftAbout: 'Zostały usunięte z przestrzeni roboczej albo usunęły konto. Nadal możesz czytać te czaty.',
  direct: 'Bezpośrednie',
  unread: 'Nieprzeczytane',
  markAllRead: 'Oznacz wszystkie jako przeczytane',
  noUnread: 'Brak nieprzeczytanych wiadomości',
}
