<template>
  <!-- 汇率（基础数据，2026-12-03 v1.6）：1 外币 = ? 人民币；不记历史表，用过汇率的单据行上记当时汇率 -->
  <ContentWrap>
    <div class="text-gray-400 text-12px leading-18px mb-10px">
      汇率口径：1 外币 = ? 人民币。用过汇率的单据（物流费用、付款回填、选品快照）行上记的是当时的汇率，改这里只影响之后的单据。
    </div>
    <el-table v-loading="loading" :data="list">
      <el-table-column label="币种" min-width="160">
        <template #default="{ row }">
          <span>{{ row.currency }}</span>
          <span class="text-gray-400 ml-4px">{{ row.currencyName }}</span>
        </template>
      </el-table-column>
      <el-table-column label="汇率" min-width="160">
        <template #default="{ row }">
          <template v-if="row.rate == null">
            <span>—</span>
            <el-tag type="warning" size="small" class="ml-4px">未配置</el-tag>
          </template>
          <span v-else>{{ row.rate }}</span>
        </template>
      </el-table-column>
      <el-table-column label="最后修改人" min-width="120">
        <template #default="{ row }">{{ row.updater || '—' }}</template>
      </el-table-column>
      <el-table-column label="最后修改时间" min-width="160">
        <template #default="{ row }">{{ row.updateTime ? formatDate(row.updateTime) : '—' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="140" align="center">
        <template #default="{ row }">
          <!-- CNY 是本位币，固定 1 不可改 -->
          <el-button
            v-if="row.currency !== 'CNY'"
            link
            type="primary"
            @click="openForm(row)"
            v-hasPermi="['jsc:exchange-rate:update']"
          >
            编辑
          </el-button>
          <span v-else class="text-gray-400">本位币</span>
        </template>
      </el-table-column>
    </el-table>
  </ContentWrap>
  <!-- 编辑弹窗 -->
  <ExchangeRateForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { formatDate } from '@/utils/formatTime'
import * as BaseParamApi from '@/api/jsc/basedata/base-param'
import ExchangeRateForm from './ExchangeRateForm.vue'

/** 基础数据 > 汇率（超管维护） */
defineOptions({ name: 'JscExchangeRate' })

const loading = ref(false)
const list = ref<BaseParamApi.JscExchangeRateVO[]>([])

const getList = async () => {
  loading.value = true
  try {
    list.value = await BaseParamApi.getExchangeRateList()
  } finally {
    loading.value = false
  }
}

const formRef = ref()
const openForm = (row: BaseParamApi.JscExchangeRateVO) => {
  formRef.value.open(row)
}

onMounted(getList)
</script>
