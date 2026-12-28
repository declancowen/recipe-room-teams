import type * as en from '../chats.js'
import type { Words } from '../../data/words.js'

export const CHATS: Words<typeof en.CHATS> = {
  head: 'チャット',
  start: '新しいチャット',
  nChats: (n: number) => `${n}件のチャット`,
  nUnread: (n: number) => `未読${n}件`,
  left: '退出したメンバー',
  leftAbout: 'ワークスペースから外されたか、アカウントを削除したメンバーです。チャットは引き続き読めます。',
  direct: 'ダイレクト',
  unread: '未読',
  markAllRead: 'すべて既読にする',
  noUnread: '未読のメッセージはありません',
}
