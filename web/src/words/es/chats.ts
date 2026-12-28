import type * as en from '../chats.js'
import type { Words } from '../../data/words.js'
import { one } from './grammar.js'

export const CHATS: Words<typeof en.CHATS> = {
  head: 'Conversaciones',
  start: 'Nueva conversación',
  nChats: (n: number) => (one(n) ? `${n} conversación` : `${n} conversaciones`),
  nUnread: (n: number) => (one(n) ? `${n} no leída` : `${n} no leídas`),
  left: 'Personas que se fueron',
  leftAbout: 'Se las quitó del espacio de trabajo o eliminaron su cuenta. Aún puedes leer estas conversaciones.',
  direct: 'Mensaje directo',
  unread: 'No leídos',
  markAllRead: 'Marcar todo como leído',
  noUnread: 'No hay mensajes sin leer',
}
