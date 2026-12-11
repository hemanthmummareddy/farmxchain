import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Leaf,
  Menu,
  MessageSquarePlus,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import Farmerlayout from "../../Layouts/Farmerlayout";
import { sendAdvisorMessage } from "../../services/aiAdvisorService";
import "./AIAdvisor.css";

const STORAGE_KEY = "farmx_ai_conversations";
const EMPTY_MESSAGES = [];
const LANGUAGES = [
  { value: "English", label: "English" },
  { value: "Telugu", label: "తెలుగు" },
  { value: "Hindi", label: "हिन्दी" },
];
const SUGGESTIONS = [
  "🌾 Why are my rice leaves turning yellow?",
  "🐛 How can I control pests naturally?",
  "🌱 Which fertilizer is suitable for my crop?",
  "💧 How can I improve irrigation?",
  "🍅 How do I identify crop diseases?",
];

const createId = () =>
  window.crypto?.randomUUID?.() ||
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const readConversations = () => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return [];
  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Could not read saved AI conversations.", error);
    return [];
  }
};

const persistableConversation = (conversation) => ({
  ...conversation,
  messages: conversation.messages.map(({ imagePreview, ...message }) => message),
});

const formatInlineMarkdown = (text, keyPrefix) => {
  const fragments = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return fragments.map((fragment, index) => {
    if (fragment.startsWith("**") && fragment.endsWith("**")) {
      return <strong key={`${keyPrefix}-${index}`}>{fragment.slice(2, -2)}</strong>;
    }
    if (fragment.startsWith("`") && fragment.endsWith("`")) {
      return <code key={`${keyPrefix}-${index}`}>{fragment.slice(1, -1)}</code>;
    }
    if (fragment.startsWith("*") && fragment.endsWith("*")) {
      return <em key={`${keyPrefix}-${index}`}>{fragment.slice(1, -1)}</em>;
    }
    return fragment;
  });
};

