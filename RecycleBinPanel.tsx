// 回收站面板主体：列出回收站里的会话，提供恢复/彻底删除按钮
import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '@deepseek-ai/dsh-client-locale/client'
import { useTools } from '@deepseek-ai/dsh-client-runtime/client'
import { Button, IconButton, Card, Flex, Text, Separator, EmptyState } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { IconRotateCcw, IconTrash, IconInfoCircle, IconRefreshCw } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ToolResult } from '@deepseek-ai/dsh-client-runtime/client'

interface TrashSession {
  id: string
  title?: string
  slug?: string
  deletedAt?: number
  sizeBytes?: number
  turns?: number
  cwd?: string
  trashPath?: string
}

export function RecycleBinPanel() {
  const t = useLocale('session-recycle')
  const [tools] = useTools()
  const [sessions, setSessions] = useState<TrashSession[]>([])
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState<Record<string, 'restore' | 'purge'>>({})
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await tools.invoke('session_recycle_list', { scope: 'trash' }) as ToolResult & { sessions?: TrashSession[] }
      setSessions(res.sessions ?? [])
    } catch (e) {
      setToast({ msg: t('toast.loadFailed', { err: String(e) }), type: 'error' })
      setSessions([])
    } finally {
      setLoading(false)
    }
  }, [tools, t])

  useEffect(() => { load() }, [load])

  const doRestore = async (id: string) => {
    setActing(prev => ({ ...prev, [id]: 'restore' }))
    try {
      await tools.invoke('session_recycle_restore', { sessionIds: [id] })
      setToast({ msg: t('toast.restored'), type: 'success' })
      load()
    } catch (e) {
      setToast({ msg: t('toast.restoreFailed', { err: String(e) }), type: 'error' })
    } finally {
      setActing(prev => { const n = { ...prev }; delete n[id]; return n })
    }
  }

  const doPurge = async (id: string) => {
    if (!window.confirm(t('confirm.purge'))) return
    setActing(prev => ({ ...prev, [id]: 'purge' }))
    try {
      await tools.invoke('session_recycle_purge', { sessionIds: [id], shred: true })
      setToast({ msg: t('toast.purged'), type: 'success' })
      load()
    } catch (e) {
      setToast({ msg: t('toast.purgeFailed', { err: String(e) }), type: 'error' })
    } finally {
      setActing(prev => { const n = { ...prev }; delete n[id]; return n })
    }
  }

  const doPurgeAll = async () => {
    if (!window.confirm(t('confirm.purgeAll'))) return
    try {
      await tools.invoke('session_recycle_purge', { all: true, shred: true })
      setToast({ msg: t('toast.purgedAll'), type: 'success' })
      load()
    } catch (e) {
      setToast({ msg: t('toast.purgeAllFailed', { err: String(e) }), type: 'error' })
    }
  }

  const fmtTime = (ms?: number) => ms ? new Date(ms).toLocaleString('zh-CN') : '—'
  const fmtSize = (b?: number) => b ? `${(b / 1024).toFixed(1)} KB` : '—'

  if (loading) {
    return <EmptyState icon={<IconRefreshCw spin size={32} />} text={t('panel.loading')} />
  }

  return (
    <Flex direction="column" gap={12} style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
      <Flex justify="space-between" align="center" wrap gap={8}>
        <Text weight={600} size="lg">{t('panel.sectionTitle')}</Text>
        <Flex gap={8}>
          <Button variant="ghost" size="sm" onClick={load} disabled={loading}>
            <IconRefreshCw size={14} /> {t('panel.refresh')}
          </Button>
          {sessions.length > 0 && (
            <Button variant="destructive" size="sm" onClick={doPurgeAll}>
              <IconTrash size={14} /> {t('panel.purgeAll')}
            </Button>
          )}
        </Flex>
      </Flex>

      {sessions.length === 0 ? (
        <EmptyState
          icon={<IconInfoCircle size={48} />}
          title={t('panel.emptyTitle')}
          description={t('panel.emptyDesc')}
        />
      ) : (
        <Flex direction="column" gap={8} style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
          {sessions.map(s => {
            const isActing = acting[s.id]
            return (
              <Card key={s.id} padded style={{ flexShrink: 0 }}>
                <Flex justify="space-between" align="flex-start" gap={12} wrap>
                  <Flex direction="column" gap={4} style={{ minWidth: 0, flex: 1 }}>
                    <Flex align="center" gap={8} wrap>
                      <Text weight={500} ellipsis>{s.title ?? s.id}</Text>
                      <Text size="sm" tone="muted">{s.id}</Text>
                    </Flex>
                    <Flex align="center" gap={12} wrap size="sm" tone="muted">
                      <span>{t('panel.deletedAt', { time: fmtTime(s.deletedAt) })}</span>
                      <span>{t('panel.size', { size: fmtSize(s.sizeBytes) })}</span>
                      {s.turns !== undefined && <span>{t('panel.turns', { n: s.turns })}</span>}
                      {s.cwd && <span title={s.cwd} ellipsis>{t('panel.cwd', { cwd: s.cwd })}</span>}
                    </Flex>
                  </Flex>
                  <Flex gap={8} align="center">
                    <IconButton
                      icon={<IconRotateCcw size={16} />}
                      label={t('action.restore')}
                      variant="secondary"
                      size="sm"
                      onClick={() => doRestore(s.id)}
                      disabled={!!isActing}
                    />
                    <IconButton
                      icon={<IconTrash size={16} />}
                      label={t('action.purge')}
                      variant="destructive"
                      size="sm"
                      onClick={() => doPurge(s.id)}
                      disabled={!!isActing}
                    />
                  </Flex>
                </Flex>
              </Card>
            )
          })}
        </Flex>
      )}

      {toast && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, animation: 'slideIn 0.2s ease' }}>
          <Card tone={toast.type === 'success' ? 'success' : 'danger'} padded style={{ minWidth: 200 }}>
            {toast.msg}
          </Card>
        </div>
      )}
    </Flex>
  )
}

// 简易动画
if (typeof document !== 'undefined' && !document.getElementById('recycle-bin-toast-style')) {
  const style = document.createElement('style')
  style.id = 'recycle-bin-toast-style'
  style.textContent = `
    @keyframes slideIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
  `
  document.head.appendChild(style)
}