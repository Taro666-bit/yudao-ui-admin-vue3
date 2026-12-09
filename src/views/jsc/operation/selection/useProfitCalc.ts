/**
 * 选品表单的利润核算（需求 4.2 v1.24）：站点（国家 + 平台）+ 长宽高 + 两个价填齐 → 自动算；运营一改结果 → 标手填。
 * 纯逻辑、不碰 DOM，方便单测；接口调用由调用方注入。
 *
 * 状态机：
 *   idle       条件不齐（没站点 / 没两个价 / 长宽高缺）→ 不算，两个框可手填
 *   loading    条件齐了，正在算
 *   auto       后端 calcSource = AUTO → 结果回填两个框，标「自动算」
 *   manual     后端 calcSource = MANUAL（没配参数等）→ 不回填，显示黄色提示，两个框可手填
 *   overridden auto 之后运营改了数 → 标「手填」，明细还留着（参照用）
 *
 * v1.24：核算不再经过店铺，直接传站点；提交时的 calcSource 后端不信任（它自己比对两个率），这里的 submitSource 只给页面做提示用。
 */
import type { JscProfitCalcReqVO, JscProfitCalcVO } from '@/api/jsc/operation/selection'

export type ProfitCalcState = 'idle' | 'loading' | 'auto' | 'manual' | 'overridden'

export type ProfitCalcInput = {
  countryCode?: string | null
  platformCode?: string | null
  length?: number | null
  width?: number | null
  height?: number | null
  refPurchasePrice?: number | null
  estSalePrice?: number | null
}

const sameNumber = (a?: number | null, b?: number | null) => {
  if (a == null || b == null) return (a ?? null) === (b ?? null)
  return Math.abs(Number(a) - Number(b)) < 0.000001
}

export const useProfitCalc = (options: {
  calc: (req: JscProfitCalcReqVO) => Promise<JscProfitCalcVO>
  /** 自动算出结果后回填表单里的两个框 */
  onAuto: (grossMargin: number, roi: number) => void
}) => {
  const state = ref<ProfitCalcState>('idle')
  const result = ref<JscProfitCalcVO | null>(null)
  const manualReason = ref<string>('')
  /** 当前表单里两个框的值（由页面同步进来） */
  const currentMargin = ref<number | null>(null)
  const currentRoi = ref<number | null>(null)
  /** 最近一次自动算回填的两个值，用来判断运营有没有改 */
  const autoMargin = ref<number | null>(null)
  const autoRoi = ref<number | null>(null)
  let seq = 0

  const hasSite = (input: ProfitCalcInput) => !!input.countryCode && !!input.platformCode

  const canCalc = (input: ProfitCalcInput) =>
    hasSite(input) &&
    input.length != null &&
    input.length > 0 &&
    input.width != null &&
    input.width > 0 &&
    input.height != null &&
    input.height > 0 &&
    input.refPurchasePrice != null &&
    input.refPurchasePrice >= 0 &&
    input.estSalePrice != null &&
    input.estSalePrice > 0

  /** 条件齐了就算；返回 true 表示发了请求 */
  const run = async (input: ProfitCalcInput): Promise<boolean> => {
    if (!canCalc(input)) {
      state.value = 'idle'
      result.value = null
      manualReason.value = ''
      autoMargin.value = null
      autoRoi.value = null
      return false
    }
    const mySeq = ++seq
    state.value = 'loading'
    try {
      const res = await options.calc({
        countryCode: input.countryCode!,
        platformCode: input.platformCode!,
        length: input.length!,
        width: input.width!,
        height: input.height!,
        refPurchasePrice: input.refPurchasePrice!,
        estSalePrice: input.estSalePrice!
      })
      // 过期响应（用户又改了输入）丢弃
      if (mySeq !== seq) return true
      result.value = res
      if (res.calcSource === 'AUTO') {
        autoMargin.value = res.grossMargin ?? null
        autoRoi.value = res.roi ?? null
        options.onAuto(autoMargin.value!, autoRoi.value!)
        state.value = 'auto'
      } else {
        autoMargin.value = null
        autoRoi.value = null
        manualReason.value = res.manualReason || '该站点未配利润参数，请手填'
        state.value = 'manual'
      }
      return true
    } catch (e) {
      if (mySeq !== seq) return true
      // 接口报错（芋道拦截器已经弹过红通知）：按手填走，不卡人
      state.value = 'manual'
      manualReason.value = '自动核算失败，请手填'
      return true
    }
  }

  /** 页面在两个框 @change 时调：和自动算的值不一样 → 标手填 */
  const syncFields = (margin: number | null | undefined, roi: number | null | undefined) => {
    currentMargin.value = margin ?? null
    currentRoi.value = roi ?? null
    if (state.value === 'auto' || state.value === 'overridden') {
      const changed =
        !sameNumber(currentMargin.value, autoMargin.value) || !sameNumber(currentRoi.value, autoRoi.value)
      state.value = changed ? 'overridden' : 'auto'
    }
  }

  /** 页面提示用：当前是不是「没改自动算的数」。v1.24 起后端不信任这个值，来路由它比对两个率决定 */
  const submitSource = computed<'AUTO' | 'MANUAL'>(() => (state.value === 'auto' ? 'AUTO' : 'MANUAL'))

  const isAuto = computed(() => state.value === 'auto')
  const showManualTip = computed(() => (state.value === 'manual' || state.value === 'overridden') && !!manualReason.value)
  const showResult = computed(() => !!result.value && result.value.calcSource === 'AUTO')

  const reset = () => {
    seq++
    state.value = 'idle'
    result.value = null
    manualReason.value = ''
    currentMargin.value = null
    currentRoi.value = null
    autoMargin.value = null
    autoRoi.value = null
  }

  return {
    state,
    result,
    manualReason,
    run,
    syncFields,
    submitSource,
    isAuto,
    showManualTip,
    showResult,
    reset
  }
}
