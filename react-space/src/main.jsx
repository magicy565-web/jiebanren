import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ActionBarPrimitive,
  AssistantRuntimeProvider,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  useLocalRuntime,
} from "@assistant-ui/react";
import {
  ArrowUp,
  Check,
  ChevronUp,
  CircleAlert,
  Copy,
  LogIn,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Square,
  SlidersHorizontal,
  Sun,
  Target,
  Moon,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Separator,
} from "./components/ui.jsx";
import { AuthForm } from "./components/auth-form.jsx";
import { CommercePanel } from "./components/commerce.jsx";
import "./styles.css";

const starterPrompts = [
  "我有产能，但缺少海外渠道",
  "帮我找到适合工厂参与的海外生意",
  "我想同时做 B2B、DTC 和一件代发",
];

function makeId() {
  return window.crypto?.randomUUID?.() ||
    "jbr-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

function makeConversation(id = makeId()) {
  const stamp = Date.now();
  return { id, title: "新对话", messages: [], meta: null, createdAt: stamp, updatedAt: stamp };
}

const HISTORY_PREFIX = "jbr.space.history.v1";

function historyOwner(user) {
  if (user?.id !== undefined && user?.id !== null) return `user-${user.id}`;
  if (user?.email) return `email-${String(user.email).toLowerCase()}`;
  return "guest";
}

function historyStorageKey(owner) {
  return `${HISTORY_PREFIX}.${encodeURIComponent(owner)}`;
}

function normalizeConversation(value) {
  if (!value || typeof value !== "object" || !value.id) return null;
  const messages = Array.isArray(value.messages) ? value.messages
    .filter((message) => message && (message.role === "user" || message.role === "assistant"))
    .map((message) => ({
      id: message.id || makeId(),
      role: message.role,
      content: messageText(message),
    })) : [];
  const createdAt = Number(value.createdAt) || Date.now();
  return {
    id: String(value.id),
    title: String(value.title || titleFor(messages)).slice(0, 80),
    messages,
    meta: value.meta && typeof value.meta === "object" ? value.meta : null,
    createdAt,
    updatedAt: Number(value.updatedAt) || createdAt,
  };
}

function loadConversations(owner) {
  if (typeof window === "undefined") return [makeConversation("main")];
  try {
    const value = JSON.parse(window.localStorage.getItem(historyStorageKey(owner)) || "[]");
    const items = Array.isArray(value) ? value.map(normalizeConversation).filter(Boolean) : [];
    return items.length ? items.sort((a, b) => b.updatedAt - a.updatedAt) : [makeConversation("main")];
  } catch {
    return [makeConversation("main")];
  }
}

function saveConversations(owner, conversations) {
  if (typeof window === "undefined") return;
  try {
    const value = conversations
      .filter((conversation) => conversation.messages.length > 0)
      .slice(0, 40)
      .map((conversation) => ({
        ...conversation,
        messages: conversation.messages.slice(-16).map((message) => ({
          id: message.id,
          role: message.role,
          content: messageText(message),
        })),
      }));
    window.localStorage.setItem(historyStorageKey(owner), JSON.stringify(value));
  } catch {
    // Browser history is optional and must never block sending a message.
  }
}

function historyGroupLabel(stamp) {
  const value = new Date(stamp);
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const day = new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const delta = Math.round((startOfToday - day) / 86400000);
  if (delta === 0) return "今天";
  if (delta === 1) return "昨天";
  if (delta < 7) return "最近 7 天";
  if (delta < 30) return "最近 30 天";
  return "更早";
}

function groupConversations(items) {
  const groups = [];
  for (const item of items) {
    const label = historyGroupLabel(item.updatedAt || item.createdAt);
    let group = groups.find((entry) => entry.label === label);
    if (!group) {
      group = { label, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

function readBooleanSetting(key, fallback) {
  if (typeof window === "undefined") return fallback;
  const value = window.localStorage.getItem(key);
  return value === null ? fallback : value === "true";
}

function readStringSetting(key, fallback) {
  if (typeof window === "undefined") return fallback;
  return window.localStorage.getItem(key) || fallback;
}

function writeSetting(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Preferences are optional and should never interrupt a conversation.
  }
}

function messageText(message) {
  if (typeof message?.content === "string") return message.content;
  if (!Array.isArray(message?.content)) return "";
  return message.content
    .filter((part) => part?.type === "text")
    .map((part) => part.text || "")
    .join("");
}

function titleFor(messages) {
  const first = messages.find((message) => message.role === "user");
  const value = messageText(first).replace(/\s+/g, " ").trim();
  return value ? Array.from(value).slice(0, 26).join("") : "新对话";
}

function errorText(error) {
  if (error?.name === "AbortError") return "";
  return error?.message || "暂时无法取得经营顾问的回复，请稍后重试";
}

function getStatusLabel(busy, meta) {
  if (busy) return "正在思考";
  if (meta?.ready) return "建议已准备";
  if (meta?.configured === false) return "模型未连接";
  return "在线等待";
}

function toInitialMessages(messages) {
  return messages
    .filter((message) => message.role === "user" || message.role === "assistant")
    .map((message) => ({
      id: message.id || makeId(),
      role: message.role,
      content: messageText(message),
    }));
}

function toSavedMessages(messages) {
  return messages
    .filter((message) => message.role === "user" || message.role === "assistant")
    .map((message) => ({
      id: message.id || makeId(),
      role: message.role,
      content: messageText(message),
    }));
}

function progressiveText(value) {
  const segments = Array.from(value || "");
  if (segments.length === 0) return [""];
  const output = [];
  const step = segments.length > 80 ? 4 : 3;
  for (let end = step; end < segments.length; end += step) {
    output.push(segments.slice(0, end).join(""));
  }
  output.push(segments.join(""));
  return output;
}

function createChatModelAdapter({ ensureSession, onMeta, onError }) {
  return {
    async *run({ messages, abortSignal }) {
      try {
        const requestMessages = messages
          .filter((message) => message.role === "user" || message.role === "assistant")
          .map((message) => ({
            role: message.role,
            content: messageText(message),
          }));
        const requestCharacters = requestMessages.reduce(
          (total, message) => total + message.content.length,
          0,
        );
        if (requestMessages.length > 16 || requestCharacters > 12000) {
          throw new Error("对话历史已达到服务端限制，请开始新对话后继续。");
        }
        if (requestMessages.at(-1)?.role !== "user") {
          throw new Error("请先发送一条新的问题。");
        }

        const request = { request_id: makeId(), messages: requestMessages };
        const send = (csrf) => fetch("/api/space/dialogue", {
          method: "POST",
          credentials: "same-origin",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "X-JBR-Space": "1",
            "X-CSRF-Token": csrf,
          },
          body: JSON.stringify(request),
          signal: abortSignal,
        });
        let response = await send(await ensureSession());
        if (response.status === 403) {
          response = await send(await ensureSession(true));
        }
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "AI 对话服务暂时不可用");

        onMeta?.(result);
        const reply = String(result.reply || "我还需要更多信息来继续。");
        for (const text of progressiveText(reply)) {
          yield { content: [{ type: "text", text }] };
        }
      } catch (error) {
        const message = errorText(error);
        if (message) onError?.(message);
        throw error;
      }
    },
  };
}

function RuntimeObserver({ conversationId, onSnapshot, onRunning }) {
  const messages = useAuiState((state) => state.thread.messages);
  const running = useAuiState((state) => state.thread.isRunning);

  useEffect(() => {
    onSnapshot(conversationId, toSavedMessages(messages));
  }, [conversationId, messages, onSnapshot]);

  useEffect(() => {
    onRunning(conversationId, running);
  }, [conversationId, onRunning, running]);

  return null;
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="vc-message vc-message-user">
      <div className="vc-message-content">
        <div className="vc-message-author">你</div>
        <div className="vc-message-bubble">
          <MessagePrimitive.Parts />
        </div>
      </div>
    </MessagePrimitive.Root>
  );
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="vc-message vc-message-assistant">
      <div className="vc-message-avatar vc-message-avatar-agent" aria-hidden="true">
        <Sparkles size={15} />
      </div>
      <div className="vc-message-content">
        <div className="vc-message-author">接班人 AI</div>
        <div className="vc-message-bubble">
          <MessagePrimitive.Parts />
        </div>
        <ActionBarPrimitive.Root
          className="vc-message-actions"
          hideWhenRunning
          autohide="always"
        >
          <ActionBarPrimitive.Copy
            className="vc-message-copy"
            aria-label="复制回复"
            title="复制回复"
          >
            <Copy size={13} />
          </ActionBarPrimitive.Copy>
        </ActionBarPrimitive.Root>
      </div>
    </MessagePrimitive.Root>
  );
}

