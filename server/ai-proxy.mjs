// Optional platform (non-BYOK) AI proxy. The browser never sees the key, model or upstream URL.
// Enabled only when AI_BASE_URL and AI_MODEL are set; otherwise /api/ai/status reports disabled.

const MAX_BODY_BYTES = 12 * 1024 * 1024
const RATE_WINDOW_MS = 60_000
const hits = new Map()
const ALLOWED_ROLES = new Set(['system', 'user', 'assistant', 'tool'])

export function resetRateLimits() {
  hits.clear()
}

export function readAiEnv(env = process.env) {
  const baseUrl = (env.AI_BASE_URL ?? '').trim().replace(/\/+$/, '')
  const model = (env.AI_MODEL ?? '').trim()
  return {
    enabled: Boolean(baseUrl && model),
    baseUrl,
    model,
    apiKey: (env.AI_API_KEY ?? '').trim(),
    timeoutMs: Number(env.AI_TIMEOUT_MS) > 0 ? Number(env.AI_TIMEOUT_MS) : 60_000,
    rateLimit: Number(env.AI_RATE_LIMIT_PER_MINUTE) > 0 ? Number(env.AI_RATE_LIMIT_PER_MINUTE) : 20,
    globalRateLimit: Number(env.AI_GLOBAL_RATE_LIMIT_PER_MINUTE) > 0 ? Number(env.AI_GLOBAL_RATE_LIMIT_PER_MINUTE) : 120,
    // Only honour X-Forwarded-For when the server really sits behind a reverse proxy you control.
    trustProxy: /^(1|true|yes)$/i.test((env.TRUSTED_PROXY ?? '').trim()),
  }
}

function clientKey(req, trustProxy) {
  if (trustProxy) {
    const forwarded = String(req.headers?.['x-forwarded-for'] ?? '').split(',').map((part) => part.trim()).filter(Boolean)
    // The last entry is the one appended by our own proxy; earlier ones are client-controlled.
    if (forwarded.length) return forwarded[forwarded.length - 1]
  }
  return req.socket?.remoteAddress ?? 'unknown'
}

function sameOrigin(req) {
  const origin = req.headers?.origin
  if (!origin) return true // non-browser clients; they get no cookie/credential ambient authority anyway
  try {
    return new URL(origin).host === req.headers?.host
  } catch {
    return false
  }
}

/** Messages must look like what the agent sends: known roles, text or data: URL images only. */
function validMessages(messages) {
  return messages.every((message) => {
    if (!message || typeof message !== 'object' || !ALLOWED_ROLES.has(message.role)) return false
    const { content } = message
    if (content == null || typeof content === 'string') return true
    if (!Array.isArray(content)) return false
    return content.every((part) => {
      if (part?.type === 'text') return typeof part.text === 'string'
      if (part?.type === 'image_url') return typeof part.image_url?.url === 'string' && part.image_url.url.startsWith('data:image/')
      return false
    })
  })
}

function validTools(tools) {
  return tools.every((tool) => tool?.type === 'function' && typeof tool.function?.name === 'string')
}

function send(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify(body))
}

function rateLimited(ip, limit) {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < RATE_WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) for (const [key, times] of hits) if (!times.some((t) => now - t < RATE_WINDOW_MS)) hits.delete(key)
  return recent.length > limit
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request too large.'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

/** Returns true when the request was handled. */
export async function handleAiRequest(req, res, env = process.env) {
  const url = new URL(req.url ?? '/', 'http://localhost')
  if (!url.pathname.startsWith('/api/ai/')) return false
  const config = readAiEnv(env)

  if (url.pathname === '/api/ai/status' && req.method === 'GET') {
    send(res, 200, config.enabled ? { enabled: true, model: config.model } : { enabled: false })
    return true
  }

  if (url.pathname === '/api/ai/chat' && req.method === 'POST') {
    if (!config.enabled) return send(res, 503, { error: 'Platform AI is not configured on this server.' }), true
    if (!sameOrigin(req)) return send(res, 403, { error: 'Cross-origin requests are not allowed.' }), true
    if (!String(req.headers?.['content-type'] ?? '').toLowerCase().startsWith('application/json')) {
      return send(res, 415, { error: 'Content-Type must be application/json.' }), true
    }
    // Per-client first: a client already over its own limit must not consume shared (global) quota.
    if (rateLimited(clientKey(req, config.trustProxy), config.rateLimit) || rateLimited('*global*', config.globalRateLimit)) {
      return send(res, 429, { error: 'Too many AI requests. Try again in a minute.' }), true
    }

    let payload
    try {
      payload = JSON.parse(await readBody(req))
    } catch (error) {
      return send(res, error?.status ?? 400, { error: error?.status === 413 ? 'Request too large.' : 'Invalid JSON.' }), true
    }
    if (!payload || !Array.isArray(payload.messages) || payload.messages.length === 0 || payload.messages.length > 60) {
      return send(res, 400, { error: 'messages must be a non-empty array.' }), true
    }
    if (!validMessages(payload.messages)) return send(res, 400, { error: 'Unsupported message format.' }), true

    // Allow-list fields: the client cannot choose the model, stream, or pass arbitrary upstream options.
    const upstreamBody = {
      model: config.model,
      messages: payload.messages,
      temperature: typeof payload.temperature === 'number' ? Math.min(1.5, Math.max(0, payload.temperature)) : 0.3,
      max_tokens: 1024,
    }
    if (Array.isArray(payload.tools) && payload.tools.length <= 20 && validTools(payload.tools)) {
      upstreamBody.tools = payload.tools
      upstreamBody.tool_choice = 'auto'
    }

    const headers = { 'Content-Type': 'application/json' }
    if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), config.timeoutMs)
    try {
      const upstream = await fetch(`${config.baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(upstreamBody),
        signal: controller.signal,
      })
      const text = await upstream.text()
      let data
      try {
        data = JSON.parse(text)
      } catch {
        return send(res, 502, { error: 'The AI provider returned an unexpected response.' }), true
      }
      send(res, upstream.status, data)
    } catch (error) {
      send(res, error?.name === 'AbortError' ? 504 : 502, {
        error: error?.name === 'AbortError' ? 'The AI provider took too long.' : 'Could not reach the AI provider.',
      })
    } finally {
      clearTimeout(timer)
    }
    return true
  }

  send(res, 404, { error: 'Not found.' })
  return true
}
