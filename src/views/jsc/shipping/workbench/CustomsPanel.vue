<template>
  <!-- 页签 ③ 报关（03 626～786 行）：A 报关表头 → B 商检单与回传 → C 报关分组与四件套 → D 差异 → E 买单项 → F 保函 → G 三单核对 -->
  <div v-if="tab">
    <!-- A 报关表头 -->
    <ContentWrap title="A 报关表头">
      <el-form inline label-width="110px" @submit.prevent>
        <el-form-item label="境内发货人">
          <span v-if="!tab.editable">{{ tab.header.ourHeaderName || '-' }}</span>
          <ArchiveSelect v-else archive="ourHeader" v-model="headerForm.ourHeaderId" disabled class="!w-240px" />
        </el-form-item>
        <el-form-item label="生产销售单位">
          <span v-if="!tab.editable">{{ tab.header.producerHeaderName || '-' }}</span>
          <ArchiveSelect
            v-else
            archive="ourHeader"
            v-model="headerForm.producerHeaderId"
            class="!w-240px"
            placeholder="默认 = 船讯我方抬头"
          />
        </el-form-item>
        <el-form-item label="报关境外收货人">
          <span>{{ tab.header.overseasConsigneeName || tab.header.overseasConsigneeHeaderName || '-' }}</span>
        </el-form-item>
        <el-form-item label="成交方式">
          <el-input v-if="tab.editable" v-model="headerForm.incoterm" class="!w-140px" placeholder="如 CIF（配置管理默认）" />
          <span v-else>{{ tab.header.incoterm || '-' }}</span>
        </el-form-item>
        <el-form-item label="包装种类">
          <el-input v-if="tab.editable" v-model="headerForm.packType" class="!w-140px" placeholder="配置管理默认值" />
          <span v-else>{{ tab.header.packType || '-' }}</span>
        </el-form-item>
        <el-form-item label="运费">
          <el-input-number v-if="tab.editable" v-model="headerForm.freight" :min="0" :precision="2" :controls="false" class="!w-160px" />
          <span v-else>{{ tab.header.freight ?? '-' }}</span>
        </el-form-item>
        <el-form-item label="保费">
          <el-input-number v-if="tab.editable" v-model="headerForm.insurance" :min="0" :precision="2" :controls="false" class="!w-160px" />
          <span v-else>{{ tab.header.insurance ?? '-' }}</span>
        </el-form-item>
        <el-form-item v-if="tab.editable">
          <el-button type="primary" :loading="headerSaving" @click="saveHeader" v-hasPermi="['jsc:customs:update']">保存表头</el-button>
        </el-form-item>
      </el-form>
      <div class="text-12px text-gray-400">境内货源地：系统按行从供应商所在地区带出（在 C 区每行显示）；报关合同号在 B 区，可手改。</div>
    </ContentWrap>

    <!-- B 商检单与回传（供应商 × 船讯一张；只列需要商检的 SKU） -->
    <ContentWrap title="B 商检单与回传">
      <template v-if="tab.supplierDecls?.length">
        <div v-for="decl in tab.supplierDecls" :key="decl.id" class="mb-12px jsc-decl-card">
          <!-- 单头一行 -->
          <div class="flex flex-wrap items-center gap-12px text-14px">
            <b>{{ decl.supplierName || `供应商 ${decl.supplierId}` }}</b>
            <span>报关合同号 <b>{{ decl.contractNo || '-' }}</b></span>
            <span>申请单位 {{ decl.applyCompany || decl.supplierName || '-' }}</span>
            <span>商品数 {{ decl.items?.length || 0 }} / 计划数 {{ planQtyOf(decl) }}</span>
            <JscStatusTag domain="inspection" :value="decl.inspectionStatus" :text="decl.inspectionStatus === 'GENERATED' ? `已生成 V${decl.currentVersion}` : undefined" />
            <span class="ml-auto flex items-center gap-8px">
              <el-button
                v-if="decl.inspectionStatus === 'NOT_GENERATED'"
                type="primary"
                size="small"
                :loading="inspectingId === decl.id"
                :disabled="!tab.editable"
                @click="generateInspection(decl)"
                v-hasPermi="['jsc:customs:generate-inspection']"
              >
                生成
              </el-button>
              <template v-else>
                <el-button
                  size="small"
                  :loading="inspectingId === decl.id"
                  :disabled="!tab.editable"
                  @click="generateInspection(decl)"
                  v-hasPermi="['jsc:customs:generate-inspection']"
                >
                  重新生成
                </el-button>
                <el-button size="small" @click="downloadInspection(decl)" v-hasPermi="['jsc:customs:generate-inspection']">下载</el-button>
                <el-button
                  size="small"
                  type="primary"
                  plain
                  :disabled="!tab.editable"
                  @click="openUploadReport(decl)"
                  v-hasPermi="['jsc:customs:record-inspection']"
                >
                  上传报告
                </el-button>
                <el-button size="small" @click="toggleVersions(decl)">{{ expandedId === decl.id ? '收起' : '点开看版本' }}</el-button>
              </template>
            </span>
          </div>

          <!-- 明细行（一个需要商检的 SKU 一行；needInspection=false 的供应商也显示行但列出 0） -->
          <el-table v-if="decl.items?.length" :data="decl.items" border size="small" class="mt-8px">
            <el-table-column label="SKU" prop="sku" width="130" show-overflow-tooltip />
            <el-table-column label="品名" min-width="130" show-overflow-tooltip>
              <template #default="{ row }">{{ row.englishName || '-' }}</template>
            </el-table-column>
            <el-table-column label="HS 编码" prop="hsCode" width="120" show-overflow-tooltip>
              <template #default="{ row }">{{ row.hsCode || '-' }}</template>
            </el-table-column>
            <el-table-column label="计划数" prop="planQty" width="90" align="right" />
            <el-table-column label="报告" min-width="150" show-overflow-tooltip>
              <template #default="{ row }">
                <el-link v-if="row.reportFileUrl" type="primary" :href="row.reportFileUrl" target="_blank" :underline="false">
                  {{ row.reportFileName || '查看' }}
                </el-link>
                <span v-else class="text-gray-400">未回传</span>
              </template>
            </el-table-column>
            <el-table-column label="电子底账号" min-width="130" show-overflow-tooltip>
              <template #default="{ row }">{{ row.eAccount || '-' }}</template>
            </el-table-column>
            <el-table-column label="底账数量" width="120" align="right">
              <template #default="{ row }">
                {{ row.ledgerQty ?? '-' }}
                <el-button
                  v-if="row.ledgerQty != null"
                  link
                  type="primary"
                  size="small"
                  :disabled="!tab.editable"
                  @click="openLedgerQty(row)"
                  v-hasPermi="['jsc:customs:record-inspection']"
                >
                  改
                </el-button>
              </template>
            </el-table-column>
            <el-table-column label="有效期" width="110">
              <template #default="{ row }">{{ row.ledgerValidUntil || '-' }}</template>
            </el-table-column>
            <el-table-column label="校验结果" width="110" align="center">
              <template #default="{ row }">
                <JscStatusTag domain="ledgerCheck" :value="row.overLedger" :text="row.overLedger ? '超底账' : row.returned ? '通过' : undefined" />
              </template>
            </el-table-column>
          </el-table>
          <div v-else class="mt-8px text-13px text-gray-400">这家供应商没有要商检的商品。</div>

          <!-- 版本列表（点开看版本；version 降序） -->
          <el-table v-if="expandedId === decl.id" :data="versions" v-loading="versionsLoading" border size="small" class="mt-8px">
            <el-table-column label="版本" width="80">
              <template #default="{ row }">V{{ row.version }}</template>
            </el-table-column>
            <el-table-column label="计划数" prop="planQty" width="100" align="right" />
            <el-table-column label="总金额" width="120" align="right">
              <template #default="{ row }">{{ row.totalAmount ?? '-' }}</template>
            </el-table-column>
            <el-table-column label="文件" min-width="200" show-overflow-tooltip>
              <template #default="{ row }">
                <el-link v-if="row.fileUrl" type="primary" :href="row.fileUrl" target="_blank" :underline="false">{{ row.fileName || '下载' }}</el-link>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column label="缺字段" min-width="180">
              <template #default="{ row }">
                <span v-if="row.missingFields?.length">{{ row.missingFields.map((m) => m.label).join('、') }}</span>
                <span v-else class="text-gray-400">无</span>
              </template>
            </el-table-column>
            <el-table-column label="生成时间" prop="generateTime" width="160">
              <template #default="{ row }">{{ row.generateTime || '-' }}</template>
            </el-table-column>
            <el-table-column label="生成人" prop="generateUserName" width="100">
              <template #default="{ row }">{{ row.generateUserName || '-' }}</template>
            </el-table-column>
            <template #empty>
              <span class="text-13px text-gray-500">还没生成过</span>
            </template>
          </el-table>
        </div>
      </template>
      <JscEmptyState v-else :text="JSC_EMPTY_HINT.customsEmpty" />
    </ContentWrap>

    <!-- C 报关分组与四件套（按提单号分组 → 组内按供应商分；只含正报的行） -->
    <ContentWrap title="C 报关分组与四件套">
      <template v-if="tab.groups?.length">
        <div v-for="group in tab.groups" :key="group.id" class="mb-12px jsc-decl-card" :class="{ 'jsc-group-expired': group.expired }">
          <div class="mb-6px flex flex-wrap items-center gap-12px text-14px">
            <b>提单号 {{ group.blNo }}</b>
            <span>柜 {{ group.containerCount }} 个</span>
            <span>{{ group.groupType === 'MERGED' ? '全免检合单' : group.supplierName || `供应商 ${group.supplierId}` }}</span>
            <span v-if="group.contractNo">报关合同号 {{ group.contractNo }}</span>
            <span v-if="group.siVersion != null">截单版本 {{ group.siVersion }}</span>
            <JscStatusTag
              domain="customsGroup"
              :value="group.status"
              :text="groupStatusLabel(group.status, group.expired)"
            />
            <span class="ml-auto flex items-center gap-8px">
              <!-- 报关单号手填：任何时点可填可改（上锁例外①） -->
              <el-input
                :model-value="declNoDraft[group.id] ?? group.declNo ?? ''"
                size="small"
                placeholder="报关单号（海关放行后拿到再填）"
                class="!w-220px"
                @update:model-value="(v: string) => (declNoDraft[group.id] = v)"
              />
              <el-button size="small" @click="saveDeclNo(group)" v-hasPermi="['jsc:customs:update']">保存</el-button>
              <el-button
                v-if="group.expired || group.status !== 'GENERATED'"
                type="primary"
                size="small"
                :loading="generatingId === group.id"
                :disabled="!tab.editable"
                @click="generateDocs(group)"
                v-hasPermi="['jsc:customs:generate-docs']"
              >
                {{ group.expired ? '重新生成' : '生成四件套' }}
              </el-button>
              <el-button size="small" :disabled="group.status !== 'GENERATED'" @click="exportDocs(group, false)" v-hasPermi="['jsc:customs:export']">
                导出
              </el-button>
              <el-checkbox :model-value="mergeExport[group.id] ?? false" @change="(v: boolean) => (mergeExport[group.id] = v)">合并</el-checkbox>
            </span>
          </div>
          <div v-if="group.expired" class="mb-6px text-12px text-gray-400">截单在四件套生成之后改过，请重新生成。</div>

          <el-table :data="group.items" border size="small">
            <el-table-column label="SKU" width="130" show-overflow-tooltip>
              <template #default="{ row }">
                <el-link type="primary" :underline="false" @click="showSource(row)">{{ row.sku || '-' }}</el-link>
              </template>
            </el-table-column>
            <el-table-column label="品名" min-width="140" show-overflow-tooltip>
              <template #default="{ row }">{{ row.name || '-' }}</template>
            </el-table-column>
            <el-table-column label="报关数" width="90" align="right">
              <template #default="{ row }">{{ row.declareQty ?? '-' }}</template>
            </el-table-column>
            <el-table-column label="含税采购价" width="110" align="right">
              <template #default="{ row }">{{ row.taxPrice ?? '-' }}</template>
            </el-table-column>
            <el-table-column label="销售价" width="150">
              <template #default="{ row }">
                <span v-if="group.status === 'GENERATED' || !tab.editable">{{ row.salePrice ?? row.taxPrice ?? '-' }}</span>
                <el-input-number
                  v-else
                  :model-value="salePriceDraft[row.id] ?? row.salePrice ?? undefined"
                  :min="0"
                  :precision="4"
                  :controls="false"
                  size="small"
                  class="!w-130px"
                  :loading="savingPriceId === row.id"
                  @update:model-value="(v: number | undefined) => (salePriceDraft[row.id] = v)"
                  @change="(v: number | undefined) => saveSalePrice(row, v)"
                  v-hasPermi="['jsc:customs:update']"
                />
              </template>
            </el-table-column>
            <el-table-column label="金额" width="110" align="right">
              <template #default="{ row }">{{ row.amount ?? '-' }}</template>
            </el-table-column>
            <el-table-column label="境内货源地" width="110">
              <template #default="{ row }">{{ originLabel(row.origin) }}</template>
            </el-table-column>
            <el-table-column label="商检" width="110" align="center">
              <template #default="{ row }">
                <JscStatusTag v-if="row.needInspection" domain="ledgerCheck" :value="row.overLedger" :text="row.overLedger ? '超底账' : '要商检'" />
                <span v-else class="text-12px text-gray-400">免检</span>
              </template>
            </el-table-column>
            <el-table-column label="免检货归属" width="130">
              <template #default="{ row }">
                <!-- 调整免检货归属权限 jsc:customs:adjust-group；没权限时显示纯文本"归属：XX" -->
                <el-select
                  v-if="!row.needInspection && tab.editable && peerGroups(group).length"
                  v-hasPermi="['jsc:customs:adjust-group']"
                  :model-value="undefined"
                  placeholder="移动到…"
                  size="small"
                  class="!w-1/1"
                  @change="(target: number) => moveItem(row, target)"
                >
                  <el-option v-for="target in peerGroups(group)" :key="target.id" :label="targetLabel(target)" :value="target.id" />
                </el-select>
                <span v-else-if="!row.needInspection">归属：{{ targetLabel(group) }}</span>
                <span v-else>-</span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </template>
      <JscEmptyState v-else :text="JSC_EMPTY_HINT.customsNoSi" />
    </ContentWrap>

    <!-- D 报关数与实装数差异 -->
    <ContentWrap title="D 报关数与实装数差异">
      <div class="mb-8px text-12px text-gray-500">报关数与实装数不一致，可以申请改单。原因没填的行红，填了变默认色。</div>
      <el-table
        :data="tab.diff?.items || []"
        border
        size="small"
        :row-class-name="({ row }: { row: JscDiffItemVO }) => (row.reasonFilled ? '' : 'jsc-diff-unfilled')"
      >
        <el-table-column label="SKU" prop="sku" width="130" show-overflow-tooltip />
        <el-table-column label="供应商" prop="supplierName" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.supplierName || '-' }}</template>
        </el-table-column>
        <el-table-column label="柜号" prop="containerNo" width="130" show-overflow-tooltip>
          <template #default="{ row }">{{ row.containerNo || '-' }}</template>
        </el-table-column>
        <el-table-column label="提单号" prop="blNo" width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.blNo || '-' }}</template>
        </el-table-column>
        <el-table-column label="报关数" width="90" align="right">
          <template #default="{ row }">{{ row.declareQty ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="实装数" width="90" align="right">
          <template #default="{ row }">{{ row.actualQty ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="差量" width="90" align="right">
          <template #default="{ row }">{{ row.diffQty ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="差异原因" min-width="140">
          <template #default="{ row }">
            {{ diffTypeLabel(row.reasonType) }}<template v-if="row.reasonRemark">（{{ row.reasonRemark }}）</template>
            <template v-if="!row.reasonFilled"><span class="text-red-500">未填</span></template>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDiff(row)" v-hasPermi="['jsc:customs:record-diff']">填原因</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <JscEmptyState :text="JSC_EMPTY_HINT.noDiff" />
        </template>
      </el-table>
    </ContentWrap>

    <!-- E 买单项（按提单号记；不查船讯状态） -->
    <ContentWrap title="E 买单项">
      <template v-if="tab.buyout?.hasBuyout && tab.buyout.items?.length">
        <div v-for="(item, i) in buyoutForms" :key="item.blNo" class="jsc-decl-card jsc-buyout-card mb-12px p-12px" :class="{ 'jsc-buyout-unfilled': !buyoutFilled(item) }">
          <div class="mb-8px text-14px"><b>提单号 {{ item.blNo }}</b></div>
          <el-form inline label-width="90px" @submit.prevent>
            <el-form-item label="报关单号" required>
              <el-input v-model="item.declNo" placeholder="必填，海关放行后拿到再填" class="!w-220px" />
            </el-form-item>
            <el-form-item label="报关方" required>
              <el-input v-model="item.broker" placeholder="必填，是谁报的关" class="!w-220px" />
            </el-form-item>
            <el-form-item label="备注">
              <el-input v-model="item.remark" placeholder="可空" class="!w-220px" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="buyoutSaving === i" @click="saveBuyout(item, i)" v-hasPermi="['jsc:customs:record-buyout']">
                保存
              </el-button>
            </el-form-item>
          </el-form>
          <div class="text-12px text-gray-400">每个提单号一条；报关单号、报关方出运前后都能填、能改。买单的服务费在「费用」页签录。</div>
        </div>
        <div v-if="unfilledBuyoutCount" class="text-12px text-warning">
          还有 {{ unfilledBuyoutCount }} 个提单号的报关单号 / 报关方没填齐，这条船讯不算"报关资料已完成"。
        </div>
      </template>
      <JscEmptyState v-else :text="JSC_EMPTY_HINT.noBuyout" />
    </ContentWrap>

    <!-- F 电放保函数据（放货方式 = 电放才显示；巴西不显示） -->
    <ContentWrap v-if="tab.guarantee?.show" title="F 电放保函数据">
      <GuaranteeDataPanel :vessel-id="tab.vesselId" />
    </ContentWrap>

    <!-- G 三单核对 -->
    <ContentWrap title="G 三单核对">
      <DocCheckForm :vessel-id="tab.vesselId" :doc-check="tab.docCheck" :editable="tab.editable" @success="reloadAll" />
    </ContentWrap>

    <!-- 小弹窗们 -->
    <UploadReportDialog ref="uploadReportRef" @success="reloadAll" />
    <DiffReasonDialog ref="diffRef" @success="reloadAll" />
    <el-dialog v-model="ledgerVisible" title="改底账数量" width="480px" append-to-body>
      <el-form label-width="100px">
        <el-form-item label="SKU">{{ ledgerRow?.sku || '-' }}</el-form-item>
        <el-form-item label="底账数量" required>
          <el-input-number v-model="ledgerQty" :min="0" :precision="0" :controls="false" class="!w-160px" />
        </el-form-item>
        <el-form-item>
          <div class="text-12px text-gray-400">已在单一窗口改过底账的，改这一行的底账数量。</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="ledgerVisible = false">取 消</el-button>
        <el-button type="primary" :loading="ledgerSaving" @click="saveLedgerQty" v-hasPermi="['jsc:customs:record-inspection']">确 定</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="sourceVisible" title="来源跟踪" width="560px" append-to-body>
      <div class="text-14px leading-24px">{{ sourceLabel || '-' }}</div>
    </el-dialog>
  </div>

  <!-- 空状态：没装柜时整页显示（03 731 行） -->
  <ContentWrap v-else>
    <JscEmptyState :text="JSC_EMPTY_HINT.customsEmpty" />
  </ContentWrap>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import * as DeclarationApi from '@/api/jsc/shipping/declaration'
