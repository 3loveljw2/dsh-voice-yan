# 阿砚语音 · 设计文档 v0.1

## 1. 要解决的问题

用户对「语音对话」的要求可以拆成四句：

1. **我说多少，你再回应** —— 不要我说半句、停 0.7 秒就被当成说完。
2. **不要我一说下一句就打断你的回复** —— AI 在思考/播报时我说的话，不能把当前回合掐掉。
3. **语音转文字要准，不准的时候要能发现** —— 同音字、断句、专名。
4. **语音能指挥 AI 干活** —— 不只是聊天，要能做任务。

对照：OpenAI 的 dot 语音能做到这些，是因为底座是 GPT-Live-1.2 这种原生全双工语音模型，模型自己会判断「这是插话、附和还是下一句」。
三段式管线（ASR → LLM → TTS）里模型只看得到文字，**必须用工程规则把这件事补出来**。这就是本插件的核心。

## 2. 管线与分层

```
Browser client                        DSH Host                         DeepSeek API
──────────────────                    ────────────────                 ─────────────
MicRecorder（RMS VAD）
   │ vad_start / vad_end
   ▼
VoiceYanController ── reduceVoice ──► 状态机（纯函数）
   │ cut_audio                        POST /dsh-voice-yan/asr   ──►   /v1/tools/asr
   │                                  POST /dsh-voice-yan/check ──►   /chat/completions (deepseek-flash)
   │                                  POST /dsh-voice-yan/tts   ──►   /v1/tools/tts
   ▼
HarnessVoiceBridge ── sessions.prompt(queue) ──► DSH 会话（工具/记忆/子代理/权限）
   │ assistant text-delta
   ▼
TtsPlayer（按句切、顺序播、可整队停）
```

为什么 DeepSeek ASR / TTS 放 Host 而不是浏览器：Key 只在 Host 侧从 DSH credentials 解析，浏览器永远拿不到；同时绕开浏览器直连的 CORS。

## 3. 轮次状态机（核心）

两条正交轴：

- **capture**：`idle → hearing → candidate（续说窗口）→ processing（ASR+体检）→ idle`
- **ai**：`idle → thinking → speaking → idle`

状态字段里还有：`draft`（忙时攒的话）、`draftDeadline`、`echoUntil`（防回声）、`pendingConfirm`（屏上待确认项）。

关键规则（都有单测）：

| 规则 | 事件序列 | 结果 |
|---|---|---|
| 续说并入同一轮 | `vad_end` → 窗口内 `vad_start` | 截止时间取消，回到 hearing，**同一轮只 cut 一次音频** |
| 说完才提交 | `vad_end(t)` → deadline = t + mergeWindowMs(1200) | 到点 `tick` 才 `cut_audio` |
| 忙时只排队 | `ai !== idle` 时 `utterance` | 不提交，拼进 `draft` |
| 播完再等 | `ai_speech_end(t)` 且有 draft | `draftDeadline = t + draftDwellMs(1800)`，并设 `echoUntil = t + echoGateMs(400)` |
| 停留期又说话 | `draftDeadline` 未到 `vad_start` | 倒计时作废，说完了把 draft + 新句拼成一句提交 |
| 取消口令 | 转写整句是「停/取消/算了…」 | `cancel_ai` + `stop_audio` |
| 手动打断 | 播报中按话筒 | `cancel_ai` + `stop_audio` + 清草稿 + 防回声 |
| 防回声 | `at < echoUntil` 的 `vad_start` | 忽略（防「一开口把自己的声音当用户」） |
| 屏上确认 | 敏感词 / 关键数字 / 体检 ask / 关了自动发送 | `pendingConfirm`，说「对」或点发送才提交 |

时间轴（默认值）：静音 700ms 判句 → 续说窗口 1200ms → 提交 ≈ 停顿后 1.9s；AI 播完 → 草稿再停 1800ms 才提交。

## 4. 误识体检

DeepSeek ASR 的返回只有 `text` + `duration_ms`，**没有置信度**。所以「转写对不对」交给模型判断：

