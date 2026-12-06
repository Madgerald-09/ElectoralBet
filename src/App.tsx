import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Activity, ArrowRight, Banknote, CalendarDays, ChevronDown, Compass, FileText, Flag, Home, LogOut, Menu, Search, Settings, ShieldCheck, Trophy, UserRound, Wallet, X } from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './supabase'

const navigation = [
  { label: 'Overview', to: '/', icon: Home },
  { label: 'Presidential', to: '/presidential', icon: Flag },
  { label: 'Governorship', to: '/governorship', icon: Compass },
  { label: 'Polling & analytics', to: '/analytics', icon: Activity },
]
const accountNavigation = [
  { label: 'Wallet', to: '/wallet', icon: Wallet },
  { label: 'My bets', to: '/predictions', icon: Banknote },
  { label: 'Leaderboard', to: '/leaderboard', icon: Trophy },
  { label: 'Profile', to: '/profile', icon: UserRound },
]

function EmptyPage({ title, description, icon: Icon = FileText }: { title: string; description: string; icon?: typeof FileText }) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={20}/></div><h2>{title}</h2><p>{description}</p></div>
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<User | null>(null)
  const [sessionError, setSessionError] = useState('')
  const location = useLocation()
  const activePage = [...navigation, ...accountNavigation].find((item) => item.to === location.pathname)?.label ?? 'Market'

  useEffect(() => {
    let active = true
    let timer = 0
    let unsubscribe: (() => void) | undefined
    const started = Date.now()
    const initialize = async () => {
      try {
        if (supabase) {
          const { data, error } = await supabase.auth.getSession()
          if (active) {
            setUser(data.session?.user ?? null)
            if (error) setSessionError(error.message)
          }
          const listener = supabase.auth.onAuthStateChange((_event, session) => {
            if (active) setUser(session?.user ?? null)
          })
          unsubscribe = () => listener.data.subscription.unsubscribe()
        }
      } catch (sessionError) {
        if (active) setSessionError(sessionError instanceof Error ? sessionError.message : 'Could not check the saved session.')
      } finally {
        const minimumSplashTime = 900 - (Date.now() - started)
        timer = window.setTimeout(() => { if (active) setLoading(false) }, Math.max(0, minimumSplashTime))
      }
    }
    void initialize()
    return () => { active = false; window.clearTimeout(timer); unsubscribe?.() }
  }, [])

  if (loading) return <LoadingScreen/>
  if (!user) return <AuthPage onAuthenticated={setUser} sessionError={sessionError}/>

  const signOut = async () => { if (supabase) await supabase.auth.signOut() }

  return <>
  <div className="app dark">
    <aside className={menuOpen ? 'sidebar show' : 'sidebar'}>
      <Link to="/" className="brand"><img className="brand-logo-mark" src="/electoral-bet-mark.svg" alt="Electoral-Bet logo"/><span>Electoral<span className="brand-accent">Bet</span><small>PREDICT · ANALYSE · WIN</small></span></Link>
      <div className="nav-label">NAVIGATION</div>
      {navigation.map(({ label, to, icon: Icon }) => <NavLink onClick={() => setMenuOpen(false)} end={to === '/'} className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'} to={to} key={to}><Icon size={17}/>{label}</NavLink>)}
      <div className="nav-label nav-space">ACCOUNT</div>
      {accountNavigation.map(({ label, to, icon: Icon }) => <NavLink onClick={() => setMenuOpen(false)} className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'} to={to} key={to}><Icon size={17}/>{label}</NavLink>)}
      <div className="sidebar-bottom"><div className="sidebar-note"><span className="note-icon"><Activity size={15}/></span><div><strong>Electoral information</strong><p>Verified information and data sources will appear here when available.</p></div></div><div className="user-mini"><div className="avatar">EB</div><div><strong>Electoral-Bet</strong><small>Visitor</small></div><ChevronDown size={15}/></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="icon-btn mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}>{menuOpen ? <X size={19}/> : <Menu size={19}/>}</button><div className="breadcrumb">Electoral-Bet <span>/</span> <b>{activePage}</b></div><div className="top-actions"><span className="signed-in-email">{user.email}</span><button className="icon-btn" onClick={() => void signOut()} title="Sign out" aria-label="Sign out"><LogOut size={17}/></button><div className="top-avatar">{(user.email?.slice(0, 2) ?? 'EB').toUpperCase()}</div></div></header>
      <div className="page"><Routes>
        <Route path="/" element={<Overview/>}/>
        <Route path="/presidential" element={<MarketPage category="PRESIDENTIAL" title="Presidential election"/>}/>
        <Route path="/governorship" element={<MarketPage category="GOVERNORSHIP" title="Governorship"/>}/>
        <Route path="/analytics" element={<Section title="Polling & analytics" description="Published polling and analysis will appear here with source and methodology details."/>}/>
        <Route path="/market/:id" element={<Section title="Market information" description="No market information is currently available."/>}/>
        <Route path="/predictions" element={<MyBets user={user}/>}/>
        <Route path="/leaderboard" element={<Section title="Leaderboard" description="Rankings will appear here when verified participant data is available."/>}/>
        <Route path="/profile" element={<Profile/>}/>
        <Route path="/wallet" element={<WalletPage user={user}/>}/>
        <Route path="/admin" element={<AdminPage/>}/>
        <Route path="*" element={<EmptyPage title="Page not found" description="This page does not exist."/>}/>
      </Routes><footer>Electoral-Bet <span>Election information will be published with its source and publication date.</span></footer></div>
    </main>
  </div>
  </>
}

function AuthPage({ onAuthenticated, sessionError }: { onAuthenticated: (user: User) => void; sessionError: string }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const configured = isSupabaseConfigured && supabase !== null

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setMessage('')
    if (!supabase) {
      setError('Authentication is not configured yet. Add your Supabase project URL and public key to .env.local, then restart the site.')
      return
    }
    setSubmitting(true)
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin } })
        if (authError) throw authError
        if (data.user && data.session) onAuthenticated(data.user)
        else setMessage('Check your email for a confirmation link. You can sign in after confirming your account.')
      } else {
        const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (authError) throw authError
        if (data.user) onAuthenticated(data.user)
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Authentication failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return <main className="auth-page">
    <div className="auth-decoration auth-decoration-one"/><div className="auth-decoration auth-decoration-two"/>
    <section className="auth-panel">
      <img className="auth-logo" src="/electoral-bet-logo.svg" alt="Electoral-Bet — Predict, Analyse, Win"/>
      <div className="auth-heading"><div className="eyebrow">NIGERIA ELECTION INFORMATION</div><h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1><p>{mode === 'login' ? 'Sign in to continue to Electoral-Bet.' : 'Sign up to continue to Electoral-Bet.'}</p></div>
      <div className="auth-tabs"><button type="button" className={mode === 'login' ? 'selected' : ''} onClick={() => { setMode('login'); setMessage(''); setError('') }}>Log in</button><button type="button" className={mode === 'signup' ? 'selected' : ''} onClick={() => { setMode('signup'); setMessage(''); setError('') }}>Sign up</button></div>
      <form className="auth-form" onSubmit={submit}>
        <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required/></label>
        <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={mode === 'signup' ? 8 : 1} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'} required/></label>
        {sessionError && <p className="auth-message error">Could not check the saved session: {sessionError}</p>}
        {!configured && <p className="auth-message setup-note">Connect your Supabase project in <code>.env.local</code> to enable account access.</p>}
        {error && <p className="auth-message error" role="alert">{error}</p>}
        {message && <p className="auth-message success" role="status">{message}</p>}
        <button className="button primary auth-submit" type="submit" disabled={submitting}>{submitting ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'} <ArrowRight size={16}/></button>
      </form>
      <p className="auth-privacy">Your account is managed securely through Supabase Auth.</p>
    </section>
    <footer className="auth-footer">ELECTORAL-BET <span/> NIGERIA</footer>
  </main>
}

function LoadingScreen() {
  return <div className="loading-screen" role="status" aria-label="Loading Electoral-Bet">
    <div className="loading-diagonal diagonal-top"/><div className="loading-diagonal diagonal-bottom"/>
    <div className="loading-dots dots-top"/><div className="loading-dots dots-bottom"/>
    <div className="loading-content">
      <img className="loading-logo" src="/electoral-bet-logo.svg" alt="Electoral-Bet — Predict, Analyse, Win"/>
      <div className="loading-election">Nigeria 2027 Elections</div>
      <div className="loading-tagline">Your Prediction. Your Advantage.</div>
      <div className="loading-spinner" aria-hidden="true"/><div className="loading-label">Loading...</div>
      <div className="loading-track"><span/></div>
    </div>
    <div className="loading-footer"><span/> NIGERIA 2027 ELECTION PREDICTION PLATFORM <span/></div>
  </div>
}

function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div></div>
}