import type {
  JscCustomsTabRespVO,
  JscCustomsGroupVO,
  JscCustomsItemVO,
  JscSupplierDeclVO,
  JscInspectionItemVO,
  JscInspectionVersionVO,
  JscBuyoutItemVO,
  JscDiffItemVO
} from '@/api/jsc/shipping/declaration'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import UploadReportDialog from './dialogs/UploadReportDialog.vue'
import DiffReasonDialog from './dialogs/DiffReasonDialog.vue'
import DocCheckForm from './dialogs/DocCheckForm.vue'
import GuaranteeDataPanel from './dialogs/GuaranteeDataPanel.vue'
import { buyoutFilledLabel, diffTypeLabel, groupStatusLabel, originLabel, planQtyOfItems } from './declarationDisplay'
import download from '@/utils/download'

/**
 * 页签 ③ 报关（第 5 步）：进页签调一次 /jsc/customs/get 拿 A～G 全部数据；
 * B 区版本列表按需调 list-versions、保函数据按需调 guarantee-data；
 * 任何写操作成功后重调 get + 父组件 reload()（刷新船讯详情和进度）。
 * 页面按 03 做，不加戏；上锁例外：C 区【手填报关单号】、E 区买单项【保存】、D 区【填原因】不随 editable 隐藏。
 */
