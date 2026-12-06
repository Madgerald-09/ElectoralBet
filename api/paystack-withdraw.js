import { authenticatedUser, newReference, paystackRequest, readJson, requirePost, rpc, send } from './_lib.js'

export default async function handler(req, res) {
  if (!requirePost(req, res)) return
  let reference
  let debited = false
  try {
    const user = await authenticatedUser(req)
    if (!user) return send(res, 401, { error: 'Sign in to withdraw.' })
    if (process.env.PAYSTACK_TRANSFERS_ENABLED !== 'true') return send(res, 503, { error: 'Paystack transfers are not enabled for this deployment.' })
    const { amountKobo, bankCode, accountNumber } = await readJson(req)
    if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0 || typeof bankCode !== 'string' || !/^[A-Za-z0-9-]{1,12}$/.test(bankCode) || typeof accountNumber !== 'string' || !/^\d{10}$/.test(accountNumber)) {
      return send(res, 400, { error: 'Enter a valid amount, bank, and 10-digit account number.' })
    }
    const resolved = await paystackRequest(`/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`)
    if (!resolved.account_name) return send(res, 422, { error: 'Paystack could not verify this bank account.' })
    const recipient = await paystackRequest('/transferrecipient', {
      method: 'POST',
      body: JSON.stringify({ type: 'nuban', name: resolved.account_name, account_number: accountNumber, bank_code: bankCode, currency: 'NGN' }),
    })
    reference = newReference('EBWDR')
    await rpc('create_paystack_withdrawal', {
      p_user_id: user.id,
      p_amount_kobo: amountKobo,
      p_reference: reference,
      p_recipient_code: recipient.recipient_code,
      p_bank_code: bankCode,
      p_account_last4: accountNumber.slice(-4),
      p_account_name: resolved.account_name,
    }, 'service_role')
    debited = true
    const transfer = await paystackRequest('/transfer', {
      method: 'POST',
      body: JSON.stringify({ source: 'balance', amount: amountKobo, recipient: recipient.recipient_code, reference, reason: 'Electoral-Bet wallet withdrawal' }),
    })
    if (transfer.status === 'otp' && transfer.transfer_code) {
      await rpc('record_paystack_transfer_code', { p_reference: reference, p_transfer_code: transfer.transfer_code }, 'service_role')
      return send(res, 202, { status: 'otp_required', reference })
    }
    if (transfer.status === 'failed') {
      await rpc('complete_paystack_withdrawal', { p_reference: reference, p_status: 'FAILED' }, 'service_role')
      return send(res, 422, { error: 'Paystack could not process this transfer. The amount has been returned to your wallet.' })
    }
    if (transfer.status === 'success') await rpc('complete_paystack_withdrawal', { p_reference: reference, p_status: 'SUCCESS' }, 'service_role')
    return send(res, 202, { status: transfer.status || 'pending', reference })
  } catch (error) {
    if (debited && reference) {
      try { await rpc('complete_paystack_withdrawal', { p_reference: reference, p_status: 'FAILED' }, 'service_role') } catch { /* Reconcile via Paystack webhook if the refund RPC is temporarily unavailable. */ }
    }
    const message = error instanceof Error ? error.message : 'Could not start this withdrawal.'
    const status = message.includes('Insufficient wallet balance') ? 409 : message.includes('Verified 18+') ? 403 : 400
    return send(res, status, { error: message.includes('Verified 18+') ? 'Verified 18+ account required before withdrawing.' : message })
  }
}