function StopRunButton() {
  const aui = useAui();
  return (
    <Button
      className="vc-send-button"
      type="button"
      onClick={() => aui.thread.cancelRun()}
      aria-label="停止生成"
      title="停止生成"
    >
      <Square size={15} fill="currentColor" />
    </Button>
  );
}

function EmptyState() {
  return (
    <div className="vc-empty">
      <div className="vc-empty-mark"><Sparkles size={21} /></div>
      <span className="vc-eyebrow">经营工作台</span>
      <h2>今天想先推进哪件事？</h2>
      <p>把产品、产能或目标市场告诉我，我们从下一步开始。</p>
      <div className="vc-starter-grid">
        {starterPrompts.map((prompt) => (
          <ThreadPrimitive.Suggestion
            key={prompt}
            prompt={prompt}
            send
            className="vc-starter"
          >
            <span className="vc-starter-icon"><Target size={15} /></span>
            <span>{prompt}</span>
          </ThreadPrimitive.Suggestion>
        ))}
      </div>
    </div>
  );
}

function AssistantThread({
  error,
  suggestions,
  onClearError,
  enterToSend,
  emptyState,
  resultCard,
  composerPlaceholder,
}) {
  return (
    <>
      <ThreadPrimitive.Root className="vc-thread-root">
        <ThreadPrimitive.Viewport
          className="vc-conversation-frame"
          autoScroll
          scrollToBottomOnRunStart
          scrollToBottomOnInitialize
          scrollToBottomOnThreadSwitch
        >
          <ThreadPrimitive.If empty>
            {emptyState || <EmptyState />}
          </ThreadPrimitive.If>
          <ThreadPrimitive.If empty={false}>
            <ThreadPrimitive.Messages
              components={{
                UserMessage,
                AssistantMessage,
              }}
            />
          </ThreadPrimitive.If>
          {resultCard}
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>

      <div className="vc-composer-wrap">
        {error ? (
          <div className="vc-error" role="alert">
            <CircleAlert size={15} />
            <span>{error}</span>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onClearError}
              aria-label="关闭错误"
            >
              <X size={14} />
            </Button>
          </div>
        ) : null}
        {suggestions.length > 0 ? (
          <div className="vc-suggestions" aria-label="后续问题建议">
            {suggestions.map((item) => (
              <ThreadPrimitive.Suggestion
                key={item.title + item.prompt}
                prompt={item.prompt}
                send
                className="vc-suggestion shadcn-button shadcn-button-outline shadcn-button-sm"
              >
                {item.title}
              </ThreadPrimitive.Suggestion>
            ))}
          </div>
        ) : null}
        <ComposerPrimitive.Root className="vc-composer" compact>
          <ComposerPrimitive.Input
            className="vc-textarea"
            placeholder={composerPlaceholder || "描述你的产品、产能或出海目标…"}
            aria-label="对话输入"
            minRows={1}
            maxRows={8}
            submitMode={enterToSend ? "enter" : "none"}
            unstable_insertNewlineOnTouchEnter
          />
          <ThreadPrimitive.If running>
            <StopRunButton />
          </ThreadPrimitive.If>
          <ThreadPrimitive.If running={false}>
            <ComposerPrimitive.Send
              className="vc-send-button"
              aria-label="发送消息"
              title="发送消息"
            >
              <ArrowUp size={18} />
            </ComposerPrimitive.Send>
          </ThreadPrimitive.If>
        </ComposerPrimitive.Root>
        <div className="vc-composer-hint">
          <span>Enter 发送</span>
          <span>Shift + Enter 换行</span>
          <span>接班人会保留当前对话上下文</span>
        </div>
      </div>
    </>
  );
}

function AssistantSpaceRuntime({
  conversation,
  ensureSession,
  onMeta,
  onError,
  onSnapshot,
  onRunning,
  error,
  suggestions,
  onClearError,
  enterToSend,
}) {
  const initialMessages = useMemo(
    () => toInitialMessages(conversation.messages),
    [conversation.id],
  );
  const adapter = useMemo(
    () => createChatModelAdapter({
      ensureSession,
      onMeta: (result) => onMeta(conversation.id, result),
      onError,
    }),
    [conversation.id, ensureSession, onError, onMeta],
  );
  const runtime = useLocalRuntime(adapter, { initialMessages });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <RuntimeObserver
        conversationId={conversation.id}
        onSnapshot={onSnapshot}
        onRunning={onRunning}
      />
      <AssistantThread
        error={error}
        suggestions={suggestions}
        onClearError={onClearError}
        enterToSend={enterToSend}
      />
    </AssistantRuntimeProvider>
  );
}

