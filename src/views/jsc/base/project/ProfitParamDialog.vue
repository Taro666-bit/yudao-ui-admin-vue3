<template>
  <!-- 利润参数（2026-12-03 v1.6）：按 项目 × 国家 × 平台 一套，挂在项目页行内【利润参数】按钮 -->
  <Dialog v-model="dialogVisible" :title="`利润参数 · ${projectName || ''}`" width="720px">
    <el-form ref="formRef" v-loading="formLoading" :model="formData" :rules="formRules" label-position="top">
      <el-form-item label="站点" prop="siteKey">
        <el-select v-model="siteKey" filterable class="!w-1/1" placeholder="请选择站点" @change="onSiteChange">
          <el-option v-for="site in sites" :key="siteKeyOf(site)" :label="formatSiteLabel(site)" :value="siteKeyOf(site)" />
        </el-select>
        <div class="w-full text-12px leading-18px text-gray-400">
          只列这个项目涉及的国家 × 平台；没配的站点提交选品时走手填
        </div>
      </el-form-item>

      <template v-if="currentSite">
        <!-- 配置状态行：没配的站点也能新建（configured=false 只是把状态说清楚，不锁表单） -->
        <div class="mb-10px">
          <el-tag v-if="currentSite.configured" type="success" size="small">已配置</el-tag>
          <el-tag v-else type="warning" size="small">未配置</el-tag>
          <span v-if="!currentSite.configured" class="text-gray-400 text-12px ml-8px">
            这个站点还没配参数，填下面 11 项后点保存
          </span>
        </div>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="币种" prop="currency">
              <el-select v-model="formData.currency" class="!w-1/1" placeholder="请选择站点币种">
                <el-option
                  v-for="dict in getStrDictOptions(DICT_TYPE.JSC_CURRENCY)"
                  :key="dict.value"
                  :label="dict.label"
                  :value="dict.value"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="海运基数（元/m³）" prop="shipBase">
              <el-input-number v-model="formData.shipBase" :precision="2" :min="0" :controls="false" class="!w-1/1" placeholder="必填" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="发货费用（站点币/件）" prop="shipFee">
              <el-input-number v-model="formData.shipFee" :precision="2" :min="0" :controls="false" class="!w-1/1" placeholder="选填" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="每件扣费（站点币/件）" prop="perItemFee">
              <el-input-number v-model="formData.perItemFee" :precision="2" :min="0" :controls="false" class="!w-1/1" placeholder="选填" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="广告费 %" prop="adRate">
              <el-input-number v-model="formData.adRate" :precision="2" :min="0" :max="100" :controls="false" class="!w-1/1" placeholder="选填" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="货损 %" prop="lossRate">
              <el-input-number v-model="formData.lossRate" :precision="2" :min="0" :max="100" :controls="false" class="!w-1/1" placeholder="选填" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="平台佣金 %" prop="commissionRate">
              <el-input-number v-model="formData.commissionRate" :precision="2" :min="0" :max="100" :controls="false" class="!w-1/1" placeholder="选填" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="达人广告佣金 %" prop="creatorRate">
              <el-input-number v-model="formData.creatorRate" :precision="2" :min="0" :max="100" :controls="false" class="!w-1/1" placeholder="选填" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="税 %" prop="taxRate">
              <el-input-number v-model="formData.taxRate" :precision="2" :min="0" :max="100" :controls="false" class="!w-1/1" placeholder="选填" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="SFP 服务费 %" prop="sfpRate">
              <el-input-number v-model="formData.sfpRate" :precision="2" :min="0" :max="100" :controls="false" class="!w-1/1" placeholder="选填" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="SFP 服务费上限（站点币）" prop="sfpCap">
              <el-input-number v-model="formData.sfpCap" :precision="2" :min="0" :controls="false" class="!w-1/1" placeholder="选填" />
            </el-form-item>
          </el-col>
        </el-row>
        <div v-if="paramDetail?.updateTime" class="text-gray-400 text-12px leading-18px">
          最后修改：{{ paramDetail.updater || '—' }} · {{ formatDate(paramDetail.updateTime) }}
        </div>
      </template>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">保 存</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import { formatDate } from '@/utils/formatTime'