defineOptions({ name: 'JscCustomsPanel' })

const message = useMessage()
const emit = defineEmits<{ reload: [] }>()

const tab = ref<JscCustomsTabRespVO>()
const loading = ref(false)

/** 头部草稿（打开页签后从 tab.header 复制；点【保存表头】才提交） */
const headerForm = ref<{
  incoterm: string
  packType: string
  freight: number | null
  insurance: number | null
  producerHeaderId?: number | null
  ourHeaderId?: number | null
}>({ incoterm: '', packType: '', freight: null, insurance: null, producerHeaderId: null, ourHeaderId: null })
const headerSaving = ref(false)

const inspectingId = ref<number>()
const expandedId = ref<number>()
const versions = ref<JscInspectionVersionVO[]>([])
const versionsLoading = ref(false)

/** C 区草稿：报关单号 / 销售价（行上即时输入，点保存才提交） */
const declNoDraft = ref<Record<number, string>>({})
const salePriceDraft = ref<Record<number, number | undefined>>({})
const mergeExport = ref<Record<number, boolean>>({})
const generatingId = ref<number>()

/** E 区买单项草稿 */
const buyoutForms = ref<JscBuyoutItemVO[]>([])
const buyoutSaving = ref<number>()

const uploadReportRef = ref<InstanceType<typeof UploadReportDialog>>()
const diffRef = ref<InstanceType<typeof DiffReasonDialog>>()

