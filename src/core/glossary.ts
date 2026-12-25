/**
 * 纠错词表：ASR 最容易听错的专名。
 * 只放通用词；个人化的词（药名、人名、单位、项目代号）请写进插件设置里的 glossary，
 * 不要把个人隐私写进仓库。
 */
export const BASE_GLOSSARY: string[] = [
  '阿砚',
  '阿墨',
  'DSH',
  'DeepSeek',
  'DeepSeek Harness',
  '水木渡川',
  '湛江',
  '赤坎',
  '麻章',
  '吴川',
]

export function mergeGlossary(extra: string[] | undefined): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const word of [...BASE_GLOSSARY, ...(extra ?? [])]) {
    const trimmed = word.trim()
    if (trimmed === '' || seen.has(trimmed)) continue
    seen.add(trimmed)
    out.push(trimmed)
  }
  return out
}
