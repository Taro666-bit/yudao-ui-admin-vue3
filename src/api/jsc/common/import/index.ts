/**
 * 导入（04 4.9）：整批全部通过才导入，不做部分导入。
 * 任意一条有问题 → 整批不导，后端返回错误清单。
 */
export interface JscImportErrorVO {
  row: number // 第几行
  column: string // 哪一列
  message: string // 什么问题
}

export interface JscImportResultVO {
  total: number // 文件里的数据行数
  errorCount: number // 有问题的行数；0 = 全部通过并已导入
  errors: JscImportErrorVO[]
}
