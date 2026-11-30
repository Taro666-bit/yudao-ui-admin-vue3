<template>
  <!-- 电放保函数据面板（03 F 区；只读 +【复制】，放货方式 = 电放才显示、巴西不显示） -->
  <div>
    <div class="mb-8px flex items-center gap-8px">
      <b class="text-14px">电放保函数据</b>
      <span class="text-12px text-gray-400">只读；不生成文件，盖章版想存档去「航程与资料」页签传</span>
      <el-button class="ml-auto" type="primary" size="small" :loading="loading" @click="load" v-hasPermi="['jsc:customs:query']">
        刷新
      </el-button>
      <el-button type="primary" size="small" :disabled="!data || !!missingCount" @click="handleCopy" v-hasPermi="['jsc:customs:copy-guarantee']">
        <Icon :icon="copied ? 'ep:check' : 'ep:copyDocument'" class="mr-3px" />{{ copied ? '已复制' : '复制' }}
      </el-button>
    </div>

    <div v-loading="loading">
      <el-descriptions v-if="data" :column="2" border size="small" class="mb-8px">
        <el-descriptions-item label="船名/航次">{{ data.voyage || '' }}</el-descriptions-item>
        <el-descriptions-item label="目的港">{{ data.pod || '' }}</el-descriptions-item>
        <el-descriptions-item label="船司">{{ data.shippingCompany || '' }}</el-descriptions-item>
        <el-descriptions-item label="日期">{{ data.generatedDate || '' }}</el-descriptions-item>
        <el-descriptions-item label="提单号" :span="2">{{ data.blNos?.length ? data.blNos.join('、') : '' }}</el-descriptions-item>
        <el-descriptions-item label="箱号" :span="2">{{ data.containerNos?.length ? data.containerNos.join('、') : '' }}</el-descriptions-item>
        <el-descriptions-item label="发货人抬头" :span="2">
          {{ data.shipperName || '' }}<template v-if="data.shipperAddress"> · {{ data.shipperAddress }}</template><template v-if="data.shipperPhone"> · {{ data.shipperPhone }}</template>
        </el-descriptions-item>
        <el-descriptions-item label="收货人" :span="2">
          <div>{{ data.consigneeName || '' }}</div>
          <div v-if="data.consigneeAddress">{{ data.consigneeAddress }}</div>
          <div v-if="data.consigneeContact || data.consigneePhone || data.consigneeEmail">
            {{ [data.consigneeContact, data.consigneePhone, data.consigneeEmail].filter(Boolean).join(' · ') }}
          </div>
          <div v-if="data.consigneeTaxNo">税号 {{ data.consigneeTaxNo }}</div>
        </el-descriptions-item>
      </el-descriptions>
      <!-- 系统没有的字段空着并在下面列出"缺哪几项" -->
      <div v-if="data?.missingFields?.length" class="text-12px text-warning">
        缺：{{ data.missingFields.map((m) => m.label).join('、') }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import * as DeclarationApi from '@/api/jsc/shipping/declaration'
import type { JscGuaranteeDataRespVO } from '@/api/jsc/shipping/declaration'
import { useCopyText } from '../textFormat'

/**
 * 电放保函数据（03 F 区）：只读面板 +【复制】；按需调 guarantee-data。
 * 显示条件由父组件管（tab3.guarantee.show = TELEX 且 destCountry ≠ BR）。
 */
defineOptions({ name: 'JscGuaranteeDataPanel' })

const message = useMessage()
const { copyText } = useCopyText()

const props = defineProps<{ vesselId: number }>()

const loading = ref(false)
const data = ref<JscGuaranteeDataRespVO>()
const copied = ref(false)

const missingCount = computed(() => data.value?.missingFields?.length || 0)

const load = async () => {
  loading.value = true
  try {
    data.value = await DeclarationApi.getGuaranteeData({ vesselId: props.vesselId })
  } finally {
    loading.value = false
  }
}

const text = computed(() => {
  const d = data.value
  if (!d) return ''
  const line = (label: string, value?: string | null) => `${label}：${value || ''}`
  return [
    line('船名/航次', d.voyage),
    line('目的港', d.pod),
    line('船司', d.shippingCompany),
    `提单号：${d.blNos?.join('、') || ''}`,
    `箱号：${d.containerNos?.join('、') || ''}`,
    `发货人：${[d.shipperName, d.shipperAddress, d.shipperPhone].filter(Boolean).join(' / ')}`,
    [
      `收货人：${d.consigneeName || ''}`,
      d.consigneeAddress ? `地址：${d.consigneeAddress}` : '',
      [d.consigneeContact, d.consigneePhone, d.consigneeEmail].filter(Boolean).length
        ? `联系：${[d.consigneeContact, d.consigneePhone, d.consigneeEmail].filter(Boolean).join(' / ')}`
        : '',
      d.consigneeTaxNo ? `税号：${d.consigneeTaxNo}` : ''
    ]
      .filter(Boolean)
      .join('\n'),
    line('日期', d.generatedDate)
  ].join('\n')
})

const handleCopy = async () => {
  const ok = await copyText(text.value)
  if (ok) {
    copied.value = true
    message.success('已复制保函数据')
    setTimeout(() => (copied.value = false), 1500)
  } else {
    message.warning('复制失败，请手动选择文本复制')
  }
}

onMounted(load)
</script>
