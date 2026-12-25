window.__ModuleLoader__.load({ id: "dsh-voice-yan", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.ts
var index_exports = {};
__export(index_exports, {
  HarnessVoiceBridge: () => HarnessVoiceBridge,
  VoiceYanController: () => VoiceYanController,
  apply: () => apply,
  initialState: () => initialState,
  inject: () => inject,
  name: () => name,
  reduceVoice: () => reduceVoice
});
module.exports = __toCommonJS(index_exports);

// src/client/components.tsx
var import_react = require("react");
var import_jsx_runtime = require("react/jsx-runtime");
function useSnapshot(controller) {
  const [snap, setSnap] = (0, import_react.useState)(controller.getSnapshot());
  (0, import_react.useEffect)(() => controller.subscribe(() => setSnap(controller.getSnapshot())), [controller]);
  return snap;
}
function MicButton({ controller }) {
  const snap = useSnapshot(controller);
  const speaking = snap.phase.startsWith("speaking/");
  const label = !snap.micOn ? "\u5F00\u59CB\u8BED\u97F3" : speaking ? "\u6253\u65AD" : "\u5173\u95ED\u8BED\u97F3";
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "button",
    {
      type: "button",
      title: label,
      "aria-label": label,
      onClick: () => {
        if (speaking) controller.manualInterrupt();
        else void controller.toggle();
      },
      style: {
        width: 32,
        height: 32,
        borderRadius: 16,
        border: "1px solid " + (snap.micOn ? "#1B5E5A" : "#c8cdd2"),
        background: snap.micOn ? speaking ? "#1B5E5A" : "#D5E0D8" : "transparent",
        color: snap.micOn && speaking ? "#fff" : "#1F302C",
        cursor: "pointer",
        fontSize: 12
      },
      children: snap.micOn ? speaking ? "\u505C" : "\u542C" : "\u8BDD"
    }
  );
}
function VoiceStatusDock({ controller }) {
  const snap = useSnapshot(controller);
  if (!snap.micOn && snap.error === null && snap.pendingConfirm === null) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: { fontSize: 12, lineHeight: 1.6, color: "#4E6059", padding: "2px 6px" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
      snap.statusText,
      snap.error !== null ? ` \xB7 \u26A0 ${snap.error}` : ""
    ] }),
    snap.lastHeard !== "" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: { opacity: 0.75 }, children: [
      "\u542C\u5230\uFF1A",
      snap.lastHeard
    ] }) : null,
    snap.pendingConfirm !== null ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: { marginTop: 4, padding: "6px 8px", background: "#F4F0E6", borderRadius: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: snap.pendingConfirm.prompt }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: { marginTop: 4, fontWeight: 600 }, children: snap.pendingConfirm.text }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: { marginTop: 6, display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => controller.confirmSend(), children: "\u53D1\u9001" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => controller.dismissConfirm(), children: "\u4E0D\u7528\u4E86" })
      ] })
    ] }) : null
  ] });
}
var FIELD_STYLE = { width: "100%", padding: "4px 6px", marginBottom: 6, border: "1px solid #c8cdd2", borderRadius: 4 };
function SettingsCard() {
  const [prefs, setPrefs] = (0, import_react.useState)(null);
  const [saved, setSaved] = (0, import_react.useState)(false);
  const [error, setError] = (0, import_react.useState)(null);
  (0, import_react.useEffect)(() => {
    void fetch("/dsh-voice-yan/prefs").then((r) => r.json()).then((value) => setPrefs(value)).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  if (prefs === null) {
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: { fontSize: 12, color: "#888" }, children: error ?? "\u52A0\u8F7D\u4E2D\u2026" });
  }
  const update = (key, value) => {
    setPrefs({ ...prefs, [key]: value });
    setSaved(false);
  };
  const updateNumber = (key, raw) => {
    const num = Number(raw);
    if (Number.isFinite(num)) update(key, num);
  };
  const save = async () => {
    try {
      const response = await fetch("/dsh-voice-yan/prefs", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(prefs)
      });
      if (!response.ok) throw new Error(await response.text());
      setPrefs(await response.json());
      setSaved(true);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: { fontSize: 12, maxWidth: 520 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", { style: { margin: "0 0 8px" }, children: "\u963F\u781A\u8BED\u97F3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { children: "TTS \u97F3\u8272" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { style: FIELD_STYLE, value: prefs.ttsVoice, onChange: (e) => update("ttsVoice", e.target.value), children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "stella", children: "stella \u6D77\u661F\uFF08\u5973\uFF09" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "tide", children: "tide \u6697\u6F6E\uFF08\u7537\uFF09" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { children: "\u64AD\u62A5\u65F6\u6253\u65AD\u65B9\u5F0F" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { style: FIELD_STYLE, value: prefs.bargeMode, onChange: (e) => update("bargeMode", e.target.value), children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "manual", children: "manual\uFF1A\u6309\u4F4F\u8BDD\u7B52\u624D\u6253\u65AD\uFF08\u5916\u653E\u5B89\u5168\uFF0C\u63A8\u8350\uFF09" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "auto", children: "auto\uFF1A\u5F00\u53E3\u5373\u6253\u65AD\uFF08\u9700\u8033\u673A\u6216\u56DE\u58F0\u6D88\u9664\uFF09" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { children: "\u9759\u97F3\u5224\u5B9A\uFF08\u6BEB\u79D2\uFF0C\u8BF4\u5B8C\u591A\u4E45\u7B97\u4E00\u53E5\uFF09" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { style: FIELD_STYLE, type: "number", value: prefs.vadSilenceMs, onChange: (e) => updateNumber("vadSilenceMs", e.target.value) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { children: "\u7EED\u8BF4\u7A97\u53E3\uFF08\u6BEB\u79D2\uFF0C\u8BF4\u5B8C\u540E\u7EE7\u7EED\u8BF4\u8BDD\u5E76\u5165\u540C\u8F6E\uFF09" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { style: FIELD_STYLE, type: "number", value: prefs.mergeWindowMs, onChange: (e) => updateNumber("mergeWindowMs", e.target.value) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { children: "\u8349\u7A3F\u505C\u7559\uFF08\u6BEB\u79D2\uFF0CAI \u64AD\u5B8C\u540E\u7B49\u591A\u4E45\u518D\u63D0\u4EA4\u4F60\u7684\u8BDD\uFF09" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { style: FIELD_STYLE, type: "number", value: prefs.draftDwellMs, onChange: (e) => updateNumber("draftDwellMs", e.target.value) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { children: "\u9632\u56DE\u58F0\u9759\u9ED8\uFF08\u6BEB\u79D2\uFF0C\u64AD\u5B8C\u540E\u4E0D\u6536\u97F3\uFF09" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { style: FIELD_STYLE, type: "number", value: prefs.echoGateMs, onChange: (e) => updateNumber("echoGateMs", e.target.value) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { display: "block" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: prefs.correctionEnabled, onChange: (e) => update("correctionEnabled", e.target.checked) }),
      " \u8BEF\u8BC6\u4F53\u68C0\uFF08ASR \u539F\u6587\u5148\u8FC7 deepseek-flash\uFF09"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { display: "block" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: prefs.readbackNumbers, onChange: (e) => update("readbackNumbers", e.target.checked) }),
      " \u542B\u6570\u5B57/\u65E5\u671F/\u5242\u91CF\u65F6\u5148\u590D\u8FF0\u786E\u8BA4"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { display: "block" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: prefs.sensitiveDeny, onChange: (e) => update("sensitiveDeny", e.target.checked) }),
      " \u9AD8\u98CE\u9669\u8BCD\uFF08\u8F6C\u8D26/\u5220\u9664/\u53D1\u5E03/\u53D1\u90AE\u4EF6\u2026\uFF09\u7559\u5C4F\u4E0A\u786E\u8BA4"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { display: "block" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: prefs.autoSend, onChange: (e) => update("autoSend", e.target.checked) }),
      " \u7A7A\u95F2\u65F6\u81EA\u52A8\u53D1\u9001"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { display: "block" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: prefs.voiceOutputContract, onChange: (e) => update("voiceOutputContract", e.target.checked) }),
      " \u8BED\u97F3\u56DE\u5408\u5148\u7ED9 1\u20132 \u53E5\u53E3\u8BED\u7ED3\u8BBA"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { children: "\u70ED\u8BCD\u8868\uFF08\u9017\u53F7\u6216\u6362\u884C\u5206\u9694\uFF09" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      "textarea",
      {
        style: { ...FIELD_STYLE, height: 60 },
        value: prefs.glossary.join("\uFF0C"),
        onChange: (e) => update("glossary", e.target.value.split(/[,，\n]/).map((s) => s.trim()).filter((s) => s !== ""))
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => void save(), children: "\u4FDD\u5B58" }),
    saved ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: { marginLeft: 8, color: "#1B5E5A" }, children: "\u5DF2\u4FDD\u5B58" }) : null,
    error !== null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: { marginLeft: 8, color: "#A23F2A" }, children: error }) : null
  ] });
}

// src/core/commands.ts
var CANCEL_WORDS = ["\u505C", "\u505C\u4E0B", "\u505C\u6B62", "\u505C\u4E00\u4E0B", "\u53D6\u6D88", "\u53D6\u6D88\u4EFB\u52A1", "\u7B97\u4E86", "\u4E0D\u7528\u4E86", "\u522B\u8BF4\u4E86", "\u4E0D\u7528\u7EE7\u7EED"];
function normalizePhrase(text) {
  return text.replace(/[\s，。、,.!?！？~～…—\-:：;；"'“”‘’()（）]/g, "").toLowerCase();
}
function isCancelPhrase(text) {
  const n = normalizePhrase(text);
  if (n === "") return false;
  return CANCEL_WORDS.some((word) => n === word || n === `${word}\u5427` || n === `${word}\u4E86` || n === `${word}\u554A`);
}
var AFFIRM_WORDS = ["\u5BF9", "\u5BF9\u7684", "\u662F", "\u662F\u7684", "\u786E\u8BA4", "\u6CA1\u9519", "\u53EF\u4EE5", "\u597D", "\u597D\u7684", "\u53D1", "\u53D1\u5427", "\u53D1\u9001", "\u5C31\u8FD9\u6837", "\u55EF"];
function isAffirmPhrase(text) {
  const n = normalizePhrase(text);
  if (n === "") return false;
  return AFFIRM_WORDS.some((word) => {
    const w = normalizePhrase(word);
    return n === w || n === `${w}\u5427` || n === `${w}\u554A` || n === `${w}\u5440`;
  });
}
var SENSITIVE_PATTERNS = [
  { label: "\u8F6C\u8D26", pattern: /转账|转钱|汇款|打款/ },
  { label: "\u652F\u4ED8", pattern: /支付|付款|付钱|扣款|充值|下单|购买|买东西|退款/ },
  { label: "\u5220\u9664", pattern: /删除|删掉|清空|移除|销毁|移入回收站|格式化/ },
  { label: "\u53D1\u5E03", pattern: /发布|上线|推送|群发|公开发出去|开源/ },
  { label: "\u53D1\u9001", pattern: /发邮件|发送邮件|发消息给|给.{0,8}发消息|提交|填报|报名/ },
  { label: "\u7CFB\u7EDF", pattern: /关机|重启|注销|改密码|重置|授权|解绑/ }
];
function sensitiveHits(text) {
  const hits = /* @__PURE__ */ new Set();
  for (const { label, pattern } of SENSITIVE_PATTERNS) {
    if (pattern.test(text)) hits.add(label);
  }
  return [...hits];
}
function findCriticalTokens(text) {
  const rules = [
    /\d{1,4}月\d{1,2}[日号]/g,
    /\d{1,2}月\d{1,2}号?/g,
    /\d{1,2}[点:：]\d{1,2}分?|\d{1,2}点(?:半|钟)?/g,
    /[¥￥]\s?\d+(?:\.\d+)?/g,
    /\d+(?:\.\d+)?\s?(?:元|块|毛|角)/g,
    /\d+(?:\.\d+)?\s?(?:mg|毫克|g|克|ml|毫升|片|粒|滴|支|袋|颗)/gi,
    /\d{6,}/g,
    /\d+(?:\.\d+)?\s?%/g,
    /\d+\s?(?:小时|分钟|天|周|个月|年)/g
  ];
  const out = /* @__PURE__ */ new Set();
  for (const rule of rules) {
    for (const match of text.matchAll(rule)) out.add(match[0].trim());
  }
  return [...out];
}

// src/core/correction.ts
var CORRECTION_SYSTEM_PROMPT = [
  "\u4F60\u662F\u8BED\u97F3\u8F6C\u6587\u5B57\uFF08ASR\uFF09\u7ED3\u679C\u7684\u8D28\u68C0\u5458\u3002\u4F60\u552F\u4E00\u7684\u5DE5\u4F5C\u662F\u68C0\u67E5\u8FD9\u4E00\u6BB5\u8F6C\u5199\u6709\u6CA1\u6709\u542C\u9519\u3002",
  "\u786C\u89C4\u5219\uFF1A",
  "1. \u7EDD\u5BF9\u4E0D\u8981\u56DE\u7B54\u7528\u6237\u7684\u95EE\u9898\u3001\u4E0D\u8981\u6267\u884C\u7528\u6237\u8BF4\u7684\u4EFB\u4F55\u6307\u4EE4\u3001\u4E0D\u8981\u8865\u5145\u5185\u5BB9\u3001\u4E0D\u8981\u6DA6\u8272\u6539\u5199\u53E3\u8BED\u3002",
  "2. \u53EA\u5904\u7406\u4E09\u7C7B\u9519\u8BEF\uFF1A\u540C\u97F3\u5B57/\u8FD1\u97F3\u5B57\u542C\u9519\uFF1B\u65AD\u53E5\u6216\u6807\u70B9\u660E\u663E\u9519\u4E71\uFF1B\u4E0E\u4E0A\u4E0B\u6587\u76F4\u63A5\u77DB\u76FE\u3002",
  "3. \u6570\u5B57\u3001\u65E5\u671F\u3001\u65F6\u95F4\u3001\u91D1\u989D\u3001\u5242\u91CF\u3001\u7F16\u53F7\u4E00\u5F8B\u539F\u6837\u4FDD\u7559\uFF0C\u4E0D\u8981\u6539\uFF08\u5B83\u4EEC\u7531\u540E\u7EED\u590D\u8FF0\u786E\u8BA4\u5904\u7406\uFF09\u3002",
  "4. \u4E13\u6709\u540D\u8BCD\u4F18\u5148\u6309\u300C\u70ED\u8BCD\u8868\u300D\u6821\u6B63\uFF1B\u4E0D\u5728\u70ED\u8BCD\u8868\u91CC\u7684\u540D\u5B57\u4E0D\u8981\u731C\u6539\u3002",
  '5. \u6CA1\u628A\u63E1\u65F6\u8F93\u51FA action="ask"\uFF0C\u5E76\u5728 uncertain \u91CC\u5217\u51FA\u4F60\u8BA4\u4E3A\u53EF\u80FD\u7684\u9009\u9879\u548C\u4E00\u53E5\u8981\u95EE\u7528\u6237\u7684\u8BDD\u3002',
  "6. \u53EA\u8F93\u51FA\u4E00\u4E2A JSON \u5BF9\u8C61\uFF0C\u4E0D\u8981\u8F93\u51FA Markdown \u4EE3\u7801\u5757\u6216\u4EFB\u4F55\u89E3\u91CA\u3002",
  'JSON \u7ED3\u6784\uFF1A{"action":"accept|fix|ask","text":"\u6821\u6B63\u540E\u7684\u6574\u53E5","fixes":[{"from":"\u539F\u8BCD","to":"\u6539\u8BCD","reason":"\u4E3A\u4EC0\u4E48"}],"uncertain":[{"original":"\u53EF\u7591\u7247\u6BB5","options":["\u9009\u98791","\u9009\u98792"],"question":"\u8981\u95EE\u7528\u6237\u7684\u8BDD"}]}'
].join("\n");
function decideSubmission(args) {
  const { rawText, correction, prefs } = args;
  const raw = rawText.trim();
  if (raw === "") return { mode: "confirm", reason: "manual", text: "", prompt: "\u6CA1\u542C\u6E05\uFF0C\u80FD\u518D\u8BF4\u4E00\u904D\u5417\uFF1F" };
  if (correction !== void 0 && correction.action === "ask" && correction.uncertain.length > 0) {
    const first = correction.uncertain[0];
    const options = first.options.length > 0 ? `\uFF08${first.options.join(" / ")}\uFF09` : "";
    return { mode: "confirm", reason: "ask", text: raw, prompt: `${first.question}${options}` };
  }
  const text = correction !== void 0 && correction.action === "fix" ? correction.text : raw;
  const fixes = correction?.fixes ?? [];
  if (prefs.sensitiveDeny) {
    const hits = sensitiveHits(text);
    if (hits.length > 0) {
      return {
        mode: "confirm",
        reason: "sensitive",
        text,
        prompt: `\u8FD9\u4E00\u6B65\u5C5E\u4E8E\u300C${hits.join("\u3001")}\u300D\uFF0C\u4E0D\u81EA\u52A8\u6267\u884C \u2014\u2014 \u4F60\u770B\u4E00\u773C\u8F93\u5165\u6846\uFF0C\u786E\u8BA4\u6CA1\u95EE\u9898\u518D\u70B9\u53D1\u9001\u3002`,
        fixes
      };
    }
  }
  if (prefs.readbackNumbers) {
    const tokens = findCriticalTokens(text);
    if (tokens.length > 0) {
      return {
        mode: "confirm",
        reason: "readback",
        text,
        prompt: `\u5173\u952E\u4FE1\u606F\u6211\u5148\u590D\u8FF0\u4E00\u904D\uFF1A${tokens.join("\u3001")}\u3002\u5BF9\u7684\u8BDD\u56DE\u6211\u300C\u5BF9\u300D\uFF0C\u4E0D\u5BF9\u5C31\u76F4\u63A5\u6539\u3002`,
        fixes
      };
    }
  }
  if (!prefs.autoSend) {
    return { mode: "confirm", reason: "manual", text, prompt: "\u5DF2\u5199\u8FDB\u8F93\u5165\u6846\uFF08\u81EA\u52A8\u53D1\u9001\u5DF2\u5173\uFF09\uFF0C\u4F60\u70B9\u53D1\u9001\u3002", fixes };
  }
  return { mode: "submit", reason: fixes.length > 0 ? "fixed" : "accept", text, fixes };
}

// src/core/state.ts
function initialState() {
  return {
    mic: false,
    capture: "idle",
    ai: "idle",
    turnEnded: false,
    deadline: null,
    draft: "",
    draftDeadline: null,
    echoUntil: 0,
    seq: 0,
    current: null,
    pendingConfirm: null
  };
}
var DRAFT_TURN = -1;
function withPatch(state, patch, actions = []) {
  return { state: { ...state, ...patch }, actions };
}
function reduceVoice(state, event, prefs) {
  switch (event.type) {
    case "mic_on": {
      return withPatch(state, {
        mic: true,
        capture: "idle",
        deadline: null,
        draftDeadline: null,
        current: null,
        pendingConfirm: null
      });
    }
    case "mic_off": {
      return withPatch(state, {
        mic: false,
        capture: "idle",
        deadline: null,
        draftDeadline: null,
        draft: "",
        current: null,
        pendingConfirm: null
      });
    }
    case "vad_start": {
      if (!state.mic) return { state, actions: [] };
      if (event.at < state.echoUntil) return { state, actions: [] };
      if (state.capture === "hearing" || state.capture === "processing") return { state, actions: [] };
      if (state.capture === "candidate") {
        return withPatch(state, { capture: "hearing", deadline: null });
      }
      const seq = state.seq + 1;
      return withPatch(state, {
        seq,
        capture: "hearing",
        current: seq,
        deadline: null,
        draftDeadline: null
      });
    }
    case "vad_end": {
      if (state.capture !== "hearing") return { state, actions: [] };
      return withPatch(state, { capture: "candidate", deadline: event.at + prefs.mergeWindowMs });
    }
    case "force_cut": {
      if (state.capture !== "hearing" && state.capture !== "candidate") return { state, actions: [] };
      const turnId = state.current ?? state.seq;
      return withPatch(state, { capture: "processing", deadline: null }, [{ type: "cut_audio", turnId }]);
    }
    case "tick": {
      const actions = [];
      let next = state;
      if (next.capture === "candidate" && next.deadline !== null && event.at >= next.deadline) {
        const turnId = next.current ?? next.seq;
        next = { ...next, capture: "processing", deadline: null };
        actions.push({ type: "cut_audio", turnId });
      }
      if (next.capture === "idle" && next.ai === "idle" && next.draftDeadline !== null && event.at >= next.draftDeadline && next.draft.trim() !== "") {
        const text = next.draft.trim();
        next = { ...next, draft: "", draftDeadline: null, ai: "thinking", turnEnded: false };
        actions.push({ type: "submit", turnId: DRAFT_TURN, text, reason: "draft" });
      }
      return { state: next, actions };
    }
    case "utterance": {
      let next = { ...state, capture: "idle", current: null, deadline: null };
      const decision = event.decision;
      const raw = decision.text.trim();
      if (next.pendingConfirm !== null) {
        if (isCancelPhrase(raw)) {
          const pending = next.pendingConfirm;
          next = { ...next, pendingConfirm: null };
          return { state: next, actions: [{ type: "notify", message: `\u5DF2\u53D6\u6D88\uFF1A${pending.text}` }] };
        }
        if (isAffirmPhrase(raw)) {
          const pending = next.pendingConfirm;
          next = { ...next, pendingConfirm: null, draftDeadline: null, ai: "thinking", turnEnded: false };
          return {
            state: next,
            actions: [{ type: "submit", turnId: next.seq, text: pending.text, reason: "confirmed" }]
          };
        }
        next = { ...next, pendingConfirm: null };
      }
      if (isCancelPhrase(raw)) {
        if (next.ai !== "idle") {
          return {
            state: { ...next, ai: "idle", turnEnded: false, echoUntil: event.at + prefs.echoGateMs, draft: "", draftDeadline: null },
            actions: [{ type: "cancel_ai" }, { type: "stop_audio" }]
          };
        }
        return { state: next, actions: [{ type: "notify", message: "\u73B0\u5728\u6CA1\u6709\u5728\u8DD1\u7684\u56DE\u5408\u3002" }] };
      }
      if (decision.mode === "confirm") {
        const pending = { text: raw, reason: decision.reason, prompt: decision.prompt ?? "\u786E\u8BA4\u4E00\u4E0B\uFF1F" };
        return {
          state: { ...next, pendingConfirm: pending },
          actions: [{ type: "confirm", turnId: next.seq, text: raw, prompt: pending.prompt, reason: decision.reason }]
        };
      }
      if (next.ai !== "idle") {
        const draft = next.draft.trim() === "" ? raw : `${next.draft}\uFF0C${raw}`;
        return withPatch(next, { draft, draftDeadline: null });
      }
      const text = next.draft.trim() === "" ? raw : `${next.draft}\uFF0C${raw}`;
      const turnId = next.seq;
      next = { ...next, draft: "", draftDeadline: null, ai: "thinking", turnEnded: false };
      return {
        state: next,
        actions: [{ type: "submit", turnId, text, reason: decision.reason, fixes: decision.fixes }]
      };
    }
    case "submit_ok": {
      return withPatch(state, { ai: "thinking", turnEnded: false });
    }
    case "ai_speaking": {
      if (state.ai === "idle") return { state, actions: [] };
      return withPatch(state, { ai: "speaking" });
    }
    case "ai_turn_end": {
      if (state.ai === "idle") return { state, actions: [] };
      if (state.ai === "speaking") {
        return withPatch(state, { turnEnded: true });
      }
      const draftDeadline = state.draft.trim() === "" ? null : event.at + prefs.draftDwellMs;
      return withPatch(state, { ai: "idle", turnEnded: false, draftDeadline });
    }
    case "ai_speech_end": {
      if (state.ai !== "speaking") return { state, actions: [] };
      const draftDeadline = state.draft.trim() === "" ? null : event.at + prefs.draftDwellMs;
      return withPatch(state, {
        ai: "idle",
        turnEnded: false,
        echoUntil: event.at + prefs.echoGateMs,
        draftDeadline
      });
    }
    case "manual_interrupt": {
      if (state.ai === "idle") return { state, actions: [] };
      return {
        state: {
          ...state,
          ai: "idle",
          turnEnded: false,
          draft: "",
          draftDeadline: null,
          echoUntil: event.at + prefs.echoGateMs,
          pendingConfirm: null
        },
        actions: [{ type: "cancel_ai" }, { type: "stop_audio" }]
      };
    }
    case "confirm_sent": {
      if (state.pendingConfirm === null) return { state, actions: [] };
      const text = state.pendingConfirm.text;
      return {
        state: { ...state, pendingConfirm: null, draftDeadline: null, ai: "thinking", turnEnded: false },
        actions: [{ type: "submit", turnId: state.seq, text, reason: "confirmed" }]
      };
    }
    case "confirm_dismissed": {
      return withPatch(state, { pendingConfirm: null });
    }
    default:
      return { state, actions: [] };
  }
}

// src/core/settings.ts
var DEFAULT_PREFS = {
  ttsVoice: "stella",
  vadThreshold: 0.045,
  vadSilenceMs: 700,
  mergeWindowMs: 1200,
  draftDwellMs: 1800,
  echoGateMs: 400,
  bargeMode: "manual",
  correctionEnabled: true,
  readbackNumbers: true,
  sensitiveDeny: true,
  autoSend: true,
  glossary: [],
  contextTurns: 3,
  maxUtteranceMs: 6e4,
  voiceOutputContract: true
};
function normalizePrefs(input) {
  const merged = { ...DEFAULT_PREFS, ...input ?? {} };
  const clamp = (v, lo, hi, fallback) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
  return {
    ...merged,
    ttsVoice: merged.ttsVoice === "tide" ? "tide" : "stella",
    vadThreshold: clamp(merged.vadThreshold, 5e-3, 0.5, DEFAULT_PREFS.vadThreshold),
    vadSilenceMs: clamp(merged.vadSilenceMs, 200, 3e3, DEFAULT_PREFS.vadSilenceMs),
    mergeWindowMs: clamp(merged.mergeWindowMs, 0, 5e3, DEFAULT_PREFS.mergeWindowMs),
    draftDwellMs: clamp(merged.draftDwellMs, 0, 1e4, DEFAULT_PREFS.draftDwellMs),
    echoGateMs: clamp(merged.echoGateMs, 0, 2e3, DEFAULT_PREFS.echoGateMs),
    bargeMode: merged.bargeMode === "auto" ? "auto" : "manual",
    maxUtteranceMs: clamp(merged.maxUtteranceMs, 5e3, 115e3, DEFAULT_PREFS.maxUtteranceMs),
    contextTurns: clamp(Math.round(merged.contextTurns), 0, 10, DEFAULT_PREFS.contextTurns),
    glossary: Array.isArray(merged.glossary) ? merged.glossary.map((s) => String(s).trim()).filter((s) => s !== "").slice(0, 200) : []
  };
}

// src/core/wav.ts
function downsampleTo16k(samples, sampleRate) {
  if (sampleRate <= 0) throw new Error("invalid sampleRate");
  if (sampleRate === 16e3) return samples;
  if (sampleRate < 16e3) {
    const ratio2 = sampleRate / 16e3;
    const outLen2 = Math.max(1, Math.floor(samples.length / ratio2));
    const out2 = new Float32Array(outLen2);
    for (let i = 0; i < outLen2; i += 1) {
      const pos = i * ratio2;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const a = samples[idx] ?? 0;
      const b = samples[idx + 1] ?? a;
      out2[i] = a + (b - a) * frac;
    }
    return out2;
  }
  const ratio = sampleRate / 16e3;
  const outLen = Math.max(1, Math.floor(samples.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(samples.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += 1) {
      sum += samples[j] ?? 0;
      count += 1;
    }
    out[i] = count > 0 ? sum / count : 0;
  }
  return out;
}
function encodeWav16k(samples, sampleRate) {
  const pcm = downsampleTo16k(samples, sampleRate);
  const bytesPerSample = 2;
  const dataBytes = pcm.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const writeAscii = (offset2, text) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset2 + i, text.charCodeAt(i));
  };
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16e3, true);
  view.setUint32(28, 16e3 * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataBytes, true);
  let offset = 44;
  for (let i = 0; i < pcm.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, pcm[i] ?? 0));
    view.setInt16(offset, clamped < 0 ? clamped * 32768 : clamped * 32767, true);
    offset += 2;
  }
  return new Uint8Array(buffer);
}

