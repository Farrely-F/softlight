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
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status).toBe(503)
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
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'evil', stream: true, messages: [{ role: 'user', content: 'hi' }] }),
    })
    expect(response.status).toBe(200)
    expect(seen.auth).toBe('Bearer server-secret')
    expect(seen.body?.model).toBe('real-model')
    expect(seen.body?.stream).toBeUndefined()
  })

  it('validates input and rate limits', async () => {
    const env = { AI_BASE_URL: 'http://127.0.0.1:9/v1', AI_MODEL: 'm', AI_RATE_LIMIT_PER_MINUTE: '2' }
    const base = await listen((req, res) => { void handleAiRequest(req, res, env) })
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'nope' })).status).toBe(400)
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"messages":[]}' })).status).toBe(400)
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status).toBe(429)
  })

  it('rejects cross-origin, non-JSON and malformed requests', async () => {
    const env = { AI_BASE_URL: 'http://127.0.0.1:9/v1', AI_MODEL: 'm' }
    const base = await listen((req, res) => { void handleAiRequest(req, res, env) })
    const json = { 'Content-Type': 'application/json' }
    const ok = JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] })
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { ...json, Origin: 'https://evil.example' }, body: ok })).status).toBe(403)
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: ok })).status).toBe(415)
    const badRole = JSON.stringify({ messages: [{ role: 'developer', content: 'x' }] })
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', headers: json, body: badRole })).status).toBe(400)
    const remoteImage = JSON.stringify({ messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'http://169.254.169.254/x' } }] }] })
    expect((await fetch(`${base}/api/ai/chat`, { method: 'POST', headers: json, body: remoteImage })).status).toBe(400)
  })

  it('always answers JSON with nosniff, even when upstream returns HTML', async () => {
    const upstream = await listen((_req, res) => { res.setHeader('Content-Type', 'text/html'); res.end('<script>alert(1)</script>') })
    const env = { AI_BASE_URL: upstream, AI_MODEL: 'm' }
    const base = await listen((req, res) => { void handleAiRequest(req, res, env) })
    const response = await fetch(`${base}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }),
    })
    expect(response.status).toBe(502)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('keys the rate limit on X-Forwarded-For only when TRUSTED_PROXY is set', async () => {
    const body = JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] })
    const hit = (base: string, ip: string) => fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip }, body })
    const trusted = await listen((req, res) => { void handleAiRequest(req, res, { AI_BASE_URL: 'http://127.0.0.1:9/v1', AI_MODEL: 'm', AI_RATE_LIMIT_PER_MINUTE: '1', TRUSTED_PROXY: '1' }) })
    expect((await hit(trusted, '1.1.1.1')).status).not.toBe(429)
    expect((await hit(trusted, '2.2.2.2')).status).not.toBe(429)
    expect((await hit(trusted, '2.2.2.2')).status).toBe(429)
  })

  it('does not let a throttled client burn the global quota', async () => {
    const env = { AI_BASE_URL: 'http://127.0.0.1:9/v1', AI_MODEL: 'm', AI_RATE_LIMIT_PER_MINUTE: '1', AI_GLOBAL_RATE_LIMIT_PER_MINUTE: '3', TRUSTED_PROXY: '1' }
    const base = await listen((req, res) => { void handleAiRequest(req, res, env) })
    const body = JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] })
    const hit = (ip: string) => fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip }, body })
    expect((await hit('9.9.9.9')).status).not.toBe(429)
    for (let i = 0; i < 10; i++) expect((await hit('9.9.9.9')).status).toBe(429)
    // Only 1 of 3 global slots was used, so other clients still get through.
    expect((await hit('8.8.8.8')).status).not.toBe(429)
    expect((await hit('7.7.7.7')).status).not.toBe(429)
  })
})
