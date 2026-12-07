<template>
  <!-- 供货供应商子表（04 表 15a jsc_product_supplier，2026-12-03 v1.1）：一个 SKU 多家供应商，标一家默认 -->
  <div>
    <div class="mb-8px flex items-center justify-between">
      <span class="text-13px">
        同一个 SKU 可以多家供应商供货；「默认」那一家下采购单选了 SKU 后自动带到单头，采购可以换
      </span>
      <el-button v-if="!disabled" type="primary" plain size="small" @click="add">
        <Icon icon="ep:plus" class="mr-5px" />新增
      </el-button>
    </div>
    <el-table :data="modelValue" border size="small">
      <el-table-column label="供应商" min-width="220">
        <template #default="{ $index }">
          <el-form-item :prop="`${propPrefix}.${$index}.supplierId`" :rules="rules.supplierId" label-width="0" class="!mb-0">
            <ArchiveSelect
              v-model="modelValue[$index].supplierId"
              archive="supplier"
              plus-new
              :disabled="disabled"
              @change="onSupplierChange($index)"
            />
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="默认" width="70" align="center">
        <template #default="{ $index }">
          <!-- 一个商品最多一家默认：单选语义，后端也只认第一条 true -->
          <el-radio
            :model-value="modelValue[$index].isDefault ? modelValue[$index].supplierId : undefined"
            :value="modelValue[$index].supplierId"
            :disabled="disabled"
            class="!mr-0"
            @change="setDefault($index)"
          />
        </template>
      </el-table-column>
      <el-table-column label="参考不含税单价（元）" min-width="150">
        <template #default="{ $index }">
          <!-- v1.15：只有默认行强制参考价 > 0（非默认供应商可以还没询价） -->
          <el-form-item
            :prop="`${propPrefix}.${$index}.refPrice`"
            :rules="modelValue[$index].isDefault ? rules.refPrice : undefined"
            label-width="0"
            class="!mb-0"
          >
            <el-input-number
              v-model="modelValue[$index].refPrice"
              :disabled="disabled"
              :min="0"
              :precision="4"
              :controls="false"
              placeholder="询价记的"
              class="!w-1/1"
            />
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="税点（%）" width="120">
        <template #default="{ $index }">
          <el-input-number
            v-model="modelValue[$index].taxPercent"
            :disabled="disabled"
            :min="0"
            :precision="2"
            :controls="false"
            placeholder="空用档案"
            class="!w-1/1"
          />
        </template>
      </el-table-column>
      <el-table-column label="账期（天）" width="120">
        <template #default="{ $index }">
          <el-input-number
            v-model="modelValue[$index].paymentDays"
            :disabled="disabled"
            :min="0"
            :precision="0"
            :controls="false"
            placeholder="空用档案"
            class="!w-1/1"
          />
        </template>
      </el-table-column>
      <el-table-column label="最近采购" width="160">
        <template #default="{ $index }">
          <span class="text-13px">{{ modelValue[$index].lastPurchaseTime || '—' }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="!disabled" label="操作" width="70" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" @click="remove($index)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import type { JscProductSupplierVO } from '@/api/jsc/basedata/product'

/** 商品供货供应商子表（同一供应商不能重复：前端选过的不给再选，后端 PRODUCT_SUPPLIER_DUPLICATE 兜底） */
defineOptions({ name: 'ProductSupplierSubTable' })

const message = useMessage()

const props = defineProps<{
  modelValue: JscProductSupplierVO[]
  propPrefix: string
  disabled?: boolean
}>()

const rules = {
  supplierId: [{ required: true, message: '供应商不能为空', trigger: 'change' }],
  // v1.15：参考不含税单价必填且 > 0（正式商品必须有默认供应商 + 参考不含税单价）
  refPrice: [
    {
      required: true,
      validator: (_rule: any, value: number | null | undefined, callback: (error?: Error) => void) =>
        value == null || value <= 0 ? callback(new Error('参考不含税单价必须大于 0')) : callback(),
      trigger: 'change'
    }
  ]
}

const add = () => {
  // 第一行自动是默认（没默认的 SKU 下采购单带不出供应商，不友好）；后面加的不抢
  const hasDefault = props.modelValue.some((item) => item.isDefault)
  props.modelValue.push({ supplierId: undefined as unknown as number, isDefault: !hasDefault })
}

/** 选了供应商：和别的行重复的清掉并提示（后端也会拦，这里先挡一道让用户当场看见） */
const onSupplierChange = (index: number) => {
  const supplierId = props.modelValue[index]?.supplierId
  if (supplierId == null) return
  const dup = props.modelValue.findIndex((item, i) => i !== index && item.supplierId === supplierId)
  if (dup >= 0) {
    props.modelValue[index].supplierId = undefined as unknown as number
    message.warning(`第 ${dup + 1} 行已经选了这家供应商，同一商品同一供应商只能录一条`)
  }
}

const setDefault = (index: number) => {
  props.modelValue.forEach((item, i) => {
    item.isDefault = i === index
  })
}

/** 删掉的是默认那家 → 把默认给剩下的第一家，避免全没默认 */
const remove = (index: number) => {
  const wasDefault = props.modelValue[index]?.isDefault
  props.modelValue.splice(index, 1)
  if (wasDefault && props.modelValue.length && !props.modelValue.some((item) => item.isDefault)) {
    props.modelValue[0].isDefault = true
  }
}
</script>
