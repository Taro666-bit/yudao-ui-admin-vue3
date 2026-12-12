<template>
  <div v-loading="loading">
    <template v-if="detail">
      <!-- 顶卡：船名航次 + 状态徽标 + 航程进度条 + 主操作 + 关键信息 KV -->
      <ContentWrap>
        <div class="flex items-center flex-wrap gap-12px">
          <div class="text-17px font-600">{{ detail.voyage }}</div>
          <el-tag :type="statusMeta.type" effect="dark">{{ statusMeta.label }}</el-tag>
          <el-tag v-if="hasNormalCargo" size="small" type="primary" effect="plain">正报</el-tag>
          <el-tag v-if="detail.hasBuyoutCargo" size="small" type="warning" effect="plain">含买单</el-tag>

          <!-- 4 步航程进度条 -->
          <div class="voyage-steps ml-6px">
            <template v-for="(step, idx) in VOYAGE_STEPS" :key="step.key">
              <div
                class="vstep"
                :class="{ done: idx < stepIndex, cur: idx === stepIndex }"
              >
                <span class="vdot"></span>
                <span>{{ step.label }}</span>
              </div>
              <div v-if="idx < VOYAGE_STEPS.length - 1" class="vbar" :class="{ done: idx < stepIndex }"></div>
            </template>
          </div>

          <div class="ml-auto flex items-center gap-8px flex-wrap">
            <el-button v-if="canUpdate" @click="openEditVessel">编辑基本信息</el-button>

            <el-tooltip
              v-if="canDepart && detail.status === 'NOT_DEPARTED'"
              :disabled="detail.canDepart"
              :content="detail.departBlockReason || '请先完成所有柜子的实装核对'"
              placement="top"
            >
              <span>
                <el-button
                  type="primary"
                  :disabled="!detail.canDepart"
                  @click="openDepart"
                >
                  确认出运
                </el-button>
              </span>
            </el-tooltip>

            <el-button
              v-if="canDepart && detail.status === 'IN_TRANSIT'"
              type="primary"
              @click="openVoyageDate('arrived')"
            >
              标记已到港
            </el-button>

            <el-button
              v-if="canDepart && detail.status === 'ARRIVED'"
              type="success"
              @click="openVoyageDate('completed')"
            >
              标记已到仓
            </el-button>

            <el-button @click="emit('back')">返回列表</el-button>
          </div>
        </div>

        <div class="kv-grid mt-12px">
          <div><span class="k">目的国</span><b>{{ detail.destCountryLabel || detail.destCountry }}</b></div>
          <div><span class="k">目的港</span><b>{{ detail.pod || '-' }}</b></div>
          <div><span class="k">起运港</span><b>{{ detail.pol || '-' }}</b></div>
          <div><span class="k">船司</span><b>{{ detail.shippingCompany || '-' }}</b></div>
          <div>
            <span class="k">截单时间</span>
            <b :class="{ 'text-red-500': detail.siWarn && (detail.siDaysLeft ?? 0) <= 0, 'text-orange-500': detail.siWarn && (detail.siDaysLeft ?? 0) > 0 }">
              {{ fmtDateTime(detail.siDeadline) || '未填' }}
              <template v-if="detail.siDone">（已截单 ✓）</template>
              <template v-else-if="detail.siDaysLeft != null">
                （{{ detail.siDaysLeft < 0 ? `已逾期 ${-detail.siDaysLeft} 天` : detail.siDaysLeft === 0 ? '今天截单' : `剩 ${detail.siDaysLeft} 天` }}）
              </template>
            </b>
          </div>
          <div>
            <span class="k">{{ detail.actualEtd ? '实际开船' : '预计开船' }}</span>
            <b :class="{ 'text-red-500': detail.overdueDepart }">
              {{ fmtDate(detail.actualEtd || detail.etd) || '未填' }}
            </b>
          </div>
          <div>
            <span class="k">预计到港</span>
            <b :class="{ 'text-red-500': detail.overdueArrive }">
              {{ fmtDate(detail.eta) || '未填' }}
            </b>
          </div>
          <div v-if="detail.arrivedDate"><span class="k">实际到港</span><b>{{ fmtDate(detail.arrivedDate) }}</b></div>
          <div v-if="detail.completedDate"><span class="k">实际到仓</span><b>{{ fmtDate(detail.completedDate) }}</b></div>
          <div><span class="k">清关公司</span><b>{{ detail.clearanceProviderName || '未指定' }}</b></div>
          <div><span class="k">放货方式</span><b>{{ detail.releaseMethod === 'ORIGINAL' ? '正本提单' : '电放' }}</b></div>
          <div v-if="detail.remark"><span class="k">备注</span><b>{{ detail.remark }}</b></div>
        </div>

        <div
          v-if="detail.status === 'NOT_DEPARTED'"
          class="mt-10px text-12px"
          :class="detail.canDepart ? 'text-green-600' : 'text-orange-500'"
        >
          {{
            detail.canDepart
              ? `✓ 出运条件已满足（${detail.containerCount} 个柜子全部完成实装核对），随时可点【确认出运】；报关单非必填不卡出运。`
              : `出运门禁：${detail.departBlockReason}`
          }}
        </div>
      </ContentWrap>

      <!-- 区块 1：两个轻提醒卡（截单提醒 + 目的港清关放行单） -->
      <div class="node-grid mb-14px">
        <!-- 截单提醒 -->
        <div
          class="node-card"
          :class="{ 'is-warn': detail.siWarn, 'is-ok': detail.siDone }"
        >
          <div class="node-hd">
            <span class="font-600 text-14px">截单提醒</span>
            <span class="text-12px text-gray-400">提前 3 天亮警，仅标记不卡出运</span>
            <el-tag
              size="small"
              class="ml-auto"
              :type="detail.siDone ? 'success' : detail.siWarn ? 'danger' : 'info'"
            >
              <template v-if="detail.siDone">已截单 ✓</template>
              <template v-else-if="!detail.siDeadline">未填截单时间</template>
              <template v-else-if="detail.siDaysLeft != null && detail.siDaysLeft < 0">
                已逾期 {{ -detail.siDaysLeft }} 天
              </template>
              <template v-else-if="detail.siDaysLeft === 0">今天截单</template>
              <template v-else>剩 {{ detail.siDaysLeft }} 天 · 未截单</template>
            </el-tag>
          </div>
          <div class="node-body">
            <div class="flex items-center justify-between flex-wrap gap-8px">
              <div class="text-13px">
                <span class="text-gray-500 mr-8px">截单时间：</span>
                <b>{{ fmtDateTime(detail.siDeadline) || '未填（点编辑基本信息补填）' }}</b>
              </div>
              <div v-if="canUpdate">
                <el-button
                  v-if="!detail.siDone"
                  size="small"
                  type="warning"
                  @click="handleToggleSi(true)"
                >
                  标记已截单
                </el-button>
                <el-button
                  v-else
                  size="small"
                  plain
                  @click="handleToggleSi(false)"
                >
                  撤销截单标记
                </el-button>
              </div>
            </div>
            <div v-if="detail.siDone && detail.siDoneTime" class="text-12px text-green-600 mt-4px">
              已由 {{ detail.siDoneUserName || '同事' }} 于 {{ fmtDateTime(detail.siDoneTime) }} 标记完成
            </div>
          </div>
        </div>

        <!-- 目的港清关 -->
        <div
          class="node-card"
          :class="{ 'is-warn': detail.clearanceWarn, 'is-ok': detail.clearanceSent }"
        >
          <div class="node-hd">
            <span class="font-600 text-14px">目的港清关 · 放行单发送</span>
            <span class="text-12px text-gray-400">到港前 15 天提醒，凭证非必填</span>
            <el-tag
              size="small"
              class="ml-auto"
              :type="detail.clearanceSent ? 'success' : detail.clearanceWarn ? 'danger' : 'info'"
            >
              <template v-if="detail.clearanceSent">已发送 ✓</template>
              <template v-else-if="detail.clearanceWarn">
                待发清关放行单{{ detail.daysToEta != null ? (detail.daysToEta < 0 ? ` · 逾期 ${-detail.daysToEta} 天` : ` · 剩 ${detail.daysToEta} 天`) : '' }}
              </template>
              <template v-else-if="detail.daysToEta != null">距到港 {{ detail.daysToEta }} 天</template>
              <template v-else>待填预计到港日</template>
            </el-tag>
          </div>
          <div class="node-body">
            <div class="flex items-center flex-wrap gap-8px">
              <span class="text-12px text-gray-500">清关公司</span>
              <el-select
                v-if="canUpdate"
                :model-value="detail.clearanceProviderId ?? undefined"
                filterable
                clearable
                size="small"
                placeholder="未指定（到港前可随时补）"
                class="!w-220px"
                @change="handleQuickChangeClearanceProvider"
              >
                <el-option
                  v-for="sp in providerOptions"
                  :key="sp.id"
                  :label="sp.servicePort ? `${sp.name}（${sp.servicePort}）` : sp.name"
                  :value="sp.id!"
                />
              </el-select>
              <b v-else class="text-13px">{{ detail.clearanceProviderName || '未指定' }}</b>

              <div v-if="canUpdate" class="ml-auto flex items-center gap-6px">
                <el-button
                  size="small"
                  :type="detail.clearanceSent ? 'default' : 'primary'"
                  @click="openClearanceSend"
                >
                  {{ detail.clearanceSent ? '更新发送记录 / 凭证' : '标记已发送' }}
                </el-button>
                <el-button
                  v-if="detail.clearanceSent"
                  size="small"
                  link
                  type="danger"
                  @click="handleRevokeClearanceSent"
                >
                  撤销
                </el-button>
              </div>
            </div>

            <div v-if="detail.clearanceSent" class="mt-6px text-12px text-green-600">
              ✓ {{ detail.clearanceSentUserName || '同事' }} 于 {{ fmtDateTime(detail.clearanceSentTime) }} 已发
              <span v-if="detail.clearanceSentNote" class="ml-6px text-gray-600">
                · {{ detail.clearanceSentNote }}
              </span>
            </div>
            <div v-if="detail.clearanceFiles?.length" class="flex flex-wrap gap-6px mt-6px">
              <el-tag
                v-for="(f, idx) in detail.clearanceFiles"
                :key="`${f.url}-${idx}`"
                size="small"
                effect="plain"
                :closable="canUpdate"
                @close="removeClearanceFile(idx)"
              >
                <a :href="f.url" target="_blank" rel="noopener noreferrer" class="hover:underline">
                  {{ f.name }}
                </a>
              </el-tag>
            </div>
          </div>
        </div>
      </div>

      <!-- 区块 2：柜子与装货（两层直操：行内直接改数 / 拆挪柜 / 移出 + 双区装柜工作台 + 排序 / 清单 / 核对 / 解锁） -->
      <ContentWrap>
        <div class="flex items-center flex-wrap gap-8px mb-12px">
          <span class="text-15px font-600">柜子与装货</span>
          <span class="text-12px text-gray-400">
            未核对时可在行内直接改计划数（差量自动与待装池联动）、一键【拆/挪柜】或【移出】；点【+ 装入货物】打开双区装柜工作台
          </span>
          <el-button
            v-if="canUpdate && detail.editable"
            type="primary"
            size="small"
            class="!ml-auto"
            @click="openAddContainer"
          >
            + 添加柜子
          </el-button>
        </div>

        <template v-if="detail.containers.length > 0">
          <div v-for="(ctr, cIdx) in detail.containers" :key="ctr.id" class="ctr-card">
            <!-- 柜头 -->
            <div class="ctr-hd">
              <span class="font-600">柜 #{{ cIdx + 1 }}</span>
              <el-tag size="small" type="info">{{ ctr.containerType }}</el-tag>
              <span class="font-mono text-13px">
                柜号：<b>{{ ctr.containerNo || '待补' }}</b>
              </span>
              <span class="font-mono text-13px text-gray-500">
                提单：{{ ctr.blNo || '待补' }}
              </span>
              <el-tag size="small" :type="ctr.status === 'READY' ? 'success' : 'warning'">
                {{ ctr.status === 'READY' ? '已核对 ✓' : '待装柜 / 待核对' }}
              </el-tag>

              <div class="ml-auto flex items-center flex-wrap gap-6px">
                <el-button
                  v-if="canUpdate && detail.editable"
                  size="small"
                  plain
                  @click="openEditContainer(ctr)"
                >
                  编辑柜子
                </el-button>
                <el-button
                  v-if="canUpdate && detail.editable && ctr.status !== 'READY'"
                  size="small"
                  type="primary"
                  plain
                  @click="openLoadDialog(ctr)"
                >
                  + 装入货物
                </el-button>
                <el-button
                  v-if="canUpdate && detail.editable && ctr.status !== 'READY' && supplierCountOf(ctr) > 1"
                  size="small"
                  plain
                  @click="openSortDialog(ctr)"
                >
                  调装货顺序
                </el-button>
                <el-button
                  v-if="ctr.loadItems.length > 0"
                  size="small"
                  plain
                  @click="openLoadingList(ctr)"
                >
                  装柜清单
                </el-button>
                <el-button
                  v-if="canUpdate && detail.editable && ctr.loadItems.length > 0 && ctr.status !== 'READY'"
                  size="small"
                  type="success"
                  plain
                  @click="openCheckDialog(ctr)"
                >
                  核对实装数
                </el-button>
                <el-button
                  v-if="canUpdate && detail.editable && ctr.status === 'READY'"
                  size="small"
                  type="warning"
                  plain
                  @click="handleUnlockContainer(ctr)"
                >
                  解锁改货
                </el-button>
                <el-button
                  v-if="canUpdate && detail.editable && ctr.status === 'READY'"
                  size="small"
                  plain
                  @click="openCheckDialog(ctr)"
                >
                  重新核对
                </el-button>
                <el-button
                  v-if="canUpdate && detail.editable && ctr.loadItems.length === 0"
                  size="small"
                  type="danger"
                  link
                  @click="handleDeleteContainer(ctr)"
                >
                  删除空柜
                </el-button>
              </div>
            </div>

            <!-- 容量双进度条 -->
            <div class="ctr-cap">
              <div class="cap-item">
                <span class="text-gray-500">体积</span>
                <el-progress
                  :percentage="Math.min(100, Number(ctr.volumePercent || 0))"
                  :status="ctr.volumeOver ? 'exception' : Number(ctr.volumePercent || 0) >= 90 ? 'warning' : undefined"
                  :show-text="false"
                  class="flex-1"
                />
                <span class="font-mono" :class="{ 'text-red-500 font-600': ctr.volumeOver }">
                  {{ fmtNum(ctr.volumeUsed) }} / {{ fmtNum(ctr.capacityVolume) }} m³（{{ ctr.volumePercent }}%）
                </span>
              </div>
              <div class="cap-item">
                <span class="text-gray-500">毛重</span>
                <el-progress
                  :percentage="Math.min(100, Number(ctr.weightPercent || 0))"
                  :status="ctr.weightOver ? 'exception' : Number(ctr.weightPercent || 0) >= 90 ? 'warning' : undefined"
                  :show-text="false"
                  class="flex-1"
                />
                <span class="font-mono" :class="{ 'text-red-500 font-600': ctr.weightOver }">
                  {{ fmtNum(ctr.weightUsed, 1) }} / {{ fmtNum(ctr.weightLimit, 0) }} kg（{{ ctr.weightPercent }}%）
                </span>
              </div>
              <div class="text-12px text-gray-500 ml-auto">
                计划 {{ fmtInt(ctr.planQtyTotal) }} 件
                <template v-if="ctr.status === 'READY'">
                  · 实装 <b class="text-green-600">{{ fmtInt(ctr.actualQtyTotal) }}</b> 件
                </template>
              </div>
            </div>

            <!-- 柜内按供应商装货顺序分组 -->
            <div class="ctr-bd">
              <template v-if="ctr.loadItems.length > 0">
                <div
                  v-for="(supGroup, sIdx) in groupBySupplier(ctr.loadItems)"
                  :key="supGroup.supplierId"
                  class="sup-block"
                >
                  <div class="sup-hd">
                    <span class="sup-ord">{{ sIdx + 1 }}</span>
                    <span class="font-600">{{ supGroup.supplierName }}</span>
                    <span class="text-12px text-gray-500">
                      {{ supGroup.items.length }} 行 · 计划 {{ fmtInt(supGroup.planQty) }} 件
                      <template v-if="ctr.status === 'READY'">
                        · 实装 {{ fmtInt(supGroup.actualQty) }} 件
                      </template>
                      · {{ fmtNum(supGroup.volume) }} m³ / {{ fmtNum(supGroup.weight, 1) }} kg
                    </span>
                    <el-button
                      size="small"
                      link
                      type="primary"
                      class="!ml-auto"
                      @click="openLoadingList(ctr, supGroup.supplierId)"
                    >
                      发给该供应商装柜清单
                    </el-button>
                  </div>

                  <el-table :data="supGroup.items" size="small" border>
                    <el-table-column prop="purchaseOrderNo" label="采购单号" width="142" />
                    <el-table-column label="SKU / 品名" min-width="180" show-overflow-tooltip>
                      <template #default="{ row }">
                        <span class="font-mono font-500">{{ row.productSku }}</span>
                        <span class="ml-6px text-gray-500">{{ row.productName }}</span>
                      </template>
                    </el-table-column>
                    <el-table-column label="结算" width="68" align="center">
                      <template #default="{ row }">
                        <el-tag size="small" :type="row.settleMethod === 'BUYOUT' ? 'warning' : 'primary'">
                          {{ settleLabel(row.settleMethod) }}
                        </el-tag>
                      </template>
                    </el-table-column>
                    <el-table-column label="计划装柜数" width="185" align="right">
                      <template #default="{ row }">
                        <div
                          v-if="canUpdate && detail.editable && ctr.status !== 'READY'"
                          class="flex items-center justify-end gap-4px"
                        >
                          <el-input-number
                            v-model="inlineQtyMap[row.id]"
                            :min="1"
                            :max="row.planQty + Number(row.poolRemainQty || 0)"
                            :precision="0"
                            size="small"
                            controls-position="right"
                            class="!w-98px"
                            @change="onInlineQtyChange(row)"
                          />
                          <span class="text-11px text-gray-400 whitespace-nowrap">
                            池剩{{ row.poolRemainQty }}
                          </span>
                        </div>
                        <span v-else class="font-mono">{{ fmtInt(row.planQty) }}</span>
                      </template>
                    </el-table-column>
                    <el-table-column
                      v-if="ctr.status === 'READY' || detail.status !== 'NOT_DEPARTED'"
                      label="实装数"
                      width="110"
                      align="right"
                    >
                      <template #default="{ row }">
                        <span class="font-mono font-600">{{ row.actualQty != null ? fmtInt(row.actualQty) : '-' }}</span>
                        <span
                          v-if="row.diffQty && row.diffQty !== 0"
                          class="ml-4px text-11px"
                          :class="row.diffQty < 0 ? 'text-orange-500' : 'text-blue-500'"
                        >
                          ({{ row.diffQty > 0 ? '+' : '' }}{{ row.diffQty }})
                        </span>
                      </template>
                    </el-table-column>
                    <el-table-column label="体积 / 毛重" width="135" align="right">
                      <template #default="{ row }">
                        <span class="text-12px">
                          {{ fmtNum(row.rowVolume) }}m³ / {{ fmtNum(row.rowWeight, 1) }}kg
                        </span>
                      </template>
                    </el-table-column>
                    <el-table-column label="报关单归属" width="128" align="center">
                      <template #default="{ row }">
                        <el-tag v-if="row.settleMethod === 'BUYOUT'" size="small" type="info">买单免报</el-tag>
                        <el-tag
                          v-else-if="row.declId"
                          size="small"
                          type="success"
                          class="cursor-pointer"
                          @click="scrollToDecl(row.declId)"
                        >
                          {{ row.declNo ? `报关单#${row.declIndex}` : `报关单#${row.declIndex || '?'}` }}
                        </el-tag>
                        <span v-else class="text-12px text-gray-400">未关联</span>
                      </template>
                    </el-table-column>
                    <el-table-column
                      v-if="canUpdate && detail.editable && ctr.status !== 'READY'"
                      label="操作"
                      width="126"
                      align="center"
                    >
                      <template #default="{ row }">
                        <el-button link type="primary" size="small" @click="openSplitMove(row, ctr)">
                          拆 / 挪柜
                        </el-button>
                        <el-button link type="danger" size="small" @click="handleRemoveLoadItem(row)">
                          移出
                        </el-button>
                      </template>
                    </el-table-column>
                  </el-table>
                </div>
              </template>
              <div v-else class="py-18px text-center text-13px text-gray-400">
                本柜暂无货物
                <el-button
                  v-if="canUpdate && detail.editable"
                  type="primary"
                  link
                  @click="openLoadDialog(ctr)"
                >
                  立即装入货物
                </el-button>
              </div>
            </div>
          </div>
        </template>
        <el-empty v-else description="还没添加柜子，点右上角【+ 添加柜子】开始装柜" />
      </ContentWrap>

      <!-- 区块 3：出口报关单与附件（只传报关单；非必填不卡出运，出运前后随时可传可补） -->
      <ContentWrap>
        <div class="flex items-center flex-wrap gap-8px mb-12px">
          <span class="text-15px font-600">出口报关单与附件（非必填 · 不卡出运）</span>
          <el-tag size="small" type="info">
            已建 {{ detail.decls.length }} 份 · 已上传文件 {{ uploadedDeclCount }} 份
          </el-tag>
          <span class="text-12px text-gray-400">
            只需上传报关单；支持一船多份、跨柜合单/一柜拆多单；出运前后随时可补传
          </span>
          <div v-if="canUpdate" class="ml-auto flex items-center gap-8px">
            <el-upload
              :show-file-list="false"
              :http-request="(opt) => handleUploadOtherFile(opt, 'OTHER')"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx"
            >
              <el-button size="small" plain>+ 上传其他附件</el-button>
            </el-upload>
            <el-button size="small" type="primary" @click="openDeclDialog(null)">
              + 新增一张报关单
            </el-button>
          </div>
        </div>

        <template v-if="detail.decls.length > 0">
          <div
            v-for="(decl, dIdx) in detail.decls"
            :key="decl.id"
            :id="`simple-decl-card-${decl.id}`"
            class="decl-card"
            :class="{
              'is-ok': !!decl.fileUrl,
              'is-flash': flashingDeclId === decl.id
            }"
          >
            <div class="flex items-center flex-wrap gap-8px pb-8px mb-8px border-b border-b-solid border-[var(--el-border-color-lighter)]">
              <span class="font-600">出口报关单 #{{ dIdx + 1 }}</span>
              <el-tag v-if="decl.declNo" size="small" type="primary" class="font-mono">
                {{ decl.declNo }}
              </el-tag>
              <el-tag v-else size="small" type="info">未填报关单号</el-tag>
              <el-tag size="small" :type="decl.fileUrl ? 'success' : 'warning'">
                {{ decl.fileUrl ? '已上传文件' : '待补传文件' }}
              </el-tag>
              <span v-if="decl.remark" class="text-12px text-gray-500">备注：{{ decl.remark }}</span>

              <div v-if="canUpdate" class="ml-auto flex items-center gap-6px">
                <el-button size="small" plain @click="openDeclDialog(decl)">编辑 / 调整包含货物</el-button>
                <el-button size="small" type="danger" link @click="handleDeleteDecl(decl)">删除</el-button>
              </div>
            </div>

            <!-- 关联的装柜明细条 -->
            <div class="flex items-center flex-wrap gap-6px mb-8px text-12px">
              <span class="text-gray-500">包含货物：</span>
              <template v-if="declLoadItems(decl).length > 0">
                <el-tag
                  v-for="li in declLoadItems(decl)"
                  :key="li.id"
                  size="small"
                  effect="plain"
                  type="info"
                >
                  {{ li.containerLabel }} · {{ li.productSku }} {{ li.productName }}（{{ li.actualQty ?? li.planQty }}件）
                </el-tag>
              </template>
              <span v-else class="text-gray-400">未勾选明细（全船通用或稍后勾选）</span>
            </div>

            <!-- 单文件展示 / 快捷直传 -->
            <div class="decl-file-row">
              <template v-if="decl.fileUrl">
                <a
                  :href="decl.fileUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-13px text-blue-500 font-mono hover:underline"
                >
                  {{ decl.fileName || '出口报关单文件' }}
                </a>
                <a
                  :href="decl.fileUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="ml-auto"
                >
                  <el-button size="small" plain>查看 / 下载</el-button>
                </a>
                <el-upload
                  v-if="canUpdate"
                  :show-file-list="false"
                  :http-request="(opt) => handleQuickUploadDeclFile(decl, opt)"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                >
                  <el-button size="small" type="primary" plain>替换文件</el-button>
                </el-upload>
              </template>
              <template v-else>
                <span class="text-12px text-gray-400">尚未上传出口报关单文件（非必填，随时可补）</span>
                <el-upload
                  v-if="canUpdate"
                  class="ml-auto"
                  :show-file-list="false"
                  :http-request="(opt) => handleQuickUploadDeclFile(decl, opt)"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                >
                  <el-button size="small" type="primary" plain>立即上传报关单</el-button>
                </el-upload>
              </template>
            </div>
          </div>
        </template>
        <div v-else class="mb-12px text-13px text-gray-400">
          暂无出口报关单记录（非必填、不卡出运；需要归档时点右上角【+ 新增一张报关单】）。
        </div>

        <!-- 买单凭证 & 其他留底附件条 -->
        <div class="buyout-strip">
          <el-tag size="small" type="warning" effect="plain">买单凭证 & 其他留底附件</el-tag>
          <span class="text-12px text-gray-500">买单货无需报关单，买单放行凭证或其他留底文件可随时挂在本出运单下：</span>
          <div class="flex flex-wrap gap-6px">
            <el-tag
              v-for="(f, idx) in detail.otherFiles"
              :key="`${f.url}-${idx}`"
              size="small"
              effect="plain"
              :type="f.category === 'BUYOUT' ? 'warning' : 'primary'"
              :closable="canUpdate"
              @close="removeOtherFile(idx)"
            >
              <a :href="f.url" target="_blank" rel="noopener noreferrer" class="hover:underline">
                {{ f.category === 'BUYOUT' ? '[买单] ' : '' }}{{ f.name }}
              </a>
            </el-tag>
            <span v-if="!detail.otherFiles.length" class="text-12px text-gray-400">暂无</span>
          </div>
          <el-upload
            v-if="canUpdate"
            class="ml-auto"
            :show-file-list="false"
            :http-request="(opt) => handleUploadOtherFile(opt, 'BUYOUT')"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx"
          >
            <el-button size="small" type="primary" plain>+ 选传买单凭证</el-button>
          </el-upload>
        </div>
      </ContentWrap>

      <!-- 区块 4：费用支出（复用现有 JscFeeForm + JscFeeDetailDialog） -->
      <ContentWrap>
        <div class="flex items-center flex-wrap gap-8px mb-12px">
          <span class="text-15px font-600">费用支出</span>
          <span class="text-12px text-gray-400">复用现有费用模块，确认后直通财务「物流费用付款」</span>
          <div class="ml-auto flex items-center gap-12px">
            <span class="text-13px text-gray-500">
              合计 <b class="text-15px text-[var(--el-text-color-primary)]">¥{{ fmtMoney(detail.feeTotalRmb) }}</b>
            </span>
            <el-button v-if="canCreateFee" type="primary" size="small" plain @click="openCreateFee">
              + 新建费用
            </el-button>
          </div>
        </div>

        <el-table :data="detail.fees" size="small" border empty-text="本票暂无物流费用记录">
          <el-table-column prop="no" label="费用单号" width="160">
            <template #default="{ row }">
              <el-button link type="primary" @click="openFeeDetail(row.id)">{{ row.no }}</el-button>
            </template>
          </el-table-column>
          <el-table-column prop="serviceProviderName" label="服务商" min-width="150" show-overflow-tooltip />
          <el-table-column prop="itemSummary" label="费用明细" min-width="220" show-overflow-tooltip />
          <el-table-column prop="payMethods" label="对公 / 对私" width="110" align="center" />
          <el-table-column label="人民币合计" width="130" align="right">
            <template #default="{ row }">¥{{ fmtMoney(row.totalRmbAmount) }}</template>
          </el-table-column>
          <el-table-column label="状态" width="100" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="FEE_STATUS_META[row.status]?.type || 'info'">
                {{ FEE_STATUS_META[row.status]?.label || row.status }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </ContentWrap>

      <!-- 复用现有费用弹窗 -->
      <JscFeeForm
        ref="feeFormRef"
        :default-vessel-id="detail.id"
        vessel-locked
        @success="loadDetail"
      />
      <JscFeeDetailDialog ref="feeDetailRef" />
    </template>

    <!-- 简版专属弹窗全家桶 -->
    <VesselCreateDialog ref="vesselEditRef" @success="loadDetail" />
    <ContainerFormDialog ref="containerFormRef" @success="loadDetail" />
    <SimpleLoadDialog ref="loadDialogRef" @success="loadDetail" />
    <SplitMoveDialog ref="splitMoveRef" @success="loadDetail" />
    <SortSupplierDialog ref="sortDialogRef" @success="loadDetail" />
    <CopyListDialog ref="copyListRef" />
    <SimpleCheckDialog ref="checkDialogRef" @success="loadDetail" />
    <SimpleDeclDialog ref="declDialogRef" @success="loadDetail" />
    <SimpleDepartDialog ref="departDialogRef" @success="loadDetail" />
    <ClearanceSendDialog ref="clearanceDialogRef" @success="loadDetail" />
    <VoyageDateDialog ref="voyageDateRef" @success="loadDetail" />
  </div>
</template>

<script setup lang="ts">
import type { UploadRequestOptions } from 'element-plus'
import { ElMessageBox } from 'element-plus'
import { checkPermi } from '@/utils/permission'
import * as FileApi from '@/api/infra/file'
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type {
  SimpleContainerVO,
  SimpleDeclVO,
  SimpleLoadItemVO,
  SimpleVesselDetailRespVO
} from '@/api/jsc/shipping/simple'
import { getSimpleServiceProviderList, type JscServiceProviderVO } from '@/api/jsc/basedata/service-provider'
import JscFeeForm from '@/views/jsc/components/JscFeeForm.vue'
import JscFeeDetailDialog from '@/views/jsc/components/JscFeeDetailDialog.vue'
import VesselCreateDialog from './dialogs/VesselCreateDialog.vue'
import ContainerFormDialog from './dialogs/ContainerFormDialog.vue'
import SimpleLoadDialog from './dialogs/SimpleLoadDialog.vue'
import SplitMoveDialog from './dialogs/SplitMoveDialog.vue'
import SortSupplierDialog from './dialogs/SortSupplierDialog.vue'
import CopyListDialog from './dialogs/CopyListDialog.vue'
import SimpleCheckDialog from './dialogs/SimpleCheckDialog.vue'
import SimpleDeclDialog from './dialogs/SimpleDeclDialog.vue'
import SimpleDepartDialog from './dialogs/SimpleDepartDialog.vue'
import ClearanceSendDialog from './dialogs/ClearanceSendDialog.vue'
import VoyageDateDialog from './dialogs/VoyageDateDialog.vue'
import {
  buildContainerLoadingText,
  DISPLAY_STATUS_META,
  FEE_STATUS_META,
  fmtDate,
  fmtDateTime,
  fmtInt,
  fmtMoney,
  fmtNum,
  settleLabel
} from './simpleHelpers'

defineOptions({ name: 'JscSimpleShippingDetail' })

const props = defineProps<{ vesselId: number }>()
const emit = defineEmits<{ back: []; changed: [] }>()

const message = useMessage()
const canUpdate = checkPermi(['jsc:simple-shipping:update'])
const canDepart = checkPermi(['jsc:simple-shipping:depart'])
const canCreateFee = checkPermi(['jsc:logistics-fee:create'])

const VOYAGE_STEPS = [
  { key: 'NOT_DEPARTED', label: '未出运' },
  { key: 'IN_TRANSIT', label: '在途' },
  { key: 'ARRIVED', label: '已到港' },
  { key: 'COMPLETED', label: '已到仓' }
]

const loading = ref(false)
const detail = ref<SimpleVesselDetailRespVO | null>(null)
const providerOptions = ref<JscServiceProviderVO[]>([])
const inlineQtyMap = reactive<Record<number, number>>({})
const flashingDeclId = ref<number | null>(null)

const vesselEditRef = ref<InstanceType<typeof VesselCreateDialog>>()
const containerFormRef = ref<InstanceType<typeof ContainerFormDialog>>()
const loadDialogRef = ref<InstanceType<typeof SimpleLoadDialog>>()
const splitMoveRef = ref<InstanceType<typeof SplitMoveDialog>>()
const sortDialogRef = ref<InstanceType<typeof SortSupplierDialog>>()
const copyListRef = ref<InstanceType<typeof CopyListDialog>>()
const checkDialogRef = ref<InstanceType<typeof SimpleCheckDialog>>()
const declDialogRef = ref<InstanceType<typeof SimpleDeclDialog>>()
const departDialogRef = ref<InstanceType<typeof SimpleDepartDialog>>()
const clearanceDialogRef = ref<InstanceType<typeof ClearanceSendDialog>>()
const voyageDateRef = ref<InstanceType<typeof VoyageDateDialog>>()
const feeFormRef = ref<InstanceType<typeof JscFeeForm>>()
const feeDetailRef = ref<InstanceType<typeof JscFeeDetailDialog>>()

const statusMeta = computed(() => {
  const s = detail.value?.displayStatus || 'WAIT_LOAD'
  return DISPLAY_STATUS_META[s] || { label: s, type: 'info' as const }
})

const stepIndex = computed(() => {
  const idx = VOYAGE_STEPS.findIndex((s) => s.key === detail.value?.status)
  return idx >= 0 ? idx : 0
})

const hasNormalCargo = computed(() =>
  (detail.value?.containers || []).some((c) =>
    c.loadItems.some((i) => i.settleMethod !== 'BUYOUT')
  )
)

const uploadedDeclCount = computed(
  () => (detail.value?.decls || []).filter((d) => !!d.fileUrl).length
)

const existingBlNos = computed(() =>
  (detail.value?.containers || []).map((c) => c.blNo || '').filter(Boolean)
)

const loadProviders = async () => {
  try {
    providerOptions.value = await getSimpleServiceProviderList()
  } catch {
    providerOptions.value = []
  }
}

const syncInlineQty = (d: SimpleVesselDetailRespVO) => {
  Object.keys(inlineQtyMap).forEach((k) => delete inlineQtyMap[Number(k)])
  for (const c of d.containers || []) {
    for (const it of c.loadItems || []) {
      inlineQtyMap[it.id] = it.planQty
    }
  }
}

const loadDetail = async () => {
  if (!props.vesselId) return
  loading.value = true
  try {
    const resp = await SimpleApi.getSimpleVesselDetail(props.vesselId)
    detail.value = resp
    syncInlineQty(resp)
    emit('changed')
  } finally {
    loading.value = false
  }
}

// ========== 供应商分组 ==========

const supplierCountOf = (ctr: SimpleContainerVO) =>
  new Set(ctr.loadItems.map((i) => i.supplierId)).size

const groupBySupplier = (items: SimpleLoadItemVO[]) => {
  const map = new Map<
    number,
    {
      supplierId: number
      supplierName: string
      sort: number
      planQty: number
      actualQty: number
      volume: number
      weight: number
      items: SimpleLoadItemVO[]
    }
  >()
  for (const it of items) {
    let g = map.get(it.supplierId)
    if (!g) {
      g = {
        supplierId: it.supplierId,
        supplierName: it.supplierName || `供应商#${it.supplierId}`,
        sort: it.supplierSort ?? 99,
        planQty: 0,
        actualQty: 0,
        volume: 0,
        weight: 0,
        items: []
      }
      map.set(it.supplierId, g)
    }
    g.planQty += Number(it.planQty || 0)
    g.actualQty += Number(it.actualQty ?? it.planQty ?? 0)
    g.volume += Number(it.rowVolume || 0)
    g.weight += Number(it.rowWeight || 0)
    g.items.push(it)
  }
  return [...map.values()].sort((a, b) => a.sort - b.sort)
}

// ========== 报关单明细索引 ==========

const declLoadItems = (decl: SimpleDeclVO) => {
  const set = new Set(decl.loadItemIds || [])
  const out: (SimpleLoadItemVO & { containerLabel: string })[] = []
  for (const c of detail.value?.containers || []) {
    for (const it of c.loadItems) {
      if (set.has(it.id)) {
        out.push({ ...it, containerLabel: c.containerNo || c.containerType })
      }
    }
  }
  return out
}

const scrollToDecl = (declId: number) => {
  const el = document.getElementById(`simple-decl-card-${declId}`)
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    flashingDeclId.value = declId
    setTimeout(() => {
      if (flashingDeclId.value === declId) flashingDeclId.value = null
    }, 1800)
  }
}

