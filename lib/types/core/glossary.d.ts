/**
 * 纠错词表：ASR 最容易听错的专名。
 * 只放通用词；个人化的词（药名、人名、单位、项目代号）请写进插件设置里的 glossary，
 * 不要把个人隐私写进仓库。
 */
export declare const BASE_GLOSSARY: string[];
export declare function mergeGlossary(extra: string[] | undefined): string[];
