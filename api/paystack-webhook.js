import { applyVerifiedDeposit, rpc, verifyPaystackWebhook, send } from './_lib.js'

export const config = { api: { bodyParser: false } }

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' })
  try {
    const chunks = []
    for await (const chunk of req) chunks.push(Buffer.from(chunk))
    const rawBody = Buffer.concat(chunks).toString('utf8')
    if (!verifyPaystackWebhook(rawBody, req.headers)) return send(res, 401, { error: 'Invalid Paystack signature.' })
    const event = JSON.parse(rawBody)
    if (event.event === 'charge.success' && typeof event.data?.reference === 'string') {
      await applyVerifiedDeposit(event.data.reference, event.data)
    }
    if (['transfer.success', 'transfer.failed', 'transfer.reversed'].includes(event.event) && typeof event.data?.reference === 'string') {
      const status = event.event === 'transfer.success' ? 'SUCCESS' : event.event === 'transfer.failed' ? 'FAILED' : 'REVERSED'
      await rpc('complete_paystack_withdrawal', { p_reference: event.data.reference, p_status: status }, 'service_role')
    }
    return send(res, 200, { received: true })
  } catch (error) {
    console.error('Paystack webhook processing failed:', error instanceof Error ? error.message : 'Unknown error')
    return send(res, 500, { error: 'Webhook processing failed.' })
  }
}