// ========== 操作处理 ==========

const openEditVessel = () => {
  if (detail.value) vesselEditRef.value?.openEdit(detail.value)
}

const openDepart = () => {
  if (detail.value) departDialogRef.value?.open(detail.value)
}

const openVoyageDate = (m: 'arrived' | 'completed') => {
  if (detail.value) voyageDateRef.value?.open(m, detail.value.id, detail.value.voyage)
}

const handleToggleSi = async (done: boolean) => {
  if (!detail.value) return
  await SimpleApi.toggleSiDone({ vesselId: detail.value.id, done })
  message.success(done ? '已标记截单完成' : '已撤销截单标记')
  await loadDetail()
}

const handleQuickChangeClearanceProvider = async (val: number | undefined) => {
  if (!detail.value) return
  await SimpleApi.updateClearance({
    vesselId: detail.value.id,
    clearanceProviderId: val ?? null,
    clearanceSent: detail.value.clearanceSent,
    clearanceSentNote: detail.value.clearanceSentNote,
    clearanceFiles: detail.value.clearanceFiles
  })
  message.success('已更新清关公司')
  await loadDetail()
}

const openClearanceSend = () => {
  if (!detail.value) return
  clearanceDialogRef.value?.open({
    vesselId: detail.value.id,
    voyage: detail.value.voyage,
    clearanceProviderId: detail.value.clearanceProviderId,
    clearanceSentNote: detail.value.clearanceSentNote,
    clearanceFiles: detail.value.clearanceFiles
  })
}

