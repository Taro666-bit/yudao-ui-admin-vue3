// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，ts:check 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any

import type { JscLoadItemVO } from '@/api/jsc/shipping/container'
import { formatCargoList, formatLoadingList, mergeCargoBySku } from './textFormat'

const cargoRow = (over: Partial<Parameters<typeof mergeCargoBySku>[0][number]> = {}) => ({
  id: 1,
  purchaseOrderNo: 'PO-1',
  supplierId: 1,
  supplierName: '宁波厂',
  projectId: 1,
  projectName: 'P',
  productId: 1,
  productSku: 'SKU-A',
  productName: '支架',
  waitLoadQty: 100,
  unitVolume: 0.1,
  unitGrossWeight: 2,
  volumeTotal: 10,
  weightTotal: 200,
  demandMonth: null,
  readyDate: null,
  ...over
})

describe('mergeCargoBySku', () => {
  it('一个 SKU 一行、不分供应商：同 SKU 的待装柜数 / 体积 / 重量相加', () => {
    const rows = [
      cargoRow(),
      cargoRow({ id: 2, supplierId: 2, supplierName: '贵州厂', waitLoadQty: 50, volumeTotal: 5, weightTotal: 100 }),
      cargoRow({ id: 3, productSku: 'SKU-B', productName: '外壳', waitLoadQty: 7, volumeTotal: 0.7, weightTotal: 14 })
    ]
    const merged = mergeCargoBySku(rows as any)
    expect(merged).toHaveLength(2)
    expect(merged[0]).toMatchObject({ sku: 'SKU-A', waitLoadQty: 150, volumeTotal: 15, weightTotal: 300 })
    expect(merged[1]).toMatchObject({ sku: 'SKU-B', waitLoadQty: 7 })
  })
  it('重量为 null（毛重空）时保持 null，不变成 0', () => {
    const merged = mergeCargoBySku([cargoRow({ weightTotal: null, unitGrossWeight: null })] as any)
    expect(merged[0].weightTotal).toBeNull()
  })
  it('同 SKU 合并：任一行体积是估算的 → 合并后也是估算的', () => {
    const merged = mergeCargoBySku([
      cargoRow({ id: 1 }),
      cargoRow({ id: 2, supplierId: 2, waitLoadQty: 50, volumeTotal: 5, weightTotal: 100, volumeEstimated: true })
    ] as any)
    expect(merged).toHaveLength(1)
    expect(merged[0].volumeEstimated).toBe(true)
    expect(merged[0].volumeTotal).toBe(15)
    expect((mergeCargoBySku([cargoRow()]) as any)[0].volumeEstimated).toBe(false)
  })
})

