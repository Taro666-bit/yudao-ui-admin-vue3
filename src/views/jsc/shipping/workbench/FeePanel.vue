<template>
  <!-- 页签 ⑤ 费用：本步只做空状态占位（第 6 步填） -->
  <ContentWrap>
    <JscEmptyState :text="JSC_EMPTY_HINT.feeEmpty" />
  </ContentWrap>
</template>

<script setup lang="ts">
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'

/** 费用（03 页签⑤）：第 6 步实现（数字卡 → 页签 → 费用一览 → 明细；【新建费用】） */
defineOptions({ name: 'JscFeePanel' })
</script>
