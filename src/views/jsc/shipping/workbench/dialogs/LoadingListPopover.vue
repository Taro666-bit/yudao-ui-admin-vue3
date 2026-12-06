<template>
  <!-- 装柜清单（柜内供应商块的【复制清单】；03「装柜清单弹窗」）：预览 + 【复制】；发给供应商，不记“已发送” -->
  <!-- 受控 visible，不传 trigger，否则同一次 click 被 trigger 二次消费导致 200ms 自关 -->
  <el-popover
    :visible="visible"
    placement="left"
    :width="620"
    @update:visible="(v: boolean) => (visible = v)"
  >
    <template #reference>
      <el-button link type="primary" @click.stop="visible = true">
        <Icon icon="ep:document-copy" class="mr-3px" />复制清单
      </el-button>
    </template>
    <div class="mb-8px flex items-center justify-between">
      <span class="text-14px"><b>装柜清单</b> · 发给 {{ supplierName }}</span>
      <el-button type="primary" size="small" @click="handleCopy">
        <Icon :icon="copied ? 'ep:check' : 'ep:copyDocument'" class="mr-3px" />{{ copied ? '已复制' : '复制' }}
      </el-button>
    </div>
    <pre class="jsc-loading-list">{{ text }}</pre>
    <div class="mt-6px text-12px text-gray-400">数量 = 本次装柜数，不含价格；发没发系统不记。</div>
  </el-popover>
</template>

<script setup lang="ts">
import type { JscContainerDetailVO, JscLoadItemVO } from '@/api/jsc/shipping/container'
import { formatLoadingList, useCopyText } from '../textFormat'

/**
 * 装柜清单（一个柜子 × 一个供应商 = 一份）：整柜的完整装柜顺序表 + “贵司”标注。
 * 点击触发，点外面关；【复制】走 useClipboard（legacy：内网 http 下也复制得了）。
 * 受控 visible，不传 trigger，否则同一次 click 被 trigger 二次消费导致 200ms 自关。
 */
defineOptions({ name: 'JscLoadingListPopover' })

const props = defineProps<{
  container: Pick<JscContainerDetailVO, 'id' | 'containerNo' | 'dispatchTime' | 'loadItems'>
  /** 要发给哪家 */
  supplierId: number
  supplierName: string
}>()

const message = useMessage()
const { copyText } = useCopyText()
const visible = ref(false)
const copied = ref(false)

/** 整柜完整顺序表（按装货顺序） */
const loadItems = computed<JscLoadItemVO[]>(() =>
  [...(props.container.loadItems || [])].sort(
    (a, b) => (a.supplierSort ?? 0) - (b.supplierSort ?? 0) || a.id - b.id
  )
)
const text = computed(() =>
  formatLoadingList(props.container, loadItems.value, props.supplierId)
)

const handleCopy = async () => {
  const ok = await copyText(text.value)
  if (ok) {
    copied.value = true
    message.success('已复制，粘贴到微信发给供应商')
    visible.value = false
    setTimeout(() => (copied.value = false), 1500)
  } else {
    message.warning('复制失败，请手动选择文本复制')
  }
}
</script>

<style lang="scss" scoped>
.jsc-loading-list {
  margin: 0;
  padding: 10px 12px;
  max-height: 360px;
  overflow: auto;
  font-family: ui-monospace, Menlo, Consolas, 'Courier New', monospace;
  font-size: 12px;
  line-height: 18px;
  white-space: pre;
  background: var(--el-fill-color-light);
  border-radius: 4px;
}
</style>
