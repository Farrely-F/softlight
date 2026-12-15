/**
 * API key storage for bring-your-own-key (BYOK) mode.
 *
 * - Default: the key lives in sessionStorage only (this tab, cleared on close).
 * - Optional: "remember on this device" stores an AES-256-GCM blob in localStorage.
 *   The key is derived from a user passphrase with PBKDF2 (SHA-512, 310k iterations)
 *   and a random salt. There is NO built-in encryption key anywhere in the code:
 *   without the passphrase the blob cannot be decrypted.
 */

const SESSION_KEY = 'softlight-ai-key'
const VAULT_KEY = 'softlight-ai-key-vault'
const ITERATIONS = 310_000

interface Vault {
  v: 1
  salt: string
  iv: string
  data: string
}

function safeStorage(kind: 'session' | 'local'): Storage | null {
  try {
    return kind === 'session' ? globalThis.sessionStorage : globalThis.localStorage
  } catch {
    return null
  }
}

const toB64 = (bytes: Uint8Array): string => {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

const fromB64 = (value: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(value)
  const bytes = new Uint8Array(new ArrayBuffer(binary.length))
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-512' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export function loadSessionKey(): string {
  return safeStorage('session')?.getItem(SESSION_KEY) ?? ''
}

export function saveSessionKey(key: string): void {
  const storage = safeStorage('session')
  if (!storage) return
  if (key) storage.setItem(SESSION_KEY, key)
  else storage.removeItem(SESSION_KEY)
}

export function hasVault(): boolean {
  return Boolean(safeStorage('local')?.getItem(VAULT_KEY))
}

export function canEncrypt(): boolean {
  return typeof crypto !== 'undefined' && Boolean(crypto.subtle)
}

export async function saveVault(key: string, passphrase: string): Promise<void> {
  if (!canEncrypt()) throw new Error('Encryption needs a secure (https) context.')
  if (passphrase.length < 8) throw new Error('Use a passphrase of at least 8 characters.')
  if (!key) throw new Error('Enter an API key first.')
  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)))
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)))
  const aes = await deriveKey(passphrase, salt)
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(key))
  const vault: Vault = { v: 1, salt: toB64(salt), iv: toB64(iv), data: toB64(new Uint8Array(cipher)) }
  safeStorage('local')?.setItem(VAULT_KEY, JSON.stringify(vault))
}

export async function unlockVault(passphrase: string): Promise<string> {
  const raw = safeStorage('local')?.getItem(VAULT_KEY)
  if (!raw) throw new Error('No saved key on this device.')
  try {
    const vault = JSON.parse(raw) as Vault
    const aes = await deriveKey(passphrase, fromB64(vault.salt))
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(vault.iv) }, aes, fromB64(vault.data))
    return new TextDecoder().decode(plain)
  } catch {
    throw new Error('Wrong passphrase.')
  }
}

export function clearVault(): void {
  safeStorage('local')?.removeItem(VAULT_KEY)
}

export function clearAllKeys(): void {
  saveSessionKey('')
  clearVault()
}
