<template>
  <!-- 认证要求子表（04 表 15 jsc_product_cert）：国家/地区 + 认证名称，如沙特 SABER、墨西哥 NOM -->
  <div>
    <div class="mb-8px flex items-center justify-between">
      <span class="text-13px">如沙特 SABER、墨西哥 NOM</span>
      <el-button v-if="!disabled" type="primary" plain size="small" @click="add">
        <Icon icon="ep:plus" class="mr-5px" />新增
      </el-button>
    </div>
    <el-table :data="modelValue" border size="small">
      <el-table-column label="国家/地区" min-width="200">
        <template #default="{ $index }">
          <el-form-item :prop="`${propPrefix}.${$index}.countryCode`" :rules="rules.countryCode" label-width="0" class="!mb-0">
            <el-select v-model="modelValue[$index].countryCode" :disabled="disabled" filterable placeholder="请选择国家/地区">
              <el-option
                v-for="dict in getStrDictOptions(DICT_TYPE.JSC_COUNTRY)"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
              />
            </el-select>
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="认证名称" min-width="260">
        <template #default="{ $index }">
          <el-form-item :prop="`${propPrefix}.${$index}.certName`" :rules="rules.certName" label-width="0" class="!mb-0">
            <el-input v-model="modelValue[$index].certName" :disabled="disabled" placeholder="请输入认证名称" maxlength="100" />
          </el-form-item>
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
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import type { JscProductCertVO } from '@/api/jsc/basedata/product'

/** 商品认证要求子表（同一商品同一国家不能重复录，由后端校验） */
defineOptions({ name: 'ProductCertSubTable' })

const props = defineProps<{
  modelValue: JscProductCertVO[]
  propPrefix: string
  disabled?: boolean
}>()

const rules = {
  countryCode: [{ required: true, message: '国家/地区不能为空', trigger: 'change' }],
  certName: [{ required: true, message: '认证名称不能为空', trigger: 'blur' }]
}

const add = () => {
  props.modelValue.push({ countryCode: '', certName: '' })
}
</script>
