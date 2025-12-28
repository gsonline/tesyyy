// habit_nudge_engine_single_file.js
// Plain JavaScript, single-file Habit & Micro‑Task Nudge Engine.
// Usage: include this in a React app and render <HabitNudgeEngineApp />.

import React, { useEffect, useState } from 'react';

/* =========================
   Types (via JSDoc only)
   ========================= */

/**
 * @typedef {'HOURLY' | 'EVERY_2_HOURS' | 'DAILY' | 'WEEKDAYS'} HabitFrequency
 */

/**
 * @typedef {Object} Habit
 * @property {string} id
 * @property {string} title
 * @property {string=} description
 * @property {HabitFrequency} frequency
 * @property {{start: number, end: number}} activeHours
 * @property {string=} lastNudgedAt
 * @property {boolean} isActive
 */

/**
 * @typedef {Object} Nudge
 * @property {string} id
 * @property {string} habitId
 * @property {string} message
 * @property {string} createdAt
 */

/* =========================
   Local Storage Helpers
   ========================= */

const HABITS_KEY = 'habit_engine_habits_single_file_js';

/**
 * @returns {Habit[]}
 */
function loadHabits() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HABITS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

/**
 * @param {Habit[]} habits
 */
function saveHabits(habits) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(HABITS_KEY, JSON.stringify(habits));
}

/* =========================
   Nudge Logic
   ========================= */

/**
 * @param {Habit} habit
 * @param {Date} now
 */
function isWithinActiveHours(habit, now) {
  const hour = now.getHours();
  const start = habit.activeHours.start;
  const end = habit.activeHours.end;
  if (start <= end) {
    return hour >= start && hour < end;
  } else {
    // Overnight window, e.g. 22 → 4
    return hour >= start || hour < end;
  }
}

/**
 * @param {Habit} habit
 * @param {Date} now
 */
function isCorrectDayForHabit(habit, now) {
  if (habit.frequency !== 'WEEKDAYS') return true;
  const day = now.getDay(); // 0 = Sunday, 6 = Saturday
  return day >= 1 && day <= 5;
}

/**
 * @param {string | undefined} dateIso
 */
function msSince(dateIso) {
  if (!dateIso) return Number.POSITIVE_INFINITY;
  const then = new Date(dateIso).getTime();
  const now = Date.now();
  return now - then;
}

/**
 * @param {HabitFrequency} freq
 */
function frequencyToMs(freq) {
  switch (freq) {
    case 'HOURLY':
      return 60 * 60 * 1000;
    case 'EVERY_2_HOURS':
      return 2 * 60 * 60 * 1000;
    case 'DAILY':
      return 24 * 60 * 60 * 1000;
    case 'WEEKDAYS':
      return 24 * 60 * 60 * 1000;
    default:
      return 60 * 60 * 1000;
  }
}

/**
 * @param {Habit[]} habits
 * @param {Date=} now
 * @returns {Habit | null}
 */
function pickHabitForNudge(habits, now) {
  const current = now || new Date();
  const candidates = habits.filter((h) => {
    if (!h.isActive) return false;
    if (!isWithinActiveHours(h, current)) return false;
    if (!isCorrectDayForHabit(h, current)) return false;

    const elapsed = msSince(h.lastNudgedAt);
    return elapsed >= frequencyToMs(h.frequency);
  });

  if (candidates.length === 0) return null;

  const idx = Math.floor(Math.random() * candidates.length);
  return candidates[idx];
}

/**
 * @param {Habit} habit
 * @returns {Nudge}
 */
