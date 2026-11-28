// dsh-session-recycle — client half (browser)
// Registers: (1) recycle bin panel section in session panel, (2) "Move to recycle bin" in session context menu.
// Build: cd client && pnpm install && pnpm build  → outputs ../lib/client.js
// The host half (../lib/index.js) already provides the agent tools:
//   session_recycle_list / session_recycle_delete / session_recycle_restore / session_recycle_purge
import type { Context } from '@deepseek-ai/cordis'
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type { MenuContribution, ContextMenuTargetMap } from '@deepseek-ai/dsh-client-ui-context-menu/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { RecycleBinPanel } from './RecycleBinPanel.tsx'
import { RecycleBinSection } from './RecycleBinSection.tsx'
import zhCN from './locale/zh-CN.json' with { type: 'json' }

// 1) 面板分区：session panel 里新增 "回收站" 一节
const SECTION_ID = 'recycle-bin'

// 2) 右键菜单项：session 目标上的 "移到回收站"
const MENU_ID = 'recycle.moveToTrash'
const MENU_ORDER = 500 // 在 pin(100)/rename(200)/fork(300)/id(450)/archive(600) 之间

export const inject = ['contextMenus', 'slots', 'locale', 'remote', 'remote.session', 'remote.workspaces']

export function apply(ctx: Context) {
  // 注册 locale
  ctx.locale.addMessages('session-recycle', 'zh-CN', zhCN)
  const t = ctx.locale.bind('session-recycle')
  const slots = ctx.slots

  // ── ① 面板分区：在会话面板里加一节 "回收站" ──────────────────────
  const sectionDispose = slots.use('conversation.session.panel.section', () => ({
    id: SECTION_ID,
    order: 900, // 排在 Environment(0) 和工作区列表之后
    label: t('panel.sectionTitle'),
    render: RecycleBinSection,
  }))
  ctx.effect(() => sectionDispose(), 'session-recycle: panel section')

  // ── ② 右键菜单：session 目标加 "移到回收站" ──────────────────────
  const registerMenu = (): MenuContribution<'session'> => ({
    id: MENU_ID,
    target: 'session',
    order: MENU_ORDER,
    observe: ({ sessionId }) => [
      ctx.locale,
      ctx.remoteAccess.source('session', sessionId, 'session/delete'), // 复用现有删除端点做权限判断
    ],
    resolve: async ({ sessionId, displayTitle }, signal) => {
      const allowed = ctx.remoteAccess.source('session', sessionId, 'session/delete').getSnapshot()
      if (!allowed) return []

      // 检查该会话是否已在回收站（避免重复）
      try {
        const list = await ctx.tools.invoke('session_recycle_list', { scope: 'trash' }, signal)
        const inTrash = list.sessions?.some((s: any) => s.id === sessionId)
        if (inTrash) return []
      } catch {
        // 忽略查询失败
      }

      return [{
        id: MENU_ID,
        label: t('menu.moveToTrash', { title: displayTitle }),
        icon: { key: 'workspace.archive' }, // 复用归档图标
        run: async () => {
          await ctx.tools.invoke('session_recycle_delete', { sessionIds: [sessionId] }, signal)
          // 可选：toast 提示
          ctx.emit('ui/toast', t('toast.movedToTrash', { title: displayTitle }), 'success')
        },
      }]
    },
  })

  const menuDispose = ctx.contextMenus.register(registerMenu())
  ctx.effect(() => menuDispose(), 'session-recycle: context menu')

  // 热键/命令面板别名（可选）
  ctx.effect(() => ctx.shortcuts?.register?.({
    id: 'session.recycle.moveToTrash',
    label: t('shortcut.moveToTrash'),
    keys: [],
    run: async () => { /* 由菜单触发 */ },
  }), 'session-recycle: shortcut')
}

export default { inject, apply }