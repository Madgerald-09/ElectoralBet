import { applyVerifiedDeposit, authenticatedUser, readJson, requirePost, send, serviceQuery } from './_lib.js'

export default async function handler(req, res) {
  if (!requirePost(req, res)) return
  try {
    const user = await authenticatedUser(req)
    if (!user) return send(res, 401, { error: 'Sign in to verify this deposit.' })
    const { reference } = await readJson(req)
    if (typeof reference !== 'string' || !/^EBDEP-[A-Za-z0-9-]{20,60}$/.test(reference)) return send(res, 400, { error: 'Invalid deposit reference.' })
    const rows = await serviceQuery(`transactions?select=id&user_id=eq.${encodeURIComponent(user.id)}&provider_reference=eq.${encodeURIComponent(reference)}&type=eq.DEPOSIT&limit=1`)
    if (!rows?.length) return send(res, 404, { error: 'Deposit not found for this account.' })
    await applyVerifiedDeposit(reference)
    return send(res, 200, { status: 'verified' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not verify this deposit.'
    return send(res, 400, { error: message })
  }
}
