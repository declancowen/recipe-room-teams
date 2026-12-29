import type * as en from '../slackPosts.js'
import type { Words } from '../../data/words.js'

export const SLACK_POSTS: Words<typeof en.SLACK_POSTS> = {
  head: 'Slack',
  notSetUp: 'このサーバーではSlackが設定されていません。',
  connect: 'Slackを接続',
  connectAgain: '再接続',
  connecting: '接続中…',
  disconnect: '接続を解除',
  connectedTo: (team: string) => `${team}に接続済み`,
  connectHint: '各プロジェクトのニュースをSlackチャンネルに投稿できます。',
  disconnectHint: 'プロジェクトからSlackへの投稿が止まり、Recipe RoomはSlackから削除されます。',
  broken: 'SlackがRecipe Roomを受け付けなくなりました。続けるには再接続してください。',
  previewsNeedAgain: 'プロジェクトのチャンネルに貼り付けたRecipe Roomへのリンクにプレビューを表示するには、再接続してください。',
  ownerConnects: 'Slackはワークスペースのオーナーが「設定」で接続します。',
  channel: 'Slackチャンネル',
  noChannel: 'チャンネルなし',
  privateMark: 'プライベート',
  pickHint: 'プライベートチャンネルは、Recipe Roomを追加すると表示されます：/invite @Recipe Room',
  willPost: (channel: string) =>
    `このプロジェクトの新しいタスク、完了したタスク、コメント、お知らせが${channel}に投稿されます。そこに貼り付けたこのプロジェクトへのリンクにはプレビューが表示されます。Recipe Roomを使っていなくても、そのチャンネルの全員が読めます。`,
  postHere: (channel: string) => `${channel}に投稿`,
  posting: (channel: string, who: string) => `${channel}に投稿中（設定：${who}）。`,
  stopped: (channel: string) => `停止中：Recipe Roomは${channel}に投稿できなくなりました。もう一度チャンネルを選んでください。`,
  stop: '投稿を停止',
  aPrivateChannel: 'プライベートチャンネル',
}