function ContextPanel({ meta, onClose }) {
  const suggestions = Array.isArray(meta?.suggestions) ? meta.suggestions : [];
  const preview = Array.isArray(meta?.preview) ? meta.preview : [];
  const identity = [meta?.enterprise, meta?.alias].filter(Boolean).join(" · ");

  return (
    <aside className="vc-context" aria-label="对话背景">
      <div className="vc-context-heading">
        <div>
          <span className="vc-eyebrow">当前对话</span>
          <h2>对话背景</h2>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="收起背景">
          <PanelRightClose size={17} />
        </Button>
      </div>

      <Card className="vc-context-card vc-context-card-accent">
        <div className="vc-context-card-title">
          <Target size={15} />
          当前目标
        </div>
        <p>{meta?.goal || "先在对话中说明你的产品、产能或目标市场。"}</p>
        {identity ? <div className="vc-context-identity">{identity}</div> : null}
      </Card>

      <Card className="vc-context-card">
        <div className="vc-context-card-title">
          <Settings2 size={15} />
          配置状态
        </div>
        <div className="vc-context-row">
          <span>模型</span>
          <strong>{meta?.model || "等待服务响应"}</strong>
        </div>
        <div className="vc-context-row">
          <span>状态</span>
          <strong className={meta?.ready ? "is-ready" : ""}>
            {meta?.ready ? "可以进入确认" : "继续收集信息"}
          </strong>
        </div>
      </Card>

      {preview.length > 0 ? (
        <Card className="vc-context-card">
          <div className="vc-context-card-title">
            <Check size={15} />
            建议的第一批工作
          </div>
          <div className="vc-preview-list">
            {preview.map((item) => (
              <div className="vc-preview-item" key={(item.name || "") + (item.task || "")}>
                <strong>{item.name}</strong>
                <span>{item.task}</span>
              </div>
            ))}
          </div>
          <span className="vc-context-note">AI 建议，确认后才会创建</span>
        </Card>
      ) : null}

      {suggestions.length > 0 ? (
        <Card className="vc-context-card">
          <div className="vc-context-card-title">
            <MessageSquare size={15} />
            可以继续问
          </div>
          <div className="vc-context-suggestions">
            {suggestions.map((item) => (
              <div className="vc-context-suggestion" key={item.title + item.prompt}>
                <strong>{item.title}</strong>
                <span>{item.prompt}</span>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <div className="vc-context-footnote">
        <CircleAlert size={14} />
        AI 建议会留在当前对话里，确认后再进入创建流程。
      </div>
    </aside>
  );
}

function AuthDialog({ mode, onClose, onSuccess }) {
  const [kind, setKind] = useState(mode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setKind(mode);
    setError("");
  }, [mode]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const path = kind === "register" ? "/api/register" : "/api/login";
    const body = {
      email: String(form.get("email") || "").trim(),
      password: String(form.get("password") || ""),
    };
    if (kind === "register") {
      body.name = body.email.split("@")[0] || "经营者";
      body.role = "operator";
    }
    try {
      const response = await fetch(path, {
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "登录服务暂不可用");
      await onSuccess(result);
    } catch (caught) {
      setError(errorText(caught) || "登录服务暂不可用");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="vc-modal-layer"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="vc-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="vc-auth-title">
        <Button className="vc-dialog-close" variant="ghost" size="icon" onClick={onClose} aria-label="关闭">
          <X size={17} />
        </Button>
        <div className="vc-auth-mark"><Sparkles size={20} /></div>
        <h2 id="vc-auth-title">{kind === "register" ? "创建经营者账号" : "登录经营空间"}</h2>
        <p>{kind === "register" ? "创建账号后继续管理企业空间和业务记录。" : "登录后继续管理企业空间和业务记录。"}</p>
        {error ? <div className="vc-auth-error" role="alert">{error}</div> : null}
        <AuthForm mode={kind} onSubmit={submit}>
          <Button className="vc-auth-submit" type={busy ? "button" : "submit"} disabled={busy}>
            {busy ? "请稍候…" : kind === "register" ? "注册" : "登录"}
          </Button>
          <p className="vc-auth-switch">
            {kind === "register" ? "已有账号？" : "还没有账号？"}
            <button type="button" onClick={() => setKind(kind === "register" ? "login" : "register")}>
              {kind === "register" ? "登录" : "注册"}
            </button>
          </p>
        </AuthForm>
      </section>
    </div>
  );
}

function SettingsDialog({ theme, onThemeChange, enterToSend, onEnterToSendChange, contextDefault, onContextDefaultChange, onClearHistory, onClose }) {
  return (
    <div className="vc-modal-layer" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="vc-settings-dialog" role="dialog" aria-modal="true" aria-labelledby="vc-settings-title">
        <div className="vc-settings-heading">
          <div>
            <span className="vc-eyebrow">工作台偏好</span>
            <h2 id="vc-settings-title">设置</h2>
          </div>
          <Button className="vc-dialog-close" variant="ghost" size="icon" onClick={onClose} aria-label="关闭设置">
            <X size={17} />
          </Button>
        </div>
        <div className="vc-settings-list">
          <section className="vc-settings-section">
            <div className="vc-settings-section-title"><SlidersHorizontal size={15} />外观</div>
            <div className="vc-settings-choice-row" role="group" aria-label="主题">
              {[
                ["system", <MonitorIcon key="system" />, "跟随系统"],
                ["light", <Sun size={15} key="light" />, "浅色"],
                ["dark", <Moon size={15} key="dark" />, "深色"],
              ].map(([value, icon, label]) => (
                <button className={"vc-settings-choice" + (theme === value ? " is-selected" : "")} key={value} type="button" onClick={() => onThemeChange(value)}>
                  {icon}<span>{label}</span>{theme === value ? <Check size={14} /> : null}
                </button>
              ))}
            </div>
          </section>
          <section className="vc-settings-section">
            <div className="vc-settings-section-title"><MessageSquare size={15} />对话</div>
            <label className="vc-settings-toggle-row">
              <span><strong>按 Enter 发送</strong><small>使用 Shift + Enter 换行</small></span>
              <input type="checkbox" checked={enterToSend} onChange={(event) => onEnterToSendChange(event.target.checked)} />
            </label>
            <label className="vc-settings-toggle-row">
              <span><strong>默认打开对话背景</strong><small>进入新对话时显示经营目标和模型状态</small></span>
              <input type="checkbox" checked={contextDefault} onChange={(event) => onContextDefaultChange(event.target.checked)} />
            </label>
          </section>
          <section className="vc-settings-section vc-settings-note-section">
            <div className="vc-settings-section-title"><CircleAlert size={15} />数据与隐私</div>
            <p>聊天历史按 Vercel AI Chatbot 的侧栏模式保存在当前浏览器中。对话服务本身不会在服务端留存提示词。</p>
            <Button className="vc-settings-clear" variant="outline" size="sm" onClick={onClearHistory}><TrashIcon width="14" height="14" />清除本机聊天历史</Button>
          </section>
        </div>
      </section>
    </div>
  );
}

function MonitorIcon() {
  return <span className="vc-monitor-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><rect x="2" y="2.5" width="12" height="8" rx="1.5" /><path d="M6 13.5h4M8 10.5v3" /></svg></span>;
}

function TrashIcon(props) {
  return <svg viewBox="0 0 16 16" aria-hidden="true" {...props}><path d="M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 8h5.8l.6-8M6.5 7v3.5M9.5 7v3.5" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function MoreHorizontalIcon(props) {
  return <svg viewBox="0 0 16 16" aria-hidden="true" {...props}><circle cx="3.25" cy="8" r="1" fill="currentColor" /><circle cx="8" cy="8" r="1" fill="currentColor" /><circle cx="12.75" cy="8" r="1" fill="currentColor" /></svg>;
}

function PencilIcon(props) {
  return <svg viewBox="0 0 16 16" aria-hidden="true" {...props}><path d="m10.9 2.8 2.3 2.3-7.6 7.6-3 .7.7-3 7.6-7.6ZM9.8 3.9l2.3 2.3" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function HistoryItem({ item, active, menuOpen, onSelect, onMenu, onRename, onDelete }) {
  return (
    <div className={"vc-history-row" + (active ? " is-active" : "")}>
      <button className="vc-history-item" type="button" onClick={onSelect} title={item.title}>
        <MessageSquare size={15} /><span>{item.title}</span>
      </button>
      <button className="vc-history-more" type="button" onClick={onMenu} aria-label={`${item.title} 操作`} aria-expanded={menuOpen}>
        <MoreHorizontalIcon width="15" height="15" />
      </button>
      {menuOpen ? (
        <div className="vc-history-popover" role="menu">
          <button type="button" role="menuitem" onClick={onRename}><PencilIcon width="14" height="14" />重命名</button>
          <button className="is-danger" type="button" role="menuitem" onClick={onDelete}><TrashIcon width="14" height="14" />删除对话</button>
        </div>
      ) : null}
    </div>
  );
}

function AccountMenu({ session, onLogin, onSettings, onLogout, onClearHistory }) {
  const [open, setOpen] = useState(false);
  const user = session?.user;
  if (!user) {
    return <Button className="vc-login-button" variant="ghost" onClick={onLogin}><LogIn size={15} />登录 / 注册</Button>;
  }
  const displayName = user.name || user.email || "经营者";
  const initials = Array.from(displayName.trim()).slice(0, 2).join("") || "经";
  return (
    <div className="vc-account-menu">
      <button className="vc-account-trigger" type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className="vc-account-avatar vc-account-avatar-colored">{initials}</span>
        <span className="vc-account-trigger-copy"><strong>{displayName}</strong><small>{user.email}</small></span>
        <ChevronUp className={open ? "is-open" : ""} size={15} />
      </button>
      {open ? (
        <div className="vc-account-popover" role="menu">
          <div className="vc-account-popover-user"><span className="vc-account-avatar vc-account-avatar-colored">{initials}</span><span><strong>{displayName}</strong><small>{user.email}</small></span></div>
          <div className="vc-menu-separator" />
          <button type="button" role="menuitem" onClick={() => { setOpen(false); onSettings(); }}><Settings2 size={15} />设置</button>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); onClearHistory(); }}><TrashIcon width="15" height="15" />清除本机历史</button>
          <div className="vc-menu-separator" />
          <button className="is-danger" type="button" role="menuitem" onClick={() => { setOpen(false); onLogout(); }}><LogOut size={15} />退出登录</button>
        </div>
      ) : null}
    </div>
  );
}

function ConfirmDialog({ title, description, onClose, onConfirm }) {
  return (
    <div className="vc-modal-layer" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="vc-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="vc-confirm-title">
        <h2 id="vc-confirm-title">{title}</h2><p>{description}</p>
        <div className="vc-confirm-actions"><Button variant="outline" onClick={onClose}>取消</Button><Button className="vc-danger-button" onClick={onConfirm}>确认删除</Button></div>
      </section>
    </div>
  );
}

function ReactSpace() {
  const [conversations, setConversations] = useState(() => loadConversations("guest"));
  const [activeId, setActiveId] = useState(() => loadConversations("guest")[0]?.id || "main");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(() => (
    typeof window === "undefined" || !window.matchMedia("(max-width: 860px)").matches
  ));
  const [contextOpen, setContextOpen] = useState(() => readBooleanSetting("jbr.space.context-default", false));
  const [authMode, setAuthMode] = useState("");
  const [session, setSession] = useState(null);
  const [historyQuery, setHistoryQuery] = useState("");
  const [historySearchOpen, setHistorySearchOpen] = useState(false);
  const [historyMenuId, setHistoryMenuId] = useState("");
  const [confirmAction, setConfirmAction] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [theme, setTheme] = useState(() => readStringSetting("jbr.space.theme", "system"));
  const [resolvedTheme, setResolvedTheme] = useState("light");
  const [enterToSend, setEnterToSend] = useState(() => readBooleanSetting("jbr.space.enter-send", true));
  const [contextDefault, setContextDefault] = useState(() => readBooleanSetting("jbr.space.context-default", false));
  const csrfRef = useRef("");
  const sessionPromiseRef = useRef(null);
  const historyOwnerRef = useRef("guest");
  const historyReadyRef = useRef(false);

  const conversation = conversations.find((item) => item.id === activeId) || conversations[0];
  const meta = conversation?.meta || null;
  const busy = busyId === activeId;
  const suggestions = Array.isArray(meta?.suggestions) ? meta.suggestions : [];

  const refreshSession = useCallback(async () => {
    const response = await fetch("/api/session", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.csrf) throw new Error(result.error || "会话初始化失败");
    csrfRef.current = result.csrf;
    setSession(result);
    return result.csrf;
  }, []);

  const ensureSession = useCallback(async (force = false) => {
    if (force) {
      csrfRef.current = "";
      sessionPromiseRef.current = null;
    }
    if (csrfRef.current) return csrfRef.current;
    if (!sessionPromiseRef.current) {
      sessionPromiseRef.current = refreshSession().finally(() => {
        sessionPromiseRef.current = null;
      });
    }
    return sessionPromiseRef.current;
  }, [refreshSession]);

  useEffect(() => {
    writeSetting("jbr.space.theme", theme);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateTheme = () => setResolvedTheme(theme === "system" ? (media.matches ? "dark" : "light") : theme);
    updateTheme();
    if (theme === "system") {
      media.addEventListener?.("change", updateTheme);
      return () => media.removeEventListener?.("change", updateTheme);
    }
    return undefined;
  }, [theme]);

  useEffect(() => {
    saveConversations(historyOwnerRef.current, conversations);
  }, [conversations]);

  useEffect(() => {
    const owner = historyOwner(session?.user);
    if (historyReadyRef.current && owner === historyOwnerRef.current) return;
    const previousOwner = historyOwnerRef.current;
    const stored = loadConversations(owner);
    setConversations((current) => {
      const hasMessages = current.some((item) => item.messages.length > 0);
      if (owner !== "guest" && previousOwner === "guest" && hasMessages && stored.every((item) => item.messages.length === 0)) {
        saveConversations(owner, current);
        return current;
      }
      return stored;
    });
    setActiveId((current) => stored.some((item) => item.id === current) ? current : stored[0]?.id || "main");
    historyOwnerRef.current = owner;
    historyReadyRef.current = true;
  }, [session?.user?.id, session?.user?.email]);

  useEffect(() => {
    document.title = "OpenMausBot · 我的生意";
    refreshSession().catch((caught) => setError(errorText(caught)));
  }, [refreshSession]);

  const updateConversation = useCallback((id, patch) => {
    setConversations((current) => current.map((item) => (
      item.id === id ? { ...item, ...patch, updatedAt: Date.now() } : item
    )));
  }, []);

  const syncSnapshot = useCallback((id, messages) => {
    setConversations((current) => current.map((item) => {
      if (item.id !== id) return item;
      const title = titleFor(messages);
      const sameMessages = item.messages.length === messages.length &&
        item.messages.every((message, index) => (
          message.id === messages[index]?.id && message.content === messages[index]?.content
        ));
      if (sameMessages && item.title === title) return item;
      return { ...item, messages, title, updatedAt: Date.now() };
    }));
  }, []);

  const setRuntimeRunning = useCallback((id, running) => {
    setBusyId((current) => {
      if (running) return id;
      return current === id ? "" : current;
    });
  }, []);

  const handleMeta = useCallback((id, result) => {
    updateConversation(id, { meta: result });
  }, [updateConversation]);

  const handleError = useCallback((message) => {
    if (message) setError(message);
  }, []);

  function startConversation() {
    const next = makeConversation();
    setConversations((current) => [next, ...current]);
    setActiveId(next.id);
    setError("");
    setBusyId("");
  }

  function selectConversation(id) {
    setActiveId(id);
    setError("");
    setBusyId("");
    if (window.matchMedia("(max-width: 780px)").matches) setSidebarOpen(false);
  }

  function deleteConversation(id) {
    setConversations((current) => {
      const next = current.filter((item) => item.id !== id);
      const replacement = next.length ? next : [makeConversation("main")];
      if (id === activeId) setActiveId(replacement[0].id);
      return replacement;
    });
    setHistoryMenuId("");
    setConfirmAction(null);
  }

  function renameConversation(id) {
    const item = conversations.find((entry) => entry.id === id);
    const nextTitle = window.prompt("重命名对话", item?.title || "新对话");
    if (nextTitle && nextTitle.trim()) updateConversation(id, { title: nextTitle.trim().slice(0, 80) });
    setHistoryMenuId("");
  }

  function clearHistory() {
    setSettingsOpen(false);
    setConfirmAction({ kind: "all", title: "清除本机聊天历史？", description: "这会删除当前浏览器保存的对话记录，无法恢复。" });
  }

  function confirmClearHistory() {
    try { window.localStorage.removeItem(historyStorageKey(historyOwnerRef.current)); } catch { /* optional */ }
    const next = makeConversation("main");
    setConversations([next]);
    setActiveId(next.id);
    setConfirmAction(null);
    setError("");
  }

  async function logout() {
    try {
      const response = await fetch("/api/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json", "Content-Type": "application/json", "X-CSRF-Token": await ensureSession() },
        body: "{}",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "退出登录失败");
      csrfRef.current = result.csrf || "";
      setSession({ ...result, user: null });
      historyReadyRef.current = false;
    } catch (caught) {
      setError(errorText(caught) || "退出登录失败");
    }
  }

  const statusLabel = getStatusLabel(busy, meta);
  const visibleConversations = conversations
    .filter((item) => item.messages.length > 0 && (!historyQuery.trim() || item.title.toLowerCase().includes(historyQuery.trim().toLowerCase()) || item.messages.some((message) => messageText(message).toLowerCase().includes(historyQuery.trim().toLowerCase()))))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const historyGroups = groupConversations(visibleConversations);

  return (
    <div className={`vc-shell vc-theme-${resolvedTheme}`}>
      {sidebarOpen ? (
        <button className="vc-mobile-scrim" type="button" aria-label="关闭侧栏" onClick={() => setSidebarOpen(false)} />
      ) : null}
      <aside className={"vc-sidebar" + (sidebarOpen ? "" : " is-closed")}>
        <div className="vc-sidebar-top">
          <div className="vc-brand">
            <span className="vc-brand-mark"><Sparkles size={16} /></span>
            <span>接班人</span>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)} aria-label="收起侧栏">
            <PanelLeftClose size={17} />
          </Button>
        </div>
        <Button className="vc-new-chat" variant="outline" onClick={startConversation}>
          <Plus size={15} />
          新对话
        </Button>
        <div className="vc-history-heading">
          <div className="vc-sidebar-label">最近对话</div>
          <button
            className={"vc-history-search-button" + (historySearchOpen ? " is-active" : "")}
            type="button"
            onClick={() => { setHistorySearchOpen((value) => !value); if (historySearchOpen) setHistoryQuery(""); }}
            aria-label="搜索历史"
            title="搜索历史"
          >
            <Search size={15} />
          </button>
        </div>
        {historySearchOpen ? (
          <div className="vc-history-search">
            <Search size={14} />
            <input value={historyQuery} onChange={(event) => setHistoryQuery(event.target.value)} placeholder="搜索对话" aria-label="搜索对话" autoFocus />
            {historyQuery ? <button type="button" onClick={() => setHistoryQuery("")} aria-label="清除搜索"><X size={13} /></button> : null}
          </div>
        ) : null}
        <div className="vc-chat-history">
          {historyGroups.length ? historyGroups.map((group) => (
            <div className="vc-history-group" key={group.label}>
              <div className="vc-history-group-label">{group.label}</div>
              {group.items.map((item) => (
                <HistoryItem
                  item={item}
                  active={item.id === activeId}
                  key={item.id}
                  menuOpen={historyMenuId === item.id}
                  onSelect={() => selectConversation(item.id)}
                  onMenu={() => setHistoryMenuId((current) => current === item.id ? "" : item.id)}
                  onRename={() => renameConversation(item.id)}
                  onDelete={() => setConfirmAction({ kind: "one", id: item.id, title: "删除这段对话？", description: "这会从当前浏览器移除这段聊天记录，无法恢复。" })}
                />
              ))}
            </div>
          )) : <div className="vc-history-empty">{historyQuery ? "没有匹配的对话" : "开始聊天后，历史记录会显示在这里"}</div>}
        </div>
        <Separator className="vc-sidebar-separator" />
        <div className="vc-sidebar-bottom">
          <AccountMenu session={session} onLogin={() => setAuthMode("login")} onSettings={() => setSettingsOpen(true)} onLogout={logout} onClearHistory={clearHistory} />
          <button className="vc-sidebar-settings-link" type="button" onClick={() => setSettingsOpen(true)}><Settings2 size={15} />工作台设置</button>
          <a className="vc-back-link" href="/factory">
            <PanelLeftOpen size={15} />
            返回生意大厅
          </a>
        </div>
      </aside>

      <section className="vc-main">
        <header className="vc-header">
          <div className="vc-header-left">
            {!sidebarOpen ? (
              <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)} aria-label="打开侧栏">
                <PanelLeftOpen size={18} />
              </Button>
            ) : null}
            <div>
              <div className="vc-header-kicker"><Sparkles size={13} />我的生意</div>
              <h1>经营顾问</h1>
            </div>
          </div>
          <div className="vc-header-actions">
            <Badge variant="secondary" className={"vc-status " + (busy ? "is-busy" : meta?.ready ? "is-ready" : "")}>
              <span />
              {statusLabel}
            </Badge>
            <Button variant="ghost" size="sm" onClick={() => setSettingsOpen(true)} aria-label="打开设置">
              <Settings2 size={14} />
              设置
            </Button>
            <Button variant="outline" size="sm" onClick={() => setContextOpen((value) => !value)}>
              {contextOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
              {contextOpen ? "收起背景" : "对话背景"}
            </Button>
          </div>
        </header>

        <div className={"vc-body" + (contextOpen ? "" : " without-context")}>
          <section className="vc-chat-pane">
            <AssistantSpaceRuntime
              key={conversation.id}
              conversation={conversation}
              ensureSession={ensureSession}
              onMeta={handleMeta}
              onError={handleError}
              onSnapshot={syncSnapshot}
              onRunning={setRuntimeRunning}
              error={error}
              suggestions={suggestions}
              enterToSend={enterToSend}
              onClearError={() => setError("")}
            />
          </section>
          {contextOpen ? <ContextPanel meta={meta} onClose={() => setContextOpen(false)} /> : null}
        </div>
      </section>
      {authMode ? (
        <AuthDialog
          mode={authMode}
          onClose={() => setAuthMode("")}
          onSuccess={async () => {
            setAuthMode("");
            csrfRef.current = "";
            await refreshSession().catch((caught) => setError(errorText(caught)));
          }}
        />
      ) : null}
      {settingsOpen ? (
        <SettingsDialog
          theme={theme}
          onThemeChange={setTheme}
          enterToSend={enterToSend}
          onEnterToSendChange={(value) => { setEnterToSend(value); writeSetting("jbr.space.enter-send", value); }}
          contextDefault={contextDefault}
          onContextDefaultChange={(value) => { setContextDefault(value); setContextOpen(value); writeSetting("jbr.space.context-default", value); }}
          onClearHistory={clearHistory}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}
      {confirmAction ? (
        <ConfirmDialog
          title={confirmAction.title}
          description={confirmAction.description}
          onClose={() => { setConfirmAction(null); setHistoryMenuId(""); }}
          onConfirm={() => confirmAction.kind === "all" ? confirmClearHistory() : deleteConversation(confirmAction.id)}
        />
      ) : null}
    </div>
  );
}

function OnboardingEmpty({ onSuggestion }) {
  const prompts = [
    "我有产能，但缺少海外渠道",
    "帮我找到适合工厂参与的海外生意",
    "我想同时做 B2B、DTC 和一件代发",
  ];
  return (
    <div className="vc-empty sp-react-empty">
      <div className="vc-empty-mark"><Sparkles size={21} /></div>
      <span className="vc-eyebrow">OpenMausBot</span>
      <h2>先说说你想做的生意</h2>
      <p>我会先理解目标，再和你一起确定空间、部门和每个 Agent 的职责。</p>
      <div className="vc-starter-grid">
        {prompts.map((prompt) => (
          <ThreadPrimitive.Suggestion key={prompt} prompt={prompt} send className="vc-starter">
            <span className="vc-starter-icon"><Target size={15} /></span>
            <span>{prompt}</span>
          </ThreadPrimitive.Suggestion>
        ))}
      </div>
      {onSuggestion ? <button type="button" className="sp-react-skip" onClick={onSuggestion}>也可以直接输入</button> : null}
    </div>
  );
}

function OnboardingResultCard({ model, onAction }) {
  const [email, setEmail] = useState(model.ownerEmail || "");
  useEffect(() => setEmail(model.ownerEmail || ""), [model.ownerEmail]);
  const proposal = model.proposal;
  if (!proposal) return null;
  const preview = Array.isArray(proposal.preview) ? proposal.preview : [];
  const action = () => {
    if (!model.preparing) return onAction?.("prepareTeam");
    if (!model.hasData) return onAction?.("login");
    return onAction?.("startTeam", email.trim());
  };
  return (
    <Card className="sp-react-result-card">
      <div className="sp-react-result-head">
        <span className="sp-react-result-icon"><Sparkles size={15} /></span>
        <div><span className="vc-eyebrow">AI 建议</span><strong>{preview.length ? "建议小组" : "经营目标"}</strong></div>
      </div>
      <p className="sp-react-result-goal">{proposal.goal}</p>
      {preview.length ? (
        <div className="sp-react-preview-list">
          {preview.map((item) => <div className="sp-react-preview-item" key={(item.name || "") + (item.task || "")}><strong>{item.name}</strong><span>{item.task}</span></div>)}
        </div>
      ) : null}
      {!model.preparing ? <p className="sp-react-result-note">确认后才会创建企业空间和 Agent。</p> : null}
      {model.preparing && !model.hasData ? <p className="sp-react-result-note">登录后继续，当前对话内容会保留。</p> : null}
      {model.preparing && model.hasData ? (
        <label className="sp-react-email-field"><span>OpenMausBot 登录邮箱</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="接收验证码的邮箱" maxLength={254} /></label>
      ) : null}
      <Button className="sp-react-result-action" type="button" onClick={action} disabled={model.busy || (model.preparing && model.hasData && !email.trim())}>
        {model.busy ? "正在提交…" : !model.preparing ? "组建我的团队" : !model.hasData ? "登录并继续" : "确认创建空间"}
      </Button>
      {model.preparing && model.hasData ? <button type="button" className="sp-react-cancel" onClick={() => onAction?.("cancelTeam")}>继续聊</button> : null}
    </Card>
  );
}

function createOnboardingAdapter({ onSend, onError }) {
  return {
    async *run({ messages }) {
      const latest = [...messages].reverse().find((message) => message.role === "user");
      const text = messageText(latest).trim();
      if (!text) throw new Error("请先写下你想说的内容。");
      try {
        const result = await onSend(text);
        const reply = String(result?.reply || "我还需要更多信息来继续。");
        yield { content: [{ type: "text", text: reply }] };
      } catch (error) {
        onError?.(errorText(error));
        throw error;
      }
    },
  };
}

function OnboardingChatSurface({ model = {}, onSend, onAction }) {
  const initialMessages = useMemo(() => toInitialMessages(model.turns || []), [model.id]);
  const adapter = useMemo(() => createOnboardingAdapter({ onSend, onError: model.onError }), [model.id, onSend, model.onError]);
  const runtime = useLocalRuntime(adapter, { initialMessages });
  const resultCard = <OnboardingResultCard model={model} onAction={onAction} />;
  return (
    <div className="sp-react-chat">
      <AssistantRuntimeProvider runtime={runtime}>
        <RuntimeObserver conversationId={model.id || "onboarding"} onSnapshot={() => {}} onRunning={() => {}} />
        <AssistantThread
          error={model.error || ""}
          suggestions={Array.isArray(model.suggestions) ? model.suggestions : []}
          onClearError={() => onAction?.("clearError")}
          enterToSend
          emptyState={<OnboardingEmpty />}
          resultCard={resultCard}
          composerPlaceholder={model.turns?.length ? "继续聊，或者换个想法…" : "说说你的产品，或最近在想的事…"}
        />
      </AssistantRuntimeProvider>
    </div>
  );
}

function ReplayCard({ event, onAction }) {
  if (event.kind === "user") return <article className="sp-msg is-user"><div className="sp-msg-body"><p>{event.text}</p></div></article>;
  const actor = event.kind === "agent" ? (event.agentName || "经营团队") : (event.kind === "system" ? "系统状态" : "OpenMausBot");
  const body = (() => {
    if (event.kind === "department") {
      return <section className="sp-chat-card is-department"><header><Sparkles size={18} /><b>{event.title}</b><small>部门已加入</small></header><p>{event.detail}</p>{event.businesses?.length ? <p>{event.businesses.join("、")}</p> : null}</section>;
    }
    if (event.kind === "plan") {
      return <section className="sp-chat-card is-plan"><header><Target size={18} /><b>{event.title || "AI 分工方案"}</b><small>AI 分工方案</small></header>{event.businesses?.map((business) => <div className="sp-react-plan-business" key={business.id || business.name}><strong>{business.name}</strong>{business.region || business.mode ? <span>{[business.region, business.mode, business.brand].filter(Boolean).join(" · ")}</span> : null}<ul>{(business.departments || []).map((department) => <li key={department.id || department.name}><b>{department.name}</b>{department.purpose ? <span> · {department.purpose}</span> : null}{department.agents?.map((agent) => <em key={agent.id || agent.name}>{[agent.name, agent.title].filter(Boolean).join(" · ")}</em>)}</li>)}</ul></div>)}</section>;
    }
    if (event.kind === "agent") {
      const result = event.result;
      return <><p>{event.text}</p>{result?.title && result.items?.length ? <section className="sp-chat-card is-result"><header><Check size={18} /><b>{result.title}</b><small>AI 草案</small></header>{result.kind === "draft" ? <div className="sp-result-draft">{result.items.map((item) => <p key={item}>{item}</p>)}</div> : <ul>{result.items.map((item) => <li key={item}>{item}</li>)}</ul>}{result.next_step ? <p>下一步建议 · {result.next_step}</p> : null}<div className="sp-chat-actions"><button type="button" className="textbtn" onClick={() => onAction?.("copyResult", event.key)}>复制草案</button>{event.agentId ? <button type="button" className="textbtn" onClick={() => onAction?.("askAgent", event.agentId)}>追问{event.agentName}</button> : null}</div></section> : null}</>;
    }
    if (event.kind === "receipt") return <details className="sp-chat-preset" open={false}><summary>{event.title} · {event.items?.length || 0} 条记录 <ChevronUp size={15} /></summary><dl className="sp-preset">{event.items?.map((item) => <div key={item.id || item.title}><dt>{item.when || ""}</dt><dd>{item.title}{item.detail && item.detail !== item.title ? ` · ${item.detail}` : ""}</dd></div>)}</dl></details>;
    if (event.kind === "approval") return <section className="sp-chat-card is-gate"><header><CircleAlert size={18} /><b>{event.title}</b><small>{event.statusLabel}</small></header><p>{event.detail}</p>{event.proposedAction ? <p>拟执行的事项 · {event.proposedAction}</p> : null}{event.pending ? <div className="sp-chat-actions"><button type="button" className="act second" onClick={() => onAction?.("approval", event.id, "approved")}>批准</button><button type="button" className="textbtn" onClick={() => onAction?.("approval", event.id, "rejected")}>驳回</button></div> : event.note ? <p>{event.note}</p> : null}</section>;
    return <p>{event.text || event.title}</p>;
  })();
  return <article className={`sp-msg is-${event.kind === "agent" ? "agent" : "bot"}`} data-message={event.key || event.id}><span className="sp-msg-face c0">{event.kind === "agent" ? String(actor).slice(0, 2) : <Sparkles size={17} />}</span><div className="sp-msg-body"><div className="sp-msg-author"><b>{actor}</b>{event.role ? <small>{event.role}</small> : null}</div>{body}</div></article>;
}

function replayRuntimeAdapter() {
  return { async *run() { yield { content: [{ type: "text", text: "" }] }; } };
}

function ReplaySurface({ model = {}, onAction }) {
  const adapter = useMemo(() => replayRuntimeAdapter(), []);
  const runtime = useLocalRuntime(adapter, { initialMessages: [] });
  return <div className="sp-react-replay"><AssistantRuntimeProvider runtime={runtime}><ThreadPrimitive.Root className="sp-replay-thread"><ThreadPrimitive.Viewport className="sp-replay-viewport"><div className="sp-replay-content">{(model.events || []).map((event) => <ReplayCard key={event.key || event.id} event={event} onAction={onAction} />)}{model.current ? <ReplayCard event={model.current} onAction={onAction} /> : null}{(model.approvals || []).map((event) => <ReplayCard key={event.id} event={{ ...event, kind: "approval" }} onAction={onAction} />)}</div></ThreadPrimitive.Viewport></ThreadPrimitive.Root></AssistantRuntimeProvider></div>;
}

function OnboardingContextPanel({ model = {} }) {
  const steps = Array.isArray(model.steps) ? model.steps : [];
  const departments = Array.isArray(model.departments) ? model.departments : [];
  const status = model.statusText || "正在准备";
  return (
    <div className="sp-context-fallback jbr-react-context" data-react-context="onboarding">
      <header className="sp-context-header">
        <div>
          <span className="sp-context-eyebrow">组建上下文</span>
          <h2>{model.teamName || "经营空间"}</h2>
        </div>
        <span className="sp-context-status" data-status={model.status || "planning"}>{status}</span>
      </header>
      <section className="sp-context-block sp-context-goal">
        <span>当前经营目标</span>
        <p>{model.goal || "还没有保存经营目标"}</p>
      </section>
      <section className="sp-context-block">
        <div className="sp-context-title"><b>组建进度</b><small>{steps.filter((step) => step.done).length}/{steps.length}</small></div>
        <ol className="sp-context-steps">
          {steps.map((step, index) => (
            <li className={(step.done ? "is-done " : "") + (step.current ? "is-current" : "")} key={step.label || index}>
              <i className="sp-context-step-dot">{step.done ? <Check size={12} /> : index + 1}</i>
              <div><b>{step.label}</b><small>{step.detail}</small></div>
            </li>
          ))}
        </ol>
      </section>
      <section className="sp-context-block">
        <div className="sp-context-title"><b>正在加入的团队</b><small>{model.departmentCount || 0} 个部门 · {model.agentCount || 0} 位 Agent</small></div>
        <div className="sp-context-teams">
          {departments.length ? departments.map((department) => (
            <div className="sp-context-team" key={department.id || department.name}>
              <div className="sp-context-team-head">
                <i className="sp-context-icon"><Sparkles size={14} /></i>
                <div><b>{department.name}</b><small>正在负责这部分业务</small></div>
              </div>
              {department.agents?.length ? (
                <div className="sp-context-agents">
                  {department.agents.map((agent) => <span className="sp-context-agent" key={agent.id || agent.name}><i className="sp-context-avatar">{String(agent.name || "A").slice(0, 1)}</i>{agent.name}</span>)}
                </div>
              ) : <p className="sp-context-muted">成员将在真实回执后显示。</p>}
            </div>
          )) : <p className="sp-context-muted">部门将在确认方案后加入。</p>}
        </div>
      </section>
    </div>
  );
}

const contextRoots = new WeakMap();
const chatRoots = new WeakMap();
const replayRoots = new WeakMap();
const commerceRoots = new WeakMap();

function renderContext(node, model) {
  if (!node) return;
  let root = contextRoots.get(node);
  if (!root) {
    root = createRoot(node);
    contextRoots.set(node, root);
  }
  root.render(<OnboardingContextPanel model={model} />);
}

function renderChat(node, model, callbacks = {}) {
  if (!node) return;
  let root = chatRoots.get(node);
  if (!root) {
    root = createRoot(node);
    chatRoots.set(node, root);
  }
  root.render(<OnboardingChatSurface model={model} onSend={callbacks.onSend} onAction={callbacks.onAction} />);
}

function renderReplay(node, model, callbacks = {}) {
  if (!node) return;
  let root = replayRoots.get(node);
  if (!root) {
    root = createRoot(node);
    replayRoots.set(node, root);
  }
  root.render(<ReplaySurface model={model} onAction={callbacks.onAction} />);
}

function renderCommerce(node, model) {
  if (!node) return;
  let root = commerceRoots.get(node);
  if (!root) {
    root = createRoot(node);
    commerceRoots.set(node, root);
  }
  root.render(<CommercePanel model={model} />);
}

function unmountCommerce(node) {
  const root = commerceRoots.get(node);
  if (!root) return;
  root.unmount();
  commerceRoots.delete(node);
}

function mountFullApp() {
  if (window.location.pathname !== "/space") return;
  document.documentElement.classList.add("jbr-space-app");
  const root = document.getElementById("main") || document.getElementById("react-space-root");
  if (root) createRoot(root).render(<ReactSpace />);
}

// The business space keeps its existing server-backed flow and enhances the
// context pane with React. The complete assistant-ui surface remains available
// behind an explicit flag while the migration is rolled out incrementally.
if (typeof window !== "undefined") {
  window.JBRReactSpace = { renderContext, renderChat, renderReplay, renderCommerce, unmountCommerce, mountFullApp };
  if (window.__JBR_REACT_FULL_APP__) mountFullApp();
}