import * as BaseParamApi from '@/api/jsc/basedata/base-param'
import type { JscProfitParamVO, JscProfitSiteVO } from '@/api/jsc/basedata/base-param'
import { formatSiteLabel } from '../baseParam'

/** 项目页行内【利润参数】弹窗（超管维护） */
defineOptions({ name: 'JscProfitParamDialog' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()

const projectId = ref<number>()
const projectName = ref('')

const sites = ref<JscProfitSiteVO[]>([])
const siteKey = ref('')
const currentSite = ref<JscProfitSiteVO | null>(null)
/** 已配置站点回填用的完整参数 */
const paramDetail = ref<JscProfitParamVO | null>(null)

type ProfitParamForm = {
  currency?: string
  shipBase?: number
  shipFee?: number
  adRate?: number
  lossRate?: number
  commissionRate?: number
  creatorRate?: number
  taxRate?: number
  sfpRate?: number
  sfpCap?: number
  perItemFee?: number
}
const formData = ref<ProfitParamForm>({})
const formRules = reactive({
  currency: [{ required: true, message: '币种不能为空', trigger: 'change' }],
  shipBase: [{ required: true, message: '海运基数不能为空', trigger: 'blur' }]
})

const siteKeyOf = (site: JscProfitSiteVO) => `${site.countryCode}|${site.platformCode}`

/** 打开弹窗：拉站点列表，默认选第一个（project.countryCodes 由接口的 sites 体现，前端不再单独用） */
const open = async (project: { id: number; name: string; countryCodes?: string[] }) => {
  projectId.value = project.id
  projectName.value = project.name
  dialogVisible.value = true
  formLoading.value = true
  try {
    sites.value = await BaseParamApi.getProfitSites(project.id)
    if (sites.value.length) {
      siteKey.value = siteKeyOf(sites.value[0])
      await loadSite()
    } else {
      siteKey.value = ''
      currentSite.value = null
    }
  } finally {
    formLoading.value = false
  }
}
defineExpose({ open })

/** 切站点：拉该站点的参数回填；没配的（configured=false）清空表单但可填（新建） */
const loadSite = async () => {
  if (!projectId.value || !siteKey.value) return
  const [countryCode, platformCode] = siteKey.value.split('|')
  formLoading.value = true
  try {
    const detail = await BaseParamApi.getProfitParam({
      projectId: projectId.value,
      countryCode,
      platformCode
    })
    paramDetail.value = detail
    currentSite.value = sites.value.find((s) => siteKeyOf(s) === siteKey.value) ?? null
    formData.value = {
      currency: detail.currency || undefined,
      shipBase: detail.shipBase,
      shipFee: detail.shipFee,
      adRate: detail.adRate,
      lossRate: detail.lossRate,
      commissionRate: detail.commissionRate,
      creatorRate: detail.creatorRate,
      taxRate: detail.taxRate,
      sfpRate: detail.sfpRate,
      sfpCap: detail.sfpCap,
      perItemFee: detail.perItemFee
    }
    formRef.value?.clearValidate()
  } finally {
    formLoading.value = false
  }
}

const onSiteChange = () => loadSite()

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  if (!projectId.value || !currentSite.value) return
  formLoading.value = true
  try {
    const f = formData.value
    await BaseParamApi.updateProfitParam({
      projectId: projectId.value,
      countryCode: currentSite.value.countryCode,
      platformCode: currentSite.value.platformCode,
      currency: f.currency!,
      shipBase: f.shipBase!,
      // 空着不传（undefined 字段 JSON 序列化时自动丢弃）
      shipFee: f.shipFee,
      adRate: f.adRate,
      lossRate: f.lossRate,
      commissionRate: f.commissionRate,
      creatorRate: f.creatorRate,
      taxRate: f.taxRate,
      sfpRate: f.sfpRate,
      sfpCap: f.sfpCap,
      perItemFee: f.perItemFee
    })
    message.success('保存成功，约 1 分钟后生效')
    // 重新拉 sites：让下拉里的「未配置」变「已配置」
    sites.value = await BaseParamApi.getProfitSites(projectId.value)
    emit('success')
  } finally {
    formLoading.value = false
  }
}
</script>
