<template>
  <!-- 船讯摘要条（右侧顶部，所有页签都显示；03）：航次、航线、目的国、开船日、到港日、最近截止时间（红/黄）、放货方式、航程状态、【编辑船讯】 -->
  <ContentWrap v-if="vessel" class="jsc-summary-bar">
    <div class="flex flex-wrap items-center gap-x-24px gap-y-6px text-14px">
      <span class="text-16px font-600">{{ vessel.voyage }}</span>
      <span>{{ vessel.pol || '-' }} → {{ vessel.pod || '-' }}</span>
      <span>
        目的国
        <dict-tag v-if="vessel.destCountry" :type="DICT_TYPE.JSC_COUNTRY" :value="vessel.destCountry" />
        <span v-else>-</span>
      </span>
      <span>开船 {{ vessel.etd || '-' }}</span>
      <span>到港 {{ vessel.eta || '-' }}</span>
      <span :class="deadlineClass">
        <template v-if="vessel.nearestDeadline">最近截止 {{ vessel.nearestDeadline }}</template>
        <template v-else>无截止时间</template>
      </span>
      <span>放货 {{ vessel.releaseMethod === 'TELEX' ? '电放' : vessel.releaseMethod === 'ORIGINAL' ? '正本提单' : '-' }}</span>
      <JscStatusTag domain="vessel" :value="vessel.status" />
      <el-button
        v-if="vessel.editable"
        class="ml-auto"
        type="primary"
        plain
        size="small"
        @click="emit('edit')"
        v-hasPermi="['jsc:vessel:update']"
      >
        编辑船讯
      </el-button>
    </div>
  </ContentWrap>
</template>

<script setup lang="ts">
import { DICT_TYPE } from '@/utils/dict'
import type { JscVesselDetailVO } from '@/api/jsc/shipping/vessel'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'

/** 船讯摘要条：字段照 03 的 536 行；【编辑船讯】只在未出运时显示（editable 由后端给） */
defineOptions({ name: 'JscVesselSummaryBar' })

const props = defineProps<{ vessel?: JscVesselDetailVO | null }>()
const emit = defineEmits<{ edit: [] }>()

/** 最近截止时间：已过红、48 小时内黄 */
const deadlineClass = computed(() => {
  const d = props.vessel?.nearestDeadline
  if (!d) return 'text-gray-400'
  const diff = new Date(d.replace(' ', 'T')).getTime() - Date.now()
  return diff < 0 ? 'text-red-500' : diff < 48 * 3600 * 1000 ? 'text-warning' : ''
})
</script>

<style lang="scss" scoped>
.jsc-summary-bar :deep(.el-card__body) {
  padding: 10px 15px;
}
</style>
