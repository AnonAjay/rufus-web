import React, { useState, useEffect, useRef, useCallback } from "react";
import { RufusOledEyes } from "../robot/RufusOledEyes";
import "./MoodVisionView.css";

const API_BASE = "http://127.0.0.1:8000";

interface VisionModelsStatus {
  ready: boolean;
  det_present: boolean;
  rec_present: boolean;
  emo_present: boolean;
}

interface VisionObservation {
  emotion: string;
  raw_emotion: string;
  emotion_confidence: number;
  person_name: string | null;
  person_id: string | null;
  roboeyes_mood: string;
  is_fresh?: boolean;
  age_seconds?: number | null;
}

interface VisionStatusResponse {
  models: VisionModelsStatus;
  enrolled_count: number;
  robot_enabled: boolean;
  mqtt_connected: boolean;
  last_observation: VisionObservation;
}

interface KnownFace {
  id: string;
  name: string;
  relationship: string;
  notes: string;
  thumbnail_b64: string;
  last_emotion: string;
  last_seen_at: string | null;
  updated_at: string;
  folder?: string;
}

interface ScanResponse {
  face_detected: boolean;
  face_count: number;
  recognized: boolean;
  person_id: string | null;
  name: string | null;
  relationship: string;
  notes: string;
  similarity: number;
  emotion: string;
  raw_emotion: string;
  emotion_confidence: number;
  roboeyes_mood: string;
  frames_analyzed: number;
  latency_ms: number;
}

