<template>
  <!-- 搜索栏：关键字（HS 编码 / 品名）+ 导入 Excel -->
  <ContentWrap>
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="70px"
    >
      <el-form-item label="关键字" prop="keyword">
        <el-input
          v-model="queryParams.keyword"
          placeholder="HS 编码 / 品名"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="importRef?.open()" v-hasPermi="['jsc:hs-code:import']">
          <Icon icon="ep:upload" class="mr-5px" /> 导入 Excel
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- 列表：档案 6 列只导不编，页面上只有备注能改（v1.13） -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list">
      <el-table-column label="HS 编码" prop="code" width="130" />
      <el-table-column label="品名" prop="name" min-width="160" show-overflow-tooltip />
      <el-table-column label="申报要素" prop="declElements" min-width="220" show-overflow-tooltip />
      <el-table-column label="法定计量单位" prop="legalUnit" width="110" align="center" />
      <el-table-column label="监管条件" prop="supervisionConditions" width="90" align="center" />
      <el-table-column label="检验检疫类别" prop="inspectionCategories" width="110" align="center" />
      <el-table-column label="是否商检建议" width="110" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.suggestNeedInspection" type="danger">是</el-tag>
          <el-tag v-else type="info">否</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="备注" prop="remark" min-width="140" show-overflow-tooltip />
      <el-table-column label="操作" width="150" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            link
            type="primary"
            @click="openRemark(row)"
            v-hasPermi="['jsc:hs-code:update-remark']"
          >
            编辑备注
          </el-button>
          <el-button link type="danger" @click="handleDelete(row)" v-hasPermi="['jsc:hs-code:delete']">
            删除
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState text="还没有 HS 编码。点【导入 Excel】导入第一批。" />
      </template>
    </el-table>
    <Pagination
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />
  </ContentWrap>

  <!-- 导入弹窗 -->
  <JscImportDialog
    ref="importRef"
    title="导入 HS 编码"
    templateName="HS编码导入模板.xlsx"
    :get-template="HsCodeApi.getHsCodeImportTemplate"
    :importer="HsCodeApi.importHsCode"
    @success="getList"
  />

  <!-- 编辑备注弹窗 -->
  <el-dialog v-model="remarkVisible" :title="`编辑备注 - ${remarkRow?.code}`" width="480px" append-to-body>
    <el-form label-position="top" @submit.prevent>
      <el-form-item label="备注">
        <el-input
          v-model="remarkValue"
          type="textarea"
          :rows="4"
          maxlength="500"
          show-word-limit
          placeholder="我们自己记的，比如税则年份、来源链接"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="remarkVisible = false">取 消</el-button>
      <el-button type="primary" :loading="remarkSaving" @click="saveRemark">确 定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import * as HsCodeApi from '@/api/jsc/basedata/hs-code'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscImportDialog from '@/views/jsc/components/JscImportDialog.vue'

/** 基础数据 > HS 编码（v1.13 起独立页面维护；导入入口也在这里，商品弹窗下拉仍走 HS 档案） */
defineOptions({ name: 'JscBaseHsCode' })

const message = useMessage()

const loading = ref(false)
const list = ref<HsCodeApi.JscHsCodeVO[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  keyword: ''
})
const queryFormRef = ref()

const getList = async () => {
  loading.value = true
  try {
    const data = await HsCodeApi.getHsCodeArchivePage(queryParams)
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}
const resetQuery = () => {
  queryFormRef.value.resetFields()
  handleQuery()
}

const importRef = ref<InstanceType<typeof JscImportDialog>>()

/** 编辑备注 */
const remarkVisible = ref(false)
const remarkRow = ref<HsCodeApi.JscHsCodeVO>()
const remarkValue = ref('')
const remarkSaving = ref(false)

const openRemark = (row: HsCodeApi.JscHsCodeVO) => {
  remarkRow.value = row
  remarkValue.value = row.remark || ''
  remarkVisible.value = true
}

const saveRemark = async () => {
  remarkSaving.value = true
  try {
    await HsCodeApi.updateHsCodeRemark({ id: remarkRow.value!.id!, remark: remarkValue.value })
    message.success('保存成功')
    remarkVisible.value = false
    await getList()
  } finally {
    remarkSaving.value = false
  }
}

/** 删除：有商品引用时后端会拒绝 */
const handleDelete = async (row: HsCodeApi.JscHsCodeVO) => {
  try {
    await ElMessageBox.confirm(`确定删除 HS 编码 ${row.code}？有商品引用时会被拒绝`, '删除确认', {
      type: 'warning'
    })
    await HsCodeApi.deleteHsCode(row.id!)
    message.success('删除成功')
    await getList()
  } catch {}
}

onMounted(getList)
</script>
