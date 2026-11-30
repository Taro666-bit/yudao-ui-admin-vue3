<template>
  <!-- 服务商清单：添加 / 编辑（表单弹窗 480px；03 页签① 区块 3） -->
  <Dialog v-model="dialogVisible" :title="form.id ? '编辑服务商' : '添加服务商'" width="480px" :before-close="closeGuard.beforeClose">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
      <el-form-item label="服务公司" prop="serviceProviderId">
        <ArchiveSelect archive="serviceProvider" v-model="form.serviceProviderId" plusNew :disabled="!!form.id" />
      </el-form-item>
      <el-form-item label="服务项目" prop="serviceItems">
        <!-- 多选（字典 jsc_service_item）：同一家做几样活在一行里多选 -->
        <el-select v-model="form.serviceItems" multiple filterable class="w-1/1" placeholder="订舱 / 海运、拖车、报关、清关、港杂……">
          <el-option
            v-for="dict in getStrDictOptions(DICT_TYPE.JSC_SERVICE_ITEM)"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="报价" prop="quoteAmount">
        <el-input-number v-model="form.quoteAmount" :min="0" :precision="2" :controls="false" class="!w-1/1" placeholder="总价，可空" />
        <div class="w-full text-12px text-gray-400">分项价写备注</div>
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input v-model="form.remark" type="textarea" :rows="2" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="loading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import * as VesselApi from '@/api/jsc/shipping/vessel'
import type { JscVesselProviderFormVO, JscVesselProviderVO } from '@/api/jsc/shipping/vessel'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 服务商清单行（03 页签① 区块 3）：服务公司 + 服务项目多选 + 报价 + 备注；编辑时服务商不可改（后端也拦） */
defineOptions({ name: 'JscVesselProviderForm' })

const props = defineProps<{ vesselId: number }>()
const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const loading = ref(false)
const formRef = ref()
const form = ref<JscVesselProviderFormVO>(emptyForm())

const rules = {
  serviceProviderId: [{ required: true, message: '服务公司不能为空', trigger: 'change' }],
  serviceItems: [{ required: true, type: 'array', min: 1, message: '至少选一个服务项目', trigger: 'change' }]
}

const closeGuard = useDirtyClose(() => form.value)

function emptyForm(): JscVesselProviderFormVO {
  return { vesselId: props.vesselId, serviceProviderId: undefined as unknown as number, serviceItems: [], quoteAmount: null, remark: null }
}

const open = (row?: JscVesselProviderVO) => {
  dialogVisible.value = true
  nextTick(() => {
    formRef.value?.resetFields()
    form.value = row
      ? {
          vesselId: props.vesselId,
          id: row.id,
          serviceProviderId: row.serviceProviderId,
          serviceItems: [...(row.serviceItems || [])],
          quoteAmount: row.quoteAmount ?? null,
          remark: row.remark ?? null
        }
      : emptyForm()
    closeGuard.reset()
  })
}

const submitForm = async () => {
  await formRef.value?.validate()
  loading.value = true
  try {
    await VesselApi.saveVesselProvider(form.value)
    message.success('已保存')
    dialogVisible.value = false
    emit('success')
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>