function Overview() {
  return <><section className="hero-band"><div className="hero-copy"><div className="eyebrow">NIGERIA · ELECTION INFORMATION</div><h1>Clarity for<br/><em>every voter.</em></h1><p>Explore election information, polling, and analysis. Published information will include its source and date.</p><div className="hero-buttons"><Link className="button primary" to="/presidential">Explore elections <ArrowRight size={16}/></Link><Link className="button subtle" to="/analytics">Polling & analytics</Link></div></div><div className="hero-graphic" aria-hidden="true"><div className="ring ring-one"/><div className="ring ring-two"/><div className="map-dots">◈</div><div className="hero-caption">INDEPENDENT ELECTION INFORMATION</div></div></section><section className="section"><div className="section-heading"><div><div className="eyebrow">INEC OFFICIAL CALENDAR</div><h2>2027 election dates</h2></div><a className="calendar-source" href="https://www.inecnigeria.org/elections/calendar" target="_blank" rel="noreferrer">View INEC calendar <ArrowRight size={13}/></a></div><div className="election-calendar"><article className="card election-date-card"><div className="election-date-icon"><CalendarDays size={18}/></div><div className="election-date-kind">NATIONWIDE · 36 STATES &amp; FCT</div><h3>Presidential / National Assembly</h3><strong>Saturday, January 16, 2027</strong><p>Accreditation and voting: 8:30 a.m. – 2:30 p.m.</p><a href="https://www.inecnigeria.org/elections/calendar" target="_blank" rel="noreferrer">Official INEC source</a></article><article className="card election-date-card"><div className="election-date-icon"><CalendarDays size={18}/></div><div className="election-date-kind">PARTICIPATING STATES &amp; CONSTITUENCIES</div><h3>Governorship / State House of Assembly</h3><strong>Saturday, February 6, 2027</strong><p>Accreditation and voting: 8:30 a.m. – 2:30 p.m.</p><a href="https://www.inecnigeria.org/elections/calendar" target="_blank" rel="noreferrer">Official INEC source</a></article></div><p className="calendar-note">Dates and scope checked against INEC’s Full Election Calendar on December 6, 2026.</p></section><div className="section"><div className="section-heading"><div><div className="eyebrow">LATEST INFORMATION</div><h2>Election updates</h2></div></div><div className="card"><EmptyPage title="No updates published" description="Election updates will appear here when verified information is available."/></div></div></>
}

function Section({ title, description }: { title: string; description: string }) {
  return <><PageHeading eyebrow="ELECTORAL-BET" title={title} description={description}/><div className="card"><EmptyPage title="Nothing published yet" description="There is currently no information to display on this page."/></div></>
}

type MarketRow = { id: string; title: string; market_type: string; events: { title: string; category: string; state_code: string | null; election_date: string; source_url: string } | null; outcomes: { id: string; outcome_label: string; odds: number | null; odds_source: string | null; odds_updated_at: string | null }[] }