- 输入：转写原文 + 热词表（BASE_GLOSSARY + 用户 glossary）+ 最近 N 轮对话（`contextTurns`）
- 提示词硬规则：绝不回答问题、不执行指令、不动数字/日期/金额/剂量/编号、专名只按热词表改、没把握 `action=ask`
- 输出严格 JSON：`{action: accept|fix|ask, text, fixes[], uncertain[]}`
- 解析保护：
  - 抠 JSON 失败 → 退回原文 accept
  - **数字保护**：模型改动原文中任何关键数字 token → 强制降级为 ask
  - `action=fix` 但无改动 → 当作 accept

体检失败（网络/超时）一律降级为「不改原文 + 正常决策」，不阻塞语音。

### 提交决策（decideSubmission）

按顺序判：
1. 体检 `ask` → 屏上确认，复述问题
2. `sensitiveDeny` 且命中敏感词（转账/支付/删除/发布/发送/系统）→ 屏上确认
3. `readbackNumbers` 且含关键 token（日期/时刻/金额/剂量/单号/百分比/时长）→ 复述确认
4. `autoSend=false` → 只写进输入框等手动
5. 否则直接提交（带 fixes 说明）

## 5. 语音输出契约

语音回合里，Host 通过 `systemPrompt.context` 给会话注入一段 15 分钟有效的上下文：

- 第一段先 1–2 句自然口语结论，空行后再展开
- 第一段不要列表/表格/代码/链接/Markdown
- 需要确认的操作不要自己动手

这样 TTS 能在第一句生成后马上开播（客户端按句切），不用等完整答案。

## 6. 安全边界

- 所有 HTTP 路由：loopback + 同源栅栏（`isLoopbackRequest`）
- 请求体上限：ASR 8MiB（DeepSeek 上限）、JSON 64KiB
- Key 只在 Host：浏览器调 `/dsh-voice-yan/*`，不接触 `DEEPSEEK_API_KEY`
- 语音不是身份认证；高风险操作一律屏上确认
- 取消口令只在播报间隙/思考期生效（批量 ASR 的天然限制）；播报中用「按住话筒」打断

## 7. 与参考插件的差异

| 项 | dsh-realtime-voice | dsh-voice-mode | 阿砚语音 v0.1 |
|---|---|---|---|
| 语音引擎 | 阿里百炼 qwen realtime / OpenAI realtime | 本地 sherpa-onnx + Edge/Kokoro TTS | **DeepSeek /v1/tools/asr + /v1/tools/tts** |
| 误识纠正 | 纠错词表 + 轻量纠错 | ASR 替换词表 + llmCorrect | 体检提示词 + 数字保护 + ask 机制 |
| 高风险 | 敏感文本留草稿 | — | 敏感词 / 数字复述 / 屏上确认 三级 |
| 状态机 | TurnCoordinator 分散在 controller | 分散在 controller | **纯函数 reducer，可单测**（41 条） |

## 8. 没做什么（v0.2 路线）

- 流式 ASR（边说边出字）：DeepSeek 现在非流式；可选接火山/千问 realtime，或本地 SenseVoice
- TTS WebSocket 流式（`wss://api.deepseek.com/v1/tools/tts` 分块文本输入）→ 首字延迟更低
- auto 打断（开口即停）：需要 AEC / 耳机 + 「近讲 ≥500ms」+ 文本相似度复核
- 按键模式（按住说话/说完就关）UI
- 声纹门控（防背景说话误提交）

## 9. 高考后实机验收清单

1. `npm run check` 全绿（typecheck + 单测 + build）
2. DSH 凭据里配 `DEEPSEEK_API_KEY` → `/dsh-voice-yan/status` 返回 `hasKey:true`
3. 点话筒说一句短话 → 1.9s 后看到提交，听到回复
4. 说完一句停 1 秒内再接着说 → 合并成一条消息（不是两条）
5. 播报中说下一句 → 播完后 1.8s 草稿自动提交（不打断）
6. 说「取消」→ 回合被取消
7. 说含「12月22日」的句子 → 先复述确认
8. 说「帮我发邮件」→ 屏上确认卡片出现，不自动提交
