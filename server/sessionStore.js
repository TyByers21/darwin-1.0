// Simple in-memory store for conversation history, keyed by session ID.
// This resets if the server restarts -- that's fine for Phase 1.
// In a later phase we can swap this for a real database without
// changing how the rest of the app calls it.

const sessions = new Map();

const MAX_HISTORY_MESSAGES = 40; // keep recent context, avoid unbounded growth

export function getHistory(sessionId) {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, []);
  }
  return sessions.get(sessionId);
}

export function appendMessage(sessionId, role, content) {
  const history = getHistory(sessionId);
  history.push({ role, content });

  // Trim from the front if it gets too long, keeping the conversation
  // recent rather than letting it grow forever.
  if (history.length > MAX_HISTORY_MESSAGES) {
    history.splice(0, history.length - MAX_HISTORY_MESSAGES);
  }

  return history;
}

export function clearHistory(sessionId) {
  sessions.set(sessionId, []);
}
