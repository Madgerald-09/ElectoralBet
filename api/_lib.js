import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto'

export function send(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

export async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body
  const chunks = []
  for await (const chunk of req) chunks.push(Buffer.from(chunk))
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}

export function supabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !anonKey || !serviceKey) throw new Error('Supabase server environment is not configured')
  return { url: url.replace(/\/$/, ''), anonKey, serviceKey }
}

export async function authenticatedUser(req) {
  const authorization = req.headers.authorization || ''
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) return null
  const { url, anonKey } = supabaseConfig()
  const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${token}` } })
  if (!response.ok) return null
  return { ...(await response.json()), token }
}

export async function rpc(name, args, token) {
  const { url, anonKey, serviceKey } = supabaseConfig()
  const service = token === 'service_role'
  const key = service ? serviceKey : anonKey
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${service ? serviceKey : token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  const body = await response.text()
  if (!response.ok) throw new Error(body || `Supabase RPC ${name} failed`)
  return body ? JSON.parse(body) : null
}

export async function serviceQuery(path, options = {}) {
  const { url, serviceKey } = supabaseConfig()
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...options.headers },
  })
  const text = await response.text()
  if (!response.ok) throw new Error(text || 'Database request failed')
  return text ? JSON.parse(text) : null
}

export function paystackConfig() {
  const secret = process.env.PAYSTACK_SECRET_KEY
  if (!secret) throw new Error('Paystack server secret is not configured')
  return secret
}

export async function paystackRequest(path, init = {}) {
  const secret = paystackConfig()
  const response = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', ...init.headers },
  })
  const payload = await response.json()
  if (!response.ok || !payload.status) throw new Error(payload.message || 'Paystack request failed')
  return payload.data
}

export async function applyVerifiedDeposit(reference, eventData = null) {
  const verified = await paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`)
  const amount = Number(verified.amount)
  const expectedEventAmount = eventData?.amount == null ? amount : Number(eventData.amount)
  if (verified.status !== 'success' || verified.currency !== 'NGN' || !Number.isSafeInteger(amount) || amount !== expectedEventAmount) {
    throw new Error('Paystack transaction verification did not match the successful NGN deposit')
  }
  await rpc('apply_paystack_deposit', { p_reference: reference, p_verified_amount_kobo: amount }, 'service_role')
}

export function verifyPaystackWebhook(rawBody, headers) {
  const signed = headers['paystack-signature']
  const legacy = headers['x-paystack-signature']
  if (signed && process.env.PAYSTACK_WEBHOOK_SECRET) {
    const parts = Object.fromEntries(String(signed).split(',').map((part) => part.split('=')))
    const timestamp = parts.t
    const signatures = String(signed).split(',').filter((part) => part.startsWith('v1=')).map((part) => part.slice(3))
    if (!timestamp || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false
    const expected = createHmac('sha512', process.env.PAYSTACK_WEBHOOK_SECRET).update(`${timestamp}.${rawBody}`).digest('hex')
    return signatures.some((part) => {
      const supplied = part.split(':').at(-1) || ''
      return supplied.length === expected.length && timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))
    })
  }
  if (legacy && process.env.PAYSTACK_SECRET_KEY) {
    const expected = createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(rawBody).digest('hex')
    return String(legacy).length === expected.length && timingSafeEqual(Buffer.from(String(legacy)), Buffer.from(expected))
  }
  return false
}

export function newReference(prefix = 'EB') {
  return `${prefix}-${randomUUID().replaceAll('-', '')}`
}

export function requirePost(req, res) {
  if (req.method === 'POST') return true
  res.setHeader('Allow', 'POST')
  send(res, 405, { error: 'Method not allowed' })
  return false
}

export function requireNigeria(req, res) {
  if (String(req.headers['x-vercel-ip-country'] || '').toUpperCase() === 'NG') return true
  send(res, 403, { error: 'Cash deposits and bets are available only from within Nigeria.' })
  return false
}
