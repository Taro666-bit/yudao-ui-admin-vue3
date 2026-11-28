<template>
  <!-- 行标黄的原因（03：黄 = 缺信息 / 需要留意）。warnTip 由后端给，空 = 这行不标黄 -->
  <el-tooltip v-if="tip" :content="tip" placement="top">
    <el-tag class="ml-6px cursor-help" type="warning" size="small" :disable-transitions="true">
      <Icon icon="ep:warning" class="mr-2px" />{{ tip }}
    </el-tag>
  </el-tooltip>
</template>

<script setup lang="ts">
/** 行标黄：配合 el-table 的 :row-class-name="warnRowClassName" 使用，整行淡黄底，这里说明原因 */
defineOptions({ name: 'JscRowWarnTag' })

defineProps<{ tip?: string }>()
</script>

<style lang="scss">
/* 不加 scoped：要作用到 el-table 的行上（warnRowClassName 给行加的类） */
.el-table .jsc-row-warn > td.el-table__cell {
  background-color: var(--el-color-warning-light-9) !important;
}
</style>
