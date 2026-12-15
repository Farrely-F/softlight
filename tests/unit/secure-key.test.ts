import { beforeEach, describe, expect, it } from 'vitest'
import { clearAllKeys, hasVault, loadSessionKey, saveSessionKey, saveVault, unlockVault } from '../../src/lib/secure-key'

class MemoryStorage {
  private map = new Map<string, string>()
  getItem(key: string) { return this.map.get(key) ?? null }
  setItem(key: string, value: string) { this.map.set(key, value) }
  removeItem(key: string) { this.map.delete(key) }
}
const local = new MemoryStorage()
const session = new MemoryStorage()

beforeEach(() => {
  Object.defineProperty(globalThis, 'localStorage', { value: local, configurable: true })
  Object.defineProperty(globalThis, 'sessionStorage', { value: session, configurable: true })
  clearAllKeys()
})

describe('secure key storage', () => {
  it('keeps the session key out of localStorage', () => {
    saveSessionKey('sk-live')
    expect(loadSessionKey()).toBe('sk-live')
    expect(local.getItem('softlight-ai-key')).toBeNull()
  })

  it('round-trips through AES-GCM and never stores plaintext', async () => {
    await saveVault('sk-live-123', 'correct horse battery')
    expect(hasVault()).toBe(true)
    expect(local.getItem('softlight-ai-key-vault')).not.toContain('sk-live-123')
    expect(await unlockVault('correct horse battery')).toBe('sk-live-123')
  })

  it('rejects a wrong passphrase and weak passphrases', async () => {
    await saveVault('sk-live-123', 'correct horse battery')
    await expect(unlockVault('wrong passphrase')).rejects.toThrow('Wrong passphrase')
    await expect(saveVault('k', 'short')).rejects.toThrow()
  })

  it('uses a fresh salt/iv each time', async () => {
    await saveVault('k', 'passphrase-1')
    const a = local.getItem('softlight-ai-key-vault')
    await saveVault('k', 'passphrase-1')
    expect(local.getItem('softlight-ai-key-vault')).not.toBe(a)
  })
})
