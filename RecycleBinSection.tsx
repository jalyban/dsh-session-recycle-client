// 面板分区入口组件：只负责渲染一个 "回收站" 分区标题，实际内容由 RecycleBinPanel 提供
import type { ReactNode } from 'react'
import { RecycleBinPanel } from './RecycleBinPanel.tsx'

export function RecycleBinSection(): ReactNode {
  // 这个组件由 slot 渲染器包裹，直接返回面板内容
  // 注意：section 的 render prop 接收 owner props，但我们这里用固定面板
  return <RecycleBinPanel />
}