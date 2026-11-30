<template>
  <!-- 缺项提醒（03：只提醒不拦）：顶部列出“以下字段空着”，一行一个 SKU × 字段 -->
  <el-alert v-if="missingFields.length" type="warning" :closable="false" show-icon class="mb-12px">
    <template #title>
      {{ title }}
      <span class="text-12px text-gray-500">（只提醒，不拦提交）</span>
    </template>
    <div class="text-13px leading-20px">
      <span v-for="(item, index) in missingFields" :key="`${item.sku}-${item.field}`" class="mr-12px">
        {{ item.sku }} 缺{{ item.field }}<span v-if="index < missingFields.length - 1">；</span>
      </span>
    </div>
    <div v-if="extra" class="text-12px leading-20px text-gray-500">{{ extra }}</div>
  </el-alert>
</template>

<script setup lang="ts">
import type { JscMissingFieldVO } from '@/api/jsc/shipping/container'

/** 6 个报关字段缺项（英文品名 / 毛重 / 净重 / 每箱装数 / 申报要素 / 法定计量单位）；field 后端给中文名，原样显示 */
defineOptions({ name: 'JscMissingFieldAlert' })

withDefaults(
  defineProps<{
    missingFields: JscMissingFieldVO[]
    title?: string
    /** 附加一行灰字（如“有 N 行没填毛重，未校验重量”） */
    extra?: string
  }>(),
  { title: '以下字段空着', extra: '' }
)
</script>
