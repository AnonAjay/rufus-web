import React, { useState, useRef, useEffect } from "react";
import { TitleBar } from "./components/layout/TitleBar";
import { Sidebar, NavTab } from "./components/layout/Sidebar";
import { LockedRoadmapView } from "./components/layout/LockedRoadmapView";
import { ChatBubble } from "./components/chat/ChatBubble";
import { HeroWakeup } from "./components/chat/HeroWakeup";
import { ThinkingIndicator } from "./components/chat/ThinkingIndicator";
import { CommandBar } from "./components/chat/CommandBar";
import { HistoryView } from "./components/history/HistoryView";
import { FocusTimers } from "./components/productivity/FocusTimers";
import { TasksReminders } from "./components/productivity/TasksReminders";
import { CalendarView } from "./components/productivity/CalendarView";
import { AppsSkillsView } from "./components/apps/AppsSkillsView";
import { RobotTelemetryView } from "./components/robot/RobotTelemetryView";
import { StuntsView } from "./components/stunts/StuntsView";
import { MoodVisionView } from "./components/vision/MoodVisionView";
import { MemoryView } from "./components/memory/MemoryView";
import { NotificationCenter } from "./components/notifications/NotificationCenter";
import { SettingsView } from "./components/settings/SettingsView";
import { useAgentChat } from "./hooks/useAgentChat";
import { useNotifications } from "./hooks/useNotifications";
import { useSettings } from "./hooks/useSettings";
import "./App.css";

