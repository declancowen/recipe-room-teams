import type * as en from '../chats.js'
import type { Words } from '../../data/words.js'
import { count, plural } from './grammar.js'

export const CHATS: Words<typeof en.CHATS> = {
  head: 'Чаты',
  start: 'Новый чат',
  nChats: (n: number) => `${count(n)} ${plural(n, { one: 'чат', few: 'чата', many: 'чатов', other: 'чата' })}`,
  nUnread: (n: number) => `Непрочитанные: ${n}`,
  left: 'Ушедшие',
  leftAbout: 'Их убрали из рабочего пространства, или они удалили аккаунт. Эти чаты по-прежнему можно читать.',
  direct: 'Личные',
  unread: 'Непрочитанные',
  markAllRead: 'Отметить все как прочитанные',
  noUnread: 'Непрочитанных сообщений нет',
}