const load = async (vesselId?: number) => {
  const id = vesselId ?? tab.value?.vesselId
  if (!id) return
  loading.value = true
  try {
    tab.value = await DeclarationApi.getCustomsTab({ vesselId: id })
    syncFromTab()
  } catch {
    // 后端未就绪（404）时保持占位，不白屏
    tab.value = undefined
  } finally {
    loading.value = false
  }
}

const syncFromTab = () => {
  if (!tab.value) return
  headerForm.value = {
    incoterm: tab.value.header.incoterm || '',
    packType: tab.value.header.packType || '',
    freight: tab.value.header.freight ?? null,
    insurance: tab.value.header.insurance ?? null,
    producerHeaderId: tab.value.header.producerHeaderId ?? null,
    ourHeaderId: tab.value.header.ourHeaderId ?? null
  }
  buyoutForms.value = (tab.value.buyout?.items || []).map((item) => ({ ...item }))
  declNoDraft.value = {}
  // v1.3：销售价 change 即存，保存成功后 get 已带回新值——草稿不整表清，只清刚保存成功那行（防止把用户没保存的其它行草稿冲掉）
  if (savingPriceId.value) delete salePriceDraft.value[savingPriceId.value]
}

defineExpose({ load })

// ======================== A 报关表头 ========================
const saveHeader = async () => {
  if (!tab.value) return
  headerSaving.value = true
  try {
    await DeclarationApi.updateCustomsHeader({
      vesselId: tab.value.vesselId,
      incoterm: headerForm.value.incoterm || null,
      packType: headerForm.value.packType || null,
      freight: headerForm.value.freight ?? null,
      insurance: headerForm.value.insurance ?? null,
      producerHeaderId: headerForm.value.producerHeaderId ?? null
    })
    message.success('报关表头已保存')
    await reloadAll()
  } finally {
    headerSaving.value = false
  }
}

