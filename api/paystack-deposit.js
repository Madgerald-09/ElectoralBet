import { authenticatedUser, newReference, paystackRequest, readJson, requireNigeria, requirePost, rpc, send } from './_lib.js'

export default async function handler(req, res) {
  if (!requirePost(req, res)) return
  if (!requireNigeria(req, res)) return
  try {
    const user = await authenticatedUser(req)
    if (!user) return send(res, 401, { error: 'Sign in to continue.' })
    const { amountKobo } = await readJson(req)
    if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) return send(res, 400, { error: 'Enter a valid deposit amount in kobo.' })
    const appUrl = process.env.APP_URL
    if (!appUrl || !process.env.PAYSTACK_SECRET_KEY) return send(res, 503, { error: 'Paystack is not configured for this deployment yet.' })
    const reference = newReference('EBDEP')
    await rpc('create_paystack_deposit', { p_user_id: user.id, p_amount_kobo: amountKobo, p_reference: reference }, 'service_role')
    try {
      const result = await paystackRequest('/transaction/initialize', {
        method: 'POST',
        body: JSON.stringify({ email: user.email, amount: amountKobo, currency: 'NGN', reference, callback_url: `${appUrl.replace(/\/$/, '')}/wallet?reference=${encodeURIComponent(reference)}` }),
      })
      return send(res, 200, { authorizationUrl: result.authorization_url, reference })
    } catch (error) {
      await rpc('fail_paystack_deposit', { p_reference: reference, p_reason: error instanceof Error ? error.message : 'Paystack initialization failed' }, 'service_role')
      throw error
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not start the deposit.'
    const status = message.includes('Verified 18+') || message.includes('Daily deposit limit') ? 403 : message.includes('Paystack server secret') ? 503 : 400
    return send(res, status, { error: message.includes('Verified 18+') ? 'Verified 18+ account required before depositing.' : message })
  }
}