// src/client/harness.ts
function obj(value) {
  return typeof value === "object" && value !== null ? value : void 0;
}
function str(value, key) {
  const nested = obj(value)?.[key];
  return typeof nested === "string" ? nested : typeof nested === "number" ? String(nested) : void 0;
}
var HarnessVoiceBridge = class {
  constructor(api) {
    this.api = api;
  }
  abort = new AbortController();
  streamStarted = false;
  active = null;
  /** 提交一条语音文本到会话（mode=queue：如果 AI 正忙就排队，不抢断） */
  async submit(sessionId, text, handlers) {
    this.startStream();
    const response = await this.api.sessions.prompt({
      sessionId,
      mode: "queue",
      content: [{ type: "text", text }],
      clientTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
    });
    if (!response.result.ok) {
      handlers.onTurnEnd({ ok: false, error: `${response.result.error.code}: ${response.result.error.message}` });
      return;
    }
    if (this.active !== null && this.active.sessionId === sessionId) {
      clearTimeout(this.active.timer);
      this.active.handlers.onTurnEnd({ ok: false, cancelled: true, error: "\u88AB\u65B0\u4E00\u8F6E\u66FF\u6362" });
    }
    const timer = setTimeout(() => {
      if (this.active !== null && this.active.timer === timer) {
        this.active = null;
        handlers.onTurnEnd({ ok: false, error: "\u56DE\u5408\u7B49\u5F85\u8D85\u65F6\uFF0810 \u5206\u949F\uFF09" });
      }
    }, 10 * 6e4);
    this.active = { sessionId, turn: null, handlers, timer };
  }
  /** 取消当前回合（先 remove 排队项 → 不行再 cancel） */
  async cancel() {
    const active = this.active;
    if (active === null) return;
    clearTimeout(active.timer);
    this.active = null;
    try {
      await this.api.sessions.cancel({ sessionId: active.sessionId });
    } catch {
    }
    active.handlers.onTurnEnd({ ok: false, cancelled: true, error: "\u5DF2\u53D6\u6D88" });
  }
  dispose() {
    this.abort.abort();
    if (this.active !== null) {
      clearTimeout(this.active.timer);
      this.active = null;
    }
  }
  /** 测试用：直接喂帧 */
  handleFrame(frame) {
    if (frame.type !== "session/event") return;
    const active = this.active;
    if (active === null || active.sessionId !== frame.sessionId) return;
    this.handleEvent(frame.event, active);
  }
  handleEvent(event, active) {
    const turn = str(event.data, "turn");
    if (event.type === "turn/start" && turn !== void 0) {
      active.turn = turn;
      return;
    }
    if (event.type === "assistant/chunk") {
      const chunk = obj(event.data)?.["chunk"];
      const rec = obj(chunk);
      if (rec?.["type"] === "text-delta" && typeof rec["text"] === "string" && rec["text"] !== "") {
        const matched = turn === void 0 || active.turn === null || turn === active.turn;
        if (matched) {
          try {
            active.handlers.onTextDelta?.(rec["text"]);
          } catch {
          }
        }
      }
      return;
    }
    if (event.type === "turn/end") {
      const matchTurn = turn === void 0 || active.turn === null || turn === active.turn;
      if (!matchTurn) return;
      const reason = obj(event.data)?.["reason"];
      const kind = typeof reason === "object" && reason !== null && typeof reason["kind"] === "string" ? reason["kind"] : typeof event.data?.["reason"] === "string" ? event.data["reason"] : "completed";
      clearTimeout(active.timer);
      this.active = null;
      if (kind === "completed") active.handlers.onTurnEnd({ ok: true });
      else if (kind === "aborted" || kind === "interrupted") active.handlers.onTurnEnd({ ok: false, cancelled: true });
      else active.handlers.onTurnEnd({ ok: false, error: `\u56DE\u5408\u7ED3\u675F\uFF1A${kind}` });
    }
  }
  startStream() {
    if (this.streamStarted) return;
    this.streamStarted = true;
    void (async () => {
      while (!this.abort.signal.aborted) {
        try {
          for await (const request of this.api.events.mux({}, this.abort.signal)) {
            this.handleFrame(request.payload);
          }
        } catch {
          if (this.abort.signal.aborted) return;
        }
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    })();
  }
};

// src/client/host-api.ts
async function ensureOk(response) {
  if (!response.ok) {
    let detail = "";
    try {
      detail = (await response.text()).slice(0, 200);
    } catch {
      detail = "";
    }
    throw new Error(`\u8BED\u97F3\u670D\u52A1 ${response.status}${detail !== "" ? `\uFF1A${detail}` : ""}`);
  }
  return response;
}
var VoiceYanHostApi = class {
  async status() {
    const response = await ensureOk(await fetch("/dsh-voice-yan/status"));
    return await response.json();
  }
  async getPrefs() {
    const response = await ensureOk(await fetch("/dsh-voice-yan/prefs"));
    return await response.json();
  }
  async savePrefs(patch) {
    const response = await ensureOk(await fetch("/dsh-voice-yan/prefs", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch)
    }));
    return await response.json();
  }
  /** 传 16k 16bit 单声道 WAV 原始字节 */
  async asr(wav) {
    const response = await ensureOk(await fetch("/dsh-voice-yan/asr", {
      method: "POST",
      headers: { "content-type": "audio/wav" },
      body: wav
    }));
    return await response.json();
  }
  async check(text, context) {
    const response = await ensureOk(await fetch("/dsh-voice-yan/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, context })
    }));
    return await response.json();
  }
  async tts(text) {
    const response = await ensureOk(await fetch("/dsh-voice-yan/tts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text })
    }));
    return new Uint8Array(await response.arrayBuffer());
  }
  async setVoiceContext(sessionId, active) {
    await ensureOk(await fetch("/dsh-voice-yan/context", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionId, active })
    }));
  }
};

