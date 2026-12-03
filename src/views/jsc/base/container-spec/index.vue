<template>
  <!-- 柜型容量（基础数据，2026-12-03 v1.6）：固定 4 行，行内直接改，改动只影响之后的装柜校验 -->
  <ContentWrap>
    <div class="flex items-center justify-between mb-10px">
      <div class="text-gray-400 text-12px leading-18px">装柜时按这组数校验体积和重量；改动只影响之后的装柜。</div>
      <div>
        <el-button @click="resetList" :disabled="!dirty">重置</el-button>
        <el-button type="primary" :loading="saving" :disabled="!dirty" @click="handleSave" v-hasPermi="['jsc:container-spec:update']">
          保存
        </el-button>
      </div>
    </div>
    <el-table v-loading="loading" :data="editList">
      <el-table-column label="柜型" min-width="120">
        <template #default="{ row }">{{ row.name }}</template>
      </el-table-column>
      <el-table-column label="总容量（m³）" min-width="180">
        <template #default="{ row }">
          <el-input-number v-model="row.volume" :precision="2" :min="0.01" :controls="false" class="!w-1/1" placeholder="请输入" />
        </template>
      </el-table-column>
      <el-table-column label="重量上限（kg）" min-width="180">
        <template #default="{ row }">
          <el-input-number v-model="row.weight" :precision="2" :min="0.01" :controls="false" class="!w-1/1" placeholder="请输入" />
        </template>
      </el-table-column>
      <el-table-column label="箱皮重（kg）" min-width="180">
        <template #default="{ row }">
          <el-input-number v-model="row.tare" :precision="2" :min="0.01" :controls="false" class="!w-1/1" placeholder="请输入" />
        </template>
      </el-table-column>
      <el-table-column label="最后修改时间" min-width="160">
        <template #default="{ row }">{{ row.updateTime ? formatDate(row.updateTime) : '—' }}</template>
      </el-table-column>
    </el-table>
  </ContentWrap>
</template>

<script setup lang="ts">
import { formatDate } from '@/utils/formatTime'
import * as BaseParamApi from '@/api/jsc/basedata/base-param'
import { isContainerSpecDirty } from '../baseParam'

/** 基础数据 > 柜型容量（超管维护；物流只读看装柜校验用） */
defineOptions({ name: 'JscContainerSpec' })

const message = useMessage()

const loading = ref(false)
const saving = ref(false)
/** 接口返回的原始值（dirty 比对基准） */
const originList = ref<BaseParamApi.JscContainerSpecVO[]>([])
/** 本地编辑副本：行内改的都是这份，不动接口返回值 */
const editList = ref<BaseParamApi.JscContainerSpecVO[]>([])

const dirty = computed(() => isContainerSpecDirty(originList.value, editList.value))

const getList = async () => {
  loading.value = true
  try {
    originList.value = await BaseParamApi.getContainerSpecList()
    editList.value = originList.value.map((row) => ({ ...row }))
  } finally {
    loading.value = false
  }
}

/** 放弃改动：把副本恢复成原值 */
const resetList = () => {
  editList.value = originList.value.map((row) => ({ ...row }))
}

const handleSave = async () => {
  const invalid = editList.value.find(
    (row) => !row.volume || row.volume <= 0 || !row.weight || row.weight <= 0 || !row.tare || row.tare <= 0
  )
  if (invalid) {
    message.warning(`${invalid.name} 的三项都要填大于 0 的数`)
    return
  }
  saving.value = true
  try {
    await BaseParamApi.updateContainerSpec(
      editList.value.map((row) => ({ code: row.code, name: row.name, volume: row.volume, weight: row.weight, tare: row.tare }))
    )
    message.success('保存成功，约 1 分钟后生效')
    await getList()
  } finally {
    saving.value = false
  }
}

onMounted(getList)
</script>