export const App: React.FC = () => {
  const { settings, updateGeneral } = useSettings();
  const isDesktopTtsMuted = Boolean(settings?.desktopTtsMuted);
  const {
    messages,
    sessions,
    sessionId,
    sessionModelOverride,
    setSessionModel,
    isLoading,
    sendMessage,
    sendVoiceMessage,
    decideApproval,
    loadSession,
    newSession,
    deleteSession,
    stopTtsPlayback,
  } = useAgentChat(undefined, { clientMode: "desktop", muteTts: isDesktopTtsMuted });
  const feedEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isDesktopTtsMuted) {
      stopTtsPlayback();
    }
  }, [isDesktopTtsMuted, stopTtsPlayback]);

  const handleToggleDesktopTtsMute = () => {
    const nextMuted = !isDesktopTtsMuted;
    if (nextMuted) {
      stopTtsPlayback();
    }
    updateGeneral({ desktop_tts_muted: nextMuted });
  };

  // Layout & Navigation State
  const [activeTab, setActiveTab] = useState<NavTab>("assistant");
  const [settingsSection, setSettingsSection] = useState<"engine" | "voice" | "persona" | "robot" | "island">("engine");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [activeFocusTask, setActiveFocusTask] = useState<string | undefined>();

  const {
    notifications,
    unreadCount,
    dndEnabled,
    toasts,
    isPanelOpen,
    setIsPanelOpen,
    togglePanel,
    toggleDnd,
    markAllRead,
    dismissNotification,
    clearAll,
    dismissToast,
    openNotification,
    completeReminderTask,
  } = useNotifications(setActiveTab);

  // Auto-scroll chat feed to bottom on new messages
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Cross-window synchronization with Island Capsule
  useEffect(() => {
    const channel = new BroadcastChannel("rufus_agent_sync");
    channel.onmessage = (event) => {
      if (event.data?.type === "VOICE_ACTION_TRIGGERED") {
        // Voice action triggered from mini capsule
      } else if (event.data?.type === "OPEN_ISLAND_SETTINGS") {
        setSettingsSection("island");
        setActiveTab("settings");
      }
    };
    return () => {
      channel.close();
    };
  }, []);

  return (
    <div className="rufus-window-shell">
      {/* Frameless Custom TitleBar */}
      <TitleBar
        unreadNotificationsCount={unreadCount}
        isNotificationsOpen={isPanelOpen}
        onOpenNotifications={togglePanel}
        isQuietMode={dndEnabled}
        onToggleQuietMode={toggleDnd}
      />

      {/* In-App Notification Popover Bar & Floating Toasts */}
      <NotificationCenter
        notifications={notifications}
        unreadCount={unreadCount}
        dndEnabled={dndEnabled}
        toasts={toasts}
        isPanelOpen={isPanelOpen}
        onClosePanel={() => setIsPanelOpen(false)}
        onOpenNotification={openNotification}
        onMarkAllRead={markAllRead}
        onDismissNotification={dismissNotification}
        onClearAll={clearAll}
        onDismissToast={dismissToast}
        onCompleteReminder={completeReminderTask}
      />

      {/* Full Workspace Layout with Left Sidebar */}
      <div className="rufus-workspace-layout">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        />

        <main className="workspace-main-area">
          <div className="workspace-content-pane">
            {/* TAB 1: ASSISTANT (MAIN CHAT) */}
            {activeTab === "assistant" && (
              <>
                <div className="chat-scroll-container">
                  {messages.filter((msg) => msg.id !== "initial-welcome" && !msg.text.includes("Woof! I'm Rufus")).length === 0 ? (
                    <HeroWakeup />
                  ) : (
                    (() => {
                      const visibleMessages = messages.filter(
                        (msg) => msg.id !== "initial-welcome" && !msg.text.includes("Woof! I'm Rufus")
                      );
                      const lastRufusIdx = visibleMessages.reduce(
                        (acc, m, idx) => (m.sender === "rufus" ? idx : acc),
                        -1
                      );
                      return (
                        <>
                          {visibleMessages.map((msg, idx) => (
                            <ChatBubble
                              key={msg.id}
                              message={msg}
                              isLatest={idx === lastRufusIdx}
                              isTtsMuted={isDesktopTtsMuted}
                              onToggleTtsMute={handleToggleDesktopTtsMute}
                              onApprovalDecision={decideApproval}
                            />
                          ))}
                          {isLoading && <ThinkingIndicator />}
                        </>
                      );
                    })()
                  )}
                  <div ref={feedEndRef} />
                </div>

                <footer className="app-footer">
                  <CommandBar
                    onSendMessage={sendMessage}
                    onSendVoice={sendVoiceMessage}
                    isLoading={isLoading}
                    models={settings?.models}
                    defaultProvider={settings?.defaultProvider}
                    defaultModelId={settings?.defaultModel}
                    selectedProvider={sessionModelOverride.provider}
                    selectedModelId={sessionModelOverride.modelId}
                    onSelectModel={setSessionModel}
                  />
                </footer>
              </>
            )}

            {/* TAB 2: HISTORY */}
            {activeTab === "history" && (
              <HistoryView
                sessions={sessions}
                activeSessionId={sessionId}
                onSelectSession={(id) => {
                  loadSession(id);
                  setActiveTab("assistant");
                }}
                onNewSession={() => {
                  newSession();
                  setActiveTab("assistant");
                }}
                onDeleteSession={deleteSession}
                isLoading={isLoading}
              />
            )}

            {/* TAB 4: APPS & SKILLS (Blank Slate) */}
            {activeTab === "apps" && <AppsSkillsView />}

            {/* TAB: FOCUS & TIMERS */}
            {activeTab === "focus" && (
              <FocusTimers
                activeTaskTitle={activeFocusTask}
                onClearActiveTask={() => setActiveFocusTask(undefined)}
              />
            )}

            {/* TAB: TASKS & REMINDERS */}
            {activeTab === "tasks" && (
              <TasksReminders
                onStartFocusOnTask={(taskTitle) => {
                  setActiveFocusTask(taskTitle);
                  setActiveTab("focus");
                }}
              />
            )}

            {/* TAB: CALENDAR (80/20 Unified View) */}
            {activeTab === "calendar" && (
              <CalendarView
                onStartFocusOnTask={(taskTitle) => {
                  setActiveFocusTask(taskTitle);
                  setActiveTab("focus");
                }}
              />
            )}

            {/* TAB 7: ROBOT TELEMETRY (3D Hub) */}
            {activeTab === "robot-telemetry" && (
              <RobotTelemetryView onOpenStunts={() => setActiveTab("stunts")} />
            )}

            {/* TAB 8: STUNTS */}
            {activeTab === "stunts" && <StuntsView />}

            {/* TAB 8b: MOOD & VISION */}
            {activeTab === "mood" && <MoodVisionView />}

            {/* TAB 9: MEMORY EXPLORER */}
            {activeTab === "memory" && <MemoryView />}

            {/* TAB 10: LOCKED ROADMAP CAPABILITIES */}
            {(activeTab === "missions" ||
              activeTab === "smart-home" ||
              activeTab === "agent-hub") && (
              <LockedRoadmapView tabKey={activeTab} />
            )}

            {/* TAB 12: SETTINGS */}
            {activeTab === "settings" && (
              <SettingsView sessionId={sessionId} initialSection={settingsSection} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