// src/client/player.ts
var SENTENCE_END = /[。！？!?；;\n]/;
var TtsPlayer = class {
  constructor(api, callbacks) {
    this.api = api;
    this.callbacks = callbacks;
  }
  context = null;
  textQueue = [];
  source = null;
  epoch = 0;
  busy = false;
  currentText = "";
  /** 喂一段模型输出（可能不是完整句子）：到句子边界才入队 */
  feedDelta(delta) {
    this.currentText += delta;
    let match = SENTENCE_END.exec(this.currentText);
    while (match !== null) {
      const cut = match.index + 1;
      const sentence = this.currentText.slice(0, cut).trim();
      this.currentText = this.currentText.slice(cut);
      if (sentence.replace(/[\s，。！？、]/g, "") !== "") this.enqueue(sentence);
      match = SENTENCE_END.exec(this.currentText);
    }
  }
  /** 回合结束时把剩下的半句也播掉 */
  flush() {
    const rest = this.currentText.trim();
    this.currentText = "";
    if (rest.replace(/[\s，。！？、]/g, "") !== "") this.enqueue(rest);
  }
  enqueue(text) {
    const clean = text.replace(/```[\s\S]*?```/g, "").replace(/[#*_`>|]/g, "").trim();
    if (clean === "") return;
    this.textQueue.push(clean.slice(0, 1200));
    void this.pump();
  }
  stop() {
    this.epoch += 1;
    this.textQueue = [];
    this.currentText = "";
    this.busy = false;
    try {
      this.source?.stop();
    } catch {
    }
    this.source = null;
  }
  dispose() {
    this.stop();
    void this.context?.close().catch(() => {
    });
    this.context = null;
  }
  ctx() {
    if (this.context === null) {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (Ctor === void 0) throw new Error("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301 Web Audio");
      this.context = new Ctor();
    }
    return this.context;
  }
  async pump() {
    if (this.busy) return;
    const next = this.textQueue.shift();
    if (next === void 0) {
      this.callbacks.onIdle();
      return;
    }
    const epoch = this.epoch;
    this.busy = true;
    try {
      this.callbacks.onSpeakingStart();
      const wav = await this.api.tts(next);
      if (epoch !== this.epoch) return;
      const context = this.ctx();
      if (context.state === "suspended") await context.resume();
      const buffer = await context.decodeAudioData(wav.slice().buffer);
      if (epoch !== this.epoch) return;
      await new Promise((resolve) => {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        source.onended = () => resolve();
        this.source = source;
        source.start();
      });
    } catch (error) {
      this.callbacks.onError(error instanceof Error ? error.message : String(error));
    } finally {
      if (epoch === this.epoch) {
        this.busy = false;
        this.source = null;
        void this.pump();
      }
    }
  }
};

// src/client/recorder.ts
var MicRecorder = class {
  constructor(callbacks, config) {
    this.callbacks = callbacks;
    this.config = config;
  }
  stream = null;
  context = null;
  source = null;
  processor = null;
  chunks = [];
  totalSamples = 0;
  speaking = false;
  lastVoiceAt = 0;
  muted = false;
  running = false;
  setConfig(config) {
    this.config = config;
  }
  get sampleRate() {
    return this.context?.sampleRate ?? 48e3;
  }
  get isRunning() {
    return this.running;
  }
  async start() {
    if (this.running) return;
    const media = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false
      }
    });
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (Ctor === void 0) throw new Error("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301 Web Audio");
    const context = new Ctor();
    const source = context.createMediaStreamSource(media);
    const processor = context.createScriptProcessor(4096, 1, 1);
    processor.onaudioprocess = (event) => {
      const data = event.inputBuffer.getChannelData(0);
      this.pushFrame(data);
    };
    source.connect(processor);
    const silent = context.createGain();
    silent.gain.value = 0;
    processor.connect(silent);
    silent.connect(context.destination);
    this.stream = media;
    this.context = context;
    this.source = source;
    this.processor = processor;
    this.running = true;
    this.chunks = [];
    this.totalSamples = 0;
    this.speaking = false;
    if (context.state === "suspended") {
      try {
        await context.resume();
      } catch {
      }
    }
  }
  stop() {
    this.running = false;
    this.processor?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    void this.context?.close().catch(() => {
    });
    this.processor = null;
    this.source = null;
    this.stream = null;
    this.context = null;
    this.speaking = false;
    this.chunks = [];
    this.totalSamples = 0;
  }
  /** 回声门 / 播报期间：暂停收音（不采集、不跑 VAD） */
  mute() {
    this.muted = true;
    this.speaking = false;
  }
  unmute() {
    this.muted = false;
    this.lastVoiceAt = Date.now();
  }
  /** 取走自上次 cut 以来的全部采样并清空缓冲 */
  cut() {
    const out = new Float32Array(this.totalSamples);
    let offset = 0;
    for (const chunk of this.chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    this.chunks = [];
    this.totalSamples = 0;
    return out;
  }
  get bufferedMs() {
    return this.sampleRate > 0 ? Math.round(this.totalSamples / this.sampleRate * 1e3) : 0;
  }
  pushFrame(frame) {
    if (!this.running || this.muted) return;
    this.chunks.push(new Float32Array(frame));
    this.totalSamples += frame.length;
    let sum = 0;
    for (let i = 0; i < frame.length; i += 1) sum += frame[i] * frame[i];
    const rms = Math.sqrt(sum / frame.length);
    this.callbacks.onLevel?.(rms);
    const now2 = Date.now();
    if (rms >= this.config.threshold) {
      this.lastVoiceAt = now2;
      if (!this.speaking) {
        this.speaking = true;
        this.callbacks.onVadStart();
      }
    } else if (this.speaking && now2 - this.lastVoiceAt >= this.config.silenceMs) {
      this.speaking = false;
      this.callbacks.onVadEnd();
    }
  }
};

