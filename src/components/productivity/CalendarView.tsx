import React, { useCallback, useEffect, useMemo, useState } from "react";
import "./CalendarView.css";
import { subscribeProductivitySync } from "../../utils/productivitySync";

type SyncOrigin = "local" | "google" | "notion";

export interface CalendarEventItem {
  id: string;
  title: string;
  description: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  color: string;
  origin: SyncOrigin;
  syncStatus: string;
}

export interface CalendarTaskItem {
  id: string;
  title: string;
  category: string;
  priority: "normal" | "high" | "urgent";
  dueDate: string;
  dueTime: string;
  done: boolean;
  overdue: boolean;
  origin: SyncOrigin;
}

export interface CalendarViewProps {
  onStartFocusOnTask: (taskTitle: string) => void;
}

const API_BASE = "http://127.0.0.1:8000";

const COLOR_SWATCHES = ["#22d3ee", "#3b82f6", "#10b981", "#f59e0b", "#ef4444"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const pad2 = (n: number) => String(n).padStart(2, "0");

const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const toMonthKey = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;

export const CalendarView: React.FC<CalendarViewProps> = ({ onStartFocusOnTask }) => {
  const todayStr = useMemo(() => toIsoDate(new Date()), []);
  const [viewDate, setViewDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [tasks, setTasks] = useState<CalendarTaskItem[]>([]);

  // Right-rail quick add state
  const [addKind, setAddKind] = useState<"event" | "task">("event");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickStart, setQuickStart] = useState("");
  const [quickEnd, setQuickEnd] = useState("");
  const [quickOrigin, setQuickOrigin] = useState<SyncOrigin>("local");
  const [quickColor, setQuickColor] = useState("#22d3ee");

  // Inline event edit
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [editOrigin, setEditOrigin] = useState<SyncOrigin>("local");

  const monthKey = useMemo(() => toMonthKey(viewDate), [viewDate]);

  const fetchMonth = useCallback(async (mKey: string) => {
    try {
      const res = await fetch(`${API_BASE}/calendar?month=${encodeURIComponent(mKey)}`);
      if (res.ok) {
        const data = await res.json();
        setEvents(Array.isArray(data.events) ? data.events : []);
        setTasks(Array.isArray(data.tasks) ? data.tasks : []);
      }
    } catch (err) {
      console.warn("[CalendarView] Fetch failed:", err);
    }
  }, []);

  useEffect(() => {
    fetchMonth(monthKey);
    return subscribeProductivitySync(() => fetchMonth(monthKey), 30000);
  }, [monthKey, fetchMonth]);

  const calendarCells = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);

    const cells: { dateStr: string; dayNum: number; inMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      cells.push({
        dateStr: toIsoDate(d),
        dayNum: d.getDate(),
        inMonth: d.getMonth() === month,
      });
    }
    return cells;
  }, [viewDate]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEventItem[]> = {};
    for (const ev of events) {
      (map[ev.eventDate] ||= []).push(ev);
    }
    return map;
  }, [events]);

  const tasksByDate = useMemo(() => {
    const map: Record<string, CalendarTaskItem[]> = {};
    for (const t of tasks) {
      if (t.dueDate) {
        (map[t.dueDate] ||= []).push(t);
      }
    }
    return map;
  }, [tasks]);

  const selectedEvents = eventsByDate[selectedDate] || [];
  const selectedTasks = tasksByDate[selectedDate] || [];

  const handleShiftMonth = (delta: number) => {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const handleJumpToday = () => {
    const now = new Date();
    setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(toIsoDate(now));
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    try {
      if (addKind === "event") {
        const res = await fetch(`${API_BASE}/calendar/events`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: quickTitle.trim(),
            event_date: selectedDate,
            start_time: quickStart,
            end_time: quickEnd,
            all_day: !quickStart,
            color: quickColor,
            origin: quickOrigin,
          }),
        });
        if (res.ok) {
          setQuickTitle("");
          setQuickStart("");
          setQuickEnd("");
          await fetchMonth(monthKey);
        }
      } else {
        const res = await fetch(`${API_BASE}/tasks`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: quickTitle.trim(),
            due_date: selectedDate,
            due_time: quickStart,
            priority: "normal",
            category: "daily",
            origin: quickOrigin,
          }),
        });
        if (res.ok) {
          setQuickTitle("");
          setQuickStart("");
          await fetchMonth(monthKey);
        }
      }
    } catch (err) {
      console.warn("[CalendarView] Quick add failed:", err);
    }
  };

  const handleSaveEventEdit = async (eventId: string) => {
    if (!editTitle.trim()) return;
    try {
      const res = await fetch(`${API_BASE}/calendar/events/${encodeURIComponent(eventId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          start_time: editStart,
          end_time: editEnd,
          all_day: !editStart,
          origin: editOrigin,
        }),
      });
      if (res.ok) {
        setEditingEventId(null);
        await fetchMonth(monthKey);
      }
    } catch (err) {
      console.warn("[CalendarView] Update event failed:", err);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    try {
      const res = await fetch(
        `${API_BASE}/calendar/events/${encodeURIComponent(eventId)}?month=${encodeURIComponent(monthKey)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        if (editingEventId === eventId) setEditingEventId(null);
        await fetchMonth(monthKey);
      }
    } catch (err) {
      console.warn("[CalendarView] Delete event failed:", err);
    }
  };

  const handleToggleTask = async (taskId: string) => {
    try {
      const res = await fetch(`${API_BASE}/tasks/${encodeURIComponent(taskId)}/toggle`, {
        method: "POST",
      });
      if (res.ok) await fetchMonth(monthKey);
    } catch (err) {
      console.warn("[CalendarView] Toggle task failed:", err);
    }
  };

  const monthHeading = viewDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const selectedLabel = useMemo(() => {
    if (selectedDate === todayStr) return "Today";
    const [y, m, d] = selectedDate.split("-").map(Number);
    if (!y || !m || !d) return selectedDate;
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }, [selectedDate, todayStr]);

  return (
    <div className="calendar-8020-shell">
      {/* LEFT 80%: MONTH GRID */}
      <div className="calendar-grid-pane">
        <div className="calendar-topbar">
          <div className="calendar-nav-group">
            <h1 className="calendar-month-heading">{monthHeading}</h1>
            <div className="calendar-nav-btns">
              <button type="button" className="cal-nav-btn" onClick={() => handleShiftMonth(-1)} title="Previous month">
                ‹
              </button>
              <button type="button" className="cal-today-btn" onClick={handleJumpToday}>
                Today
              </button>
              <button type="button" className="cal-nav-btn" onClick={() => handleShiftMonth(1)} title="Next month">
                ›
              </button>
            </div>
          </div>

          <div className="calendar-sync-legend">
            <span className="sync-dot-item"><i className="dot local" />Local</span>
            <span className="sync-dot-item"><i className="dot google" />Google</span>
            <span className="sync-dot-item"><i className="dot notion" />Notion</span>
          </div>
        </div>

        <div className="calendar-weekdays-row">
          {WEEKDAYS.map((w) => (
            <div key={w} className="calendar-weekday-cell">{w}</div>
          ))}
        </div>

        <div className="calendar-month-grid">
          {calendarCells.map((cell) => {
            const dayEvents = eventsByDate[cell.dateStr] || [];
            const dayTasks = tasksByDate[cell.dateStr] || [];
            const isToday = cell.dateStr === todayStr;
            const isSelected = cell.dateStr === selectedDate;
            const combinedCount = dayEvents.length + dayTasks.length;

            return (
              <div
                key={cell.dateStr}
                className={`cal-day-cell ${cell.inMonth ? "" : "muted"} ${isToday ? "today" : ""} ${
                  isSelected ? "selected" : ""
                }`}
                onClick={() => setSelectedDate(cell.dateStr)}
              >
                <div className="cal-day-head">
                  <span className="cal-day-num">{cell.dayNum}</span>
                </div>

                <div className="cal-day-items">
                  {dayEvents.slice(0, 2).map((ev) => (
                    <div
                      key={ev.id}
                      className="cal-cell-event"
                      style={{ borderLeftColor: ev.color || "#22d3ee" }}
                      title={ev.title}
                    >
                      {ev.startTime ? <span className="cal-cell-time">{ev.startTime}</span> : null}
                      <span className="cal-cell-text">{ev.title}</span>
                    </div>
                  ))}
                  {dayTasks.slice(0, Math.max(0, 3 - Math.min(2, dayEvents.length))).map((t) => (
                    <div key={t.id} className={`cal-cell-task ${t.done ? "done" : ""}`} title={t.title}>
                      <span className={`cal-task-dot ${t.priority}`} />
                      <span className="cal-cell-text">{t.title}</span>
                    </div>
                  ))}
                  {combinedCount > 3 && (
                    <span className="cal-more-tag">+{combinedCount - 3}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT 20%: SELECTED DAY AGENDA & QUICK ADD */}
      <aside className="calendar-agenda-pane">
        <div className="agenda-header">
          <span className="agenda-date-title">{selectedLabel}</span>
          <span className="agenda-iso-sub">{selectedDate}</span>
        </div>

        <div className="agenda-scroll-body">
          {/* Events Section */}
          <div className="agenda-section">
            <div className="agenda-sec-label">EVENTS</div>
            {selectedEvents.length === 0 ? (
              <div className="agenda-empty">No events</div>
            ) : (
              selectedEvents.map((ev) =>
                editingEventId === ev.id ? (
                  <div key={ev.id} className="agenda-edit-card">
                    <input
                      type="text"
                      className="agenda-input"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      autoFocus
                    />
                    <div className="agenda-time-pair">
                      <input type="time" className="agenda-input" value={editStart} onChange={(e) => setEditStart(e.target.value)} />
                      <input type="time" className="agenda-input" value={editEnd} onChange={(e) => setEditEnd(e.target.value)} />
                    </div>
                    <div className="agenda-edit-actions">
                      <select
                        className="agenda-select"
                        value={editOrigin}
                        onChange={(e) => setEditOrigin(e.target.value as SyncOrigin)}
                      >
                        <option value="local">Local</option>
                        <option value="google">Google</option>
                        <option value="notion">Notion</option>
                      </select>
                      <button type="button" className="agenda-btn primary" onClick={() => handleSaveEventEdit(ev.id)}>
                        Save
                      </button>
                      <button type="button" className="agenda-btn" onClick={() => setEditingEventId(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    key={ev.id}
                    className="agenda-event-row"
                    style={{ borderLeftColor: ev.color || "#22d3ee" }}
                    onDoubleClick={() => {
                      setEditingEventId(ev.id);
                      setEditTitle(ev.title);
                      setEditStart(ev.startTime);
                      setEditEnd(ev.endTime);
                      setEditOrigin(ev.origin);
                    }}
                  >
                    <div className="agenda-row-main">
                      <span className="agenda-row-title">{ev.title}</span>
                      <span className="agenda-row-meta">
                        {ev.allDay ? "All day" : [ev.startTime, ev.endTime].filter(Boolean).join("–") || "Scheduled"}
                        <i className={`origin-mini-dot ${ev.origin}`} title={ev.origin} />
                      </span>
                    </div>
                    <button type="button" className="agenda-del-btn" onClick={() => handleDeleteEvent(ev.id)} title="Delete">
                      ✕
                    </button>
                  </div>
                )
              )
            )}
          </div>

          {/* Tasks & Reminders Section */}
          <div className="agenda-section">
            <div className="agenda-sec-label">TASKS &amp; REMINDERS</div>
            {selectedTasks.length === 0 ? (
              <div className="agenda-empty">No tasks for this date</div>
            ) : (
              selectedTasks.map((t) => (
                <div key={t.id} className={`agenda-task-row ${t.done ? "done" : ""}`}>
                  <button
                    type="button"
                    className={`agenda-check ${t.done ? "checked" : ""}`}
                    onClick={() => handleToggleTask(t.id)}
                  >
                    {t.done ? "✓" : ""}
                  </button>
                  <div className="agenda-row-main">
                    <span className={`agenda-row-title ${t.done ? "strike" : ""}`}>{t.title}</span>
                    <span className="agenda-row-meta">
                      {t.dueTime || t.priority}
                      <i className={`origin-mini-dot ${t.origin}`} title={t.origin} />
                    </span>
                  </div>
                  {!t.done && (
                    <button
                      type="button"
                      className="agenda-focus-btn"
                      onClick={() => onStartFocusOnTask(t.title)}
                      title="Start Focus"
                    >
                      ▶
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Bottom Quick Add */}
        <form className="agenda-quick-add" onSubmit={handleQuickAdd}>
          <div className="quick-kind-tabs">
            <button
              type="button"
              className={`kind-tab ${addKind === "event" ? "active" : ""}`}
              onClick={() => setAddKind("event")}
            >
              Event
            </button>
            <button
              type="button"
              className={`kind-tab ${addKind === "task" ? "active" : ""}`}
              onClick={() => setAddKind("task")}
            >
              Task
            </button>
            <select
              className="agenda-select ml-auto"
              value={quickOrigin}
              onChange={(e) => setQuickOrigin(e.target.value as SyncOrigin)}
              title="Target"
            >
              <option value="local">Local</option>
              <option value="google">Google</option>
              <option value="notion">Notion</option>
            </select>
          </div>

          <input
            type="text"
            className="agenda-input"
            placeholder={addKind === "event" ? `New event on ${selectedDate}...` : `New task on ${selectedDate}...`}
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
          />

          <div className="agenda-time-pair">
            <input
              type="time"
              className="agenda-input"
              value={quickStart}
              onChange={(e) => setQuickStart(e.target.value)}
              title={addKind === "event" ? "Start time" : "Reminder time"}
            />
            {addKind === "event" && (
              <input
                type="time"
                className="agenda-input"
                value={quickEnd}
                onChange={(e) => setQuickEnd(e.target.value)}
                title="End time"
              />
            )}
          </div>

          {addKind === "event" && (
            <div className="agenda-color-row">
              {COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`color-swatch ${quickColor === c ? "active" : ""}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setQuickColor(c)}
                />
              ))}
              <button type="submit" className="agenda-btn primary ml-auto" disabled={!quickTitle.trim()}>
                Add
              </button>
            </div>
          )}

          {addKind === "task" && (
            <button type="submit" className="agenda-btn primary full" disabled={!quickTitle.trim()}>
              Add Task
            </button>
          )}
        </form>
      </aside>
    </div>
  );
};