function createNudge(habit) {
  const base = habit.title || 'Time for your habit!';
  const message = `Nudge: ${base}`;
  return {
    id: `nudge_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    habitId: habit.id,
    message,
    createdAt: new Date().toISOString(),
  };
}

/* =========================
   UI Component
   ========================= */

const DEFAULT_NUDGE_CHECK_INTERVAL_MS = 60 * 1000; // check every 1 minute

/** @type {Record<HabitFrequency, string>} */
const frequencyLabel = {
  HOURLY: 'Every hour',
  EVERY_2_HOURS: 'Every 2 hours',
  DAILY: 'Daily',
  WEEKDAYS: 'Weekdays (Mon–Fri)',
};

export function HabitNudgeEngineApp() {
  /** @type {[Habit[], Function]} */
  const [habits, setHabits] = useState([]);
  /** @type {[Nudge | null, Function]} */
  const [nudge, setNudge] = useState(null);
  const [newHabitTitle, setNewHabitTitle] = useState('');
  /** @type {[HabitFrequency, Function]} */
  const [newHabitFreq, setNewHabitFreq] = useState('EVERY_2_HOURS');

  // Load habits on mount
  useEffect(() => {
    setHabits(loadHabits());
  }, []);

  // Persist habits whenever they change
  useEffect(() => {
    saveHabits(habits);
  }, [habits]);

  // Nudge timer
  useEffect(() => {
    const id = setInterval(() => {
      const now = new Date();
      const habit = pickHabitForNudge(habits, now);
      if (!habit) return;

      const newNudge = createNudge(habit);
      setNudge(newNudge);

      setHabits((prev) =>
        prev.map((h) =>
          h.id === habit.id ? { ...h, lastNudgedAt: new Date().toISOString() } : h
        )
      );
    }, DEFAULT_NUDGE_CHECK_INTERVAL_MS);

    return () => clearInterval(id);
  }, [habits]);

  function addHabit() {
    if (!newHabitTitle.trim()) return;
    /** @type {Habit} */
    const habit = {
      id: `habit_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      title: newHabitTitle.trim(),
      description: '',
      frequency: newHabitFreq,
      activeHours: { start: 8, end: 22 }, // default 8 am – 10 pm
      isActive: true,
    };
    setHabits((prev) => [...prev, habit]);
    setNewHabitTitle('');
  }

  /**
   * @param {string} id
   */
  function toggleHabitActive(id) {
    setHabits((prev) =>
      prev.map((h) =>
        h.id === id ? { ...h, isActive: !h.isActive } : h
      )
    );
  }

  /**
   * @param {string} id
   */
  function deleteHabit(id) {
    setHabits((prev) => prev.filter((h) => h.id !== id));
  }

  /**
   * @param {string} id
   * @param {'start' | 'end'} field
   * @param {number} value
   */
  function updateHabitHours(id, field, value) {
    if (Number.isNaN(value)) return;
    const clamped = Math.min(23, Math.max(0, value));
    setHabits((prev) =>
      prev.map((h) =>
        h.id === id
          ? { ...h, activeHours: { ...h.activeHours, [field]: clamped } }
          : h
      )
    );
  }

  function handleDismissNudge() {
    setNudge(null);
  }

  return (
    <div style={{ padding: 16, fontFamily: 'sans-serif', maxWidth: 800, margin: '0 auto' }}>
      <h2>Habit &amp; Micro‑Task Nudge Engine</h2>
      <p style={{ color: '#555', fontSize: 14 }}>
        Define tiny habits (drink water, stretch, review tasks) and get gentle nudges
        throughout the day based on time and frequency.
      </p>

      {/* Create Habit */}
      <section style={{ marginTop: 16, marginBottom: 24 }}>
        <h3>Create a new habit / micro‑task</h3>
        <div
          style={{
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap',
            alignItems: 'center',
            marginTop: 8,
          }}
        >
          <input
            type="text"
            placeholder="e.g. Drink water, 5-min stretch, Review to-do list"
            value={newHabitTitle}
            onChange={(e) => setNewHabitTitle(e.target.value)}
            style={{ padding: 6, minWidth: 260, flex: 1 }}
          />
          <select
            value={newHabitFreq}
            onChange={(e) => setNewHabitFreq(/** @type {HabitFrequency} */ (e.target.value))}
            style={{ padding: 6 }}
          >
            {Object.entries(frequencyLabel).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <button onClick={addHabit} style={{ padding: '6px 12px', cursor: 'pointer' }}>
            Add Habit
          </button>
        </div>
      </section>

      {/* List Habits */}
      <section>
        <h3>Your habits</h3>
        {habits.length === 0 && (
          <p style={{ fontSize: 14, color: '#777' }}>
            No habits yet. Create one above to start getting nudges.
          </p>
        )}
        <ul style={{ listStyle: 'none', padding: 0, marginTop: 8 }}>
          {habits.map((habit) => (
            <li
              key={habit.id}
              style={{
                border: '1px solid #ddd',
                borderRadius: 6,
                padding: 8,
                marginBottom: 8,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                backgroundColor: habit.isActive ? '#fafafa' : '#f5f5f5',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>{habit.title}</strong>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => toggleHabitActive(habit.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    {habit.isActive ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    onClick={() => deleteHabit(habit.id)}
                    style={{ color: 'red', cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div style={{ fontSize: 12, color: '#555' }}>
                Frequency: {frequencyLabel[habit.frequency]}
              </div>

              <div
                style={{
                  fontSize: 12,
                  display: 'flex',
                  gap: 8,
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}
              >
                <span>Active between:</span>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={habit.activeHours.start}
                  onChange={(e) =>
                    updateHabitHours(habit.id, 'start', Number(e.target.value))
                  }
                  style={{ width: 50 }}
                />
                <span>and</span>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={habit.activeHours.end}
                  onChange={(e) =>
                    updateHabitHours(habit.id, 'end', Number(e.target.value))
                  }
                  style={{ width: 50 }}
                />
                <span>o&apos;clock</span>
              </div>

              <div style={{ fontSize: 11, color: '#777' }}>
                Last nudged:{' '}
                {habit.lastNudgedAt
                  ? new Date(habit.lastNudgedAt).toLocaleString()
                  : 'Never'}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Nudge Popup */}
      {nudge && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            background: '#fff',
            border: '1px solid #ccc',
            borderRadius: 8,
            padding: 12,
            boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
            maxWidth: 280,
            zIndex: 1000,
          }}
        >
          <div style={{ fontWeight: 'bold', marginBottom: 4 }}>Nudge</div>
          <div style={{ marginBottom: 8 }}>{nudge.message}</div>
          <div style={{ fontSize: 11, color: '#777', marginBottom: 8 }}>
            {new Date(nudge.createdAt).toLocaleTimeString()}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button onClick={handleDismissNudge} style={{ cursor: 'pointer' }}>
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