const renderMarkdown = (content) => {
  const lines = content.split(/\r?\n/);
  const blocks = [];
  let listItems = [];
  let listType = null;

  const flushList = () => {
    if (!listItems.length) return;
    const List = listType === "ordered" ? "ol" : "ul";
    blocks.push(
      <List key={`list-${blocks.length}`}>
        {listItems.map((item, index) => (
          <li key={`item-${index}`}>{formatInlineMarkdown(item, `list-${index}`)}</li>
        ))}
      </List>
    );
    listItems = [];
    listType = null;
  };

  lines.forEach((line, index) => {
    const unordered = line.match(/^\s*[-*]\s+(.+)/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)/);
    if (unordered || ordered) {
      const nextType = ordered ? "ordered" : "unordered";
      if (listType && listType !== nextType) flushList();
      listType = nextType;
      listItems.push((ordered || unordered)[1]);
      return;
    }
    flushList();
    const heading = line.match(/^(#{1,3})\s+(.+)/);
    if (heading) {
      const Tag = `h${Math.min(heading[1].length + 1, 4)}`;
      blocks.push(
        <Tag key={`heading-${index}`}>
          {formatInlineMarkdown(heading[2], `heading-${index}`)}
        </Tag>
      );
    } else if (line.trim()) {
      blocks.push(
        <p key={`paragraph-${index}`}>
          {formatInlineMarkdown(line, `paragraph-${index}`)}
        </p>
      );
    }
  });
  flushList();
  return blocks;
};

const getConversationGroup = (timestamp) => {
  const date = new Date(timestamp);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  if (date >= today) return "Today";
  if (date >= yesterday) return "Yesterday";
  if (date >= sevenDaysAgo) return "Previous 7 days";
  return "Older";
};

const AIAdvisor = () => {
  const [conversations, setConversations] = useState(readConversations);
  const [activeId, setActiveId] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(() => window.innerWidth > 1200);
  const [historySearch, setHistorySearch] = useState("");
  const [language, setLanguage] = useState("English");
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [sending, setSending] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState(null);
  const messagesEndRef = useRef(null);
  const composerRef = useRef(null);
  const fileInputRef = useRef(null);
  const attachmentFiles = useRef({});

  const activeConversation = conversations.find(({ id }) => id === activeId) || null;
  const messages = activeConversation?.messages || EMPTY_MESSAGES;

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(conversations.map(persistableConversation))
      );
    } catch (error) {
      console.error("Could not save AI conversations.", error);
      toast.error("Conversation history could not be saved on this device.");
    }
  }, [conversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;
    composer.style.height = "auto";
    composer.style.height = `${Math.min(composer.scrollHeight, 132)}px`;
  }, [draft]);

  const groupedConversations = useMemo(() => {
    const search = historySearch.trim().toLowerCase();
    return conversations
      .filter((conversation) =>
        `${conversation.title} ${conversation.messages
          .map(({ content }) => content)
          .join(" ")}`
          .toLowerCase()
          .includes(search)
      )
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .reduce((groups, conversation) => {
        const group = getConversationGroup(conversation.updatedAt);
        groups[group] = [...(groups[group] || []), conversation];
        return groups;
      }, {});
  }, [conversations, historySearch]);

  const createConversation = () => {
    const now = new Date().toISOString();
    const conversation = {
      id: createId(),
      title: "New conversation",
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    setConversations((previous) => [conversation, ...previous]);
    setActiveId(conversation.id);
    return conversation;
  };

  const updateConversation = (conversationId, update) => {
    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              ...update,
              updatedAt: new Date().toISOString(),
            }
          : conversation
      )
    );
  };

  const clearAttachment = () => {
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file to attach.");
      event.target.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Crop images must be 10 MB or smaller.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        toast.error("Could not preview the selected crop image.");
        return;
      }
      clearAttachment();
      setAttachment({
        file,
        name: file.name,
        mimeType: file.type,
        size: file.size,
        preview: reader.result,
      });
    };
    reader.onerror = () => toast.error("Could not read the selected crop image.");
    reader.readAsDataURL(file);
  };

  const sendMessage = async (text = draft, selectedAttachment = attachment) => {
    const message = text.trim();
    if ((!message && !selectedAttachment) || sending) return;

    const conversation = activeConversation || createConversation();
    const userMessage = {
      id: createId(),
      role: "user",
      content: message || "Please diagnose this crop image.",
      createdAt: new Date().toISOString(),
      ...(selectedAttachment
        ? {
            attachment: {
              name: selectedAttachment.name,
              mimeType: selectedAttachment.mimeType,
              size: selectedAttachment.size,
            },
            imagePreview: selectedAttachment.preview,
          }
        : {}),
    };
    const assistantMessage = {
      id: createId(),
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
      loading: true,
    };
    const updatedMessages = [...conversation.messages, userMessage, assistantMessage];
    const title =
      conversation.messages.length === 0
        ? userMessage.content.slice(0, 52) || "Crop image diagnosis"
        : conversation.title;

    if (selectedAttachment) attachmentFiles.current[userMessage.id] = selectedAttachment.file;
    setConversations((previous) => {
      const exists = previous.some(({ id }) => id === conversation.id);
      const updated = {
        ...conversation,
        title,
        updatedAt: new Date().toISOString(),
        messages: updatedMessages,
      };
      return exists
        ? previous.map((item) => (item.id === conversation.id ? updated : item))
        : [updated, ...previous];
    });
    setActiveId(conversation.id);
    setDraft("");
    if (selectedAttachment === attachment) clearAttachment();
    setSending(true);

    try {
      const context = conversation.messages
        .filter((item) => !item.error && !item.loading)
        .slice(-20)
        .map(({ role, content }) => ({ role, content }));
      const response = await sendAdvisorMessage({
        conversationId: conversation.id,
        message: userMessage.content,
        language,
        conversationContext: context,
        image: selectedAttachment?.file || null,
      });
      updateConversation(conversation.id, {
        id: response.conversationId || conversation.id,
        messages: updatedMessages.map((item) =>
          item.id === assistantMessage.id
            ? {
                ...item,
                content: response.answer,
                sources: Array.isArray(response.sources) ? response.sources : [],
                diagnosis: response.diagnosis || null,
                loading: false,
              }
            : item
        ),
      });
      if (response.conversationId && response.conversationId !== conversation.id) {
        setActiveId(response.conversationId);
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.error ||
        error.response?.data?.detail ||
        error.response?.data?.message ||
        error.message ||
        "The advisor could not respond. Please try again.";
      updateConversation(conversation.id, {
        messages: updatedMessages.map((item) =>
          item.id === assistantMessage.id
            ? { ...item, content: errorMessage, loading: false, error: true }
            : item
        ),
      });
      toast.error(errorMessage);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage();
  };

  const handleComposerKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  const handleCopy = async (message) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedMessageId(message.id);
      window.setTimeout(() => setCopiedMessageId(null), 1500);
    } catch (error) {
      console.error("Could not copy the AI response.", error);
      toast.error("Could not copy the response.");
    }
  };

  const handleRegenerate = async (messageIndex) => {
    const assistantMessage = messages[messageIndex];
    const userMessage = messages[messageIndex - 1];
    if (!userMessage || userMessage.role !== "user" || sending) return;
    const savedImage = attachmentFiles.current[userMessage.id];
    if (userMessage.attachment && !savedImage) {
      toast.error(
        "The original image is no longer available. Upload it in a new message to repeat the diagnosis."
      );
      return;
    }

    setSending(true);
    const retryMessages = messages.map((item) =>
      item.id === assistantMessage.id
        ? { ...item, content: "", loading: true, error: false }
        : item
    );
    updateConversation(activeConversation.id, { messages: retryMessages });
    try {
      const response = await sendAdvisorMessage({
        conversationId: activeConversation.id,
        message: userMessage.content,
        language,
        conversationContext: messages
          .slice(0, messageIndex - 1)
          .filter((item) => !item.error && !item.loading)
          .slice(-20)
          .map(({ role, content }) => ({ role, content })),
        image: savedImage || null,
      });
      updateConversation(activeConversation.id, {
        id: response.conversationId || activeConversation.id,
        messages: retryMessages.map((item) =>
          item.id === assistantMessage.id
            ? {
                ...item,
                content: response.answer,
                sources: Array.isArray(response.sources) ? response.sources : [],
                diagnosis: response.diagnosis || null,
                loading: false,
              }
            : item
        ),
      });
    } catch (error) {
      const errorMessage =
        error.response?.data?.error ||
        error.response?.data?.detail ||
        error.response?.data?.message ||
        error.message ||
        "The advisor could not regenerate this response.";
      updateConversation(activeConversation.id, {
        messages: retryMessages.map((item) =>
          item.id === assistantMessage.id
            ? { ...item, content: errorMessage, loading: false, error: true }
            : item
        ),
      });
      toast.error(errorMessage);
    } finally {
      setSending(false);
    }
  };

  const renameConversation = (conversation) => {
    const title = window.prompt("Rename conversation", conversation.title);
    if (title?.trim()) updateConversation(conversation.id, { title: title.trim() });
  };

  const deleteConversation = (conversation) => {
    if (!window.confirm(`Delete "${conversation.title}"?`)) return;
    conversation.messages.forEach((message) => {
      delete attachmentFiles.current[message.id];
    });
    setConversations((previous) =>
      previous.filter(({ id }) => id !== conversation.id)
    );
    if (activeId === conversation.id) setActiveId(null);
  };

  const clearConversation = () => {
    if (!activeConversation || !messages.length) return;
    if (!window.confirm("Clear all messages in this conversation?")) return;
    messages.forEach((message) => {
      delete attachmentFiles.current[message.id];
    });
    updateConversation(activeConversation.id, {
      title: "New conversation",
      messages: [],
    });
  };

  return (
    <Farmerlayout>
      <section className="ai-advisor">
        <aside
          className={`ai-history ${historyOpen ? "is-open" : "is-collapsed"}`}
        >
          <div className="ai-history-heading">
            <div>
              <span className="ai-eyebrow">YOUR FARMING ASSISTANT</span>
              <h2>Conversations</h2>
            </div>
            <button
              type="button"
              className="ai-icon-button ai-history-close"
              onClick={() => setHistoryOpen(false)}
              aria-label="Close conversation history"
            >
              <X size={18} />
            </button>
          </div>
          <button type="button" className="ai-new-chat" onClick={createConversation}>
            <MessageSquarePlus size={17} />
            <span>New chat</span>
          </button>
          <label className="ai-history-search">
            <Search size={16} />
            <input
              value={historySearch}
              onChange={(event) => setHistorySearch(event.target.value)}
              placeholder="Search conversations"
              aria-label="Search conversations"
            />
          </label>
          <div className="ai-history-list">
            {Object.entries(groupedConversations).map(([group, entries]) => (
              <section key={group} className="ai-history-group">
                <h3>{group}</h3>
                {entries.map((conversation) => (
                  <div
                    className={`ai-history-item ${
                      activeId === conversation.id ? "is-active" : ""
                    }`}
                    key={conversation.id}
                  >
                    <button
                      type="button"
                      className="ai-history-title"
                      onClick={() => setActiveId(conversation.id)}
                    >
                      <span>{conversation.title}</span>
                      <small>
                        {conversation.messages.length
                          ? `${conversation.messages.length} messages`
                          : "No messages"}
                      </small>
                    </button>
                    <div className="ai-history-actions">
                      <button
                        type="button"
                        onClick={() => renameConversation(conversation)}
                        aria-label={`Rename ${conversation.title}`}
                        title="Rename"
                      >
                        <span className="ai-edit-mark">✎</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteConversation(conversation)}
                        aria-label={`Delete ${conversation.title}`}
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </section>
            ))}
            {Object.keys(groupedConversations).length === 0 && (
              <p className="ai-history-empty">Your conversations will appear here.</p>
            )}
          </div>
          <p className="ai-history-note">Conversation history is saved on this device.</p>
        </aside>

        {historyOpen && (
          <button
            type="button"
            className="ai-history-backdrop"
            onClick={() => setHistoryOpen(false)}
            aria-label="Close conversation history"
          />
        )}

        <div className="ai-chat">
          <header className="ai-chat-header">
            <div className="ai-header-title">
              <button
                type="button"
                className="ai-icon-button ai-history-toggle"
                onClick={() => setHistoryOpen((open) => !open)}
                aria-label={historyOpen ? "Hide conversation history" : "Show conversation history"}
              >
                {historyOpen ? <ChevronLeft size={19} /> : <Menu size={19} />}
              </button>
              <div className="ai-brand-mark">
                <Leaf size={19} />
              </div>
              <div>
                <h1>FarmChainX Krishi AI</h1>
                <span>
                  {activeConversation?.title || "Your farming assistant"}
                </span>
              </div>
            </div>
            <div className="ai-header-actions">
              <label className="ai-language-select">
                <span>Language</span>
                <select
                  value={language}
                  onChange={(event) => setLanguage(event.target.value)}
                  aria-label="Advisor response language"
                >
                  {LANGUAGES.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} />
              </label>
              {messages.length > 0 && (
                <button
                  type="button"
                  className="ai-icon-button"
                  onClick={clearConversation}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>
          </header>

          <div className="ai-messages">
            {messages.length === 0 ? (
              <div className="ai-welcome">
                <div className="ai-welcome-illustration" aria-hidden="true">
                  <div className="ai-welcome-orbit ai-welcome-orbit-one" />
                  <div className="ai-welcome-orbit ai-welcome-orbit-two" />
                  <div className="ai-welcome-icon">
                    <Leaf size={28} />
                    <span>✦</span>
                  </div>
                </div>
                <span className="ai-eyebrow">FARMCHAINX · CROP ADVISOR</span>
                <h2>Welcome to FarmChainX Krishi AI 🌱</h2>
                <p className="ai-welcome-description">
                  Your intelligent agricultural assistant. Ask questions, upload crop
                  images and receive reliable farming guidance.
                </p>
                <span className="ai-suggestions-label">A few things you can ask</span>
                <div className="ai-suggestions">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      type="button"
                      key={suggestion}
                      disabled={sending}
                      onClick={() => sendMessage(suggestion.replace(/^[^ ]+ /, ""), null)}
                    >
                      {suggestion}
                      <ChevronRight size={15} />
                    </button>
                  ))}
                </div>
                <span className="ai-welcome-footnote">
                  Guidance is AI-generated. Confirm treatments with a local expert.
                </span>
              </div>
            ) : (
              <div className="ai-message-list">
                {messages.map((message, index) => (
                  <article
                    key={message.id}
                    className={`ai-message ai-message-${message.role} ${
                      message.error ? "has-error" : ""
                    }`}
                  >
                    {message.role === "assistant" && (
                      <div className="ai-message-avatar">
                        {message.error ? <Bot size={17} /> : <Leaf size={17} />}
                      </div>
                    )}
                    <div className="ai-message-body">
                      {message.role === "user" ? (
                        <div className="ai-user-bubble">
                          {message.imagePreview && (
                            <img
                              className="ai-user-image"
                              src={message.imagePreview}
                              alt={`Uploaded crop: ${message.attachment.name}`}
                            />
                          )}
                          {message.content && <p>{message.content}</p>}
                          {message.attachment && !message.imagePreview && (
                            <span className="ai-image-name">
                              <Paperclip size={14} /> {message.attachment.name}
                            </span>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="ai-answer">
                            {message.loading ? (
                              <div className="ai-loading" aria-label="Krishi AI is responding">
                                <span />
                                <span />
                                <span />
                                <small>Krishi AI is thinking…</small>
                              </div>
                            ) : (
                              renderMarkdown(message.content)
                            )}
                          </div>
                          {!message.loading && !message.error && (
                            <>
                              {message.sources?.length > 0 && (
                                <details className="ai-sources">
                                  <summary>📚 Sources used</summary>
                                  <ul>
                                    {message.sources.map((source, sourceIndex) => (
                                      <li key={`${source.documentTitle}-${sourceIndex}`}>
                                        <strong>{source.documentTitle}</strong>
                                        {source.organization && (
                                          <span>{source.organization}</span>
                                        )}
                                        {(source.page || source.section) && (
                                          <span>
                                            {[source.page && `Page ${source.page}`, source.section]
                                              .filter(Boolean)
                                              .join(" · ")}
                                          </span>
                                        )}
                                        {source.url && /^https?:\/\//i.test(source.url) && (
                                          <a
                                            href={source.url}
                                            target="_blank"
                                            rel="noreferrer"
                                          >
                                            View source
                                          </a>
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                </details>
                              )}
                              {message.diagnosis && (
                                <span className="ai-diagnosis-badge">
                                  Image diagnosis{message.diagnosis.condition
                                    ? ` · ${message.diagnosis.condition}`
                                    : ""}
                                </span>
                              )}
                              <div className="ai-answer-actions">
                                <button
                                  type="button"
                                  onClick={() => handleCopy(message)}
                                  title="Copy response"
                                  aria-label="Copy response"
                                >
                                  {copiedMessageId === message.id ? (
                                    <Check size={14} />
                                  ) : (
                                    <Copy size={14} />
                                  )}
                                  {copiedMessageId === message.id ? "Copied" : "Copy"}
                                </button>
                                {index === messages.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRegenerate(index)}
                                    disabled={sending}
                                    title="Regenerate response"
                                    aria-label="Regenerate response"
                                  >
                                    <RefreshCw size={14} /> Regenerate
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </article>
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          <div className="ai-composer-wrap">
            {attachment && (
              <div className="ai-attachment-preview">
                <img src={attachment.preview} alt="Selected crop attachment" />
                <span>{attachment.name}</span>
                <button
                  type="button"
                  onClick={clearAttachment}
                  aria-label="Remove attached image"
                >
                  <X size={15} />
                </button>
              </div>
            )}
            <form className="ai-composer" onSubmit={handleSubmit}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="ai-file-input"
                onChange={handleFileChange}
                aria-label="Attach crop image"
              />
              <button
                type="button"
                className="ai-composer-tool"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending}
                aria-label="Attach crop image"
                title="Attach crop image"
              >
                <Paperclip size={19} />
              </button>
              <textarea
                ref={composerRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder="Ask anything about your crops..."
                rows={1}
                aria-label="Message FarmChainX Krishi AI"
                disabled={sending}
              />
              <button
                type="submit"
                className="ai-send-button"
                disabled={sending || (!draft.trim() && !attachment)}
                aria-label="Send message"
              >
                <Send size={17} />
              </button>
            </form>
            <p className="ai-composer-hint">
              Enter to send · Shift + Enter for a new line · AI guidance may need local
              verification
            </p>
          </div>
        </div>
      </section>
    </Farmerlayout>
  );
};

export default AIAdvisor;