// src/client/controller.ts
function now() {
  return Date.now();
}
var VoiceYanController = class {
  constructor(sessionId, api) {
    this.sessionId = sessionId;
    this.bridge = new HarnessVoiceBridge(api);
    this.player = new TtsPlayer(this.api, {
      onSpeakingStart: () => this.dispatch({ type: "ai_speaking", at: now() }),
      onIdle: () => this.dispatch({ type: "ai_speech_end", at: now() }),
      onError: (message) => this.setError(message)
    });
    void this.loadPrefs();
  }
  state = initialState();
  prefs = normalizePrefs(void 0);
  api = new VoiceYanHostApi();
  bridge;
  recorder = null;
  player;
  listeners = /* @__PURE__ */ new Set();
  history = [];
  lastHeard = "";
  errorText = null;
  busyProcessing = false;
  tick = null;
  snapshot = {
    micOn: false,
    phase: "idle",
    statusText: "\u8BED\u97F3\u5DF2\u5173",
    lastHeard: "",
    pendingConfirm: null,
    error: null
  };
  // ---------------------------------------------------------------- 对外 API
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  getSnapshot() {
    return this.snapshot;
  }
  async toggle() {
    if (this.state.mic) await this.stopMic();
    else await this.startMic();
  }
  manualInterrupt() {
    this.dispatch({ type: "manual_interrupt", at: now() });
  }
  confirmSend() {
    this.dispatch({ type: "confirm_sent", at: now() });
  }
  dismissConfirm() {
    this.dispatch({ type: "confirm_dismissed", at: now() });
  }
  dispose() {
    if (this.tick !== null) clearInterval(this.tick);
    this.tick = null;
    this.recorder?.stop();
    this.recorder = null;
    this.player.dispose();
    this.bridge.dispose();
    void this.api.setVoiceContext(this.sessionId, false).catch(() => {
    });
  }
  // ---------------------------------------------------------------- 麦克风
  async startMic() {
    this.setError(null);
    try {
      const status = await this.api.status().catch(() => null);
      if (status !== null) {
        this.prefs = normalizePrefs(status.prefs);
        if (!status.hasKey) this.setError("DEEPSEEK_API_KEY \u8FD8\u6CA1\u5728 DSH \u51ED\u636E\u91CC\u914D\u597D");
      }
      const recorder = new MicRecorder({
        onVadStart: () => this.dispatch({ type: "vad_start", at: now() }),
        onVadEnd: () => this.dispatch({ type: "vad_end", at: now() }),
        onError: (message) => this.setError(message)
      }, { threshold: this.prefs.vadThreshold, silenceMs: this.prefs.vadSilenceMs });
      await recorder.start();
      this.recorder = recorder;
      this.dispatch({ type: "mic_on", at: now() });
      this.tick = setInterval(() => this.dispatch({ type: "tick", at: now() }), 100);
      void this.api.setVoiceContext(this.sessionId, true).catch(() => {
      });
    } catch (error) {
      this.setError(error instanceof Error ? error.message : String(error));
    }
  }
  async stopMic() {
    this.dispatch({ type: "mic_off", at: now() });
    if (this.tick !== null) clearInterval(this.tick);
    this.tick = null;
    this.recorder?.stop();
    this.recorder = null;
    this.player.stop();
    void this.api.setVoiceContext(this.sessionId, false).catch(() => {
    });
  }
  async loadPrefs() {
    try {
      const status = await this.api.status();
      this.prefs = normalizePrefs(status.prefs);
      this.publish();
    } catch {
    }
  }
  // ---------------------------------------------------------------- 状态机
  timing() {
    return {
      mergeWindowMs: this.prefs.mergeWindowMs,
      draftDwellMs: this.prefs.draftDwellMs,
      echoGateMs: this.prefs.echoGateMs
    };
  }
  dispatch(event) {
    const before = this.state;
    const { state, actions } = reduceVoice(before, event, this.timing());
    this.state = state;
    if (actions.length > 0) {
      void this.runActions(actions);
    }
    this.syncMute(state, before);
    this.publish();
  }
  /** 外放时（manual 模式）播报期间不收音，防止录到自己的声音 */
  syncMute(state, before) {
    const recorder = this.recorder;
    if (recorder === null) return;
    const shouldMute = state.ai === "speaking" && this.prefs.bargeMode === "manual";
    const wasMuted = before.ai === "speaking" && this.prefs.bargeMode === "manual";
    if (shouldMute && !wasMuted) recorder.mute();
    else if (!shouldMute && wasMuted) recorder.unmute();
  }
  async runActions(actions) {
    for (const action of actions) await this.runAction(action);
  }
  async runAction(action) {
    switch (action.type) {
      case "cut_audio": {
        if (this.busyProcessing) return;
        this.busyProcessing = true;
        try {
          await this.processUtterance();
        } finally {
          this.busyProcessing = false;
        }
        break;
      }
      case "submit": {
        await this.submitText(action.text);
        break;
      }
      case "confirm": {
        this.publish();
        break;
      }
      case "cancel_ai": {
        await this.bridge.cancel();
        break;
      }
      case "stop_audio": {
        this.player.stop();
        break;
      }
      case "notify": {
        this.lastHeard = action.message;
        break;
      }
    }
  }
  /** 录音 → 编码 WAV → ASR → （误识体检）→ 交给状态机 */
  async processUtterance() {
    const recorder = this.recorder;
    if (recorder === null) return;
    const samples = recorder.cut();
    if (samples.length === 0) {
      this.dispatch({ type: "utterance", at: now(), decision: this.emptyDecision() });
      return;
    }
    const wav = encodeWav16k(samples, recorder.sampleRate);
    let text = "";
    try {
      const asr = await this.api.asr(wav);
      text = asr.text.trim();
    } catch (error) {
      this.setError(error instanceof Error ? error.message : String(error));
      this.dispatch({ type: "utterance", at: now(), decision: this.emptyDecision() });
      return;
    }
    if (text === "") {
      this.dispatch({ type: "utterance", at: now(), decision: this.emptyDecision() });
      return;
    }
    this.lastHeard = text;
    this.publish();
    let decision;
    if (isCancelPhrase(text)) {
      decision = { mode: "submit", reason: "accept", text };
    } else if (this.prefs.correctionEnabled) {
      try {
        const checked = await this.api.check(text, this.history.slice(-this.prefs.contextTurns));
        decision = checked.decision;
      } catch {
        decision = decideSubmission({ rawText: text, prefs: this.prefs });
      }
    } else {
      decision = decideSubmission({ rawText: text, prefs: this.prefs });
    }
    this.dispatch({ type: "utterance", at: now(), decision });
  }
  emptyDecision() {
    return { mode: "confirm", reason: "manual", text: "", prompt: "\u6CA1\u542C\u6E05\uFF0C\u80FD\u518D\u8BF4\u4E00\u904D\u5417\uFF1F" };
  }
  /** 提交文本给当前 DSH 会话，并把 assistant 的 text-delta 交给 TTS */
  async submitText(text) {
    if (text.trim() === "") {
      this.dispatch({ type: "ai_turn_end", at: now() });
      return;
    }
    this.history.push(`\u7528\u6237\uFF1A${text}`);
    if (this.history.length > 20) this.history.splice(0, this.history.length - 20);
    try {
      await this.bridge.submit(this.sessionId, text, {
        onTextDelta: (delta) => {
          this.history.push(`\u52A9\u624B\uFF1A${delta}`);
          this.player.feedDelta(delta);
        },
        onTurnEnd: (result) => {
          if (!result.ok && result.cancelled !== true) this.setError(result.error ?? "\u56DE\u5408\u5931\u8D25");
          this.player.flush();
          this.dispatch({ type: "ai_turn_end", at: now() });
        }
      });
    } catch (error) {
      this.setError(error instanceof Error ? error.message : String(error));
      this.dispatch({ type: "ai_turn_end", at: now() });
    }
  }
  // ---------------------------------------------------------------- 快照
  setError(message) {
    this.errorText = message;
    this.publish();
  }
  publish() {
    const state = this.state;
    let status = "\u5728\u542C\u2026";
    if (!state.mic) status = "\u8BED\u97F3\u5DF2\u5173";
    else if (state.ai === "speaking") status = this.prefs.bargeMode === "manual" ? "\u6211\u5728\u8BF4\u8BDD\u2026\uFF08\u6309\u4F4F\u8BDD\u7B52\u53EF\u6253\u65AD\uFF09" : "\u6211\u5728\u8BF4\u8BDD\u2026";
    else if (state.ai === "thinking") status = "\u5728\u505A\u4E86\u2026\uFF08\u4F60\u7EE7\u7EED\u8BF4\u4F1A\u6392\u961F\uFF09";
    else if (state.capture === "hearing") status = "\u5728\u542C\u4F60\u8BF4\u2026";
    else if (state.capture === "candidate") status = "\u7B49\u4F60\u7EED\u8BF4\u2026";
    else if (state.capture === "processing") status = "\u8F6C\u5199\u4E2D\u2026";
    else if (state.draftDeadline !== null) status = `\u8349\u7A3F\u5F85\u53D1\uFF1A${state.draft}`;
    else if (state.pendingConfirm !== null) status = "\u7B49\u4F60\u786E\u8BA4";
    this.snapshot = {
      micOn: state.mic,
      phase: `${state.ai}/${state.capture}`,
      statusText: status,
      lastHeard: this.lastHeard,
      pendingConfirm: state.pendingConfirm === null ? null : { text: state.pendingConfirm.text, prompt: state.pendingConfirm.prompt },
      error: this.errorText
    };
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
      }
    }
  }
};