const handleRevokeClearanceSent = async () => {
  if (!detail.value) return
  await ElMessageBox.confirm('撤销后将重新进入清关待发提醒统计，是否继续？', '撤销发送标记', {
    type: 'warning'
  })
  await SimpleApi.updateClearance({
    vesselId: detail.value.id,
    clearanceProviderId: detail.value.clearanceProviderId ?? null,
    clearanceSent: false,
    clearanceSentNote: '',
    clearanceFiles: detail.value.clearanceFiles
  })
  message.success('已撤销清关放行单发送标记')
  await loadDetail()
}

const removeClearanceFile = async (idx: number) => {
  if (!detail.value) return
  const next = detail.value.clearanceFiles.filter((_, i) => i !== idx)
  await SimpleApi.updateClearance({
    vesselId: detail.value.id,
    clearanceProviderId: detail.value.clearanceProviderId ?? null,
    clearanceSent: detail.value.clearanceSent,
    clearanceSentNote: detail.value.clearanceSentNote,
    clearanceFiles: next
  })
  message.success('已移除凭证')
  await loadDetail()
}

// 柜子 & 两层直操装柜
const openAddContainer = () => {
  if (detail.value) containerFormRef.value?.openCreate(detail.value.id, existingBlNos.value)
}

const openEditContainer = (ctr: SimpleContainerVO) => {
  if (detail.value) containerFormRef.value?.openEdit(detail.value.id, ctr, existingBlNos.value)
}