// ======================== B 商检 ========================
const planQtyOf = (decl: JscSupplierDeclVO) => planQtyOfItems(decl.items)

const generateInspection = async (decl: JscSupplierDeclVO) => {
  if (!tab.value) return
  inspectingId.value = decl.id
  try {
    const resp = await DeclarationApi.generateInspection({ vesselId: tab.value.vesselId, supplierDeclId: decl.id })
    message.success(`商检单已生成 V${decl.currentVersion + 1}`)
    if (resp?.fileUrl) window.open(resp.fileUrl, '_blank')
    if (resp?.missingFields?.length) {
      message.warning(`缺 ${resp.missingFields.length} 个字段，已列出提醒人工补`)
    }
    await reloadAll()
  } finally {
    inspectingId.value = undefined
  }
}

const downloadInspection = (decl: JscSupplierDeclVO) => {
  if (decl.versionFileUrl) window.open(decl.versionFileUrl, '_blank')
}

/** 【上传报告】：弹窗里勾覆盖哪几行 + 逐行填电子底账号 / 底账数量 / 有效期 */
const openUploadReport = (decl: JscSupplierDeclVO) => {
  if (!tab.value) return
  uploadReportRef.value?.openWithDecl({ vesselId: tab.value.vesselId, decl })
}

const toggleVersions = async (decl: JscSupplierDeclVO) => {
  if (expandedId.value === decl.id) {
    expandedId.value = undefined
    return
  }
  expandedId.value = decl.id
  versionsLoading.value = true
  try {
    versions.value = (await DeclarationApi.getInspectionVersions({ supplierDeclId: decl.id })) || []
  } finally {
    versionsLoading.value = false
  }
}

