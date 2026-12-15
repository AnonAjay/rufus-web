import React, { useCallback, useEffect, useState } from "react";
import "./TasksReminders.css";
import { subscribeProductivitySync } from "../../utils/productivitySync";

export type TaskPriority = "normal" | "high" | "urgent";
export type TaskCategory = "engineering" | "robotics" | "daily" | "personal";
export type SyncOrigin = "local" | "google" | "notion";
export type FilterType = "all" | "today" | "upcoming" | "overdue" | "completed";

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: string;
  dueTime: string;
  done: boolean;
  overdue: boolean;
  origin: SyncOrigin;
  syncStatus: string;
}

interface TaskCounts {
  all: number;
  active: number;
  today: number;
  upcoming: number;
  overdue: number;
  completed: number;
}

export interface TasksRemindersProps {
  onStartFocusOnTask: (taskTitle: string) => void;
}

const API_BASE = "http://127.0.0.1:8000";

const EMPTY_COUNTS: TaskCounts = {
  all: 0,
  active: 0,
  today: 0,
  upcoming: 0,
  overdue: 0,
  completed: 0,
};

const ORIGIN_LABEL: Record<SyncOrigin, string> = {
  local: "Local",
  google: "Google",
  notion: "Notion",
};

export const TasksReminders: React.FC<TasksRemindersProps> = ({ onStartFocusOnTask }) => {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [counts, setCounts] = useState<TaskCounts>(EMPTY_COUNTS);
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");

  // Create form state
  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("normal");
  const [newCategory, setNewCategory] = useState<TaskCategory>("engineering");
  const [newOrigin, setNewOrigin] = useState<SyncOrigin>("local");

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("normal");
  const [editCategory, setEditCategory] = useState<TaskCategory>("engineering");
  const [editOrigin, setEditOrigin] = useState<SyncOrigin>("local");

  const fetchTasks = useCallback(async (filterMode: FilterType) => {
    try {
      const res = await fetch(`${API_BASE}/tasks?filter=${encodeURIComponent(filterMode)}`);
      if (res.ok) {
        const data = await res.json();
        setTasks(Array.isArray(data.tasks) ? data.tasks : []);
        if (data.counts) setCounts(data.counts);
      }
    } catch (err) {
      console.warn("[TasksReminders] Fetch failed:", err);
    }
  }, []);

  useEffect(() => {
    fetchTasks(activeFilter);
    return subscribeProductivitySync(() => fetchTasks(activeFilter), 30000);
  }, [activeFilter, fetchTasks]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const res = await fetch(`${API_BASE}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          due_date: newDate,
          due_time: newTime,
          priority: newPriority,
          category: newCategory,
          origin: newOrigin,
        }),
      });
      if (res.ok) {
        setNewTitle("");
        setNewTime("");
        await fetchTasks(activeFilter);
      }
    } catch (err) {
      console.warn("[TasksReminders] Create failed:", err);
    }
  };

  const handleToggleDone = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE}/tasks/${encodeURIComponent(id)}/toggle`, {
        method: "POST",
      });
      if (res.ok) {
        await fetchTasks(activeFilter);
      }
    } catch (err) {
      console.warn("[TasksReminders] Toggle failed:", err);
    }
  };

  const handleDeleteTask = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE}/tasks/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        if (editingId === id) setEditingId(null);
        await fetchTasks(activeFilter);
      }
    } catch (err) {
      console.warn("[TasksReminders] Delete failed:", err);
    }
  };

  const beginEdit = (task: TaskItem) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditDate(task.dueDate || "");
    setEditTime(task.dueTime || "");
    setEditPriority(task.priority);
    setEditCategory(task.category);
    setEditOrigin(task.origin || "local");
  };

  const saveEdit = async (id: string) => {
    if (!editTitle.trim()) return;
    try {
      const res = await fetch(`${API_BASE}/tasks/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          due_date: editDate,
          due_time: editTime,
          priority: editPriority,
          category: editCategory,
          origin: editOrigin,
        }),
      });
      if (res.ok) {
        setEditingId(null);
        await fetchTasks(activeFilter);
      }
    } catch (err) {
      console.warn("[TasksReminders] Update failed:", err);
    }
  };

  const filterTabs: { key: FilterType; label: string; count: number }[] = [
    { key: "all", label: "All", count: counts.all },
    { key: "today", label: "Today", count: counts.today },
    { key: "upcoming", label: "Upcoming", count: counts.upcoming },
    { key: "overdue", label: "Overdue", count: counts.overdue },
    { key: "completed", label: "Done", count: counts.completed },
  ];

  const formatSchedule = (task: TaskItem) => {
    if (!task.dueDate && !task.dueTime) return "";
    return [task.dueDate, task.dueTime].filter(Boolean).join(" · ");
  };

  return (
    <div className="tasks-reminders-container">
      <div className="tasks-heading-row">
        <h1 className="tasks-main-heading">Tasks</h1>
        <span className="tasks-count-pill">{counts.active} active</span>
      </div>

      {/* Minimal Create Bar */}
      <form className="task-add-form" onSubmit={handleCreateTask}>
        <input
          type="text"
          className="task-title-input"
          placeholder="New task or reminder..."
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
        />
        <input
          type="date"
          className="task-date-input"
          value={newDate}
          onChange={(e) => setNewDate(e.target.value)}
          title="Due date"
        />
        <input
          type="time"
          className="task-time-input"
          value={newTime}
          onChange={(e) => setNewTime(e.target.value)}
          title="Reminder time"
        />
        <select
          className="task-select"
          value={newPriority}
          onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
        >
          <option value="normal">Normal</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
        <select
          className="task-select"
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value as TaskCategory)}
        >
          <option value="engineering">engineering</option>
          <option value="robotics">robotics</option>
          <option value="daily">daily</option>
          <option value="personal">personal</option>
        </select>
        <select
          className="task-select origin"
          value={newOrigin}
          onChange={(e) => setNewOrigin(e.target.value as SyncOrigin)}
          title="Sync destination"
        >
          <option value="local">Local</option>
          <option value="google">Google</option>
          <option value="notion">Notion</option>
        </select>
        <button type="submit" className="task-add-btn" disabled={!newTitle.trim()}>
          Add
        </button>
      </form>

      {/* Filter Bar */}
      <div className="tasks-filter-bar">
        <div className="filter-chips-cluster">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`filter-chip ${activeFilter === tab.key ? "active" : ""}`}
              onClick={() => setActiveFilter(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="chip-badge">{tab.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tasks List */}
      <div className="tasks-list-feed">
        {tasks.length === 0 ? (
          <div className="tasks-empty-card">No tasks</div>
        ) : (
          tasks.map((task) => {
            const isEditing = editingId === task.id;
            const sched = formatSchedule(task);

            if (isEditing) {
              return (
                <div key={task.id} className="task-row-card editing">
                  <input
                    type="text"
                    className="task-edit-input"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveEdit(task.id);
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    autoFocus
                  />
                  <input
                    type="date"
                    className="task-date-input compact"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                  />
                  <input
                    type="time"
                    className="task-time-input compact"
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                  />
                  <select
                    className="task-select compact"
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                  >
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                  <select
                    className="task-select compact"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as TaskCategory)}
                  >
                    <option value="engineering">engineering</option>
                    <option value="robotics">robotics</option>
                    <option value="daily">daily</option>
                    <option value="personal">personal</option>
                  </select>
                  <select
                    className="task-select compact"
                    value={editOrigin}
                    onChange={(e) => setEditOrigin(e.target.value as SyncOrigin)}
                  >
                    <option value="local">Local</option>
                    <option value="google">Google</option>
                    <option value="notion">Notion</option>
                  </select>
                  <button type="button" className="task-save-btn" onClick={() => saveEdit(task.id)}>
                    Save
                  </button>
                  <button type="button" className="task-cancel-btn" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </div>
              );
            }

            return (
              <div key={task.id} className={`task-row-card ${task.done ? "done" : ""}`}>
                <button
                  type="button"
                  className={`task-checkbox ${task.done ? "checked" : ""}`}
                  onClick={() => handleToggleDone(task.id)}
                  title={task.done ? "Mark active" : "Complete"}
                >
                  {task.done && (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>

                <div className="task-content-col" onDoubleClick={() => beginEdit(task)}>
                  <span className={`task-title-text ${task.done ? "strikethrough" : ""}`}>
                    {task.title}
                  </span>

                  <div className="task-meta-tags">
                    <span className={`priority-tag ${task.priority}`}>{task.priority}</span>
                    <span className="category-tag">#{task.category}</span>
                    {sched && (
                      <span className={`time-badge ${task.overdue ? "overdue" : ""}`}>
                        {sched}
                      </span>
                    )}
                    <span className={`origin-pill ${task.origin}`}>
                      <span className="origin-dot" />
                      {ORIGIN_LABEL[task.origin] || "Local"}
                    </span>
                  </div>
                </div>

                <div className="task-actions-col">
                  {!task.done && (
                    <button
                      type="button"
                      className="start-focus-btn"
                      onClick={() => onStartFocusOnTask(task.title)}
                      title="Start Focus Timer"
                    >
                      Focus
                    </button>
                  )}
                  <button
                    type="button"
                    className="task-icon-btn"
                    onClick={() => beginEdit(task)}
                    title="Edit task"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="task-icon-btn danger"
                    onClick={() => handleDeleteTask(task.id)}
                    title="Delete task"
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