const handleDeleteContainer = async (ctr: SimpleContainerVO) => {
  await ElMessageBox.confirm(`确认删除空柜 ${ctr.containerNo || ctr.containerType}？`, '删除柜子', {
    type: 'warning'
  })
  await SimpleApi.deleteSimpleContainer(ctr.id)
  message.success('已删除空柜')
  await loadDetail()
}

const openLoadDialog = (ctr: SimpleContainerVO) => {
  if (detail.value) loadDialogRef.value?.open(detail.value, ctr)
}

const openSortDialog = (ctr: SimpleContainerVO) => {
  sortDialogRef.value?.open(ctr)
}

const openLoadingList = (ctr: SimpleContainerVO, supplierId?: number) => {
  if (!detail.value) return
  copyListRef.value?.open({
    title: supplierId ? '发给供应商的装柜清单' : `整柜装柜清单 · ${ctr.containerNo || ctr.containerType}`,
    desc: '按装货顺序生成，可直接复制发微信或邮件。',
    content: buildContainerLoadingText(detail.value, ctr, supplierId)
  })
}

const openCheckDialog = (ctr: SimpleContainerVO) => {
  checkDialogRef.value?.open(ctr)
}

const handleUnlockContainer = async (ctr: SimpleContainerVO) => {
  await ElMessageBox.confirm(
    '解锁后本柜计划数将自动对齐当前实装数，可重新行内改数、拆挪柜或加减货物，改完后再点【核对实装数】。确定解锁？',
    '解锁改货',
    { type: 'warning' }
  )
  await SimpleApi.unlockSimpleContainer({ containerId: ctr.id })
  message.success('已解锁，现在可以直接修改柜内货物')
  await loadDetail()
}