describe('formatCargoList', () => {
  it('估算的体积后面带 ≈，末尾加一行说明', () => {
    const text = formatCargoList(
      'X仓',
      [{ sku: 'SKU-A', name: '支架', waitLoadQty: 600, unitVolume: 0.5, unitGrossWeight: 3, volumeTotal: 300, weightTotal: 1800, volumeEstimated: true }],
      { volumeTotal: 300, weightTotal: 1800 }
    )
    expect(text).toContain('300≈')
    expect(text.split('\n').at(-1)).toBe('注：1 行体积带 ≈ 是按单件体积估的（商品没填外箱尺寸）')
  })
  it('标题 + 表 + 合计总体积 / 总重量', () => {
    const text = formatCargoList(
      '墨西哥城海外仓',
      [
        { sku: 'SKU-A', name: '支架', waitLoadQty: 600, unitVolume: 0.5, unitGrossWeight: 3, volumeTotal: 300, weightTotal: 1800 },
        { sku: 'SKU-B', name: '外壳', waitLoadQty: 1200, unitVolume: null, unitGrossWeight: null, volumeTotal: null, weightTotal: null }
      ],
      { volumeTotal: 300, weightTotal: 1800 }
    )
    const lines = text.split('\n')
    expect(lines[0]).toBe('【货物清单】墨西哥城海外仓')
    expect(lines[1]).toContain('SKU')
    expect(lines[2]).toContain('SKU-A')
    expect(lines[2]).toContain('支架')
    expect(lines[2]).toContain('600')
    expect(lines[3]).toContain('SKU-B')
    expect(lines[3]).toContain('-')
    expect(lines[4]).toBe('合计：体积 300 m³，重量 1,800 kg')
  })
  it('没有行 → 只有标题和一句说明', () => {
    expect(formatCargoList('X仓', [], { volumeTotal: 0, weightTotal: 0 })).toBe('【货物清单】X仓\n（没有等装柜的货）')
  })
  it('同一列在等宽下对齐（每行到“品名”列起点的显示宽度相同）', () => {
    const text = formatCargoList(
      'X仓',
      [
        { sku: 'SKU-A', name: '支架', waitLoadQty: 1, unitVolume: 1, unitGrossWeight: 1, volumeTotal: 1, weightTotal: 1 },
        { sku: 'SKU-LONG-10', name: 'A', waitLoadQty: 1, unitVolume: 1, unitGrossWeight: 1, volumeTotal: 1, weightTotal: 1 }
      ],
      { volumeTotal: 2, weightTotal: 2 }
    )
    const [, h, r1, r2] = text.split('\n')
    const width = (s: string) => [...s].reduce((n, ch) => n + (ch.charCodeAt(0) > 0xff ? 2 : 1), 0)
    // 每列按 2 个以上空格切开（行尾也会补 2 个空格，去掉）；同一列在每一行的显示宽度必须相同
    const cols = (s: string) => s.replace(/\s+$/, '').split(/\s{2,}/)
    const colWidth = (s: string, i: number) => width(cols(s)[i])
    expect(cols(h)).toHaveLength(7)
    expect(cols(r1)).toHaveLength(7)
    // 对齐 = 每一列的“起点偏移”（含前面各列补的空格）在表头和每行都一样
    const offsets = (s: string) => {
      const out: number[] = []
      let pos = 0
      for (let i = 0; i < 7; i++) {
        const start = s.slice(pos).search(/\S/)
        out.push(width(s.slice(0, pos + start)))
        pos += s.slice(pos).search(/\s{2,}|$/)
      }
      return out
    }
    expect(offsets(r1)).toEqual(offsets(h))
    expect(offsets(r2)).toEqual(offsets(h))
    // 第 1 列（SKU-A / SKU-LONG-10）更宽的那一行决定列宽，短的那行补空格
    expect(width('SKU-LONG-10')).toBeGreaterThan(width('SKU-A'))
    expect(colWidth(r2, 0)).toBe(width('SKU-LONG-10'))
    expect(colWidth(r1, 0)).toBe(width('SKU-A'))
  })
})

const item = (over: Partial<JscLoadItemVO>): JscLoadItemVO => ({
  id: 1,
  containerId: 1,
  poItemId: 1,
  purchaseOrderNo: 'PO-1',
  supplierId: 1,
  supplierName: '宁波厂',
  productId: 1,
  productSku: 'SKU-A',
  productName: '支架',
  supplierSort: 1,
  planQty: 600,
  actualQty: null,
  confirmed: false,
  qty: 1000,
  shippedQty: 600,
  loadedQty: 0,
  waitLoadQty: 600,
  bulkQty: 0,
  needInspection: false,
  ledgerQty: null,
  ...over
})

const container = { containerNo: 'TCLU1234567', dispatchTime: '2026-12-03 08:00:00' }

