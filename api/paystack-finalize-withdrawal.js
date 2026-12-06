import { authenticatedUser, paystackRequest, readJson, requirePost, send, serviceQuery } from './_lib.js'

export default async function handler(req, res) {
  if (!requirePost(req, res)) return
  try {
    const user = await authenticatedUser(req)
    if (!user) return send(res, 401, { error: 'Sign in to continue.' })
    const { reference, otp } = await readJson(req)
    if (typeof reference !== 'string' || !/^EBWDR-[A-Za-z0-9-]{20,60}$/.test(reference) || typeof otp !== 'string' || !/^\d{4,8}$/.test(otp)) return send(res, 400, { error: 'Enter a valid Paystack transfer code and OTP.' })
    const rows = await serviceQuery(`transactions?select=status,metadata&user_id=eq.${encodeURIComponent(user.id)}&provider_reference=eq.${encodeURIComponent(reference)}&type=eq.WITHDRAWAL&limit=1`)
    const transferCode = rows?.[0]?.metadata?.transfer_code
    if (!rows?.length || rows[0].status !== 'PENDING' || typeof transferCode !== 'string') return send(res, 404, { error: 'Pending withdrawal was not found.' })
    const transfer = await paystackRequest('/transfer/finalize_transfer', { method: 'POST', body: JSON.stringify({ transfer_code: transferCode, otp }) })
    if (transfer.status === 'success') return send(res, 200, { status: 'success', reference })
    return send(res, 202, { status: 'pending', reference })
  } catch (error) {
    return send(res, 422, { error: error instanceof Error ? error.message : 'Could not finalize transfer.' })
  }
}