const onInlineQtyChange = async (row: SimpleLoadItemVO) => {
  const newVal = Number(inlineQtyMap[row.id])
  if (!newVal || newVal < 1 || newVal === row.planQty) {
    inlineQtyMap[row.id] = row.planQty
    return
  }
  try {
    await SimpleApi.updateSimpleLoadQty({ loadItemId: row.id, planQty: newVal })
    message.success(`已调整 ${row.productSku} 计划数：${row.planQty} → ${newVal}`)
    await loadDetail()
  } catch {
    inlineQtyMap[row.id] = row.planQty
  }
}

const openSplitMove = (row: SimpleLoadItemVO, ctr: SimpleContainerVO) => {
  if (detail.value) splitMoveRef.value?.open(row, ctr, detail.value.containers)
}

const handleRemoveLoadItem = async (row: SimpleLoadItemVO) => {
  await ElMessageBox.confirm(
    `确认把 ${row.productSku}（${fmtInt(row.planQty)} 件）从本柜移出并退回「待装柜货物」池？`,
    '移出货物',
    { type: 'warning' }
  )
  await SimpleApi.removeSimpleLoadItem({ loadItemId: row.id })
  message.success('已移出并退回待装柜货物池')
  await loadDetail()
}

// 出口报关单 & 买单/其他附件
const openDeclDialog = (decl: SimpleDeclVO | null) => {
  if (detail.value) declDialogRef.value?.open(detail.value, decl)
}

