/**
 * 清关资料排序（baseParam.moveItem）：上移下移后数组顺序正确、不越界、不改入参
 */
// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，vue-tsc 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any

import { moveItem } from '../baseParam'

const list = () => ['目的国发票（外币）', '装箱单', '原产地证', '提单']

describe('moveItem（清关资料上移 / 下移）', () => {
  it('上移：第 3 项（下标 2）移到第 2 位', () => {
    expect(moveItem(list(), 2, -1)).toEqual(['目的国发票（外币）', '原产地证', '装箱单', '提单'])
  })

  it('下移：第 1 项（下标 0）移到第 2 位', () => {
    expect(moveItem(list(), 0, 1)).toEqual(['装箱单', '目的国发票（外币）', '原产地证', '提单'])
  })

  it('第 1 项上移不动', () => {
    expect(moveItem(list(), 0, -1)).toEqual(list())
  })

  it('最后 1 项下移不动', () => {
    expect(moveItem(list(), 3, 1)).toEqual(list())
  })

  it('越界下标原样返回（内容相等）', () => {
    expect(moveItem(list(), -1, -1)).toEqual(list())
    expect(moveItem(list(), 99, 1)).toEqual(list())
  })

  it('不改入参（返回新数组）', () => {
    const src = list()
    moveItem(src, 0, 1)
    expect(src).toEqual(list())
  })
})