function MarketPage({ category, title }: { category: 'PRESIDENTIAL' | 'GOVERNORSHIP'; title: string }) {
  const [markets, setMarkets] = useState<MarketRow[]>([])
  const [loadingMarkets, setLoadingMarkets] = useState(true)
  const [search, setSearch] = useState('')
  const [selections, setSelections] = useState<{ market_id: string; outcome_id: string; odds: number; market_title: string; outcome_label: string }[]>([])
  const [stake, setStake] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void (async () => {
      if (!supabase) { setLoadingMarkets(false); return }
      const { data, error: queryError } = await supabase.from('markets').select('id,title,market_type,events!inner(title,category,state_code,election_date,source_url),outcomes(id,outcome_label,odds,odds_source,odds_updated_at)').eq('status', 'OPEN').eq('is_suspended', false).eq('events.category', category).order('created_at', { ascending: true })
      if (!active) return
      if (queryError) setError('Market service is unavailable. Apply the Supabase cash betting migration.')
      else setMarkets(((data || []) as unknown as MarketRow[]).filter((market) => market.outcomes?.some((outcome) => outcome.odds !== null && outcome.odds_source && outcome.odds_updated_at)))
      setLoadingMarkets(false)
    })()
    return () => { active = false }
  }, [category])
  const filtered = markets.filter((market) => `${market.title} ${market.events?.title || ''} ${market.events?.state_code || ''}`.toLowerCase().includes(search.toLowerCase()))
  const selectOutcome = (market: MarketRow, outcome: MarketRow['outcomes'][number]) => {
    setError(''); setMessage('')
    setSelections((current) => current.some((selection) => selection.outcome_id === outcome.id) ? current.filter((selection) => selection.outcome_id !== outcome.id) : [...current.filter((selection) => selection.market_id !== market.id), { market_id: market.id, outcome_id: outcome.id, odds: outcome.odds!, market_title: market.title, outcome_label: outcome.outcome_label }])
  }
  const submitBet = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      if (!supabase) throw new Error('Betting service is not configured.')
      const amountKobo = nairaToKobo(stake)
      if (!amountKobo || !selections.length) throw new Error('Add a market selection and enter a stake.')
      const accessToken = (await supabase.auth.getSession()).data.session?.access_token
      if (!accessToken) throw new Error('Sign in again to continue.')
      const response = await fetch('/api/place-bet', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ stakeKobo: amountKobo, selections: selections.map(({ market_id, outcome_id, odds }) => ({ market_id, outcome_id, odds })) }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not place this bet.')
      setMessage(`Bet submitted: ${String(result.betId).slice(0, 8)}.`); setSelections([]); setStake('')
    } catch (betError) { setError(betError instanceof Error ? betError.message : 'Could not place this bet.') }
    finally { setBusy(false) }
  }
  const combinedOdds = selections.reduce((total, selection) => total * selection.odds, 1)
  return <><PageHeading eyebrow="ELECTION MARKETS" title={title} description="Prices are set by authorized Electoral-Bet operators and are not INEC forecasts."/>{category === 'GOVERNORSHIP' && <label className="searchbox market-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search state or market"/></label>}<div className="market-layout"><div className="market-list">{loadingMarkets ? <div className="card"><EmptyPage title="Loading markets" description="Checking available priced markets."/></div> : filtered.length ? filtered.map((market) => <article className="card market-card" key={market.id}><div className="market-meta"><span>{market.events?.state_code || 'NIGERIA'}</span><span>Candidate source · {market.events?.source_url && <a href={market.events.source_url} target="_blank" rel="noreferrer">INEC</a>}</span></div><h2>{market.title}</h2><p className="market-event">{market.events?.title}</p><div className="outcome-list">{market.outcomes.filter((outcome) => outcome.odds !== null && outcome.odds_source === 'OPERATOR' && outcome.odds_updated_at).map((outcome) => { const selected = selections.some((selection) => selection.outcome_id === outcome.id); return <div className="outcome-item" key={outcome.id}><button className={selected ? 'outcome-button selected' : 'outcome-button'} type="button" onClick={() => selectOutcome(market, outcome)}><span>{outcome.outcome_label}</span><b>{Number(outcome.odds).toFixed(2)}</b><small>Operator price · updated {new Date(outcome.odds_updated_at!).toLocaleString('en-NG')}</small></button></div> })}</div></article>) : <div className="card"><EmptyStateForMarkets search={search} loading={loadingMarkets}/></div>}</div><form className="card bet-slip" onSubmit={submitBet}><div className="eyebrow">BET SLIP</div><h2>{selections.length ? `${selections.length} selection${selections.length > 1 ? 's' : ''}` : 'Your selections'}</h2>{selections.length ? <><div className="slip-selections">{selections.map((selection) => <div className="slip-row" key={selection.outcome_id}><div><strong>{selection.outcome_label}</strong><small>{selection.market_title}</small></div><b>{selection.odds.toFixed(2)}</b><button type="button" onClick={() => setSelections((current) => current.filter((item) => item.outcome_id !== selection.outcome_id))} aria-label={`Remove ${selection.outcome_label}`}>×</button></div>)}</div><div className="slip-total">Combined odds <strong>{combinedOdds.toFixed(2)}</strong></div><label className="field-label">Stake (NGN)<input type="number" min="0.01" step="0.01" inputMode="decimal" value={stake} onChange={(event) => setStake(event.target.value)} required/></label><div className="slip-total">Potential return <strong>{stake && nairaToKobo(stake) ? money(Math.floor(nairaToKobo(stake)! * combinedOdds)) : '—'}</strong></div><button className="button primary" disabled={busy}>{busy ? 'Submitting…' : 'Place bet'}</button></> : <p className="small-copy">Select an outcome from an open market to build a bet slip.</p>}{error && <p className="auth-message error">{error}</p>}{message && <p className="auth-message success">{message}</p>}</form></div></>
}