const handleDeleteDecl = async (decl: SimpleDeclVO) => {
  await ElMessageBox.confirm(`确认删除出口报关单 ${decl.declNo || '#' + decl.id}？`, '删除报关单', {
    type: 'warning'
  })
  await SimpleApi.deleteSimpleDecl(decl.id)
  message.success('已删除出口报关单')
  await loadDetail()
}

const handleQuickUploadDeclFile = async (decl: SimpleDeclVO, options: UploadRequestOptions) => {
  const res: any = await FileApi.updateFile({ file: options.file, directory: 'jsc/simple-decl' })
  const url = typeof res === 'string' ? res : res?.data
  if (!url) {
    message.error('文件上传失败')
    return
  }
  await SimpleApi.saveSimpleDecl({
    id: decl.id,
    vesselId: decl.vesselId,
    declNo: decl.declNo,
    loadItemIds: decl.loadItemIds,
    fileName: options.file.name,
    fileUrl: url,
    remark: decl.remark
  })
  message.success('已上传出口报关单文件')
  await loadDetail()
}

const handleUploadOtherFile = async (
  options: UploadRequestOptions,
  category: 'BUYOUT' | 'OTHER'
) => {
  if (!detail.value) return
  const res: any = await FileApi.updateFile({ file: options.file, directory: 'jsc/simple-other' })
  const url = typeof res === 'string' ? res : res?.data
  if (!url) {
    message.error('文件上传失败')
    return
  }
  const next = [
    ...(detail.value.otherFiles || []),
    { name: options.file.name, url, category }
  ]
  await SimpleApi.updateOtherFiles({ vesselId: detail.value.id, otherFiles: next })
  message.success('已保存附件')
  await loadDetail()
}

