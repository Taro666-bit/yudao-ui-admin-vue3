<template>
  <!-- 开票抬头子表（04 表 7）：抬头名称、纳税人识别号、默认。生成合同时选用当前抬头 -->
  <div>
    <div class="mb-8px flex items-center justify-between">
      <span class="font-bold">开票抬头（可维护多个，至少一个）</span>
      <el-button v-if="!disabled" type="primary" plain size="small" @click="add">
        <Icon icon="ep:plus" class="mr-5px" />新增
      </el-button>
    </div>
    <el-table :data="modelValue" border size="small">
      <el-table-column label="抬头名称" min-width="260">
        <template #default="{ $index }">
          <el-form-item :prop="`${propPrefix}.${$index}.titleName`" :rules="rules.titleName" label-width="0" class="!mb-0">
            <el-input v-model="modelValue[$index].titleName" :disabled="disabled" placeholder="请输入抬头名称" maxlength="200" />
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="纳税人识别号" min-width="220">
        <template #default="{ $index }">
          <el-form-item label-width="0" class="!mb-0">
            <el-input v-model="modelValue[$index].taxNo" :disabled="disabled" placeholder="请输入纳税人识别号" maxlength="32" />
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="默认" width="70" align="center">
        <template #default="{ $index, row }">
          <el-checkbox
            :model-value="!!row.isDefault"
            :disabled="disabled"
            @change="(checked: boolean) => setDefault($index, checked)"
          />
        </template>
      </el-table-column>
      <el-table-column v-if="!disabled" label="操作" width="70" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" @click="modelValue.splice($index, 1)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
import type { JscSupplierInvoiceTitleVO } from '@/api/jsc/basedata/supplier'

/** 供应商开票抬头子表（行数据直接改 modelValue 里的数组，校验挂在父表单上；“至少一个”的规则也在父表单） */
defineOptions({ name: 'SupplierInvoiceTitleTable' })

const props = defineProps<{
  modelValue: JscSupplierInvoiceTitleVO[]
  propPrefix: string
  disabled?: boolean
}>()

const rules = {
  titleName: [{ required: true, message: '抬头名称不能为空', trigger: 'blur' }]
}
const add = () => {
  props.modelValue.push({ titleName: '', taxNo: '', isDefault: false })
}

/** 只能有一个默认：生成合同时默认选它 */
const setDefault = (index: number, checked: boolean) => {
  props.modelValue.forEach((row, i) => {
    row.isDefault = i === index && checked
  })
}
</script>