/** 改底账数量（已在单一窗口改过底账的） */
const ledgerVisible = ref(false)
const ledgerSaving = ref(false)
const ledgerRow = ref<JscInspectionItemVO>()
const ledgerQty = ref<number | null>(null)

const openLedgerQty = (row: JscInspectionItemVO) => {
  ledgerRow.value = row
  ledgerQty.value = row.ledgerQty ?? null
  ledgerVisible.value = true
}

const saveLedgerQty = async () => {
  if (!ledgerRow.value || ledgerQty.value == null) return
  ledgerSaving.value = true
  try {
    await DeclarationApi.updateLedgerQty({ inspectionItemId: ledgerRow.value.id, ledgerQty: ledgerQty.value })
    message.success('底账数量已改')
    ledgerVisible.value = false
    await reloadAll()
  } finally {
    ledgerSaving.value = false
  }
}

// ======================== C 报关分组与四件套 ========================
const peerGroups = (group: JscCustomsGroupVO) =>
  (tab.value?.groups || []).filter((g) => g.blNo === group.blNo && g.id !== group.id)

const targetLabel = (target: JscCustomsGroupVO) =>
  target.groupType === 'MERGED' ? '全免检组' : target.supplierName || `供应商 ${target.supplierId}`

const saveDeclNo = async (group: JscCustomsGroupVO) => {
  const value = (declNoDraft.value[group.id] ?? group.declNo ?? '').trim()
  if (!tab.value) return
  if (!value) {
    message.warning('报关单号为空')
    return
  }
  await DeclarationApi.updateDeclNo({ declId: group.id, declNo: value })
  message.success('报关单号已保存')
  await reloadAll()
}

