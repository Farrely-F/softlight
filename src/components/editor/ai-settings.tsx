import { useState } from 'react'
import { ExternalLink, KeyRound, Loader2, Lock, Trash2, Unlock } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '../../lib/cn'
import { canEncrypt, clearAllKeys, clearVault, hasVault, saveVault, unlockVault } from '../../lib/secure-key'
import { useEditorStore } from '../../store/editor-store'
import { usePlatformStatus } from './use-platform-status'

const ENDPOINT_PRESETS = [
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'qwen/qwen2.5-vl-72b-instruct:free' },
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { id: 'local', label: 'Local / Ollama', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5vl' },
] as const

// 16px on touch screens stops iOS Safari from zooming the page when an input is focused.
const inputClass =
  'h-10 w-full rounded-[8px] border border-white/10 bg-[#141414] px-2.5 text-[16px] text-cream placeholder:text-cream/25 focus:border-white/25 focus:outline-none sm:h-8 sm:text-[12px]'
const labelClass = 'mb-1.5 block font-mono text-[10px] tracking-[0.06em] text-cream/40 uppercase'
const smallButton =
  'pressable inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[8px] border border-white/10 px-2.5 py-1.5 text-[12px] font-medium text-cream/75 hover:border-white/20 hover:text-cream disabled:opacity-50 sm:min-h-0'

export function AiSettings({ onDone }: { onDone?: () => void }) {
  const config = useEditorStore((state) => state.aiConfig)
  const setAiConfig = useEditorStore((state) => state.setAiConfig)
  const platform = usePlatformStatus()

  const [passphrase, setPassphrase] = useState('')
  const [vaultSaved, setVaultSaved] = useState(hasVault)
  const [busy, setBusy] = useState(false)
  const [remember, setRemember] = useState(false)

  const needsUnlock = vaultSaved && !config.apiKey

  const handleUnlock = async () => {
    setBusy(true)
    try {
      const key = await unlockVault(passphrase)
      setAiConfig({ apiKey: key })
      setPassphrase('')
      toast.success('Key unlocked for this tab.')
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Could not unlock the key.')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveVault = async () => {
    setBusy(true)
    try {
      await saveVault(config.apiKey, passphrase)
      setVaultSaved(true)
      setRemember(false)
      setPassphrase('')
      toast.success('Key encrypted and saved on this device.')
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Could not save the key.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 rounded-[10px] border border-white/10 bg-[#0f0f0f] p-3">
      {platform?.enabled && (
        <div>
          <p className={labelClass}>Provider</p>
          <div className="grid grid-cols-2 gap-1 rounded-[10px] border border-white/10 bg-[#141414] p-1" role="group" aria-label="AI provider">
            {(['platform', 'custom'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={config.mode === mode}
                onClick={() => setAiConfig({ mode })}
                className={cn(
                  'min-h-9 rounded-[8px] px-2 py-1.5 text-[12px] font-medium transition-colors sm:min-h-0',
                  config.mode === mode ? 'border border-white/10 bg-[#2a2a2a] text-cream' : 'text-cream/45 hover:text-cream/80',
                )}
              >
                {mode === 'platform' ? 'Softlight AI' : 'My own key'}
              </button>
            ))}
          </div>
        </div>
      )}

      {config.mode === 'platform' && platform?.enabled ? (
        <p className="text-[12px] leading-relaxed text-cream/55">
          Using the server&apos;s built-in model{platform.model ? ` (${platform.model})` : ''}. No key is needed or stored in your browser.
        </p>
      ) : (
        <>
          <div>
            <p className={labelClass}>Quick fill</p>
            <div className="flex flex-wrap gap-1.5">
              {ENDPOINT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setAiConfig({ baseUrl: preset.baseUrl, model: config.model.trim() ? config.model : preset.model })
                  }
                  className="pressable min-h-9 rounded-[8px] border border-white/10 bg-[#141414] px-2.5 py-1 text-[12px] font-medium text-cream/60 hover:border-white/20 hover:text-cream sm:min-h-0"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className={labelClass}>Endpoint URL</span>
            <input
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              value={config.baseUrl}
              onChange={(event) => setAiConfig({ baseUrl: event.target.value })}
              placeholder="https://openrouter.ai/api/v1"
              autoComplete="off"
              spellCheck={false}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className={labelClass}>Model (needs vision + tool calling for the agent)</span>
            <input
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              value={config.model}
              onChange={(event) => setAiConfig({ model: event.target.value })}
              placeholder="e.g. openai/gpt-4o-mini"
              spellCheck={false}
              className={inputClass}
            />
          </label>

          {needsUnlock ? (
            <div className="space-y-2 rounded-[8px] border border-white/10 bg-[#141414] p-2.5">
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-cream/80">
                <Lock className="size-3.5" /> Encrypted key saved on this device
              </p>
              <input
                type="password"
                value={passphrase}
                onChange={(event) => setPassphrase(event.target.value)}
                placeholder="Passphrase"
                autoComplete="current-password"
                className={inputClass}
              />
              <div className="flex gap-2">
                <button type="button" onClick={handleUnlock} disabled={busy || !passphrase} className={cn(smallButton, 'bg-cream text-studio hover:bg-white hover:text-studio')}>
                  {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Unlock className="size-3.5" />} Unlock
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearVault()
                    setVaultSaved(false)
                  }}
                  className={smallButton}
                >
                  <Trash2 className="size-3.5" /> Forget
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block">
                <span className={labelClass}>API key (optional for local)</span>
                <input
                  type="password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={config.apiKey}
                  onChange={(event) => setAiConfig({ apiKey: event.target.value })}
                  placeholder="sk-or-…"
                  autoComplete="off"
                  spellCheck={false}
                  className={inputClass}
                />
              </label>
              {config.apiKey && canEncrypt() && (
                <div className="rounded-[8px] border border-white/10 bg-[#141414] p-2.5">
                  <label className="flex items-center gap-2 text-[12px] text-cream/65">
                    <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="size-4" />
                    Remember on this device, encrypted with a passphrase
                  </label>
                  {remember && (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="password"
                        value={passphrase}
                        onChange={(event) => setPassphrase(event.target.value)}
                        placeholder="Passphrase (8+ characters)"
                        autoComplete="new-password"
                        className={inputClass}
                      />
                      <button type="button" onClick={handleSaveVault} disabled={busy || passphrase.length < 8} className={cn(smallButton, 'shrink-0')}>
                        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <KeyRound className="size-3.5" />} Save
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <p className="text-[12px] leading-relaxed text-cream/45">
            By default your key stays in this tab only and is forgotten when you close it. If you opt in, it is stored as AES-256-GCM ciphertext that only your passphrase can open — there is no built-in encryption key. Requests go straight from your browser to the endpoint above.
          </p>
        </>
      )}

      <div className="flex items-center justify-between gap-2">
        <a
          href="https://openrouter.ai/models?supported_parameters=tools&input_modalities=image"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-cream/70 underline decoration-white/20 underline-offset-4 hover:text-cream"
        >
          Vision + tools models <ExternalLink className="size-3" />
        </a>
        <div className="flex gap-2">
          {config.mode === 'custom' && (config.apiKey || vaultSaved) && (
            <button
              type="button"
              onClick={() => {
                clearAllKeys()
                setAiConfig({ apiKey: '' })
                setVaultSaved(false)
                toast.success('Key cleared.')
              }}
              className={smallButton}
            >
              Clear key
            </button>
          )}
          {onDone && (
            <button type="button" onClick={onDone} className={smallButton}>
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