function EmptyStateForMarkets({ search, loading }: { search: string; loading: boolean }) {
  return <EmptyPage title={loading ? 'Loading markets' : search ? 'No matching markets' : 'No open markets'} description={loading ? 'Checking available data.' : search ? 'No active market matches this search.' : 'No sourced and priced markets are available. Markets stay closed until a provider confirms coverage and supplies live prices.'} icon={Flag}/>
}

function MyBets({ user }: { user: User }) {
  const [bets, setBets] = useState<any[]>([])
  const [loadingBets, setLoadingBets] = useState(true)
  useEffect(() => { let active = true; void (async () => { if (!supabase) { setLoadingBets(false); return } const { data } = await supabase.from('bet_slips').select('id,stake_kobo,total_odds,potential_payout_kobo,status,created_at,bet_selections(locked_odds,status,outcomes(outcome_label),markets(title))').eq('user_id', user.id).order('created_at', { ascending: false }); if (active) { setBets(data || []); setLoadingBets(false) } })(); return () => { active = false } }, [user.id])
  return <><PageHeading eyebrow="ACCOUNT" title="My bets" description="Your stakes and settlement status."/><div className="bet-history">{bets.map((bet) => <article className="card bet-history-card" key={bet.id}><div className="bet-history-head"><div><span className={`transaction-status ${bet.status.toLowerCase()}`}>{bet.status}</span><small>{new Date(bet.created_at).toLocaleString('en-NG')}</small></div><strong>{money(bet.stake_kobo)}</strong></div><div className="bet-history-selections">{bet.bet_selections.map((selection: any, index: number) => <div key={index}><span>{selection.outcomes?.outcome_label} <small>· {selection.markets?.title}</small></span><b>{selection.status}</b></div>)}</div><div className="slip-total">Odds {Number(bet.total_odds).toFixed(2)}<strong>Potential return {money(bet.potential_payout_kobo)}</strong></div></article>)}{loadingBets && <div className="card"><EmptyPage title="Loading bets" description="Checking your account history."/></div>}{!loadingBets && bets.length === 0 && <div className="card"><EmptyPage title="No bets placed" description="Your bet history will appear here." icon={Banknote}/></div>}</div></>
}

function Profile() {
  const [saved, setSaved] = useState(false)
  const [name, setName] = useState('')
  const [profile, setProfile] = useState<{ kyc_status: string; age_verified: boolean; display_name: string | null } | null>(null)
  const [nin, setNin] = useState('')
  const [kycBusy, setKycBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const load = async () => {
    if (!supabase) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase.from('profiles').select('kyc_status,age_verified,display_name').eq('id', user.id).maybeSingle()
    if (data) { setProfile(data); setName(data.display_name || '') }
  }
  useEffect(() => { void load() }, [])
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setSaved(false)
    if (!supabase) return setError('Account storage is not configured.')
    const { error: updateError } = await supabase.from('profiles').update({ display_name: name.trim() || null }).eq('id', (await supabase.auth.getUser()).data.user?.id)
    if (updateError) setError(updateError.message); else setSaved(true)
  }
  const verifyIdentity = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setMessage(''); setKycBusy(true)
    try {
      const session = (await supabase?.auth.getSession())?.data.session
      if (!session) throw new Error('Sign in again to continue.')
      const response = await fetch('/api/kyc-verify', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ nin }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || result.message || 'Identity verification failed.')
      setMessage(result.message || 'Identity verification completed.')
      setNin('')
      await load()
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Identity verification failed.') }
    finally { setKycBusy(false) }
  }
  return <><PageHeading eyebrow="ACCOUNT" title="Profile" description="Manage your account details and identity verification."/><form className="card settings-card" onSubmit={submit}><div className="eyebrow">PREFERENCES</div><h2>Display name</h2><label className="field-label">Name<input value={name} onChange={(event) => { setName(event.target.value); setSaved(false) }} maxLength={40} placeholder="Enter a display name"/></label><button className="button primary" type="submit" disabled={!name.trim()}>Save name</button>{saved && <p className="success-msg">Name saved to your account.</p>}{error && <p className="auth-message error">{error}</p>}</form><section className="card settings-card kyc-card"><div className="eyebrow">IDENTITY & AGE CHECK</div><h2><ShieldCheck size={17}/> {profile?.kyc_status || 'UNVERIFIED'}</h2><p className="small-copy">Cash deposits and betting require completed identity and 18+ verification.</p>{profile?.kyc_status !== 'VERIFIED' && <form className="auth-form" onSubmit={verifyIdentity}><label>National Identification Number (NIN)<input value={nin} onChange={(event) => setNin(event.target.value.replace(/\D/g, '').slice(0, 11))} inputMode="numeric" autoComplete="off" placeholder="11-digit NIN" minLength={11} maxLength={11} required/></label><p className="small-copy">Your NIN is sent to Prembly for verification and is not stored by Electoral-Bet.</p><button className="button primary" disabled={kycBusy || nin.length !== 11}>{kycBusy ? 'Verifying…' : 'Verify identity'}</button></form>}{message && <p className="success-msg">{message}</p>}</section></>
}

function nairaToKobo(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null
  const [whole, fraction = ''] = value.split('.')
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null
}

function money(kobo: number) { return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 }).format(kobo / 100) }

