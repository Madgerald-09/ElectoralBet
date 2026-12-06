import { authenticatedUser, readJson, requirePost, rpc, send, serviceQuery } from './_lib.js'

function dateParts(value) {
  if (typeof value !== 'string') return null
  let year, month, day
  const dmy = value.match(/^(\d{2})-(\d{2})-(\d{4})$/)
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (dmy) [, day, month, year] = dmy
  else if (iso) [, year, month, day] = iso
  else return null
  const parts = { year: Number(year), month: Number(month), day: Number(day) }
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
  if (date.getUTCFullYear() !== parts.year || date.getUTCMonth() !== parts.month - 1 || date.getUTCDate() !== parts.day) return null
  return parts
}

function isAdultInNigeria(birthdate) {
  const birth = dateParts(birthdate)
  if (!birth) return false
  const nowParts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((part) => [part.type, part.value]))
  let age = Number(nowParts.year) - birth.year
  if (Number(nowParts.month) < birth.month || (Number(nowParts.month) === birth.month && Number(nowParts.day) < birth.day)) age--
  return age >= 18
}

export default async function handler(req, res) {
  if (!requirePost(req, res)) return
  try {
    const user = await authenticatedUser(req)
    if (!user) return send(res, 401, { error: 'Sign in to verify your identity.' })
    const profiles = await serviceQuery(`profiles?select=kyc_status,age_verified&id=eq.${encodeURIComponent(user.id)}&limit=1`)
    if (profiles?.[0]?.kyc_status === 'VERIFIED' && profiles[0].age_verified) return send(res, 409, { error: 'This account is already verified. Contact support if your details need correction.' })
    const { nin } = await readJson(req)
    if (typeof nin !== 'string' || !/^\d{11}$/.test(nin)) return send(res, 400, { error: 'Enter a valid 11-digit NIN.' })
    const apiKey = process.env.PREMBLY_API_KEY || process.env.PREMBLY_SECRET_KEY
    if (!apiKey) return send(res, 503, { error: 'Identity verification is not configured for this deployment yet.' })

    const response = await fetch('https://api.prembly.com/api/v1/verification/api/nin_level_2/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify({ number: nin }),
    })
    const result = await response.json()
    const verified = response.ok && result.status === true && result.response_code === '00'
    const adult = verified && isAdultInNigeria(result.data?.birthdate)
    const providerReference = typeof result.reference === 'string' ? result.reference : typeof result.data?.reference === 'string' ? result.data.reference : null
    await rpc('complete_prembly_kyc', {
      p_user_id: user.id,
      p_provider_reference: providerReference,
      p_document_type: 'NIN',
      p_verified: verified,
      p_age_verified: adult,
    }, 'service_role')
    if (!verified) return send(res, 422, { status: 'REJECTED', message: 'NIN verification could not be completed. Check the number or contact support.' })
    if (!adult) return send(res, 403, { status: 'REVIEW', message: 'This account is not eligible for real-money betting.' })
    return send(res, 200, { status: 'VERIFIED', message: 'Identity and age verification completed.' })
  } catch (error) {
    console.error('KYC verification failed:', error instanceof Error ? error.message : 'Unknown error')
    return send(res, 502, { error: 'Identity verification could not be completed. Please try again later.' })
  }
}
