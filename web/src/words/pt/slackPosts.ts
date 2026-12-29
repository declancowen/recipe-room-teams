import type * as en from '../slackPosts.js'
import type { Words } from '../../data/words.js'

export const SLACK_POSTS: Words<typeof en.SLACK_POSTS> = {
  head: 'Slack',
  notSetUp: 'O Slack não está configurado neste servidor.',
  connect: 'Conectar o Slack',
  connectAgain: 'Conectar de novo',
  connecting: 'Conectando…',
  disconnect: 'Desconectar',
  connectedTo: (team: string) => `Conectado a ${team}`,
  connectHint: 'Cada projeto pode publicar suas novidades em um canal do Slack.',
  disconnectHint: 'Os projetos param de publicar no Slack, e o Recipe Room é removido dele.',
  broken: 'O Slack parou de aceitar o Recipe Room. Conecte de novo para continuar.',
  previewsNeedAgain: 'Conecte de novo para que links do Recipe Room colados no canal de um projeto mostrem uma prévia.',
  ownerConnects: 'O proprietário do espaço de trabalho conecta o Slack nas Configurações.',
  channel: 'Canal do Slack',
  noChannel: 'Nenhum canal',
  privateMark: 'privado',
  pickHint: 'Os canais privados aparecem aqui depois que você adiciona o Recipe Room a eles: /invite @Recipe Room.',
  willPost: (channel: string) =>
    `Novas tarefas, tarefas concluídas, comentários e comunicados deste projeto serão publicados em ${channel}. Links para este projeto colados lá mostram uma prévia. Qualquer pessoa nesse canal pode lê-los, mesmo sem estar no Recipe Room.`,
  postHere: (channel: string) => `Publicar em ${channel}`,
  posting: (channel: string, who: string) => `Publicando em ${channel}, escolhido por ${who}.`,
  stopped: (channel: string) => `Interrompido: o Recipe Room não consegue mais publicar em ${channel}. Escolha um canal de novo.`,
  stop: 'Parar de publicar',
  aPrivateChannel: 'um canal privado',
}
