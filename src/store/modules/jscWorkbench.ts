import { defineStore } from 'pinia'
import { store } from '@/store'
import type { WorkbenchTab } from '@/views/jsc/shipping/workbench/progress'

interface WorkbenchState {
  /** 左栏当前选中的船讯 id（6 条路由共用一个组件，切路由不丢） */
  currentVesselId?: number
  /** 当前页签 */
  activeTab: WorkbenchTab
}

/** 出运工作台：currentVesselId + activeTab（任务书 §5 前端第 2 条） */
export const useWorkbenchStore = defineStore('jscWorkbench', {
  state: (): WorkbenchState => ({
    currentVesselId: undefined,
    activeTab: 'vessel'
  }),
  actions: {
    setCurrentVessel(id: number | undefined) {
      this.currentVesselId = id
    },
    setActiveTab(tab: WorkbenchTab) {
      this.activeTab = tab
    }
  }
})

export const useWorkbenchStoreWithOut = () => {
  return useWorkbenchStore(store)
}
