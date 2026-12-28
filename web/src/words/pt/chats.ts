import type * as en from '../chats.js'
import type { Words } from '../../data/words.js'
import { one } from './grammar.js'

export const CHATS: Words<typeof en.CHATS> = {
  head: 'Conversas',
  start: 'Nova conversa',
  nChats: (n: number) => (one(n) ? `${n} conversa` : `${n} conversas`),
  nUnread: (n: number) => (one(n) ? `${n} não lida` : `${n} não lidas`),
  left: 'Pessoas que saíram',
  leftAbout: 'Essas pessoas foram removidas do espaço de trabalho ou excluíram a conta. Você ainda pode ler essas conversas.',
  direct: 'Mensagem direta',
  unread: 'Não lidas',
  markAllRead: 'Marcar tudo como lido',
  noUnread: 'Nenhuma mensagem não lida',
}
