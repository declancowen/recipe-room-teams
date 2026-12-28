import type * as en from '../topBar.js'
import type { Words } from '../../data/words.js'

/* A role by the name a person reads: the glossary's. */
const ROLES: Record<string, string> = {
  owner: '擁有者',
  admin: '管理員',
  member: '成員',
  guest: '訪客',
  client: '客戶',
}

export const TOP_BAR: Words<typeof en.TOP_BAR> = {
  back: '返回',
  forward: '前進',
  sidebar: '側邊欄',
  tabs: '分頁',
  newTab: '新增分頁',
  closeTab: '關閉分頁',
  previousTab: '上一個分頁',
  nextTab: '下一個分頁',
  openInNewTab: '在新分頁中開啟',
  notifications: '通知',
  unread: (n: number) => `通知，${n} 則未讀`,
  newElsewhere: '其他工作區有新通知',
  newThere: '有新通知',
  domainStopped: '你的網域已停止運作',
  yourAccount: '你的帳號',
  active: '上線中',
  away: '離開',
  busy: '請勿打擾',
  help: '說明',
  opensAt: (where: string) => `在新分頁中開啟 ${where}`,
  role: (r: string | null | undefined) => (r ? (ROLES[r] ?? r) : r),
}