function WalletPage({ user }: { user: User }) {
  const [balance, setBalance] = useState<number | null>(null)
  const [kycVerified, setKycVerified] = useState(false)
  const [depositAmount, setDepositAmount] = useState('')
  const [withdrawAmount, setWithdrawAmount] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [bankCode, setBankCode] = useState('')
  const [withdrawalReference, setWithdrawalReference] = useState('')
  const [transferOtp, setTransferOtp] = useState('')
  const [banks, setBanks] = useState<{ name: string; code: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [transactions, setTransactions] = useState<{ id: string; type: string; amount_kobo: number; status: string; created_at: string }[]>([])
  const location = useLocation()
  const refresh = async () => {
    if (!supabase) return
    const [walletResult, profileResult, txResult] = await Promise.all([
      supabase.from('wallets').select('balance_kobo').eq('user_id', user.id).maybeSingle(),
      supabase.from('profiles').select('kyc_status,age_verified').eq('id', user.id).maybeSingle(),
      supabase.from('transactions').select('id,type,amount_kobo,status,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(8),
    ])
    setBalance(walletResult.data?.balance_kobo ?? null)
    setKycVerified(profileResult.data?.kyc_status === 'VERIFIED' && profileResult.data?.age_verified === true)
    setTransactions(txResult.data || [])
    if (walletResult.error) setError('Wallet is not available yet. Apply the Supabase cash betting migration first.')
  }
  useEffect(() => { void refresh() }, [user.id])
  useEffect(() => {
    const reference = new URLSearchParams(location.search).get('reference')
    if (!reference || !supabase) return
    let active = true
    void (async () => {
      try {
        const session = (await supabase.auth.getSession()).data.session
        if (!session) return
        const response = await fetch('/api/paystack-verify', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ reference }) })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Payment has not been verified yet.')
        if (active) { setMessage('Deposit verified and wallet credited.'); await refresh(); window.history.replaceState({}, '', '/wallet') }
      } catch (requestError) { if (active) setError(requestError instanceof Error ? requestError.message : 'Could not verify the deposit.') }
    })()
    return () => { active = false }
  }, [location.search])
  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const session = (await supabase?.auth.getSession())?.data.session
        if (!session) return
        const response = await fetch('/api/paystack-banks', { headers: { Authorization: `Bearer ${session.access_token}` } })
        const result = await response.json()
        if (active && response.ok) setBanks(result.banks || [])
      } catch { /* Bank list remains unavailable until Paystack is configured. */ }
    })()
    return () => { active = false }
  }, [])
  const token = async () => (await supabase?.auth.getSession())?.data.session?.access_token
  const deposit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      if (!kycVerified) throw new Error('Complete identity and age verification in Profile before depositing.')
      const amountKobo = nairaToKobo(depositAmount)
      if (!amountKobo) throw new Error('Enter a valid NGN amount.')
      const accessToken = await token()
      if (!accessToken) throw new Error('Sign in again to continue.')
      const response = await fetch('/api/paystack-deposit', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ amountKobo }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not start deposit.')
      window.location.assign(result.authorizationUrl)
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not start deposit.'); setBusy(false) }
  }
  const withdraw = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      if (!kycVerified) throw new Error('Complete identity and age verification in Profile before withdrawing.')
      const amountKobo = nairaToKobo(withdrawAmount)
      if (!amountKobo || !bankCode || accountNumber.length !== 10) throw new Error('Enter a valid amount, bank and 10-digit account number.')
      const accessToken = await token()
      if (!accessToken) throw new Error('Sign in again to continue.')
      const response = await fetch('/api/paystack-withdraw', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ amountKobo, bankCode, accountNumber }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not start withdrawal.')
      if (result.status === 'otp_required') {
        setWithdrawalReference(result.reference)
        setMessage('Paystack requires an OTP to authorize this transfer. Enter the OTP from your Paystack account.')
      } else {
        setMessage('Withdrawal request submitted. Paystack transfer status will update your transaction history.')
        setAccountNumber(''); setWithdrawAmount(''); await refresh()
      }
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not start withdrawal.') }
    finally { setBusy(false) }
  }
  const finalizeWithdrawal = async () => {
    setBusy(true); setError(''); setMessage('')
    try {
      const accessToken = await token()
      if (!accessToken) throw new Error('Sign in again to continue.')
      const response = await fetch('/api/paystack-finalize-withdrawal', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ reference: withdrawalReference, otp: transferOtp }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not authorize this transfer.')
      setMessage('Transfer authorization submitted. Paystack will confirm the final status.')
      setWithdrawalReference(''); setTransferOtp(''); await refresh()
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not authorize this transfer.') }
    finally { setBusy(false) }
  }
  return <><PageHeading eyebrow="CASH ACCOUNT" title="Wallet" description="NGN deposits, available balance and withdrawals."/><div className="wallet-balance card"><div><div className="eyebrow">AVAILABLE BALANCE</div><strong>{balance === null ? '—' : money(balance)}</strong><small>NGN wallet balance</small></div><div className="wallet-status"><span className={kycVerified ? 'status-dot live' : 'status-dot'}/>{kycVerified ? 'Identity verified' : 'Verification required'}</div></div>{!kycVerified && <div className="wallet-gate"><ShieldCheck size={18}/><span>Complete identity and 18+ verification on <Link to="/profile">Profile</Link> to enable cash transactions.</span></div>}<div className="wallet-grid"><form className="card settings-card" onSubmit={deposit}><div className="eyebrow">ADD FUNDS</div><h2>Deposit with Paystack</h2><p className="small-copy">Payment opens on Paystack. Your balance changes only after a verified successful transaction.</p><label className="field-label">Amount (NGN)<input type="number" min="0.01" step="0.01" inputMode="decimal" value={depositAmount} onChange={(event) => setDepositAmount(event.target.value)} placeholder="0.00" required/></label><button className="button primary" disabled={busy || !kycVerified}>{busy ? 'Please wait…' : 'Continue to Paystack'}</button></form><form className="card settings-card" onSubmit={withdraw}><div className="eyebrow">WITHDRAW FUNDS</div><h2>Transfer to a bank account</h2><p className="small-copy">The account number is sent to Paystack for resolution and is not saved here.</p><label className="field-label">Amount (NGN)<input type="number" min="0.01" step="0.01" inputMode="decimal" value={withdrawAmount} onChange={(event) => setWithdrawAmount(event.target.value)} placeholder="0.00" required/></label><label className="field-label">Bank<select value={bankCode} onChange={(event) => setBankCode(event.target.value)} required><option value="">Select a bank</option>{banks.map((bank) => <option key={bank.code} value={bank.code}>{bank.name}</option>)}</select></label><label className="field-label">Account number<input inputMode="numeric" autoComplete="off" value={accountNumber} onChange={(event) => setAccountNumber(event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10 digits" minLength={10} maxLength={10} required/></label><button className="button primary" disabled={busy || !kycVerified || !banks.length}>{busy ? 'Please wait…' : 'Request withdrawal'}</button>{withdrawalReference && <div className="auth-form otp-form"><label>Paystack OTP<input value={transferOtp} onChange={(event) => setTransferOtp(event.target.value.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" required/></label><button className="button primary" type="button" onClick={() => void finalizeWithdrawal()} disabled={busy || transferOtp.length < 4}>{busy ? 'Authorizing…' : 'Authorize transfer'}</button></div>}</form></div>{(message || error) && <p className={error ? 'auth-message error wallet-message' : 'auth-message success wallet-message'} role={error ? 'alert' : 'status'}>{error || message}</p>}<section className="section"><div className="section-heading"><div><div className="eyebrow">ACCOUNT ACTIVITY</div><h2>Recent transactions</h2></div></div><div className="card transaction-list">{transactions.length ? transactions.map((tx) => <div className="transaction-row" key={tx.id}><div><strong>{tx.type.replace('_', ' ')}</strong><small>{new Date(tx.created_at).toLocaleString('en-NG')}</small></div><span className={`transaction-status ${tx.status.toLowerCase()}`}>{tx.status}</span><b>{money(tx.amount_kobo)}</b></div>) : <EmptyPage title="No transactions" description="Deposits, withdrawals and bet settlements will be listed here."/>}</div></section></>
}

function AdminPage() {
  const [authorized, setAuthorized] = useState<boolean | null>(null)
  const [events, setEvents] = useState<any[]>([])
  const [users, setUsers] = useState<{ id: string; email: string | null; display_name: string | null; kyc_status: string; age_verified: boolean; daily_deposit_limit_kobo: number }[]>([])
  const [markets, setMarkets] = useState<any[]>([])
  const [error, setError] = useState('')
  const load = async () => {
    if (!supabase) { setAuthorized(false); return }
    const user = (await supabase.auth.getUser()).data.user
    if (!user) { setAuthorized(false); return }
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
    const isAdmin = profile?.role === 'ADMIN'
    setAuthorized(isAdmin)
    if (!isAdmin) return
    const [userResult, marketResult] = await Promise.all([
      supabase.from('profiles').select('id,email,display_name,kyc_status,age_verified,daily_deposit_limit_kobo').order('created_at', { ascending: false }),
      supabase.from('markets').select('id,title,market_type,status,is_suspended,declaration_reference,returning_officer_name,resolution_method,events(title,source_url),outcomes(id,outcome_label,candidate_name,party_code,odds,odds_source,odds_updated_at,total_liability_kobo,is_winner,source_url)').order('created_at', { ascending: false }),
    ])
    const eventResult = await supabase.from('events').select('id,title,category,state_code,election_date,source_url').order('election_date', { ascending: true })
    if (userResult.error || marketResult.error || eventResult.error) setError('Could not load all admin records. Confirm the migration and profile role are applied.')
    setUsers(userResult.data || [])
    setMarkets(marketResult.data || [])
    setEvents(eventResult.data || [])
  }
  useEffect(() => { void load() }, [])
  if (authorized !== true) return <><PageHeading eyebrow="RESTRICTED AREA" title="Administration" description="Administrative tools require an admin account."/><div className="card"><EmptyPage title={authorized === false ? 'Access denied' : 'Checking access'} description={authorized === false ? 'This account does not have administrative access.' : 'Verifying your account permissions…'} icon={Settings}/></div></>
  return <><PageHeading eyebrow="RESTRICTED AREA" title="Administration" description="Create elections, manage operator prices, and settle from official declarations."/>{error && <p className="auth-message error wallet-message">{error}</p>}<section className="section admin-section"><div className="section-heading"><div><div className="eyebrow">ELECTION SETUP</div><h2>Create election event and market</h2></div></div><AdminMarketBuilder events={events} onCreated={() => void load()}/></section><section className="section admin-section"><div className="section-heading"><div><div className="eyebrow">ACCOUNT CONTROLS</div><h2>Daily deposit limits</h2></div></div><div className="admin-list">{users.map((account) => <AdminUserLimit key={account.id} account={account}/>)}</div></section><section className="section admin-section"><div className="section-heading"><div><div className="eyebrow">MARKET OPERATIONS</div><h2>Outcome prices and settlement</h2></div></div>{markets.length ? <div className="admin-list">{markets.map((market) => <AdminMarketSettlement key={market.id} market={market} onSettled={() => void load()}/>)}</div> : <div className="card"><EmptyPage title="No markets configured" description="Create an event and market above, or run the official suspended 2027 seed. No odds are seeded." icon={Settings}/></div>}</section></>
}

function AdminMarketBuilder({ events, onCreated }: { events: any[]; onCreated: () => void }) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<'PRESIDENTIAL' | 'GOVERNORSHIP' | 'NATIONAL_ASSEMBLY'>('PRESIDENTIAL')
  const [stateCode, setStateCode] = useState('')
  const [electionDate, setElectionDate] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [eventId, setEventId] = useState('')
  const [marketTitle, setMarketTitle] = useState('')
  const [marketType, setMarketType] = useState('OUTRIGHT_WINNER')
  const [resolutionMethod, setResolutionMethod] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const createEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      const date = new Date(`${electionDate}T00:00:00+01:00`).toISOString()
      const { data, error } = await supabase!.rpc('create_election_event', { p_title: title.trim(), p_category: category, p_state_code: category === 'GOVERNORSHIP' ? stateCode.trim().toUpperCase() : null, p_election_date: date, p_source_url: sourceUrl.trim() })
      if (error) throw error
      setEventId(String(data)); setTitle(''); setSourceUrl(''); setMessage('Election event saved.'); onCreated()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not create event.') }
    finally { setBusy(false) }
  }
  const createMarket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      const { data, error } = await supabase!.rpc('create_election_market', { p_event_id: eventId, p_title: marketTitle.trim(), p_market_type: marketType, p_resolution_method: resolutionMethod.trim() })
      if (error) throw error
      setMarketTitle(''); setMessage(`Market saved (${String(data).slice(0, 8)}). It starts suspended.`); onCreated()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not create market.') }
    finally { setBusy(false) }
  }
  return <div className="builder-grid"><form className="card settings-card" onSubmit={createEvent}><div className="eyebrow">EVENT DETAILS</div><h2>Election event</h2><label className="field-label">Event name<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Election event name" required/></label><label className="field-label">Election type<select value={category} onChange={(event) => setCategory(event.target.value as typeof category)}><option value="PRESIDENTIAL">Presidential</option><option value="GOVERNORSHIP">Governorship</option><option value="NATIONAL_ASSEMBLY">National Assembly</option></select></label>{category === 'GOVERNORSHIP' && <label className="field-label">State code or name<input value={stateCode} onChange={(event) => setStateCode(event.target.value)} placeholder="e.g. Lagos" required/></label>}<label className="field-label">INEC election date<input type="date" value={electionDate} onChange={(event) => setElectionDate(event.target.value)} required/></label><label className="field-label">Official INEC source URL<input type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://www.inecnigeria.org/..." required/></label><button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Create event'}</button></form><form className="card settings-card" onSubmit={createMarket}><div className="eyebrow">MARKET DETAILS</div><h2>Market and resolution rules</h2><label className="field-label">Election event<select value={eventId} onChange={(event) => setEventId(event.target.value)} required><option value="">Select an event</option>{events.map((item) => <option value={item.id} key={item.id}>{item.title} · {item.category}</option>)}</select></label><label className="field-label">Market type<select value={marketType} onChange={(event) => setMarketType(event.target.value)}><option value="OUTRIGHT_WINNER">Outright winner</option><option value="HEAD_TO_HEAD">Head-to-head</option><option value="SPREAD_24_STATES_FCT">25% threshold in 24 states + FCT</option><option value="OTHER">Other (define in rules)</option></select></label><label className="field-label">Market question<input value={marketTitle} onChange={(event) => setMarketTitle(event.target.value)} placeholder="Exact market question" required/></label><label className="field-label">Settlement rules<textarea value={resolutionMethod} onChange={(event) => setResolutionMethod(event.target.value)} placeholder="Define the exact INEC Returning Officer declaration used to settle this market." required/></label><button className="button primary" disabled={busy || !events.length}>{busy ? 'Saving…' : 'Create suspended market'}</button></form>{message && <p className="auth-message success builder-message">{message}</p>}</div>
}

