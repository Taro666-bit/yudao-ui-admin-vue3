<template>
  <!-- 提交申请（带明细表，960px）：店铺带出项目和目的仓；行上选 SKU、填补货数量 -->
  <Dialog v-model="dialogVisible" title="提交申请" width="960px" :before-close="closeGuard.beforeClose">
    <el-form ref="formRef" :model="formData" :rules="formRules" label-width="110px">
      <el-row>
        <el-col :span="12">
          <el-form-item label="店铺" prop="shopId">
            <!-- 只列提交人被分配项目下的店铺（由后端按可见范围过滤） -->
            <ArchiveSelect archive="shop" v-model="formData.shopId" @change="onShopChange" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="项目">
            <el-input :model-value="formData.projectName" disabled placeholder="选店铺后带出" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="目的海外仓" prop="warehouseId">
            <ArchiveSelect archive="warehouse" v-model="formData.warehouseId" />
            <div class="w-full text-12px leading-18px text-gray-400">带出店铺绑定的仓，可改</div>
          </el-form-item>
        </el-col>
      </el-row>

      <div class="mb-8px flex items-center justify-between">
        <span class="font-bold">补货明细</span>
        <el-button type="primary" plain size="small" @click="addItem">
          <Icon icon="ep:plus" class="mr-5px" />添加一行
        </el-button>
      </div>
      <el-table :data="formData.items" border size="small">
        <el-table-column label="SKU" min-width="280">
          <template #default="{ $index }">
            <el-form-item :prop="`items.${$index}.productId`" :rules="itemRules.productId" label-width="0" class="!mb-0">
              <ArchiveSelect archive="product" v-model="formData.items[$index].productId" />
            </el-form-item>
          </template>
        </el-table-column>
        <el-table-column label="补货数量" width="200">
          <template #default="{ $index }">
            <el-form-item :prop="`items.${$index}.qty`" :rules="itemRules.qty" label-width="0" class="!mb-0">
              <el-input-number
                v-model="formData.items[$index].qty"
                :min="1"
                :precision="0"
                :controls="false"
                placeholder="请输入"
                class="!w-1/1"
              />
            </el-form-item>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="70" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" @click="formData.items.splice($index, 1)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-row class="mt-16px">
        <el-col :span="24">
          <el-form-item label="备注" prop="remark">
            <el-input v-model="formData.remark" type="textarea" :rows="2" maxlength="500" placeholder="选填" />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as ShopApi from '@/api/jsc/basedata/shop'
import * as ReplenishApi from '@/api/jsc/operation/replenish'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import type { JscArchiveVO } from '@/views/jsc/components/archiveRegistry'

/** 提交补货申请弹窗 */
defineOptions({ name: 'JscReplenishForm' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()

type ReplenishForm = {
  shopId?: number
  projectName?: string // 只显示，不传后端（项目由店铺带出）
  warehouseId?: number
  remark?: string
  items: { productId?: number; qty?: number }[]
}

const defaultFormData = (): ReplenishForm => ({
  shopId: undefined,
  projectName: undefined,
  warehouseId: undefined,
  remark: undefined,
  items: [{ productId: undefined, qty: undefined }]
})
const formData = ref<ReplenishForm>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = {
  shopId: [{ required: true, message: '店铺不能为空', trigger: 'change' }],
  warehouseId: [{ required: true, message: '目的海外仓不能为空', trigger: 'change' }]
}
const itemRules = {
  productId: [{ required: true, message: '请选择 SKU', trigger: 'change' }],
  qty: [{ required: true, message: '请填写补货数量', trigger: 'change' }]
}

/** 选了店铺：带出项目，目的仓先带店铺绑定的仓（可改） */
const onShopChange = (shop: JscArchiveVO | undefined) => {
  formData.value.projectName = shop?.projectName
  formData.value.warehouseId = shop?.warehouseId
}

const addItem = () => {
  formData.value.items.push({ productId: undefined, qty: undefined })
}

/** 打开弹窗 */
const open = () => {
  dialogVisible.value = true
  resetForm()
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  if (!formData.value.items.length) {
    message.warning('请至少添加一行 SKU')
    return
  }
  formLoading.value = true
  try {
    await ReplenishApi.submitReplenish({
      shopId: formData.value.shopId!,
      warehouseId: formData.value.warehouseId!,
      remark: formData.value.remark || undefined,
      items: formData.value.items.map((item) => ({ productId: item.productId!, qty: item.qty! }))
    })
    message.success('提交成功')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

const resetForm = () => {
  formData.value = defaultFormData()
  formRef.value?.clearValidate()
  closeGuard.reset()
}
</script>
