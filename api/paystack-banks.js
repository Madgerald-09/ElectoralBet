import { authenticatedUser, paystackRequest, send } from './_lib.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return send(res, 405, { error: 'Method not allowed' }) }
  try {
    if (!await authenticatedUser(req)) return send(res, 401, { error: 'Sign in to continue.' })
    const banks = await paystackRequest('/bank?country=nigeria&use_cursor=false&perPage=100')
    return send(res, 200, { banks: (Array.isArray(banks) ? banks : []).map(({ name, code }) => ({ name, code })) })
  } catch {
    return send(res, 503, { error: 'Bank list is unavailable.' })
  }
}