function AdminUserLimit({ account }: { account: { id: string; email: string | null; display_name: string | null; kyc_status: string; age_verified: boolean; daily_deposit_limit_kobo: number } }) {
  const [limit, setLimit] = useState((account.daily_deposit_limit_kobo / 100).toFixed(2))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setMessage(''); setBusy(true)
    try {
      const validAmount = /^\d+(\.\d{1,2})?$/.test(limit)
      const [whole = '0', fraction = ''] = limit.split('.')
      const amount = validAmount ? Number(whole) * 100 + Number(fraction.padEnd(2, '0')) : null
      if (amount === null || !Number.isSafeInteger(amount)) throw new Error('Enter a non-negative amount with up to two decimals.')
      const { error } = await supabase!.rpc('set_daily_deposit_limit', { p_user_id: account.id, p_limit_kobo: amount })
      if (error) throw error
      setMessage('Saved')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save limit.') }
    finally { setBusy(false) }
  }
  return <form className="card admin-user-row" onSubmit={save}><div className="admin-user-name"><strong>{account.display_name || account.email || account.id}</strong><small>{account.kyc_status} · {account.id.slice(0, 8)}</small></div><label className="field-label">Daily deposit limit (NGN)<input type="number" min="0" step="0.01" value={limit} onChange={(event) => setLimit(event.target.value)} disabled={account.kyc_status !== 'VERIFIED' || !account.age_verified} required/></label><button className="button primary" disabled={busy || account.kyc_status !== 'VERIFIED' || !account.age_verified}>{busy ? 'Saving…' : 'Save limit'}</button>{account.kyc_status !== 'VERIFIED' || !account.age_verified ? <small className="admin-inline-message">Verified adult accounts only; this account stays at ₦0.</small> : message && <small className="admin-inline-message">{message}</small>}</form>
}

