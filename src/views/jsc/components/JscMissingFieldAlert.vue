<template>
  <!-- 缺项提醒（03：只提醒不拦）：顶部列出“以下字段空着”，一行一个 SKU × 字段；
       传 labels（评审 B3）= 只显示字符串列表（如合同导出缺项），不走 sku/field 结构 -->
  <el-alert v-if="labels.length || missingFields.length" type="warning" :closable="false" show-icon class="mb-12px">
    <template #title>
      {{ title }}
      <span class="text-12px text-gray-500">（只提醒，不拦提交）</span>
    </template>
    <div v-if="labels.length" class="text-13px leading-20px">
      <span v-for="(label, index) in labels" :key="label" class="mr-12px">
        {{ label }}<span v-if="index < labels.length - 1">；</span>
      </span>
    </div>
    <div v-else class="text-13px leading-20px">
      <span v-for="(item, index) in missingFields" :key="`${item.sku}-${item.field}`" class="mr-12px">
        {{ item.sku }} 缺{{ item.field }}<span v-if="index < missingFields.length - 1">；</span>
      </span>
    </div>
    <div v-if="extra" class="text-12px leading-20px text-gray-500">{{ extra }}</div>
  </el-alert>
</template>

<script setup lang="ts">
import type { JscMissingFieldVO } from '@/api/jsc/shipping/container'

/** 6 个报关字段缺项（英文品名 / 毛重 / 净重 / 每箱装数 / 申报要素 / 法定计量单位）；field 后端给中文名，原样显示。
 *  labels：可选字符串列表（合同导出缺项等），传了就只显示它。 */
defineOptions({ name: 'JscMissingFieldAlert' })

const props = withDefaults(
  defineProps<{
    missingFields: JscMissingFieldVO[]
    /** 字符串列表模式（评审 B3）：有它就只显示它，不走 sku/field 结构 */
    labels?: string[]
    title?: string
    /** 附加一行灰字（如“有 N 行没填毛重，未校验重量”） */
    extra?: string
  }>(),
  { labels: undefined, title: '以下字段空着', extra: '' }
)

const labels = computed(() => props.labels || [])
</script>
