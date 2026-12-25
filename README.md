# dsh-voice-yan · 阿砚语音

DeepSeek 原生 ASR / TTS 驱动的 DeepSeek Harness（DSH）语音插件。

目标不是「复刻 Codex dot 的全双工」——那底下是端到端的语音大模型；这里用 **确定性三段式管线 + 一套明确的轮次规则** 把要的效果做出来：

- **不打断**：你说完一段，等 1.2 秒看你还说不说（续说窗口）；续说并入同一轮
- **不抢话**：AI 在思考/播报时你说的话先攒草稿，播完 + 再等 1.8 秒才提交
- **不乱改**：ASR 原文先过一遍 `deepseek-flash` 误识体检（热词表 + 上下文），拿不准就问
- **不裸奔**：含数字/日期/剂量 → 先复述确认；命中高风险词（转账/删除/发布/发邮件…）→ 只留屏上等人工确认
- **能干活**：转出来的文字走 DSH 原生输入框进会话，工具/子代理/记忆/权限全在 Harness 里

## 它长什么样

```
麦克风 ──(本地 RMS VAD)──► 状态机 ──cut──► WAV 16k ──► Host /dsh-voice-yan/asr ──► DeepSeek /v1/tools/asr
                               │                                                    │
                               │◄── 误识体检（deepseek-flash）+ 复述/高风险判定 ◄───┘
                               │
                               ├──► Harness 会话（sessions.prompt, mode=queue）
                               │        └─ assistant text-delta ──按句切──► Host /dsh-voice-yan/tts ──► DeepSeek /v1/tools/tts
                               └──► 播放队列（AudioContext，可整队停掉）
```

## 安装

### 在 Fish Pocket（iPhone / iPad）上

三条路，任选其一：

```
# 1) 应用内：探索 → 插件 → 添加索引源，填
https://cdn.jsdelivr.net/gh/3loveljw2/dsh-voice-yan@main/index.json

# 2) 终端（Fish Pocket 工作台里）
dsh plugin --profile web add github:3loveljw2/dsh-voice-yan

# 3) git 地址
dsh plugin --profile web add https://github.com/3loveljw2/dsh-voice-yan.git
```

装完重启引擎。「话」按钮是官方 Web UI 的插槽组件——原生 SwiftUI 界面里看不到，需在设置里打开官方 Web UI；Host 路由（`/dsh-voice-yan/status` 等）不受界面影响，可直接用 `curl` 打本地端口验证。

### 在电脑（dsh web）

```bash
# 需要 Node >= 22 与已安装的 DeepSeek Harness（0.2.2+）
dsh plugin --profile web add ./dsh-voice-yan        # 或 git 仓库地址
# 在 DSH 凭据里配置 DEEPSEEK_API_KEY（插件从不把 Key 发给浏览器）
# 重启 dsh web → 刷新页面 → 输入框右侧出现「话」按钮
```

开发自检（沙箱内可跑）：

```bash
npm install
npm run check     # typecheck + 41 条单测 + 构建
```

## 目录

| 路径 | 说明 |
|---|---|
| `src/core/state.ts` | 轮次状态机（纯函数，41 条单测的主战场） |
| `src/core/correction.ts` | 误识体检提示词 / JSON 解析 / 数字保护 / 提交决策 |
| `src/core/commands.ts` | 取消口令、敏感词、关键数字提取 |
| `src/core/deepseek.ts` | DeepSeek ASR / TTS / chat 客户端（零依赖） |
| `src/core/wav.ts` | Float32 → 16 kHz 16-bit WAV 编码 |
| `src/host/service.ts` | Host 服务层（ASR/TTS/体检 + 降级） |
| `src/index.ts` | DSH Host 插件入口（路由 / settings / 凭据 / 语音输出契约） |
| `src/client/` | 浏览器端：采集、播放、会话桥、控制器、UI 三件 |
| `tests/` | 状态机 / 体检 / 命令 / WAV / DeepSeek 客户端 / 服务 / 会话桥 |
| `docs/DESIGN.md` | 设计文档：为什么这样设计、借鉴了谁、没做什么 |

## 借鉴谁

- `dsh-realtime-voice`：Host 插件结构（`inject`/`webServer`/`settings`/`credentials`/`systemPrompt.context`）、续说窗口与忙时草稿的思路、敏感词留草稿
- `dsh-voice-mode`：三种交互模式（持续聆听/按住说话/说完就关）、ASR 替换词表 + 大模型纠错、回声门控
- `dsh-voice-live`：双工打断的边界条件

核心（状态机、误识体检、数字保护、DeepSeek 原生 ASR/TTS 拼装）是本仓库自己写的。

## 已知边界

- DeepSeek ASR **非流式**：说完才出字（延迟约 1–2s），「边说边出字」需第三方流式 ASR（v0.2）
- DeepSeek TTS 目前走整段 HTTP；WebSocket 流式合成（`wss://api.deepseek.com/v1/tools/tts`）在 v0.2
- 播报中打断默认 **manual**（按住话筒）：外放时麦克风会录到自己的声音，没有回声消除就不要用 auto
- 语音不是身份认证：声纹/口令只能防误触，不能授权高风险操作

## License

[MITNC-1.0](LICENSE)（MIT + NO CLAUDE License）
