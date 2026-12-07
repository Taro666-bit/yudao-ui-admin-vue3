<template>
  <!-- 退税风险地区（基础数据，2026-12-06）：市级名单，供应商下单时提醒采购，只提醒不阻止 -->
  <ContentWrap>
    <el-alert
      title="供应商所在地区（市级）在这份名单里时，下采购单会提醒采购「退税风险地区」，只提醒不阻止。名单为空 = 所有供应商都不提醒。"
      type="info"
      :closable="false"
      class="mb-10px"
    />
    <div class="mb-10px text-right">
      <el-button
        type="primary"
        plain
        @click="openForm"
        v-hasPermi="['jsc:tax-refund-region:update']"
      >
        <Icon icon="ep:plus" class="mr-5px" /> 添加地区
      </el-button>
    </div>
    <el-table v-loading="loading" :data="list" empty-text="暂无退税风险地区，所有供应商都不会提醒">
      <el-table-column label="省" prop="provinceName" min-width="160" />
      <el-table-column label="市" prop="cityName" min-width="160" />
      <el-table-column label="区划码" prop="cityCode" width="140" align="center" />
      <el-table-column label="操作" width="100" align="center">
        <template #default="{ row }">
          <el-button
            link
            type="danger"
            @click="handleRemove(row)"
            v-hasPermi="['jsc:tax-refund-region:update']"
          >
            移除
          </el-button>
        </template>
      </el-table-column>
    </el-table>
  </ContentWrap>
  <!-- 添加地区弹窗 -->
  <Dialog v-model="dialogVisible" title="添加退税风险地区" width="500px">
    <el-form ref="formRef" v-loading="formLoading" :model="formData" :rules="formRules" label-position="top">
      <el-form-item label="所在地区（省 / 市）" prop="cityPath">
        <el-cascader
          v-model="formData.cityPath"
          :options="cityTree"
          :props="cascaderProps"
          filterable
          placeholder="请选择省 / 市"
          class="w-1/1"
        />
        <div class="w-full text-12px leading-18px text-gray-400">已在名单里的市不可选；保存是全量覆盖</div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import type { CascaderNode, CascaderOption } from 'element-plus'
import * as BaseParamApi from '@/api/jsc/basedata/base-param'
import { JSC_AREA_CASCADER_PROPS, getCityTree, type JscAreaNode } from '@/views/jsc/components/area'

/** 基础数据 > 退税风险地区（超管维护；保存接口是全量覆盖） */
defineOptions({ name: 'JscBaseTaxRefundRegion' })

const message = useMessage()

const loading = ref(false)
const list = ref<BaseParamApi.TaxRefundRegionVO[]>([])

const getList = async () => {
  loading.value = true
  try {
    list.value = await BaseParamApi.getTaxRefundRegionList()
  } finally {
    loading.value = false
  }
}

/** 已在名单里的区划码集合（弹窗里用来禁用 + 提交时查重） */
const existingCodes = computed(() => new Set(list.value.map((item) => item.cityCode)))

// ---------- 添加地区弹窗 ----------

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
const formData = ref<{ cityPath: number[] }>({ cityPath: [] })
const formRules = reactive({
  cityPath: [
    {
      validator: (_rule: any, value: number[] | undefined, callback: (error?: Error) => void) =>
        value && value.length >= 2 ? callback() : callback(new Error('要选到市')),
      trigger: 'change'
    }
  ]
})

const cityTree = ref<JscAreaNode[]>([])

// 已列入名单的市直接禁用：cascader props 的 disabled 支持函数签名 (data, node) => boolean
const cascaderProps = computed(() => ({
  ...JSC_AREA_CASCADER_PROPS,
  disabled: (_data: CascaderOption, node: CascaderNode) =>
    existingCodes.value.has(String(node.value))
}))

const openForm = async () => {
  formData.value = { cityPath: [] }
  dialogVisible.value = true
  if (!cityTree.value.length) {
    cityTree.value = await getCityTree()
  }
  formRef.value?.clearValidate()
}

const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  const path = formData.value.cityPath
  const cityId = path[path.length - 1] // 市的区划码 = 路径数组最后一个
  const code = String(cityId)
  if (existingCodes.value.has(code)) {
    message.warning('该地区已在名单里')
    return
  }
  formLoading.value = true
  try {
    await BaseParamApi.saveTaxRefundRegion({
      cityCodeList: [...list.value.map((item) => item.cityCode), code]
    })
    message.success('已添加')
    message.warning('约 1 分钟后生效') // 「提示约 1 分钟后生效」的实现方式：成功后紧跟一条 warning
    dialogVisible.value = false
    await getList()
  } finally {
    formLoading.value = false
  }
}

// ---------- 移除 ----------

const handleRemove = async (row: BaseParamApi.TaxRefundRegionVO) => {
  try {
    await ElMessageBox.confirm('移除后该地区的供应商下单时不再提醒，确定移除？', '移除确认', {
      type: 'warning'
    })
    loading.value = true
    try {
      await BaseParamApi.saveTaxRefundRegion({
        cityCodeList: list.value
          .map((item) => item.cityCode)
          .filter((code) => code !== row.cityCode)
      })
      message.success('已移除')
      message.warning('约 1 分钟后生效')
      await getList()
    } finally {
      loading.value = false
    }
  } catch {}
}

onMounted(getList)
</script>
