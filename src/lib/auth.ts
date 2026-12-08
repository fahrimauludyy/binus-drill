/**
 * Non-blocking Session / Auth Layer.
 *
 * Default: Mode Guest / Local Session agar mahasiswa dapat langsung berlatih
 * tanpa login wajib. Struktur ini siap disambungkan ke Auth.js (NextAuth v5)
 * dengan mengganti implementasi `resolveSessionKey` menggunakan `await auth()`.
 */

export interface PracticeUserSession {
  sessionKey: string;
  mode: "guest" | "authenticated";
  displayName: string;
  email?: string | null;
}

export const GUEST_SESSION_STORAGE_KEY = "binus_exam_session_key_v1";

export function generateGuestSessionKey(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timePart = Date.now().toString(36);
  return `guest_${timePart}_${randomPart}`;
}

export function getDefaultGuestSession(sessionKey?: string | null): PracticeUserSession {
  return {
    sessionKey:
      sessionKey && sessionKey.trim().length >= 3
        ? sessionKey.trim()
        : "guest_default",
    mode: "guest",
    displayName: "Mahasiswa BINUS (Guest)",
    email: null,
  };
}
