<template>
  <!-- 数字卡（03 〇节：有待办才显示，点击即筛选）。黄 = 缺信息 / 待处理；红 = 超期；蓝 = 进行中；绿 = 完成 -->
  <div
    class="jsc-number-card"
    :class="[`jsc-number-card--${tone}`, { 'is-active': active }]"
    @click="emit('click')"
  >
    <div class="jsc-number-card__label">
      <span>{{ label }}</span>
      <el-tooltip v-if="tip" :content="tip" placement="top">
        <Icon icon="ep:warning" class="!text-14px text-gray-400" />
      </el-tooltip>
    </div>
    <div class="jsc-number-card__value">{{ value }}</div>
  </div>
</template>

<script setup lang="ts">
/** 数字卡：label + 数字，点了就按它筛选（active = 当前正按它筛着） */
defineOptions({ name: 'JscNumberCard' })

withDefaults(
  defineProps<{
    label: string
    value: number
    tone?: 'warning' | 'danger' | 'primary' | 'success'
    active?: boolean
    tip?: string
  }>(),
  { tone: 'warning', active: false, tip: undefined }
)

const emit = defineEmits<{ click: [] }>()
</script>

<style lang="scss" scoped>
.jsc-number-card {
  display: inline-flex;
  min-width: 220px;
  cursor: pointer;
  user-select: none;
  flex-direction: column;
  gap: 4px;
  padding: 12px 18px;
  border: 1px solid var(--el-border-color-light);
  border-left: 4px solid var(--el-color-warning);
  border-radius: 6px;
  background-color: var(--el-bg-color-overlay);
  transition: box-shadow 0.2s;

  & + & {
    margin-left: 14px;
  }

  &:hover {
    box-shadow: 0 2px 12px rgb(0 0 0 / 10%);
  }

  &.is-active {
    border-color: var(--el-color-primary);
    box-shadow: 0 0 0 2px var(--el-color-primary-light-8);
  }

  &--danger {
    border-left-color: var(--el-color-danger);
  }
  &--primary {
    border-left-color: var(--el-color-primary);
  }
  &--success {
    border-left-color: var(--el-color-success);
  }

  &__label {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--el-text-color-secondary);
    font-size: 14px;
  }

  &__value {
    color: var(--el-text-color-primary);
    font-size: 26px;
    font-weight: 600;
    line-height: 30px;
  }
}
</style>