const generateDocs = async (group: JscCustomsGroupVO) => {
  if (!tab.value) return
  generatingId.value = group.id
  try {
    const resp = await DeclarationApi.generateCustomsDocs({ declId: group.id })
    message.success(`四件套已生成${resp?.fileName ? `：${resp.fileName}` : ''}`)
    if (resp?.fileUrl) window.open(resp.fileUrl, '_blank')
    await reloadAll()
  } finally {
    generatingId.value = undefined
  }
}

const exportDocs = async (group: JscCustomsGroupVO, merge: boolean) => {
  const res = await DeclarationApi.exportCustomsDocs({ declId: group.id, merge: merge || undefined })
  download.excel(res, `报关四件套-${group.contractNo || group.blNo}.xlsx`)
}

const moveItem = async (row: JscCustomsItemVO, targetDeclId: number) => {
  try {
    await DeclarationApi.adjustGroup({ declItemId: row.id, targetDeclId })
    message.success('免检货归属已调整')
    await reloadAll()
  } catch {}
}

/** 改销售价（v1.3 裁定：输入框 change 即存，不加保存按钮；组 GENERATED 或船讯出运后是纯文本进不来） */
const savingPriceId = ref<number>()
const saveSalePrice = async (row: JscCustomsItemVO, value: number | undefined) => {
  if (value == null || value <= 0) return
  savingPriceId.value = row.id
  try {
    await DeclarationApi.updateSalePrice({ declItemId: row.id, salePrice: value })
    message.success('销售价已保存')
    await reloadAll()
  } finally {
    savingPriceId.value = undefined
  }
}

