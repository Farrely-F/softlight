import type { IncomingMessage, ServerResponse } from 'node:http'

export interface AiEnv {
  enabled: boolean
  baseUrl: string
  model: string
  apiKey: string
  timeoutMs: number
  rateLimit: number
}
export function readAiEnv(env?: Record<string, string | undefined>): AiEnv
export function handleAiRequest(
  req: IncomingMessage,
  res: ServerResponse,
  env?: Record<string, string | undefined>,
): Promise<boolean>
export function resetRateLimits(): void
