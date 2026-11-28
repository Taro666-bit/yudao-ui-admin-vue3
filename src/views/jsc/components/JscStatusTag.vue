<template>
  <!-- 取值不在映射表里：用默认色原样显示，不吞掉 -->
  <el-tag :type="item?.[0] || 'primary'" :disable-transitions="true">{{ text || item?.[1] || String(value ?? '-') }}</el-tag>
</template>

<script setup lang="ts">
import { JSC_STATUS_MAP, type JscStatusDomain, type JscStatusTone } from './statusMap'

/** 状态标签：传 {域, 值} → 颜色（五色语义）+ 文案。映射表见 statusMap.ts */
defineOptions({ name: 'JscStatusTag' })

const props = defineProps<{
  domain: JscStatusDomain
  value: string | number | boolean | null | undefined
  /** 传了就用它当文案（颜色仍按映射表） */
  text?: string
}>()

const item = computed<[JscStatusTone, string] | undefined>(
  () => (JSC_STATUS_MAP[props.domain] as Record<string, [JscStatusTone, string]>)[String(props.value)]
)
</script>
