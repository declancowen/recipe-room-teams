import type * as en from '../chats.js'
import type { Words } from '../../data/words.js'
import { count, plural } from './grammar.js'

export const CHATS: Words<typeof en.CHATS> = {
  head: 'Чати',
  start: 'Новий чат',
  nChats: (n: number) => `${count(n)} ${plural(n, { one: 'чат', few: 'чати', many: 'чатів', other: 'чату' })}`,
  nUnread: (n: number) => `Непрочитані: ${n}`,
  left: 'Ті, хто пішов',
  leftAbout: 'Їх прибрали з робочого простору або вони видалили свій акаунт. Ці чати й надалі можна читати.',
  direct: 'Особисті',
  unread: 'Непрочитані',
  markAllRead: 'Позначити все як прочитане',
  noUnread: 'Непрочитаних повідомлень немає',
}