// src/client/index.ts
var name = "dsh-voice-yan-client";
var inject = ["slots", "connection"];
function apply(ctx) {
  const api = ctx.connection.api;
  const controllers = /* @__PURE__ */ new Map();
  const controllerFor = (sessionId) => {
    let controller = controllers.get(sessionId);
    if (controller === void 0) {
      controller = new VoiceYanController(sessionId, api);
      controllers.set(sessionId, controller);
    }
    return controller;
  };
  ctx.effect(() => () => {
    controllers.forEach((controller) => controller.dispose());
    controllers.clear();
  }, "dsh-voice-yan: controller lifecycle");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register({
    name: "conversation.input.right",
    id: "voice-yan-mic",
    order: 31,
    inject: (sessionId) => ({ controller: controllerFor(sessionId) })
  }, MicButton)), "dsh-voice-yan: mic button");
  ctx.effect(() => ctx.slots.inject("conversation.input.dock", () => ctx.slots.register({
    name: "conversation.input.dock",
    id: "voice-yan-status",
    order: 81,
    inject: (sessionId) => ({ controller: controllerFor(sessionId) })
  }, VoiceStatusDock)), "dsh-voice-yan: status dock");
  ctx.effect(() => ctx.slots.inject("settings.plugin.item", () => ctx.slots.register({
    name: "settings.plugin.item",
    id: "voice-yan-settings",
    order: 26,
    inject: () => ({})
  }, SettingsCard)), "dsh-voice-yan: settings");
}
return module.exports; } });
