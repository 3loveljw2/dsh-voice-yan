/**
 * 口令与风险词：
 * - 取消口令：用户明确说「停 / 取消 / 算了」才中止正在跑的回合
 * - 敏感词：命中后不自动提交，只把文字留在屏幕输入框等人工确认
 * - 关键信息：含数字/日期/剂量/金额/单号时先复述确认再执行
 */

const CANCEL_WORDS = ['停', '停下', '停止', '停一下', '取消', '取消任务', '算了', '不用了', '别说了', '不用继续']

/** 归一化：去掉所有标点空白，转小写 */
export function normalizePhrase(text: string): string {
  return text.replace(/[\s，。、,.!?！？~～…—\-:：;；"'“”‘’()（）]/g, '').toLowerCase()
}

/** 只有整句就是取消口令时才算（避免「取消明天的闹钟」被误判） */
export function isCancelPhrase(text: string): boolean {
  const n = normalizePhrase(text)
  if (n === '') return false
  return CANCEL_WORDS.some(word => n === word || n === `${word}吧` || n === `${word}了` || n === `${word}啊`)
}

export function cancelPhraseList(): string[] {
  return [...CANCEL_WORDS]
}

const AFFIRM_WORDS = ['对', '对的', '是', '是的', '确认', '没错', '可以', '好', '好的', '发', '发吧', '发送', '就这样', '嗯']

/** 屏幕有待确认项时，用户说的「对 / 确认 / 发吧」算同意 */
export function isAffirmPhrase(text: string): boolean {
  const n = normalizePhrase(text)
  if (n === '') return false
  return AFFIRM_WORDS.some(word => {
    const w = normalizePhrase(word)
    return n === w || n === `${w}吧` || n === `${w}啊` || n === `${w}呀`
  })
}

const SENSITIVE_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: '转账', pattern: /转账|转钱|汇款|打款/ },
  { label: '支付', pattern: /支付|付款|付钱|扣款|充值|下单|购买|买东西|退款/ },
  { label: '删除', pattern: /删除|删掉|清空|移除|销毁|移入回收站|格式化/ },
  { label: '发布', pattern: /发布|上线|推送|群发|公开发出去|开源/ },
  { label: '发送', pattern: /发邮件|发送邮件|发消息给|给.{0,8}发消息|提交|填报|报名/ },
  { label: '系统', pattern: /关机|重启|注销|改密码|重置|授权|解绑/ },
]

/** 返回命中的高风险类别标签 */
export function sensitiveHits(text: string): string[] {
  const hits = new Set<string>()
  for (const { label, pattern } of SENSITIVE_PATTERNS) {
    if (pattern.test(text)) hits.add(label)
  }
  return [...hits]
}

/** 找出需要复述确认的关键信息片段（日期/时刻/金额/剂量/长编号/百分比） */
export function findCriticalTokens(text: string): string[] {
  const rules: RegExp[] = [
    /\d{1,4}月\d{1,2}[日号]/g,
    /\d{1,2}月\d{1,2}号?/g,
    /\d{1,2}[点:：]\d{1,2}分?|\d{1,2}点(?:半|钟)?/g,
    /[¥￥]\s?\d+(?:\.\d+)?/g,
    /\d+(?:\.\d+)?\s?(?:元|块|毛|角)/g,
    /\d+(?:\.\d+)?\s?(?:mg|毫克|g|克|ml|毫升|片|粒|滴|支|袋|颗)/gi,
    /\d{6,}/g,
    /\d+(?:\.\d+)?\s?%/g,
    /\d+\s?(?:小时|分钟|天|周|个月|年)/g,
  ]
  const out = new Set<string>()
  for (const rule of rules) {
    for (const match of text.matchAll(rule)) out.add(match[0].trim())
  }
  return [...out]
}
