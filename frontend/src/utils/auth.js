let currentUser = null;

export function sanitizeText(value, maxLength = 300) {
  return String(value || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function readSession() {
  return currentUser;
}

export function setSessionUser(user) {
  currentUser = user ? {
    ...user,
    name: user.full_name,
  } : null;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('foodie-session-updated'));
  return currentUser;
}

export function clearSessionUser() {
  currentUser = null;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('foodie-session-updated'));
}

