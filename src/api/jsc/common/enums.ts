/** jsc 业务枚举（04 2.6：代码逻辑依赖的状态、类型用枚举不走字典；页面只做文案映射） */

/** 境内 / 境外（我方抬头、服务商共用，04 表 5、表 9） */
export enum JscRegionTypeEnum {
  DOMESTIC = 'DOMESTIC', // 我方抬头：境内；服务商：国内
  OVERSEAS = 'OVERSEAS' // 我方抬头：境外；服务商：国外
}

/** 海外仓类型（04 表 4） */
export enum JscWarehouseTypeEnum {
  SELF = 'SELF', // 自营海外仓
  PLATFORM = 'PLATFORM' // 平台仓
}

/** 付款方式（收款账户子表用，04 表 8） */
export enum JscPayMethodEnum {
  PUBLIC = 'PUBLIC', // 对公
  PRIVATE = 'PRIVATE' // 对私
}

/** 收款抬头账号（供应商、服务商共用，04 表 8 jsc_payee_account；随档案一起保存，没有单独接口） */
export interface JscPayeeAccountVO {
  id?: number
  payMethod: string // JscPayMethodEnum
  payeeTitle: string // 收款抬头
  accountNo: string // 账号
  bankName?: string // 开户行
  isDefault?: boolean // 同一付款方式有多套时默认带这套
}