function AdminMarketSettlement({ market, onSettled }: { market: any; onSettled: () => void }) {
  const [winner, setWinner] = useState('')
  const [officer, setOfficer] = useState('')
  const [reference, setReference] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const settle = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      const { error } = await supabase!.rpc('settle_market_by_inec', { p_market_id: market.id, p_winning_outcome_id: winner, p_declaration_reference: reference.trim(), p_returning_officer_name: officer.trim(), p_source_url: sourceUrl.trim() })
      if (error) throw error
      setMessage('Settlement recorded.'); onSettled()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not settle this market.') }
    finally { setBusy(false) }
  }
  return <article className="card admin-market-card"><div className="admin-market-heading"><div><strong>{market.title}</strong><small>{market.events?.title} · {market.status}{market.is_suspended ? ' · Suspended' : ''} · {market.resolution_method}</small></div>{market.status === 'SETTLED' && <span className="transaction-status success">SETTLED</span>}</div>{market.status !== 'SETTLED' && <AdminMarketManager market={market} onUpdated={onSettled}/ >}{market.status !== 'SETTLED' && market.outcomes?.length > 0 && <form className="admin-settlement-form" onSubmit={settle}><label className="field-label">Confirmed winner<select value={winner} onChange={(event) => setWinner(event.target.value)} required><option value="">Select from INEC declaration</option>{market.outcomes.map((outcome: any) => <option key={outcome.id} value={outcome.id}>{outcome.outcome_label}</option>)}</select></label><label className="field-label">Returning Officer name<input value={officer} onChange={(event) => setOfficer(event.target.value)} required/></label><label className="field-label">INEC declaration reference<input value={reference} onChange={(event) => setReference(event.target.value)} required/></label><label className="field-label">Official INEC source URL<input type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://www.inecnigeria.org/..." required/></label><button className="button primary" disabled={busy}>{busy ? 'Recording…' : 'Settle from declaration'}</button>{message && <small className="admin-inline-message">{message}</small>}</form>}</article>
}

