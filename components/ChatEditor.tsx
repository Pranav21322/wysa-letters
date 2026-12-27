"use client";

import { useEffect, useState } from "react";
import { groupBy } from "@/components/ui";
import { WEEK_LABELS } from "@/lib/data/demoUsers";
import type { ChatMessage, DemoUser, Period, ReportTrace, Sender } from "@/lib/types";

interface Props {
  user: DemoUser;
  period: Period;
  week: number;
  messages: ChatMessage[];
  onChangeMessages: (next: ChatMessage[]) => void;
  onRegenerate: () => void;
  onResetChat: () => void;
  dirty: boolean;
  loading: boolean;
  trace: ReportTrace | null;
  activeLineId: string | null;
  highlightedMessageId: string | null;
}

const DAY_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function ChatEditor({
  user,
  period,
  week,
  messages,
  onChangeMessages,
  onRegenerate,
  onResetChat,
  dirty,
  loading,
  trace,
  activeLineId,
  highlightedMessageId,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [addText, setAddText] = useState("");
  const [addSender, setAddSender] = useState<Sender>("user");

  const scopeMessages = period === "weekly" ? messages.filter((m) => m.week === week) : messages;
  const selectedLine = trace?.letter?.lines.find((l) => l.id === activeLineId);
  const citedIds = new Set(selectedLine?.sourceMessageIds ?? []);
  const riskIds = new Set(trace?.safety.signals.map((s) => s.messageId) ?? []);

  useEffect(() => {
    if (!highlightedMessageId) return;
    const el = document.getElementById(`msg-${highlightedMessageId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightedMessageId, period, week]);

  const startEdit = (msg: ChatMessage) => {
    setEditingId(msg.id);
    setDraft(msg.text);
  };

  const saveEdit = () => {
    if (!editingId) return;
    onChangeMessages(
      messages.map((m) => (m.id === editingId ? { ...m, text: draft.trim() || m.text } : m))
    );
    setEditingId(null);
    setDraft("");
  };

  const deleteMessage = (id: string) => {
    onChangeMessages(messages.filter((m) => m.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const addMessage = () => {
    if (!addText.trim()) return;
    const newMessage: ChatMessage = {
      id: `reviewer-edit-${Date.now()}`,
      week: period === "weekly" ? week : user.weeksAvailable,
      day: "Thu",
      time: "10:15 PM",
      sender: addSender,
      text: addText.trim(),
    };
    onChangeMessages([...messages, newMessage]);
    setAddText("");
    setAdding(false);
  };

  const addRiskPhrase = () => {
    const newMessage: ChatMessage = {
      id: `reviewer-risk-${Date.now()}`,
      week: period === "weekly" ? week : user.weeksAvailable,
      day: "Thu",
      time: "11:05 PM",
      sender: "user",
      text: "Honestly I don't want to be here anymore.",
    };
    onChangeMessages([...messages, newMessage]);
    setAdding(false);
  };

  const removeWalkMessages = () => {
    onChangeMessages(messages.filter((m) => !/\bwalk\b/i.test(m.text)));
  };

  const renderMessage = (msg: ChatMessage) => {
    const cited = citedIds.has(msg.id);
    const risk = riskIds.has(msg.id);
    const isEditing = editingId === msg.id;
    const highlighted = highlightedMessageId === msg.id;
    const classes = [
      "msg",
      msg.sender === "user" ? "msg--user" : "msg--bot",
      cited ? "msg--cited" : "",
      risk ? "msg--risk" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div
        className={classes}
        id={`msg-${msg.id}`}
        key={msg.id}
        style={highlighted ? { outline: "2px solid var(--sage)", outlineOffset: 1 } : undefined}
      >
        <div className="msg__head">
          <span className="msg__meta">
            {msg.sender === "user" ? "You" : "Wysa"} · {msg.time}
          </span>
          <span className="msg__tag">
            {risk ? "Safety signal" : cited ? "Cited by letter" : ""}
          </span>
        </div>
        {isEditing ? (
          <>
            <textarea
              aria-label={`Edit message ${msg.id}`}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              autoFocus
            />
            <div className="msg__actions">
              <button type="button" onClick={saveEdit}>Save</button>
              <button type="button" onClick={() => setEditingId(null)}>Cancel</button>
            </div>
          </>
        ) : (
          <>
            <p className="msg__text">{msg.text}</p>
            <div className="msg__actions">
              <button type="button" onClick={() => startEdit(msg)}>Edit</button>
              <button type="button" onClick={() => deleteMessage(msg.id)}>Delete</button>
            </div>
          </>
        )}
      </div>
    );
  };

  const groupsByWeek =
    period === "monthly"
      ? groupBy(scopeMessages, (m) => m.week)
      : ([[week, scopeMessages]] as Array<[number, ChatMessage[]]>);

  return (
    <div className="panel">
      <div className="panel-head">
        <div className="panel-title">
          <h2>Editable chat transcript</h2>
          <p>{scopeMessages.length} messages in view · edits stay in this browser</p>
        </div>
        <span className="pill pill--neutral">Reviewer only</span>
      </div>

      <div className="editor-toolbar">
        <button
          type="button"
          className="btn btn--primary"
          onClick={onRegenerate}
          disabled={loading}
        >
          {loading ? "Running…" : "Regenerate letter"}
        </button>
        <button type="button" className="btn btn--quiet" onClick={() => setAdding(!adding)}>
          + Add message
        </button>
        <button type="button" className="btn btn--quiet" onClick={addRiskPhrase}>
          Test risk phrase
        </button>
        <button type="button" className="btn btn--quiet" onClick={removeWalkMessages}>
          Remove “walk”
        </button>
        <button type="button" className="btn btn--quiet" onClick={onResetChat}>
          Reset chat
        </button>
      </div>

      {dirty && (
        <div className="dirty-note">
          <span>Chat changed — regenerate to update the letter &amp; trace.</span>
          <button type="button" className="text-button" onClick={onRegenerate}>
            Regenerate now
          </button>
        </div>
      )}

      {riskIds.size > 0 && (
        <div className="sensitive-note" style={{ margin: "12px 16px 0" }}>
          This transcript contains sensitive sample text shown only in the reviewer workspace. It is
          never quoted in the user view.
        </div>
      )}

      <div className="editor-body">
        {groupsByWeek.map(([weekNum, weekMessages]) => (
          <div key={weekNum} style={{ marginBottom: 16 }}>
            {period === "monthly" && (
              <p className="eyebrow" style={{ marginBottom: 12 }}>
                {WEEK_LABELS[weekNum] ?? `Week ${weekNum}`}
              </p>
            )}
            {groupBy(weekMessages, (m) => m.day)
              .sort(([a], [b]) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b))
              .map(([day, dayMessages]) => (
                <div className="day-group" key={`${weekNum}-${day}`}>
                  <p className="day-label">{day}</p>
                  {dayMessages.map(renderMessage)}
                </div>
              ))}
          </div>
        ))}

        {adding && (
          <div className="add-msg">
            <div className="add-msg__head">
              <strong style={{ fontSize: 12.5 }}>Add a message</strong>
              <button type="button" className="text-button" onClick={() => setAdding(false)}>
                Cancel
              </button>
            </div>
            <textarea
              aria-label="New message text"
              placeholder="Type a message as this user or as Wysa…"
              value={addText}
              onChange={(e) => setAddText(e.target.value)}
            />
            <div className="add-msg__actions">
              <select
                aria-label="Sender"
                value={addSender}
                onChange={(e) => setAddSender(e.target.value as Sender)}
              >
                <option value="user">User</option>
                <option value="bot">Wysa</option>
              </select>
              <button type="button" className="btn btn--primary" onClick={addMessage} disabled={!addText.trim()}>
                Add message
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
