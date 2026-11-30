<template>
  <!-- 三项检查：固定三项各一行 ✓/✗ + 缺项缩进列表 -->
  <div>
    <div class="mb-6px text-14px"><b>三项检查</b></div>
    <div v-for="check in checks" :key="check.key" class="mb-6px">
      <div class="flex items-center gap-6px text-14px">
        <Icon
          :icon="check.passed ? 'ep:circle-check-filled' : 'ep:circle-close-filled'"
          class="text-16px"
          :style="{ color: check.passed ? 'var(--el-color-success)' : 'var(--el-color-danger)' }"
        />
        <span>{{ CHECK_TITLES[check.key] || check.key }}</span>
        <span v-if="check.passed" class="text-12px text-gray-400">通过</span>
      </div>
      <!-- 缺项列表（缩进） + "去截单 / 去报关"按钮 -->
      <div v-if="check.missing?.length" class="ml-24px mt-2px">
        <div v-for="(m, i) in check.missing" :key="i" class="flex items-center gap-8px text-13px leading-22px text-red-500">
          <span>{{ m.label }}</span>
          <el-button v-if="m.tab" link type="primary" size="small" @click="emit('goto', m.tab)">
            去{{ TAB_LABELS[m.tab] || m.tab }}
          </el-button>
        </div>
      </div>
    </div>

    <!-- 第二组：草稿生成缺项（按供应商分组；空数组不显示这一组） -->
    <template v-if="draftMissing?.length">
      <div class="mb-6px mt-12px text-14px"><b>草稿生成缺项</b></div>
      <div v-for="(group, gi) in draftMissing" :key="gi" class="mb-6px ml-24px">
        <div class="text-13px">
          <JscStatusTag domain="billType" :value="group.billType" />
          <span class="ml-6px">{{ group.supplierName || '-' }}</span>
        </div>
        <div v-for="(item, i) in group.items" :key="i" class="text-13px leading-22px text-red-500">
          {{ item }}
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import JscStatusTag from './JscStatusTag.vue'
import type { JscPreCheckItemVO, JscDraftMissingVO } from '@/api/jsc/shipping/declaration'

/**
 * 出运 / 批量出运弹窗共用的两组清单（任务书 §3.7～3.12 最后一条）：
 * 三项检查（① 柜子 ② 截单 ③ 报关）打勾 / 打叉行 + 缺项缩进列表；草稿生成缺项单独一组按供应商分组。
 * 缺项的 tab 给"去截单 / 去报关"按钮：emit('goto', tab) → 工作台切页签（03 的 962 行：只跳页签，不直接出运）。
 */
defineOptions({ name: 'JscPreCheckList' })

withDefaults(
  defineProps<{
    checks: JscPreCheckItemVO[]
    draftMissing: JscDraftMissingVO[]
    /** 紧凑排版（批量弹窗每条船讯一块时用） */
    compact?: boolean
  }>(),
  { compact: false }
)

const emit = defineEmits<{ goto: [tab: 'vessel' | 'loading' | 'customs'] }>()

const CHECK_TITLES: Record<string, string> = {
  CONTAINER: '① 所有柜子提单号已填，且柜子都已核对（待出运）',
  SI: '② 每个提单号都已提交截单',
  CUSTOMS: '③ 报关资料已完成（四件套已生成且不过期、报关数已定格、买单的报关单号 / 报关方已填）'
}

const TAB_LABELS: Record<string, string> = {
  vessel: '船讯与柜子',
  loading: '截单',
  customs: '报关'
}
</script>
