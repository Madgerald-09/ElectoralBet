import { authenticatedUser, readJson, requireNigeria, requirePost, rpc, send } from './_lib.js'

export default async function handler(req, res) {
  if (!requirePost(req, res)) return
  if (!requireNigeria(req, res)) return
  try {
    const user = await authenticatedUser(req)
    if (!user) return send(res, 401, { error: 'Sign in to place a bet.' })
    const { stakeKobo, selections } = await readJson(req)
    if (!Number.isSafeInteger(stakeKobo) || stakeKobo <= 0 || !Array.isArray(selections) || selections.length < 1 || selections.length > 10) return send(res, 400, { error: 'Enter a valid stake and selections.' })
    const cleanSelections = selections.map((item) => ({ market_id: item?.market_id, outcome_id: item?.outcome_id, odds: item?.odds }))
    if (cleanSelections.some((item) => typeof item.market_id !== 'string' || typeof item.outcome_id !== 'string' || !Number.isFinite(item.odds))) return send(res, 400, { error: 'A selected market is invalid.' })
    const betId = await rpc('place_bet_atomic', { p_user_id: user.id, p_stake_kobo: stakeKobo, p_selections: cleanSelections, p_accept_odds_changes: false }, 'service_role')
    return send(res, 200, { betId })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not place this bet.'
    return send(res, 409, { error: message })
  }
}
