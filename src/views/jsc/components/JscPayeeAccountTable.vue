<template>
  <!-- 收款抬头账号子表（供应商、服务商共用，04 表 8）：对公/对私、收款抬头、账号、开户行、默认 -->
  <div>
    <div class="mb-8px flex items-center justify-between">
      <span class="font-bold">{{ title }}</span>
      <el-button v-if="!disabled" type="primary" plain size="small" @click="add">
        <Icon icon="ep:plus" class="mr-5px" />新增
      </el-button>
    </div>
    <el-table :data="modelValue" border size="small">
      <el-table-column label="对公 / 对私" width="130">
        <template #default="{ $index }">
          <el-form-item :prop="`${propPrefix}.${$index}.payMethod`" :rules="rules.payMethod" label-width="0" class="!mb-0">
            <el-select v-model="modelValue[$index].payMethod" :disabled="disabled" placeholder="请选择">
              <el-option v-for="opt in payMethodOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
            </el-select>
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="收款抬头" min-width="200">
        <template #default="{ $index }">
          <el-form-item :prop="`${propPrefix}.${$index}.payeeTitle`" :rules="rules.payeeTitle" label-width="0" class="!mb-0">
            <el-input v-model="modelValue[$index].payeeTitle" :disabled="disabled" placeholder="请输入收款抬头" />
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="账号" min-width="180">
        <template #default="{ $index }">
          <el-form-item :prop="`${propPrefix}.${$index}.accountNo`" :rules="rules.accountNo" label-width="0" class="!mb-0">
            <el-input v-model="modelValue[$index].accountNo" :disabled="disabled" placeholder="请输入账号" />
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="开户行" min-width="180">
        <template #default="{ $index }">
          <el-form-item label-width="0" class="!mb-0">
            <el-input v-model="modelValue[$index].bankName" :disabled="disabled" placeholder="请输入开户行" />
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
import { JscPayMethodEnum, type JscPayeeAccountVO } from '@/api/jsc/common/enums'

/**
 * 收款抬头账号子表。行数据直接改 modelValue 里的数组（和父表单共用同一个数组）。
 * propPrefix = 这组数据在父表单 model 里的字段名，校验挂在父表单上。
 */
defineOptions({ name: 'JscPayeeAccountTable' })

const props = withDefaults(
  defineProps<{
    modelValue: JscPayeeAccountVO[]
    propPrefix: string
    disabled?: boolean
    title?: string
  }>(),
  { disabled: false, title: '收款抬头账号（可多套）' }
)

const payMethodOptions = [
  { label: '对公', value: JscPayMethodEnum.PUBLIC },
  { label: '对私', value: JscPayMethodEnum.PRIVATE }
]
const rules = {
  payMethod: [{ required: true, message: '对公 / 对私不能为空', trigger: 'change' }],
  payeeTitle: [{ required: true, message: '收款抬头不能为空', trigger: 'blur' }],
  accountNo: [{ required: true, message: '账号不能为空', trigger: 'blur' }]
}

const add = () => {
  props.modelValue.push({
    payMethod: JscPayMethodEnum.PUBLIC,
    payeeTitle: '',
    accountNo: '',
    bankName: '',
    isDefault: false
  })
}

/** 同一付款方式有多套时默认带这套：一种付款方式只能有一个默认，勾了这行就取消同类的其它默认 */
const setDefault = (index: number, checked: boolean) => {
  const rows = props.modelValue
  const method = rows[index].payMethod
  rows.forEach((row, i) => {
    if (row.payMethod === method) {
      row.isDefault = i === index && checked
    }
  })
}
</script>
