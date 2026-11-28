/**
 * 03 〇节「弹窗通用」：用户填了内容后点取消 / 关闭，弹一句“已填的内容不会保存，确定关闭？”
 * ——全系统只有这一处二次确认；没填内容直接关。
 *
 * 用法（表单弹窗）：
 *   const closeGuard = useDirtyClose(() => formData.value)
 *   // 表单重置 / 加载完之后：closeGuard.reset()
 *   // <Dialog :before-close="closeGuard.beforeClose">，【取消】按钮 @click="closeGuard.close(() => (dialogVisible = false))"
 */
export const useDirtyClose = (snapshot: () => unknown) => {
  const message = useMessage()
  const baseline = ref('')

  const serialize = () => JSON.stringify(snapshot())
  /** 记下“打开时的样子” */
  const reset = () => {
    baseline.value = serialize()
  }
  /** 填的内容和打开时不一样 = 填过 */
  const isDirty = computed(() => serialize() !== baseline.value)

  const confirmClose = async (): Promise<boolean> => {
    if (!isDirty.value) return true
    try {
      await message.confirm('已填的内容不会保存，确定关闭？')
      return true
    } catch {
      return false
    }
  }

  /** 给 Dialog 的 before-close（点右上角 ×、点遮罩关闭时走这里） */
  const beforeClose = (done: () => void) => {
    confirmClose().then((ok) => ok && done())
  }
  /** 给【取消】按钮 */
  const close = (action: () => void) => {
    confirmClose().then((ok) => ok && action())
  }

  return { reset, isDirty, confirmClose, beforeClose, close }
}