function AdminMarketManager({ market, onUpdated }: { market: any; onUpdated: () => void }) {
  const [outcomeLabel, setOutcomeLabel] = useState('')
  const [candidateName, setCandidateName] = useState('')
  const [partyCode, setPartyCode] = useState('')
  const [candidateSource, setCandidateSource] = useState('')
  const [initialOdds, setInitialOdds] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const addOutcome = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      const odds = initialOdds.trim() ? Number(initialOdds) : null
      if (odds !== null && (!Number.isFinite(odds) || odds < 1.001)) throw new Error('Decimal odds must be at least 1.001.')
      const { error } = await supabase!.rpc('add_market_outcome', { p_market_id: market.id, p_outcome_label: outcomeLabel.trim(), p_candidate_name: candidateName.trim() || null, p_party_code: partyCode.trim() || null, p_source_url: candidateSource.trim(), p_initial_odds: odds })
      if (error) throw error
      setOutcomeLabel(''); setCandidateName(''); setPartyCode(''); setInitialOdds(''); setMessage('Outcome saved. Market remains suspended until all outcomes have odds and you open it.'); onUpdated()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save outcome.') }
    finally { setBusy(false) }
  }
  const toggleMarket = async () => {
    setBusy(true); setMessage('')
    try {
      const { error } = await supabase!.rpc('set_market_suspended', { p_market_id: market.id, p_suspended: !market.is_suspended })
      if (error) throw error
      setMessage(market.is_suspended ? 'Market opened.' : 'Market suspended.'); onUpdated()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not update market status.') }
    finally { setBusy(false) }
  }
  return <div className="admin-market-manager"><div className="admin-liability-list">{(market.outcomes || []).map((outcome: any) => <AdminOutcomeRow key={outcome.id} outcome={outcome} onUpdated={onUpdated}/>)}</div><form className="admin-outcome-form" onSubmit={addOutcome}><div className="eyebrow">ADD CANDIDATE OR PARTY</div><div className="admin-outcome-fields"><label className="field-label">Market selection<input value={outcomeLabel} onChange={(event) => setOutcomeLabel(event.target.value)} placeholder="Candidate or outcome" required/></label><label className="field-label">Candidate name<input value={candidateName} onChange={(event) => setCandidateName(event.target.value)} placeholder="Optional"/></label><label className="field-label">Party code<input value={partyCode} onChange={(event) => setPartyCode(event.target.value.toUpperCase())} placeholder="Optional"/></label><label className="field-label">Opening decimal odds<input type="number" min="1.001" step="0.001" value={initialOdds} onChange={(event) => setInitialOdds(event.target.value)} placeholder="Leave blank to price later"/></label><label className="field-label">INEC candidate source URL<input type="url" value={candidateSource} onChange={(event) => setCandidateSource(event.target.value)} placeholder="Official candidate list PDF" required/></label><button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Add outcome'}</button></div></form><div className="admin-market-actions"><button className="button subtle" type="button" onClick={() => void toggleMarket()} disabled={busy || market.status === 'SETTLED'}>{market.is_suspended ? 'Open market' : 'Suspend market'}</button><small>Opening requires every outcome to have operator odds. Prices may be changed while open; the bet engine locks the accepted price.</small></div>{message && <small className="admin-inline-message">{message}</small>}</div>
}

function AdminOutcomeRow({ outcome, onUpdated }: { outcome: any; onUpdated: () => void }) {
  const [odds, setOdds] = useState(outcome.odds == null ? '' : String(outcome.odds))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      const value = Number(odds)
      if (!Number.isFinite(value) || value < 1.001) throw new Error('Enter decimal odds of 1.001 or higher.')
      const { error } = await supabase!.rpc('set_outcome_odds', { p_outcome_id: outcome.id, p_odds: value })
      if (error) throw error
      onUpdated()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not update odds.') }
    finally { setBusy(false) }
  }
  return <div className="admin-liability-row"><div><strong>{outcome.outcome_label}</strong><small>{outcome.party_code || outcome.candidate_name || 'Outcome'} · Liability {money(outcome.total_liability_kobo || 0)}</small></div><form onSubmit={save}><input aria-label={`Operator odds for ${outcome.outcome_label}`} type="number" min="1.001" step="0.001" value={odds} onChange={(event) => setOdds(event.target.value)} placeholder="Odds" required/><button className="button subtle" disabled={busy}>{busy ? '…' : 'Set odds'}</button></form><small>{message || (outcome.odds_updated_at ? `Updated ${new Date(outcome.odds_updated_at).toLocaleTimeString('en-NG')}` : 'Unpriced')}</small></div>
}

export default App
