<template>
  <!-- 页签 ③ 报关：本步只做空状态占位（第 5 步填） -->
  <ContentWrap>
    <JscEmptyState :text="JSC_EMPTY_HINT.customsEmpty" />
  </ContentWrap>
</template>

<script setup lang="ts">
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'

/** 报关（03 页签③）：第 5 步实现（A 报关表头 → B 商检 → C 分组与四件套 → D 差异 → E 买单项 → F 保函 → G 三单核对） */
defineOptions({ name: 'JscCustomsPanel' })
</script>
