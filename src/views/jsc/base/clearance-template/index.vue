<template>
  <!-- 清关资料模板（基础数据，2026-12-03 v1.6）：全局默认清单，按国家一份；和出运工作台页签④船讯自己的清单是两回事 -->
  <ContentWrap>
    <div class="text-gray-400 text-12px leading-18px mb-10px">
      出运工作台新建船讯时从这里带一份默认清单，带出后记在船讯上、不跟着这里变。
    </div>
    <el-tabs v-model="activeTab" :before-leave="onBeforeLeave">
      <!-- 页签来源：字典 jsc_country 全部值；接口没回的国家按空清单兜底 -->
      <el-tab-pane v-for="country in countryOptions" :key="country.value" :name="country.value" :closable="false">
        <template #label>
          <span>
            {{ country.label }}
            <span v-if="!itemsOf(country.value).length" class="text-gray-400">(未配置)</span>
          </span>
        </template>
        <template v-if="country.value === activeTab">
          <div class="flex items-center justify-end mb-10px">
            <el-button type="primary" plain @click="addItem">+ 添加一项</el-button>
            <el-button
              type="primary"
              :loading="saving"
              :disabled="!currentDirty"
              @click="handleSave"
              v-hasPermi="['jsc:clearance-template:update']"
            >
              保存
            </el-button>
          </div>
          <el-table v-loading="loading" :data="currentItems">
            <el-table-column label="序号" width="70" align="center">
              <template #default="{ $index }">{{ $index + 1 }}</template>
            </el-table-column>
            <el-table-column label="资料名称" min-width="240">
              <template #default="{ row }">
                <el-input v-model="row.name" maxlength="100" placeholder="请输入，如 目的国发票（外币）" />
              </template>
            </el-table-column>
            <el-table-column label="备注" min-width="240">
              <template #default="{ row }">
                <el-input v-model="row.remark" maxlength="200" placeholder="选填，如 CR、VAT 号" />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="200" align="center">
              <template #default="{ $index }">
                <el-button link type="primary" :disabled="$index === 0" @click="moveCurrent($index, -1)">上移</el-button>
                <el-button link type="primary" :disabled="$index === currentItems.length - 1" @click="moveCurrent($index, 1)">
                  下移
                </el-button>
                <el-button link type="danger" @click="removeItem($index)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </template>
      </el-tab-pane>
    </el-tabs>
  </ContentWrap>
</template>

<script setup lang="ts">
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import * as BaseParamApi from '@/api/jsc/basedata/base-param'
import type { JscClearanceTemplateItemVO } from '@/api/jsc/basedata/base-param'
import { moveItem } from '../baseParam'

/** 基础数据 > 清关资料（超管维护；权限 jsc:clearance-template:*，和页签④ jsc:clearance-checklist:* 是两回事） */
defineOptions({ name: 'JscClearanceTemplate' })

const message = useMessage()

const loading = ref(false)
const saving = ref(false)
/** 页签来源 = 字典 jsc_country 全部值（任务书 §3.3） */
const countryOptions = getStrDictOptions(DICT_TYPE.JSC_COUNTRY)
/** 接口按国家回的清单（没配的 items = []） */
const templateMap = ref<Record<string, JscClearanceTemplateItemVO[]>>({})
const activeTab = ref('')
/** 当前页签的编辑副本（增删改 / 上移下移都动这份，保存才 PUT） */
const currentItems = ref<JscClearanceTemplateItemVO[]>([])
/** 原始值，用于 dirty 比对 */
const currentOrigin = ref<JscClearanceTemplateItemVO[]>([])

const currentDirty = computed(() => JSON.stringify(currentItems.value) !== JSON.stringify(currentOrigin.value))

const itemsOf = (countryCode: string) => templateMap.value[countryCode] ?? []

const getList = async () => {
  loading.value = true
  try {
    const list = await BaseParamApi.getClearanceTemplateList()
    const map: Record<string, JscClearanceTemplateItemVO[]> = {}
    list.forEach((tpl) => {
      map[tpl.countryCode] = tpl.items ?? []
    })
    templateMap.value = map
    if (!activeTab.value && countryOptions.length) {
      activeTab.value = countryOptions[0].value
      loadTab(activeTab.value)
    }
  } finally {
    loading.value = false
  }
}

/** 切到某国：把该国的清单拷进编辑副本；字典有、接口没回的按空清单（可新建） */
const loadTab = (countryCode: string) => {
  currentOrigin.value = itemsOf(countryCode).map((item) => ({ ...item }))
  currentItems.value = currentOrigin.value.map((item) => ({ ...item }))
}

const addItem = () => {
  currentItems.value.push({ name: '', remark: '' })
}

const removeItem = (index: number) => {
  currentItems.value.splice(index, 1)
}

const moveCurrent = (index: number, dir: -1 | 1) => {
  currentItems.value = moveItem(currentItems.value, index, dir)
}

/** 切页签前：有未保存改动先问一句；放弃就留在原页签 */
const onBeforeLeave = async (newTab: string): Promise<boolean> => {
  if (currentDirty.value) {
    try {
      await message.confirm('当前国家的改动还没保存，切换会丢失，继续？')
    } catch {
      return false
    }
  }
  loadTab(newTab)
  return true
}

const handleSave = async () => {
  const invalid = currentItems.value.find((item) => !item.name?.trim())
  if (invalid) {
    message.warning('资料名称不能为空')
    return
  }
  saving.value = true
  try {
    await BaseParamApi.updateClearanceTemplate({
      countryCode: activeTab.value,
      items: currentItems.value.map((item) => ({ name: item.name.trim(), remark: item.remark?.trim() || undefined }))
    })
    message.success('保存成功，约 1 分钟后生效')
    // 保存后重新拉一遍，让页签上的 (未配置) 后缀及时消失
    const keep = activeTab.value
    const list = await BaseParamApi.getClearanceTemplateList()
    const map: Record<string, JscClearanceTemplateItemVO[]> = {}
    list.forEach((tpl) => {
      map[tpl.countryCode] = tpl.items ?? []
    })
    templateMap.value = map
    loadTab(keep)
  } finally {
    saving.value = false
  }
}

onMounted(getList)
</script>
