/** Admin-Authentifizierung: SHA-256-Passcode-Hash im localStorage.
 *
 * WICHTIG: Das ist clientseitige Obfuskation, kein echter Serverschutz.
 * Jeder mit Zugriff auf den Browser kann die Daten im localStorage lesen.
 */

const SESSION_KEY = 'pnp-rotation-admin-session'

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export async function verifyPasscode(passcode: string, hash: string): Promise<boolean> {
  return (await sha256Hex(passcode)) === hash
}

export function markSessionAuthenticated(): void {
  sessionStorage.setItem(SESSION_KEY, '1')
}

export function isSessionAuthenticated(): boolean {
  return sessionStorage.getItem(SESSION_KEY) === '1'
}

export function endSession(): void {
  sessionStorage.removeItem(SESSION_KEY)
}