const removeOtherFile = async (idx: number) => {
  if (!detail.value) return
  const next = detail.value.otherFiles.filter((_, i) => i !== idx)
  await SimpleApi.updateOtherFiles({ vesselId: detail.value.id, otherFiles: next })
  message.success('已删除附件')
  await loadDetail()
}

// 费用
const openCreateFee = () => {
  feeFormRef.value?.open()
}

const openFeeDetail = (feeId: number) => {
  feeDetailRef.value?.open(feeId)
}

watch(
  () => props.vesselId,
  () => {
    loadDetail()
  },
  { immediate: true }
)

onMounted(() => {
  loadProviders()
})
</script>

<style scoped lang="scss">
.voyage-steps {
  display: inline-flex;
  align-items: center;
}
.vstep {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--el-text-color-placeholder);

  &.done {
    color: var(--el-color-success);
    .vdot {
      border-color: var(--el-color-success);
      background: var(--el-color-success);
    }
  }
  &.cur {
    color: var(--el-color-primary);
    font-weight: 600;
    .vdot {
      border-color: var(--el-color-primary);
      background: var(--el-color-primary);
      box-shadow: 0 0 0 3px var(--el-color-primary-light-8);
    }
  }
}
.vdot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 2px solid var(--el-border-color);
  display: inline-block;
}
.vbar {
  width: 30px;
  height: 2px;
  margin: 0 8px;
  background: var(--el-border-color-light);

  &.done {
    background: var(--el-color-success);
  }
}

