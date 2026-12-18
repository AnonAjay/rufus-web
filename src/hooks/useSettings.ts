import { useCallback, useEffect, useState } from "react";

const API_BASE = "http://127.0.0.1:8000";
export const SETTINGS_SYNC_EVENT = "rufus:settings-sync";

export interface ProviderConfig {
  id: string;
  label: string;
  baseUrl: string;
  hasKey: boolean;
  maskedKey: string;
  online?: boolean;
}

export interface CatalogModel {
  id: string;
  providerId: string;
  modelId: string;
  displayName: string;
  tag: string;
  supportsTools: boolean;
  isBuiltin: boolean;
  installed?: boolean | null;
  available: boolean;
  badgeColor: string;
}

export interface VoiceOption {
  display_name: string;
  voice_path: string;
}

export interface SettingsSnapshot {
  defaultProvider: string;
  defaultModel: string;
  autoFallbackOllama: boolean;
  requestTimeoutSeconds: number;
  activePersona: string;
  personaCustomNote: string;
  robotEnabled: boolean;
  robotTtsEnabled: boolean;
  robotDeviceId: string;
  ttsOutputTarget?: "auto" | "robot_only" | "laptop_only";
  desktopTtsMuted?: boolean;
  islandTtsMuted: boolean;
  islandNotificationsEnabled: boolean;
  islandMusicEnabled: boolean;
  islandAutoCollapseSeconds: number;
  defaultVoicePath: string;
  whisperModelSize: string;
  ollamaOnline: boolean;
  providers: ProviderConfig[];
  models: CatalogModel[];
  voices: VoiceOption[];
}

export interface ConnectionTestResult {
  ok: boolean;
  providerId: string;
  latencyMs: number;
  message: string;
}

function broadcastSettingsUpdated(): void {
  window.dispatchEvent(new CustomEvent(SETTINGS_SYNC_EVENT));
  try {
    const ch = new BroadcastChannel("rufus_agent_sync");
    ch.postMessage({ type: "SETTINGS_UPDATED" });
    ch.close();
  } catch {
    // Ignore outside browser context
  }
}

export const useSettings = () => {
  const [settings, setSettings] = useState<SettingsSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async (includeLiveOllama = true) => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/settings?include_live_ollama=${includeLiveOllama ? "true" : "false"}`
      );
      if (res.ok) {
        const data: SettingsSnapshot = await res.json();
        setSettings(data);
        setError(null);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load settings");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings(true);
    const onSync = () => {
      fetchSettings(false);
    };
    window.addEventListener(SETTINGS_SYNC_EVENT, onSync);
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel("rufus_agent_sync");
      ch.onmessage = (evt) => {
        if (evt.data?.type === "SETTINGS_UPDATED") {
          fetchSettings(false);
        }
      };
    } catch {
      // Ignore outside browser context
    }
    return () => {
      window.removeEventListener(SETTINGS_SYNC_EVENT, onSync);
      ch?.close();
    };
  }, [fetchSettings]);

  const updateGeneral = useCallback(async (patch: Record<string, unknown>) => {
    const res = await fetch(`${API_BASE}/settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || "Failed to update settings");
    }
    const data: SettingsSnapshot = await res.json();
    setSettings(data);
    broadcastSettingsUpdated();
    return data;
  }, []);

  const updateProvider = useCallback(
    async (
      providerId: string,
      payload: { base_url?: string; api_key?: string; clear_key?: boolean }
    ) => {
      const res = await fetch(`${API_BASE}/settings/providers/${encodeURIComponent(providerId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Failed to save provider config");
      }
      const data: SettingsSnapshot = await res.json();
      setSettings(data);
      broadcastSettingsUpdated();
      return data;
    },
    []
  );

  const testProvider = useCallback(async (providerId: string): Promise<ConnectionTestResult> => {
    const res = await fetch(
      `${API_BASE}/settings/providers/${encodeURIComponent(providerId)}/test`,
      { method: "POST" }
    );
    return res.json();
  }, []);

  const addCustomModel = useCallback(
    async (payload: {
      provider_id: string;
      model_id: string;
      display_name?: string;
      tag?: string;
      supports_tools?: boolean;
    }) => {
      const res = await fetch(`${API_BASE}/settings/models`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Failed to add model");
      }
      const data: SettingsSnapshot = await res.json();
      setSettings(data);
      broadcastSettingsUpdated();
      return data;
    },
    []
  );

  const deleteCustomModel = useCallback(async (entryId: string) => {
    const res = await fetch(`${API_BASE}/settings/models/${encodeURIComponent(entryId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || "Failed to remove model");
    }
    const data: SettingsSnapshot = await res.json();
    setSettings(data);
    broadcastSettingsUpdated();
    return data;
  }, []);

  const selectVoice = useCallback(
    async (sessionId: string, voicePath: string) => {
      const res = await fetch(`${API_BASE}/settings/voice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, voice_path: voicePath }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Failed to save voice");
      }
      await fetchSettings(false);
      broadcastSettingsUpdated();
    },
    [fetchSettings]
  );

  return {
    settings,
    isLoading,
    error,
    fetchSettings,
    updateGeneral,
    updateProvider,
    testProvider,
    addCustomModel,
    deleteCustomModel,
    selectVoice,
  };
};
