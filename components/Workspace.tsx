"use client";

import { useCallback, useEffect, useState } from "react";
import { BehindTheScenes } from "@/components/BehindTheScenes";
import { ChatEditor } from "@/components/ChatEditor";
import { PhoneView, type FeedbackValue } from "@/components/PhoneView";
import { ModePill } from "@/components/ui";
import { DEMO_USERS, getUserById, WEEK_LABELS } from "@/lib/data/demoUsers";
import type { ChatMessage, Period, ReportTrace } from "@/lib/types";

const DRAFTS_KEY = "wysa-letters-drafts-v1";
const PREFS_KEY = "wysa-letters-prefs-v1";

interface Prefs {
  reportsByUser: Record<string, boolean>;
  exclusionsByScope: Record<string, string[]>;
  feedbackByScope: Record<string, FeedbackValue>;
  focusByScope: Record<string, string>;
  openByScope: Record<string, boolean>;
}

const DEFAULT_PREFS: Prefs = {
  reportsByUser: {},
  exclusionsByScope: {},
  feedbackByScope: {},
  focusByScope: {},
  openByScope: {},
};

function initialDrafts(): Record<string, ChatMessage[]> {
  return Object.fromEntries(DEMO_USERS.map((u) => [u.id, u.messages]));
}

export function Workspace() {
  const [selectedUserId, setSelectedUserId] = useState("ananya");
  const [period, setPeriod] = useState<Period>("weekly");
  const [week, setWeek] = useState(1);

  const [showTrace, setShowTrace] = useState(false);
  const [showChat, setShowChat] = useState(false);

  const [drafts, setDrafts] = useState<Record<string, ChatMessage[]>>(initialDrafts);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [showSources, setShowSources] = useState(false);
  const [ready, setReady] = useState(false);

  const [trace, setTrace] = useState<ReportTrace | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [activeLineId, setActiveLineId] = useState<string | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);

  // Restore browser-local reviewer drafts and preferences.
  useEffect(() => {
    try {
      const savedDrafts = localStorage.getItem(DRAFTS_KEY);
      if (savedDrafts) {
        const parsed = JSON.parse(savedDrafts) as Record<string, ChatMessage[]>;
        if (parsed && typeof parsed === "object") setDrafts({ ...initialDrafts(), ...parsed });
      }
      const savedPrefs = localStorage.getItem(PREFS_KEY);
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs) as Partial<Prefs>;
        setPrefs({ ...DEFAULT_PREFS, ...parsed });
      }
    } catch {
      // Ignore malformed local storage; fall back to pristine demo data.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
    } catch {
      // Storage unavailable (private mode / quota) — edits still work in memory.
    }
  }, [drafts, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs, ready]);

  const user = getUserById(selectedUserId) ?? DEMO_USERS[0];
  const messages = drafts[user.id] ?? user.messages;
  const scopeKey = `${user.id}:${period}:${period === "weekly" ? week : "all"}`;
  const exclusions = prefs.exclusionsByScope[scopeKey] ?? [];
  const exclusionsKey = exclusions.join("|");

  const selectUser = useCallback((id: string) => {
    const nextUser = getUserById(id);
    if (!nextUser) return;
    setSelectedUserId(id);
    setPeriod(nextUser.defaultPeriod);
    setWeek(nextUser.weeksAvailable);
    setActiveLineId(null);
    setHighlightedMessageId(null);
    setError(null);
    setDirty(false);
  }, []);

  const changePeriod = useCallback(
    (next: Period) => {
      if (next === "monthly" && user.weeksAvailable < 4) return;
      setPeriod(next);
      if (next === "weekly" && user.weeksAvailable > 1) setWeek(user.weeksAvailable);
      setActiveLineId(null);
      setHighlightedMessageId(null);
      setError(null);
    },
    [user.weeksAvailable]
  );

  // Run pipeline on scope changes and explicit regeneration (not on every keystroke).
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch("/api/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        userId: user.id,
        period,
        week: period === "weekly" ? week : undefined,
        messages,
        excludedTopics: exclusions,
        forceSample: false,
      }),
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Request failed");
        setTrace(data as ReportTrace);
        setDirty(false);
        setActiveLineId(null);
        setHighlightedMessageId(null);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not reach the report API");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user.id, period, week, exclusionsKey, nonce]);

  const changeMessages = (next: ChatMessage[]) => {
    setDrafts((prev) => ({ ...prev, [user.id]: next }));
    setDirty(true);
  };

  const resetChat = () => {
    setDrafts((prev) => ({ ...prev, [user.id]: user.messages }));
    setDirty(true);
  };

  const regenerate = () => setNonce((n) => n + 1);

  const toggleReports = () => {
    setPrefs((prev) => ({
      ...prev,
      reportsByUser: {
        ...prev.reportsByUser,
        [user.id]: !(prev.reportsByUser[user.id] ?? true),
      },
    }));
  };

  const setFeedback = (value: FeedbackValue) => {
    setPrefs((prev) => ({
      ...prev,
      feedbackByScope: { ...prev.feedbackByScope, [scopeKey]: value },
    }));
  };

  const addExclusion = (key: string) => {
    setPrefs((prev) => ({
      ...prev,
      exclusionsByScope: {
        ...prev.exclusionsByScope,
        [scopeKey]: [...(prev.exclusionsByScope[scopeKey] ?? []), key],
      },
    }));
  };

  const resetExclusions = () => {
    setPrefs((prev) => ({
      ...prev,
      exclusionsByScope: { ...prev.exclusionsByScope, [scopeKey]: [] },
    }));
  };

  const focusChoice = prefs.focusByScope[scopeKey] ?? null;
  const chooseFocus = (lineId: string) => {
    setPrefs((prev) => ({
      ...prev,
      focusByScope: { ...prev.focusByScope, [scopeKey]: lineId },
    }));
  };

  const notificationOpen = prefs.openByScope[scopeKey] ?? false;
  const setNotificationOpen = (open: boolean) => {
    setPrefs((prev) => ({
      ...prev,
      openByScope: { ...prev.openByScope, [scopeKey]: open },
    }));
  };

  const reportsEnabled = prefs.reportsByUser[user.id] ?? true;
  const feedback = prefs.feedbackByScope[scopeKey] ?? null;

  // Selecting a letter line reveals the source-map panel; clicking an evidence ID reveals chat.
  const selectLine = (lineId: string | null) => {
    setActiveLineId(lineId);
    if (lineId) setShowTrace(true);
  };

  const focusMessage = (id: string) => {
    setHighlightedMessageId(id);
    setShowChat(true);
  };

  const isSample = trace ? trace.mode === "sample" : true;
  const bannerHeading = trace?.checkIn ? "Safety check-in · fixed message" : isSample ? "Demo mode" : `Live LLM · ${trace?.provider} / ${trace?.model}`;
  const bannerDetail = trace?.checkIn
    ? "The deterministic safety gate stopped the pipeline before any AI recap. No themes were extracted and no letter was written."
    : isSample
      ? trace?.sampleCurated === false
        ? "Chats were edited — this letter is rule-based (deterministic), not a pre-written sample and not live AI."
        : "These letters are pre-written samples, not live AI."
      : "Every letter line passed mechanical checks plus a plain-language LLM support check.";

  return (
    <main className="workspace">
      <header className="topbar">
        <div className="brand-block">
          <div className="brand-row">
            <span className="brand-mark">Wysa</span>
            <span className="brand-tagline">A letter back to you, not a scorecard.</span>
          </div>
          <p className="prototype-label">
            Concept prototype for a take-home, not an official Wysa product
          </p>
          <p className="brand-sub">
            Weekly &amp; monthly reports built from chats. The phone view is the default; reviewer
            tools stay tucked away behind toggles.
          </p>
        </div>
        <div className="topbar-right">
          <ModePill
            mode={trace?.mode ?? "sample"}
            provider={trace?.provider}
          />
          <div className="reviewer-toggles" role="group" aria-label="Reviewer tools">
            <button
              type="button"
              className={`btn ${showTrace ? "btn--primary" : "btn--quiet"}`}
              aria-pressed={showTrace}
              onClick={() => setShowTrace((v) => !v)}
            >
              {showTrace ? "Hide Behind the scenes" : "Behind the scenes"}
            </button>
            <button
              type="button"
              className={`btn ${showChat ? "btn--primary" : "btn--quiet"}`}
              aria-pressed={showChat}
              onClick={() => setShowChat((v) => !v)}
            >
              {showChat ? "Hide Edit chats" : "Edit chats"}
            </button>
          </div>
        </div>
      </header>

      <div
        className={`mode-banner ${isSample ? "mode-banner--sample" : "mode-banner--live"}`}
        role="status"
      >
        <span className="mode-banner__dot" aria-hidden="true" />
        <div>
          <strong>{bannerHeading}.</strong> {bannerDetail}
        </div>
      </div>

      <div className="selector-bar">
        <div className="demo-selector" role="group" aria-label="Demo users">
          {DEMO_USERS.map((demo) => (
            <button
              type="button"
              key={demo.id}
              className="demo-chip"
              aria-pressed={demo.id === user.id}
              onClick={() => selectUser(demo.id)}
            >
              <span className="demo-chip__name">{demo.name}</span>
              <span className="demo-chip__meta">{demo.scenario}</span>
            </button>
          ))}
        </div>

        <div className="period-controls">
          {period === "weekly" && user.weeksAvailable > 1 && (
            <label className="week-select">
              Week
              <select
                aria-label="Choose week"
                value={week}
                onChange={(e) => {
                  setWeek(Number(e.target.value));
                  setActiveLineId(null);
                  setHighlightedMessageId(null);
                }}
              >
                {Array.from({ length: user.weeksAvailable }, (_, i) => i + 1).map((w) => (
                  <option key={w} value={w}>
                    {WEEK_LABELS[w] ?? `Week ${w}`}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="segmented" role="group" aria-label="Report period">
            <button
              type="button"
              aria-pressed={period === "weekly"}
              onClick={() => changePeriod("weekly")}
            >
              Weekly
            </button>
            <button
              type="button"
              aria-pressed={period === "monthly"}
              disabled={user.weeksAvailable < 4}
              title={user.weeksAvailable < 4 ? "Needs 4 weeks of chats" : "Monthly letter"}
              onClick={() => changePeriod("monthly")}
            >
              Monthly
            </button>
          </div>
        </div>
      </div>

      <p className="phone-caption" style={{ textAlign: "center", margin: "0 auto 18px" }}>
        {user.description}
      </p>

      <div className="main-stage">
        <PhoneView
          user={user}
          period={period}
          week={week}
          trace={trace}
          loading={loading}
          error={error}
          reportsEnabled={reportsEnabled}
          onToggleReports={toggleReports}
          notificationOpen={notificationOpen}
          onOpenNotification={() => setNotificationOpen(true)}
          onCloseNotification={() => setNotificationOpen(false)}
          feedback={feedback}
          onFeedback={setFeedback}
          onExcludeTopic={addExclusion}
          focusChoice={focusChoice}
          onChooseFocus={chooseFocus}
          activeLineId={activeLineId}
          onSelectLine={selectLine}
          showSources={showSources}
          onToggleSources={() => setShowSources((v) => !v)}
          messages={messages}
        />
      </div>

      {(showTrace || showChat) && (
        <section
          className={`reviewer-panels ${showTrace && showChat ? "reviewer-panels--two" : ""}`}
          aria-label="Reviewer tools"
        >
          {showTrace && (
            <BehindTheScenes
              trace={trace}
              loading={loading}
              messages={messages}
              activeLineId={activeLineId}
              onSelectLine={selectLine}
              feedback={feedback}
              onResetExclusions={resetExclusions}
              onFocusMessage={focusMessage}
            />
          )}
          {showChat && (
            <ChatEditor
              user={user}
              period={period}
              week={week}
              messages={messages}
              onChangeMessages={changeMessages}
              onRegenerate={regenerate}
              onResetChat={resetChat}
              dirty={dirty}
              loading={loading}
              trace={trace}
              activeLineId={activeLineId}
              highlightedMessageId={highlightedMessageId}
            />
          )}
        </section>
      )}
    </main>
  );
}
