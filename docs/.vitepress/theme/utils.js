export function formatDate(value) {
  return value ? String(value).replaceAll('-', '.') : ''
}

export function padNumber(value) {
  return String(value).padStart(2, '0')
}

export function splitIntoGroups(items, key) {
  const groups = []
  for (const item of items) {
    const name = item[key]
    let group = groups.find((entry) => entry.name === name)
    if (!group) {
      group = { name, items: [] }
      groups.push(group)
    }
    group.items.push(item)
  }
  return groups
}

/**
 * 把文字写入剪贴板。优先用 Clipboard API；
 * 在部分微信内置浏览器或非安全上下文里，会退回 execCommand。
 */
export async function copyToClipboard(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // 继续走下面的降级方案。
    }
  }

  if (typeof document === 'undefined') return false
  const helper = document.createElement('textarea')
  helper.value = text
  helper.setAttribute('readonly', '')
  helper.setAttribute('aria-hidden', 'true')
  helper.style.position = 'fixed'
  helper.style.top = '0'
  helper.style.left = '-9999px'
  helper.style.opacity = '0'
  document.body.appendChild(helper)
  helper.focus()
  helper.select()
  helper.setSelectionRange(0, helper.value.length)
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.body.removeChild(helper)
  return ok
}
