<template>
  <!-- 空状态：一行说明 + 一个主按钮（主按钮放在默认插槽里） -->
  <div class="flex flex-col items-center gap-12px py-40px">
    <div class="text-14px text-gray-500">{{ text }}</div>
    <slot></slot>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'JscEmptyState' })

defineProps<{ text: string }>()
</script>