function formatSeenTime(iso: string | null): string {
  if (!iso) return "Not scanned";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "Recently";
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export const MoodVisionView: React.FC = () => {
  const [statusData, setStatusData] = useState<VisionStatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [faces, setFaces] = useState<KnownFace[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [lastScanMeta, setLastScanMeta] = useState<{
    similarity?: number;
    latencyMs?: number;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingFace, setEditingFace] = useState<KnownFace | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [relInput, setRelInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const flashNotice = (msg: string) => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    setStatusNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => setStatusNotice(null), 3500);
  };

  const fetchAll = useCallback(async () => {
    try {
      const [stRes, facesRes] = await Promise.all([
        fetch(`${API_BASE}/vision/status`),
        fetch(`${API_BASE}/vision/faces`),
      ]);
      if (stRes.ok) {
        setStatusData(await stRes.json());
        setStatusError(null);
      } else {
        setStatusData(null);
        setStatusError(stRes.status === 404 ? "Restart Backend" : "Offline");
      }
      if (facesRes.ok) {
        const fd = await facesRes.json();
        setFaces(fd.faces || []);
      }
    } catch {
      setStatusData(null);
      setStatusError("Offline");
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const syncMoodToIsland = (mood: string) => {
    try {
      const ch = new BroadcastChannel("rufus_agent_sync");
      ch.postMessage({ type: "ROBOT_MOOD_SYNC", mood });
      ch.close();
    } catch {
      // Ignore outside browser context
    }
  };

  const handleScanNow = async () => {
    if (isScanning) return;
    setIsScanning(true);
    try {
      const res = await fetch(`${API_BASE}/vision/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sync_robot: true }),
      });
      const data = (await res.json().catch(() => ({}))) as ScanResponse & { detail?: string };
      if (!res.ok) {
        flashNotice(data.detail || `Scan failed (${res.status})`);
        return;
      }
      setLastScanMeta({
        similarity: data.similarity,
        latencyMs: data.latency_ms,
      });
      if (data.face_detected) {
        syncMoodToIsland(data.roboeyes_mood || "idle");
        flashNotice(
          data.recognized && data.name
            ? `${data.name} · ${data.emotion}`
            : `Visitor · ${data.emotion}`
        );
      } else {
        flashNotice("No face detected");
      }
      await fetchAll();
    } catch (err: any) {
      flashNotice(err?.message || "Scan error");
    } finally {
      setIsScanning(false);
    }
  };

  const openNewDrawer = () => {
    setEditingFace(null);
    setNameInput("");
    setRelInput("");
    setNotesInput("");
    setDrawerError(null);
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (face: KnownFace) => {
    setEditingFace(face);
    setNameInput(face.name);
    setRelInput(face.relationship || "");
    setNotesInput(face.notes || "");
    setDrawerError(null);
    setIsDrawerOpen(true);
  };

  const handleWebcamEnroll = async () => {
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setDrawerError("Name is required.");
      return;
    }
    setIsSubmitting(true);
    setDrawerError(null);
    try {
      const res = await fetch(`${API_BASE}/vision/faces/enroll-webcam`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          relationship: relInput.trim(),
          notes: notesInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDrawerError(data.detail || "Webcam capture failed.");
        return;
      }
      setIsDrawerOpen(false);
      flashNotice(`Saved ${cleanName}`);
      await fetchAll();
    } catch (err: any) {
      setDrawerError(err?.message || "Network error.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUploadEnroll = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setDrawerError("Name is required first.");
      return;
    }
    setIsSubmitting(true);
    setDrawerError(null);
    try {
      const form = new FormData();
      form.append("name", cleanName);
      form.append("relationship", relInput.trim());
      form.append("notes", notesInput.trim());
      Array.from(files).forEach((f) => form.append("images", f));

      const res = await fetch(`${API_BASE}/vision/faces/enroll-upload`, {
        method: "POST",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDrawerError(data.detail || "Upload failed.");
        return;
      }
      setIsDrawerOpen(false);
      flashNotice(`Saved ${cleanName}`);
      await fetchAll();
    } catch (err: any) {
      setDrawerError(err?.message || "Upload failed.");
    } finally {
      setIsSubmitting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSaveProfileEdit = async () => {
    if (!editingFace) return;
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setDrawerError("Name cannot be empty.");
      return;
    }
    setIsSubmitting(true);
    setDrawerError(null);
    try {
      const res = await fetch(`${API_BASE}/vision/faces/${encodeURIComponent(editingFace.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          relationship: relInput.trim(),
          notes: notesInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDrawerError(data.detail || "Update failed.");
        return;
      }
      setIsDrawerOpen(false);
      flashNotice(`Updated ${cleanName}`);
      await fetchAll();
    } catch (err: any) {
      setDrawerError(err?.message || "Update failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteFace = async (face: KnownFace) => {
    try {
      const res = await fetch(`${API_BASE}/vision/faces/${encodeURIComponent(face.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        flashNotice(`Removed ${face.name}`);
        await fetchAll();
      }
    } catch {
      // Ignore transient error
    }
  };

  const obs = statusData?.last_observation;
  const modelsReady = Boolean(statusData?.models?.ready);
  const eyeMood = obs?.is_fresh ? obs.roboeyes_mood : "idle";
  const detectedName = obs?.is_fresh
    ? obs.person_name || "Unknown Visitor"
    : "Ready";
  const detectedMood = obs?.is_fresh ? obs.emotion : "neutral";
  const emoConfidence = obs?.is_fresh ? Math.round((obs.emotion_confidence || 0) * 100) : 0;

  const statusText = statusError
    ? statusError
    : modelsReady
      ? "Vision Ready"
      : "Models Missing";

  return (
    <div className="mood-view-container">
      <div className="mood-scroll-canvas">
        <div className="mood-inner">
          <header className="mood-header-top">
            <div className="mood-title-cluster">
              <h1 className="mood-heading">Mood & Vision</h1>
              {statusNotice && <span className="mood-flash-pill">{statusNotice}</span>}
            </div>

            <button type="button" className="mood-status-pill" onClick={fetchAll} title="Refresh vision status">
              <span className={`mood-dot ${modelsReady ? "ready" : "offline"}`} />
              <span>{statusText}</span>
              <span className="mood-sep">·</span>
              <span>{faces.length} Enrolled</span>
            </button>
          </header>

          {/* Clean Borderless Hero Strip */}
          <section className="mood-hero-strip">
            <div className="mood-hero-left">
              <RufusOledEyes mood={eyeMood} size="md" framed={true} />
              <div className="mood-hero-meta">
                <div className="mood-hero-name">{detectedName}</div>
                <div className="mood-hero-badges">
                  <span className={`mood-badge mood-badge-${detectedMood}`}>
                    {detectedMood}
                    {emoConfidence > 0 ? ` ${emoConfidence}%` : ""}
                  </span>
                  {lastScanMeta?.latencyMs !== undefined && (
                    <span className="mood-badge muted">{lastScanMeta.latencyMs} ms</span>
                  )}
                  {lastScanMeta?.similarity !== undefined && lastScanMeta.similarity > 0 && (
                    <span className="mood-badge muted">
                      {Math.round(lastScanMeta.similarity * 100)}% match
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="mood-scan-btn"
              onClick={handleScanNow}
              disabled={isScanning || !modelsReady}
            >
              {isScanning ? "Scanning..." : "Scan Camera"}
            </button>
          </section>

          {/* Borderless Enrolled People Section */}
          <section className="mood-people-section">
            <div className="mood-section-bar">
              <h2 className="mood-section-title">People</h2>
            </div>

            {faces.length === 0 ? (
              <div className="mood-empty-borderless">
                <span>No people enrolled yet.</span>
                <button type="button" className="mood-link-btn" onClick={openNewDrawer}>
                  + Enroll person
                </button>
              </div>
            ) : (
              <div className="mood-faces-grid">
                {faces.map((face) => (
                  <div key={face.id} className="mood-face-item">
                    <div className="face-avatar">
                      {face.thumbnail_b64 ? (
                        <img
                          src={`data:image/jpeg;base64,${face.thumbnail_b64}`}
                          alt={face.name}
                        />
                      ) : (
                        <span>{face.name.slice(0, 1).toUpperCase()}</span>
                      )}
                    </div>

                    <div className="face-body">
                      <div className="face-name-row">
                        <span className="face-name">{face.name}</span>
                        {face.relationship && (
                          <span className="face-rel-tag">{face.relationship}</span>
                        )}
                      </div>
                      <div className="face-seen">
                        {face.last_emotion || "neutral"} · {formatSeenTime(face.last_seen_at)}
                      </div>
                      {face.notes && <p className="face-notes">{face.notes}</p>}
                    </div>

                    <div className="face-hover-actions">
                      <button
                        type="button"
                        className="face-icon-btn"
                        onClick={() => openEditDrawer(face)}
                        title="Edit"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="face-icon-btn danger"
                        onClick={() => handleDeleteFace(face)}
                        title="Remove"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Bottom-right + FAB */}
      <button
        type="button"
        className="mood-fab-add"
        onClick={openNewDrawer}
        title="Enroll Person"
        aria-label="Enroll Person"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>

      {/* Slide-over Enroll / Edit Drawer */}
      {isDrawerOpen && (
        <div
          className="mood-drawer-backdrop"
          onClick={() => !isSubmitting && setIsDrawerOpen(false)}
        >
          <aside className="mood-inspector-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mood-drawer-header">
              <h2 className="mood-drawer-title">
                {editingFace ? editingFace.name : "Enroll Person"}
              </h2>
              <button
                type="button"
                className="mood-drawer-close"
                onClick={() => !isSubmitting && setIsDrawerOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="mood-drawer-body">
              <div className="mood-field">
                <label>Name</label>
                <input
                  type="text"
                  placeholder="Tarun"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  maxLength={64}
                />
              </div>

              <div className="mood-field">
                <label>Role</label>
                <input
                  type="text"
                  placeholder="Friend / Teacher"
                  value={relInput}
                  onChange={(e) => setRelInput(e.target.value)}
                  maxLength={80}
                />
              </div>

              <div className="mood-field">
                <label>Description</label>
                <textarea
                  rows={3}
                  placeholder="Short description saved to menu.json & memory..."
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  maxLength={400}
                />
              </div>

              {drawerError && <div className="mood-drawer-error">{drawerError}</div>}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                style={{ display: "none" }}
                onChange={(e) => handleUploadEnroll(e.target.files)}
              />

              <div className="mood-enroll-actions">
                <button
                  type="button"
                  className="mood-btn-primary"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSubmitting || !modelsReady}
                >
                  {isSubmitting ? "Processing..." : "Upload Photo(s)"}
                </button>
                <button
                  type="button"
                  className="mood-btn-ghost"
                  onClick={handleWebcamEnroll}
                  disabled={isSubmitting || !modelsReady}
                >
                  Capture from Webcam
                </button>
                {editingFace && (
                  <button
                    type="button"
                    className="mood-btn-ghost"
                    onClick={handleSaveProfileEdit}
                    disabled={isSubmitting}
                  >
                    Save Description
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
