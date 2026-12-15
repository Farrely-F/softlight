import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { handleAiRequest, resetRateLimits } from '../../server/ai-proxy.mjs'

const servers: Server[] = []
afterEach(() => { resetRateLimits(); servers.splice(0).forEach((server) => server.close()) })

function listen(handler: Parameters<typeof createServer>[1]): Promise<string> {
  return new Promise((resolve) => {
    const server = createServer(handler).listen(0, '127.0.0.1', () => {
      servers.push(server)
      resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)
    })
  })
}

describe('platform AI proxy', () => {
  it('reports disabled when env is blank and refuses chat', async () => {
    const base = await listen((req, res) => { void handleAiRequest(req, res, {}) })
    expect(await (await fetch(`${base}/api/ai/status`)).json()).toEqual({ enabled: false })
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', body: '{}' })).status).toBe(503)
  })

  it('injects model + key server-side and ignores client overrides', async () => {
    let seen: { auth?: string; body?: Record<string, unknown> } = {}
    const upstream = await listen((req, res) => {
      let raw = ''
      req.on('data', (c) => (raw += c))
      req.on('end', () => {
        seen = { auth: req.headers.authorization, body: JSON.parse(raw) }
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }))
      })
    })
    const env = { AI_BASE_URL: `${upstream}/v1`, AI_API_KEY: 'server-secret', AI_MODEL: 'real-model' }
    const base = await listen((req, res) => { void handleAiRequest(req, res, env) })

    const status = await (await fetch(`${base}/api/ai/status`)).json()
    expect(status).toEqual({ enabled: true, model: 'real-model' })
    expect(JSON.stringify(status)).not.toContain('server-secret')

    const response = await fetch(`${base}/api/ai/chat`, {
      method: 'POST',
      body: JSON.stringify({ model: 'evil', stream: true, messages: [{ role: 'user', content: 'hi' }] }),
    })
    expect(response.status).toBe(200)
    expect(seen.auth).toBe('Bearer server-secret')
    expect(seen.body?.model).toBe('real-model')
    expect(seen.body?.stream).toBeUndefined()
  })

  it('validates input and rate limits', async () => {
    const env = { AI_BASE_URL: 'http://127.0.0.1:9/v1', AI_MODEL: 'm', AI_RATE_LIMIT_PER_MINUTE: '2' }
    const base = await listen((req, res) => { void handleAiRequest(req, res, env) })
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', body: 'nope' })).status).toBe(400)
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', body: '{"messages":[]}' })).status).toBe(400)
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', body: '{}' })).status).toBe(429)
  })
})