describe('formatLoadingList', () => {
  const items = [
    item({ id: 1, supplierId: 1, supplierName: '宁波XX厂', productSku: 'SKU-A', productName: '支架', planQty: 600, supplierSort: 1 }),
    item({ id: 2, supplierId: 2, supplierName: '贵司', productSku: 'SKU-C', productName: '外壳', planQty: 500, supplierSort: 2 }),
    item({ id: 3, supplierId: 3, supplierName: '贵州XX厂', productSku: 'SKU-E', productName: '螺丝包', planQty: 200, supplierSort: 3 })
  ]
  it('按 03 的示例排版：标题、贵司排第 N 位、序号表、贵司标注', () => {
    const text = formatLoadingList(container, items, 2)
    const lines = text.split('\n')
    // v1.30：第 1 行时间写到几点；没填派柜信息 → 不出第 2 行
    expect(lines[0]).toBe('【装柜清单】柜号：TCLU1234567 / 12月3日 08:00送柜')
    expect(lines[1]).toBe('本柜共 3 家依次装货，贵司排第 2 位（前面还有 1 家）')
    expect(lines[2]).toBe('')
    expect(lines[3]).toContain('序号')
    expect(lines[4]).toContain('1')
    expect(lines[4]).toContain('宁波XX厂')
    expect(lines[4]).toContain('SKU-A')
    expect(lines[4]).toContain('600')
    expect(lines[5]).toContain('2')
    expect(lines[5]).toContain('贵司')
    expect(lines[5]).toContain('SKU-C')
    expect(lines[5]).toContain('500')
    expect(lines[6]).toContain('贵州XX厂')
    expect(lines[6]).toContain('SKU-E')
    expect(text).not.toContain('单价')
    expect(text).not.toContain('价格')
  })
  it('只有 1 家时不写“排第 N 位”', () => {
    const text = formatLoadingList(container, [items[1]], 2)
    expect(text.split('\n')[1]).toBe('本柜共 1 家装货（贵司）')
  })
  it('该供应商不在这个柜里 → 空串', () => {
    expect(formatLoadingList(container, items, 99)).toBe('')
  })
  it('块顺序按装货顺序（supplierSort），不按 id', () => {
    const shuffled = [
      item({ id: 10, supplierId: 1, supplierName: 'A厂', planQty: 1, supplierSort: 2 }),
      item({ id: 11, supplierId: 2, supplierName: 'B厂', planQty: 2, supplierSort: 1 })
    ]
    const lines = formatLoadingList(container, shuffled, 1).split('\n')
    expect(lines[1]).toContain('贵司排第 2 位')
    expect(lines[4]).toContain('B厂')
    expect(lines[5]).toContain('贵司')
  })
  it('没填送柜时间 → 日期待定', () => {
    expect(formatLoadingList({ containerNo: 'X', dispatchTime: null }, items, 1).split('\n')[0]).toContain('日期待定')
  })

  // ---------- v1.30 送柜信息带全 ----------
  it('v1.30：填了派柜信息 → 第 2 行带送柜地点 / 司机电话 / 车牌，三项齐', () => {
    const text = formatLoadingList(
      { ...container, dispatchPlace: '宁波北仑XX路XX号', driverPhone: '138xxxxxxxx', driverPlate: '浙B·12345' },
      items,
      2
    )
    const lines = text.split('\n')
    expect(lines[0]).toBe('【装柜清单】柜号：TCLU1234567 / 12月3日 08:00送柜')
    expect(lines[1]).toBe('送柜地点：宁波北仑XX路XX号    司机电话：138xxxxxxxx    车牌：浙B·12345')
    expect(lines[2]).toBe('本柜共 3 家依次装货，贵司排第 2 位（前面还有 1 家）')
    expect(lines[3]).toBe('')
    expect(lines[4]).toContain('序号')
  })
  it('v1.30：只填了司机电话和车牌（没填地点）→ 第 2 行只写填了的，不写“送柜地点：”', () => {
    const lines = formatLoadingList({ ...container, driverPhone: '138xxxxxxxx', driverPlate: '粤B 2343' }, items, 2).split('\n')
    expect(lines[1]).toBe('司机电话：138xxxxxxxx    车牌：粤B 2343')
    expect(lines[1]).not.toContain('送柜地点')
  })
  it('v1.30：一项派柜信息都没填 → 不出第 2 行（不编造）', () => {
    const lines = formatLoadingList(container, items, 2).split('\n')
    expect(lines[1]).toBe('本柜共 3 家依次装货，贵司排第 2 位（前面还有 1 家）')
    expect(lines.some((l) => /送柜地点：|司机电话：|车牌：/.test(l))).toBe(false)
  })
  it('v1.30：送柜时间精确到分钟，月/日仍不带前导零', () => {
    const lines = formatLoadingList(
      { ...container, dispatchTime: '2026-12-09 22:17:09', dispatchPlace: '深圳王屋山理塘', driverPhone: '123', driverPlate: '粤B 2343' },
      [items[1]],
      2
    ).split('\n')
    expect(lines[0]).toBe('【装柜清单】柜号：TCLU1234567 / 12月9日 22:17送柜')
    expect(lines[1]).toBe('送柜地点：深圳王屋山理塘    司机电话：123    车牌：粤B 2343')
    expect(lines[2]).toBe('本柜共 1 家装货（贵司）')
  })
  it('v1.30：只有日期没有时分（历史数据 date 类型）→ 不写时间、照常出派柜信息', () => {
    const lines = formatLoadingList({ ...container, dispatchTime: '2026-12-03', driverPlate: '浙B·12345' }, [items[1]], 2).split('\n')
    expect(lines[0]).toBe('【装柜清单】柜号：TCLU1234567 / 12月3日送柜')
    expect(lines[1]).toBe('车牌：浙B·12345')
  })
  it('v1.30：空白串当作没填（不写“送柜地点：  ”这种空壳）', () => {
    const lines = formatLoadingList({ ...container, dispatchPlace: '', driverPhone: '  ', driverPlate: '粤B 2343' }, [items[1]], 2).split('\n')
    expect(lines[1]).toBe('车牌：粤B 2343')
  })
})