.kv-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  font-size: 13px;

  .k {
    color: var(--el-text-color-secondary);
    margin-right: 6px;
  }
  b {
    font-weight: 500;
    color: var(--el-text-color-primary);
  }
}

.node-grid {
  display: grid;
  grid-template-columns: 1fr 1.35fr;
  gap: 14px;

  @media (max-width: 980px) {
    grid-template-columns: 1fr;
  }
}
.node-card {
  background: var(--el-bg-color-overlay);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;

  &.is-warn {
    border-color: var(--el-color-warning);
  }
  &.is-ok {
    border-color: var(--el-color-success-light-3);
  }
}
.node-hd {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.node-body {
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
  padding: 10px 12px;
}

.ctr-card {
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 14px;
  background: var(--el-bg-color);

  &:last-child {
    margin-bottom: 0;
  }
}
.ctr-hd {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 14px;
  background: var(--el-fill-color-light);
  border-bottom: 1px solid var(--el-border-color-light);
  font-size: 13px;
}
.ctr-cap {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: var(--el-fill-color-blank);
  font-size: 12px;
}
.cap-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 220px;
  flex: 1;
  max-width: 360px;
}
.ctr-bd {
  padding: 12px 14px;
}
.sup-block {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 5px;
  overflow: hidden;
  margin-bottom: 10px;

  &:last-child {
    margin-bottom: 0;
  }
}
.sup-hd {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 7px 12px;
  background: var(--el-fill-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
  font-size: 13px;
}
.sup-ord {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--el-color-primary);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
}

.decl-card {
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  padding: 12px 14px;
  margin-bottom: 12px;
  background: var(--el-fill-color-blank);
  transition: box-shadow 0.25s, border-color 0.25s;

  &.is-ok {
    border-color: var(--el-color-success-light-5);
  }
  &.is-flash {
    border-color: var(--el-color-primary);
    box-shadow: 0 0 0 3px var(--el-color-primary-light-8);
  }
}
.decl-file-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 4px;
  background: var(--el-fill-color-lighter);
  border: 1px dashed var(--el-border-color);
}
.buyout-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--el-color-warning-light-5);
  background: var(--el-color-warning-light-9);
}
</style>
