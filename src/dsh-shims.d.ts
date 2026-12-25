/**
 * DSH 宿主包的最小类型声明：本仓库不依赖它们的 npm 包（由 DSH 宿主在运行时提供，
 * 见 package.json peerDependencies），这里只为了让 tsc 能过。
 */
declare module '@deepseek-ai/schemastery' {
  interface Schema<T = unknown> {
    default(value: T): Schema<T>
  }
  const z: {
    object(shape: Record<string, unknown>): Schema<Record<string, unknown>>
    string(): Schema<string>
    number(): Schema<number>
    boolean(): Schema<boolean>
    array(item: Schema<unknown>): Schema<unknown[]>
  }
  export default z
}

declare module '@deepseek-ai/dsh-credentials' {
  export function credentialRef(name: string): unknown
}
