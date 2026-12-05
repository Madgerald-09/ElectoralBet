import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Activity, ArrowRight, ChevronDown, Compass, FileText, Flag, Home, LogOut, Menu, Search, Settings, Trophy, UserRound, Wallet, X } from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './supabase'

const navigation = [
  { label: 'Overview', to: '/', icon: Home },
  { label: 'Presidential', to: '/presidential', icon: Flag },
  { label: 'Governorship', to: '/governorship', icon: Compass },
  { label: 'Polling & analytics', to: '/analytics', icon: Activity },
]
const accountNavigation = [
  { label: 'My predictions', to: '/predictions', icon: Wallet },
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
        <Route path="/presidential" element={<Section title="Presidential election" description="Presidential election information and sources."/>}/>
        <Route path="/governorship" element={<Governorship/>}/>
        <Route path="/analytics" element={<Section title="Polling & analytics" description="Published polling and analysis will appear here with source and methodology details."/>}/>
        <Route path="/market/:id" element={<Section title="Market information" description="No market information is currently available."/>}/>
        <Route path="/predictions" element={<Section title="My predictions" description="Your predictions will appear here when this feature is available."/>}/>
        <Route path="/leaderboard" element={<Section title="Leaderboard" description="Rankings will appear here when verified participant data is available."/>}/>
        <Route path="/profile" element={<Profile/>}/>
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
  return <><section className="hero-band"><div className="hero-copy"><div className="eyebrow">NIGERIA · ELECTION INFORMATION</div><h1>Clarity for<br/><em>every voter.</em></h1><p>Explore election information, polling, and analysis. Published information will include its source and date.</p><div className="hero-buttons"><Link className="button primary" to="/presidential">Explore elections <ArrowRight size={16}/></Link><Link className="button subtle" to="/analytics">Polling & analytics</Link></div></div><div className="hero-graphic" aria-hidden="true"><div className="ring ring-one"/><div className="ring ring-two"/><div className="map-dots">◈</div><div className="hero-caption">INDEPENDENT ELECTION INFORMATION</div></div></section><div className="section"><div className="section-heading"><div><div className="eyebrow">LATEST INFORMATION</div><h2>Election updates</h2></div></div><div className="card"><EmptyPage title="No updates published" description="Election updates will appear here when verified information is available."/></div></div></>
}

function Section({ title, description }: { title: string; description: string }) {
  return <><PageHeading eyebrow="ELECTORAL-BET" title={title} description={description}/><div className="card"><EmptyPage title="Nothing published yet" description="There is currently no information to display on this page."/></div></>
}

function Governorship() {
  const [search, setSearch] = useState('')
  return <><PageHeading eyebrow="ELECTIONS" title="Governorship" description="State election information, published with source details."/><label className="searchbox"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search available information"/></label><div className="card section"><EmptyPage title={search ? 'No matching information' : 'No state information published'} description={search ? `There are no published records matching “${search}”.` : 'State election information will appear here when verified details are available.'} icon={Compass}/></div></>
}

function Profile() {
  const [saved, setSaved] = useState(false)
  const [name, setName] = useState('')
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setSaved(true) }
  return <><PageHeading eyebrow="ACCOUNT" title="Profile" description="Set a display name for this browser."/><form className="card settings-card" onSubmit={submit}><div className="eyebrow">PREFERENCES</div><h2>Display name</h2><label className="field-label">Name<input value={name} onChange={(event) => { setName(event.target.value); setSaved(false) }} maxLength={40} placeholder="Enter a display name"/></label><button className="button primary" type="submit" disabled={!name.trim()}>Save name</button>{saved && <p className="success-msg">Name saved in this session.</p>}</form></>
}

function AdminPage() {
  return <><PageHeading eyebrow="RESTRICTED AREA" title="Administration" description="Administrative access is not configured."/><div className="card"><EmptyPage title="Access unavailable" description="Admin tools require an authenticated admin account. No sign-in service is connected yet." icon={Settings}/></div></>
}

export default App
