import { useState, useCallback, useEffect, useRef } from "react";
import { ChatMessage, AgentChatResponse, AgentVoiceResponse, SessionItem } from "../types/agent";
import { emitProductivitySync } from "../utils/productivitySync";

const API_BASE_URL = "http://127.0.0.1:8000";

function getOrCreateActiveSessionId(): string {
  try {
    const stored = localStorage.getItem("rufus_active_session_id");
    if (stored) return stored;
    const newId = crypto.randomUUID();
    localStorage.setItem("rufus_active_session_id", newId);
    return newId;
  } catch {
    return "rufus-default-session";
  }
}

export interface UseAgentChatOptions {
  clientMode?: "desktop" | "island";
  muteTts?: boolean;
}

export const useAgentChat = (initialSessionId?: string, options?: UseAgentChatOptions) => {
  const clientMode = options?.clientMode || "desktop";
  const muteTtsRef = useRef<boolean>(Boolean(options?.muteTts));
  muteTtsRef.current = Boolean(options?.muteTts);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  const stopTtsPlayback = useCallback(() => {
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
      } catch {
        // Ignore cleanup errors
      }
      activeAudioRef.current = null;
    }
  }, []);
  const [sessionId, setSessionId] = useState<string>(() => initialSessionId || getOrCreateActiveSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [sessionModelOverride, setSessionModelOverride] = useState<{
    provider: string;
    modelId: string;
  }>({ provider: "", modelId: "" });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch session list from backend
  const fetchSessions = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/agent/sessions`);
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
      }
    } catch (err) {
      console.warn("Failed to fetch session list:", err);
    }
  }, []);

  // Load message turns for a specific session
  const loadSession = useCallback(async (targetSessionId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      setSessionId(targetSessionId);
      localStorage.setItem("rufus_active_session_id", targetSessionId);

      const res = await fetch(`${API_BASE_URL}/agent/sessions/${targetSessionId}/messages`);
      if (res.ok) {
        const data = await res.json();
        const loadedMessages: ChatMessage[] = (data.messages || []).map((m: any) => ({
          id: m.id,
          sender: m.sender === "user" ? "user" : "rufus",
          text: m.text,
          timestamp: m.timestamp
            ? new Date(m.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          actions: m.actions || [],
          actionType: m.actionType,
          confidence: m.confidence,
          modelUsed: m.modelUsed,
          accuracy: m.accuracy,
          authorization: m.authorization,
        }));
        setMessages(loadedMessages);
      }
    } catch (err: any) {
      console.warn("Failed to load session messages:", err);
      setError("Could not load past conversation turns.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initialize a brand new session
  const newSession = useCallback(async () => {
    const newId = crypto.randomUUID();
    setSessionId(newId);
    localStorage.setItem("rufus_active_session_id", newId);
    setMessages([]); // Clears messages so <HeroWakeup /> reappears
    setError(null);

    try {
      await fetch(`${API_BASE_URL}/agent/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "New Conversation" }),
      });
      await fetchSessions();
    } catch (err) {
      console.warn("Could not register session on backend:", err);
    }
  }, [fetchSessions]);

  // Delete a session
  const deleteSession = useCallback(
    async (targetSessionId: string) => {
      try {
        await fetch(`${API_BASE_URL}/agent/sessions/${targetSessionId}`, {
          method: "DELETE",
        });
        await fetchSessions();
        if (targetSessionId === sessionId) {
          await newSession();
        }
      } catch (err) {
        console.warn("Failed to delete session:", err);
      }
    },
    [fetchSessions, sessionId, newSession]
  );

  // Initial load
  useEffect(() => {
    fetchSessions();
    loadSession(sessionId);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Cross-window synchronization via BroadcastChannel
  useEffect(() => {
    const channel = new BroadcastChannel("rufus_agent_sync");
    channel.onmessage = (event) => {
      if (event.data?.type === "SESSION_UPDATED" && event.data?.sessionId === sessionId) {
        loadSession(sessionId);
      } else if (event.data?.type === "SESSIONS_CHANGED") {
        fetchSessions();
      }
    };
    return () => channel.close();
  }, [sessionId, loadSession, fetchSessions]);

  // Keep per-conversation model override synced with loaded sessions metadata
  useEffect(() => {
    const match = sessions.find((s) => s.id === sessionId);
    if (match) {
      setSessionModelOverride({
        provider: match.model_provider || "",
        modelId: match.model_id || "",
      });
    } else {
      setSessionModelOverride({ provider: "", modelId: "" });
    }
  }, [sessionId, sessions]);

  const setSessionModel = useCallback(
    async (provider: string, modelId: string) => {
      setSessionModelOverride({ provider, modelId });
      try {
        await fetch(`${API_BASE_URL}/agent/sessions/${encodeURIComponent(sessionId)}/model`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider, model_id: modelId }),
        });
        fetchSessions();
      } catch (err) {
        console.warn("Failed to persist session model override:", err);
      }
    },
    [sessionId, fetchSessions]
  );

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim()) return;

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        sender: "user",
        text: text.trim(),
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_BASE_URL}/agent/chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            session_id: sessionId,
            message: text.trim(),
            persona: "auto",
            client_mode: clientMode,
            ...(sessionModelOverride.modelId
              ? {
                  model_id: sessionModelOverride.modelId,
                  provider: sessionModelOverride.provider || undefined,
                }
              : {}),
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(
            errorData.detail || `Server responded with status ${response.status}`
          );
        }

        const data: AgentChatResponse = await response.json();

        const rufusMsg: ChatMessage = {
          id: `rufus-${Date.now()}`,
          sender: "rufus",
          text: data.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          actions: data.actions,
          actionType: (data.action_type as "speech" | "action") || undefined,
          confidence: data.confidence,
          modelUsed: data.model_used,
          authorization: data.authorization,
          isLive: true,
        };

        setMessages((prev) => [...prev, rufusMsg]);
        emitProductivitySync(data.actions);
        // Refresh session list in background
        fetchSessions();
      } catch (err: any) {
        const errMsg = err?.message || "Failed to connect to Rufus backend.";
        setError(errMsg);
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            sender: "rufus",
            text: `[Error: ${errMsg}] Make sure the backend is running at ${API_BASE_URL}.`,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            isLive: true,
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, fetchSessions]
  );

  const sendVoiceMessage = useCallback(
    async (audioBlob: Blob) => {
      if (!audioBlob || audioBlob.size === 0) return;
      setIsLoading(true);
      setError(null);

      try {
        const formData = new FormData();
        formData.append("session_id", sessionId);
        formData.append("audio_file", audioBlob, "voice.webm");
        formData.append("persona", "auto");
        formData.append("client_mode", clientMode);
        if (sessionModelOverride.modelId) {
          formData.append("model_id", sessionModelOverride.modelId);
          if (sessionModelOverride.provider) {
            formData.append("provider", sessionModelOverride.provider);
          }
        }

        const response = await fetch(`${API_BASE_URL}/agent/voice`, {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.detail || `Server error: ${response.status}`);
        }

        const data: AgentVoiceResponse = await response.json();
        const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

        const userMsg: ChatMessage = {
          id: `user-${Date.now()}`,
          sender: "user",
          text: data.transcript || "[Unintelligible audio]",
          timestamp: timeStr,
        };

        const rufusMsg: ChatMessage = {
          id: `rufus-${Date.now()}`,
          sender: "rufus",
          text: data.reply_text,
          timestamp: timeStr,
          actions: data.actions,
          actionType: (data.action_type as "speech" | "action") || undefined,
          confidence: data.confidence,
          modelUsed: data.model_used,
          authorization: data.authorization,
          isLive: true,
        };

        setMessages((prev) => [...prev, userMsg, rufusMsg]);
        emitProductivitySync(data.actions);
        fetchSessions();

        // In-memory playback of Piper TTS speech (honors live mute toggle)
        if (!muteTtsRef.current && data.audio_base64 && data.audio_mime_type) {
          try {
            stopTtsPlayback();
            const audio = new Audio(`data:${data.audio_mime_type};base64,${data.audio_base64}`);
            activeAudioRef.current = audio;
            audio.onended = () => {
              if (activeAudioRef.current === audio) activeAudioRef.current = null;
            };
            audio.play().catch((playErr) => console.warn("Audio autoplay blocked:", playErr));
          } catch (err) {
            console.warn("Audio element playback error:", err);
          }
        }
      } catch (err: any) {
        const errMsg = err?.message || "Failed to process voice request.";
        setError(errMsg);
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            sender: "rufus",
            text: `[Voice Error: ${errMsg}]`,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            isLive: true,
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, fetchSessions]
  );

  const decideApproval = useCallback(
    async (messageId: string, decision: "approved" | "denied" | "edited", details?: string) => {
      if (decision === "edited") {
        // Keep edited draft locally until user clicks Approve
        return;
      }

      const nextStatus = decision === "approved" ? "approved" : "denied";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId && m.authorization
            ? { ...m, authorization: { ...m.authorization, status: nextStatus } }
            : m
        )
      );

      // Timeout expiry auto-clears in SQLite via TTL; avoid posting a false user denial turn
      if (decision === "denied" && details === "Expired (Timeout)") {
        return;
      }

      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(`${API_BASE_URL}/agent/approvals/decide`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            session_id: sessionId,
            decision,
            edited_text: decision === "approved" ? details : undefined,
            persona: "companion",
            ...(sessionModelOverride.modelId
              ? {
                  model_id: sessionModelOverride.modelId,
                  provider: sessionModelOverride.provider || undefined,
                }
              : {}),
          }),
        });
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(errorData.detail || `Server responded with status ${res.status}`);
        }
        const data: AgentChatResponse = await res.json();
        const followUpMsg: ChatMessage = {
          id: `rufus-${Date.now()}`,
          sender: "rufus",
          text: data.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          actions: data.actions,
          actionType: (data.action_type as "speech" | "action") || undefined,
          confidence: data.confidence,
          modelUsed: data.model_used,
          authorization: data.authorization,
          isLive: true,
        };
        setMessages((prev) => [...prev, followUpMsg]);
        emitProductivitySync(data.actions);
        fetchSessions();
      } catch (err: any) {
        const errMsg = err?.message || "Failed to submit authorization decision.";
        setError(errMsg);
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, fetchSessions]
  );

  return {
    messages,
    sessions,
    sessionId,
    sessionModelOverride,
    setSessionModel,
    isLoading,
    error,
    sendMessage,
    sendVoiceMessage,
    decideApproval,
    loadSession,
    newSession,
    deleteSession,
    fetchSessions,
    stopTtsPlayback,
  };
};