/** 点 SKU 行 → 弹只读小窗显示 sourceLabel（不跳页，03 的 693 行） */
const sourceVisible = ref(false)
const sourceLabel = ref('')
const showSource = (row: JscCustomsItemVO) => {
  sourceLabel.value = row.sourceLabel || '（没有来源记录）'
  sourceVisible.value = true
}

// ======================== D 差异 ========================
const openDiff = (row: JscDiffItemVO) => {
  diffRef.value?.open(row)
}

// ======================== E 买单项 ========================
const buyoutFilled = (item: JscBuyoutItemVO) => buyoutFilledLabel(item)
const unfilledBuyoutCount = computed(() => buyoutForms.value.filter((item) => !buyoutFilled(item)).length)

const saveBuyout = async (item: JscBuyoutItemVO, index: number) => {
  if (!tab.value) return
  const declNo = (item.declNo || '').trim()
  const broker = (item.broker || '').trim()
  if (!declNo || !broker) {
    message.warning('报关单号、报关方都必填')
    return
  }
  buyoutSaving.value = index
  try {
    const first = await DeclarationApi.recordBuyout({ vesselId: tab.value.vesselId, blNo: item.blNo, declNo, broker, remark: item.remark || null })
    if (first?.needRemind) {
      // v1.1 契约：首次保存正常返回 saved=false + needRemind=true（不抛异常）→ 弹合规提醒；
      // 点【再想想】不调 markBuyoutReminded、不重提交，本次保存作废
      try {
        await ElMessageBox.confirm('2025-10 起买单出口监管收紧，建议咨询财税顾问', '合规提醒', {
          confirmButtonText: '已知悉',
          cancelButtonText: '再想想',
          type: 'warning'
        })
      } catch {
        return
      }
      await DeclarationApi.markBuyoutReminded({ vesselId: tab.value.vesselId, blNo: item.blNo })
      // 自动把刚才填的保存下来，不用再点一次
      await DeclarationApi.recordBuyout({ vesselId: tab.value.vesselId, blNo: item.blNo, declNo, broker, remark: item.remark || null })
    }
    message.success('买单项已保存')
    await reloadAll()
  } finally {
    buyoutSaving.value = undefined
  }
}

// ======================== 刷新 ========================
const reloadAll = async () => {
  await load()
  emit('reload')
}

// 切船讯时由父组件调 load(vesselId)；watch 自己的 tab.vesselId 兜底（页签切走再切回不丢数据）
watch(
  () => tab.value?.vesselId,
  (id, old) => {
    if (id && old && id !== old) {
      // 切船讯：草稿全是上一条船的，整表清（同一船讯内 reload 不清，见 syncFromTab 里的注释）
      declNoDraft.value = {}
      salePriceDraft.value = {}
      syncFromTab()
    }
  }
)
</script>

<style lang="scss" scoped>
/* B / C 区卡片：分组卡描边 */
.jsc-decl-card {
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

/* 已过期的组标黄（03 692 行） */
.jsc-group-expired {
  border-color: var(--el-color-warning-light-5);
  background: var(--el-color-warning-light-9);
}

/* D 区原因没填的行红（03 700 行） */
:deep(.el-table .jsc-diff-unfilled > td.el-table__cell) {
  background-color: var(--el-color-danger-light-9);
}

/* E 区没填齐的提单号行黄（03 712 行） */
.jsc-buyout-unfilled {
  border-color: var(--el-color-warning-light-5);
  background: var(--el-color-warning-light-9);
}
</style>
