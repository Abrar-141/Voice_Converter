import { useEffect, useRef, useState } from 'react'
import {
  Mail, Lock, User, Eye, EyeOff, ArrowLeft, ArrowRight, Loader2, Check,
  ShieldCheck, Sparkles, Globe2, Zap, KeyRound, RefreshCw, ArrowLeftRight,
  Mic, MessageSquare, PartyPopper,
} from 'lucide-react'
import logo from '../services/pictures/Logo_App.png.jpg'
import apiClient from '../api/client'
import '../css/AuthScreens.css'

const PERKS = [
  { icon: Globe2, title: '20+ languages', text: 'Speak your own language — everyone hears theirs.' },
  { icon: Zap, title: 'Live translation', text: 'Real-time voice translation in calls and meetings.' },
  { icon: ShieldCheck, title: 'Private by default', text: 'Invite-only rooms, no data selling, ever.' },
]

const STATS = [
  { icon: Mic, label: 'Voice' },
  { icon: MessageSquare, label: 'Chat' },
  { icon: ArrowLeftRight, label: 'Translate' },
]

/* shared page shell: brand panel + white form card */
function AuthShell({ children, back = 'Back to home', onBack }) {
  return (
    <div className="au-root">
      <div className="au-grid" />
      <div className="au-orb au-orb-1" />
      <div className="au-orb au-orb-2" />
      <div className="au-orb au-orb-3" />

      <button type="button" className="au-back" onClick={onBack}>
        <ArrowLeft size={16} /> {back}
      </button>

      <div className="au-card">
        <aside className="au-brand">
          <div className="au-brand-glow" />
          <div className="au-brand-top">
            <img src={logo} alt="Voice Converter" />
            <span>Voice <em>Converter</em></span>
          </div>

          <h1>Break language<br /><em>barriers instantly.</em></h1>
          <p>Join thousands communicating naturally across languages — on every call, in real time.</p>

          <ul className="au-perks">
            {PERKS.map((p) => (
              <li key={p.title}>
                <span className="au-perk-ic"><p.icon size={15} /></span>
                <div>
                  <strong>{p.title}</strong>
                  <small>{p.text}</small>
                </div>
              </li>
            ))}
          </ul>

          <div className="au-brand-stats">
            {STATS.map((s) => (
              <span key={s.label}><s.icon size={13} /> {s.label}</span>
            ))}
          </div>
        </aside>

        <section className="au-panel">{children}</section>
      </div>

      <p className="au-copy">© 2026 Voice Converter · All rights reserved</p>
    </div>
  )
}

function AuField({ icon: Icon, trailing, suffix, error, hint, ...props }) {
  return (
    <div className="au-field-wrap">
      <label className={`au-field ${error ? 'err' : ''}`}>
        {Icon && <Icon size={17} className="au-field-ic" />}
        <input {...props} />
        {suffix && <span className="au-suffix">{suffix}</span>}
        {trailing}
      </label>
      {error && <p className="au-err">{error}</p>}
      {hint && !error && <p className="au-hint">{hint}</p>}
    </div>
  )
}

/* Browsers (Chrome / Edge) saved email + password ko auto bhar dete hain, chahe
   autoComplete="off" ho. Ye off-screen decoy pair wahi autofill absorb karta hai
   aur asli inputs tab tak readOnly rehte hain jab tak user form ko touch na kare. */
const AutofillGuard = () => (
  <div className="au-autofill-guard" aria-hidden="true">
    <input type="text" name="vc-decoy-user" autoComplete="username" tabIndex={-1} readOnly />
    <input type="password" name="vc-decoy-pass" autoComplete="current-password" tabIndex={-1} readOnly />
  </div>
)

const EyeBtn = ({ show, onToggle }) => (
  <button type="button" className="au-eye" onClick={onToggle} aria-label="Show password">
    {show ? <EyeOff size={17} /> : <Eye size={17} />}
  </button>
)

const saveAuth = (data) => {
  localStorage.setItem('vc_token', data.token)
  localStorage.setItem('vc_user', JSON.stringify(data.user))
  localStorage.setItem('vc_last_email', data.user?.email || '')
}

/* ══════════════════════ LOGIN ══════════════════════ */
export function LoginPage({ onBack, onSignup, onForgot, onAuthed }) {
  /* email khud se prefill nahi hoti — field hamesha khali start hoti hai */
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  /* browser autofill rokne ke liye fields pehle readOnly rehti hain */
  const [fieldsReady, setFieldsReady] = useState(false)
  const unlockFields = () => setFieldsReady(true)

  const submit = async (e) => {
    e.preventDefault()
    if (!email.trim()) { setError('Email or username is required'); return }
    if (!password) { setError('Password is required'); return }
    setBusy(true); setError('')
    try {
      const { data } = await apiClient.post('/api/auth/login', { email: email.trim(), password })
      saveAuth(data)
      setBusy(false)
      onAuthed?.(data.user)
    } catch (err) {
      setBusy(false)
      setError(err.response?.data?.error || 'Login failed. Please try again.')
    }
  }

  return (
    <AuthShell onBack={onBack}>
      <div className="au-head">
        <span className="au-eyebrow"><Sparkles size={12} /> Welcome back</span>
        <h2>Sign in to your account</h2>
        <p>Continue your conversations in any language.</p>
      </div>

      <form className="au-form" onSubmit={submit} noValidate autoComplete="off" onPointerDownCapture={unlockFields}>
        <AutofillGuard />
        <AuField icon={Mail} type="text" name="vc-login-user" autoComplete="off"
          readOnly={!fieldsReady} onFocus={unlockFields}
          placeholder="Email or username" value={email}
          onChange={(e) => { setEmail(e.target.value); setError('') }} />
        <AuField icon={Lock} type={show ? 'text' : 'password'} name="vc-login-secret" autoComplete="new-password"
          readOnly={!fieldsReady} onFocus={unlockFields}
          placeholder="Password" value={password}
          onChange={(e) => { setPassword(e.target.value); setError('') }}
          trailing={<EyeBtn show={show} onToggle={() => setShow((v) => !v)} />} />

        <div className="au-row">
          <label className="au-check">
            <span className={`au-check-box ${remember ? 'on' : ''}`}>
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              {remember && <Check size={12} />}
            </span>
            Remember me
          </label>
          <button type="button" className="au-link" onClick={onForgot}>Forgot password?</button>
        </div>

        {error && <p className="au-form-error">{error}</p>}

        <button type="submit" className="au-submit" disabled={busy}>
          {busy ? <><Loader2 size={17} className="au-spin" /> Signing in…</> : <>Sign In <ArrowRight size={16} /></>}
        </button>
      </form>

      <p className="au-switch">
        New here? <button type="button" onClick={onSignup}>Create an account</button>
      </p>
    </AuthShell>
  )
}


/* ══════════════════════ SIGN UP ══════════════════════ */
export function SignupPage({ onBack, onLogin, onPending }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [show, setShow] = useState(false)
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  /* browser saved email/password autofill na kare — fields pehle readOnly */
  const [fieldsReady, setFieldsReady] = useState(false)
  const unlockFields = () => setFieldsReady(true)

  const set = (k) => (e) => { setForm((p) => ({ ...p, [k]: e.target.value })); setError('') }
  const emailValue = form.email.includes('@') ? form.email.trim() : `${form.email.trim()}@gmail.com`
  const strength = (() => {
    const v = form.password
    let s = 0
    if (v.length >= 8) s += 1
    if (/[A-Z]/.test(v)) s += 1
    if (/\d/.test(v)) s += 1
    if (/[^A-Za-z0-9]/.test(v)) s += 1
    return s
  })()

  const submit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Full name is required'); return }
    if (!form.email.trim()) { setError('Email is required'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) { setError('Enter a valid email'); return }
    if (form.password.length < 8) { setError('Password must be at least 8 characters'); return }
    if (form.password !== form.confirm) { setError('Passwords do not match'); return }
    if (!agree) { setError('Please accept the terms to continue'); return }
    setBusy(true); setError('')
    try {
      const { data } = await apiClient.post('/api/auth/signup', {
        name: form.name.trim(), email: emailValue, password: form.password,
      })
      let devCode = ''
      try {
        const codeRes = await apiClient.post('/api/auth/request-code', { email: emailValue, purpose: 'signup' })
        devCode = codeRes.data?.devCode || ''
      } catch { /* verify page allows resend */ }
      setBusy(false)
      onPending?.({ email: emailValue, devCode, token: data.token, user: data.user })
    } catch (err) {
      setBusy(false)
      setError(err.response?.data?.error || 'Sign up failed. Please try again.')
    }
  }

  return (
    <AuthShell onBack={onBack}>
      <div className="au-head">
        <span className="au-eyebrow"><Sparkles size={12} /> Get started</span>
        <h2>Create your account</h2>
        <p>Free forever plan — 45 minutes, no card needed.</p>
      </div>

      <form className="au-form" onSubmit={submit} noValidate autoComplete="off" onPointerDownCapture={unlockFields}>
        <AutofillGuard />
        <AuField icon={User} type="text" name="vc-signup-name" autoComplete="off"
          readOnly={!fieldsReady} onFocus={unlockFields}
          placeholder="Full name" value={form.name} onChange={set('name')} />
        <AuField icon={Mail} type="text" name="vc-signup-user" autoComplete="off"
          readOnly={!fieldsReady} onFocus={unlockFields}
          placeholder="yourname" suffix="@gmail.com"
          value={form.email} onChange={set('email')} hint="Or type your full email address" />
        <AuField icon={Lock} type={show ? 'text' : 'password'} name="vc-signup-secret" autoComplete="new-password"
          readOnly={!fieldsReady} onFocus={unlockFields}
          placeholder="Password (8+ characters)"
          value={form.password} onChange={set('password')}
          trailing={<EyeBtn show={show} onToggle={() => setShow((v) => !v)} />} />

        {form.password && (
          <div className={`au-strength s${strength}`}>
            <span /><span /><span /><span />
            <em>{['Too weak', 'Weak', 'Good', 'Strong', 'Excellent'][strength]}</em>
          </div>
        )}

        <AuField icon={Lock} type={show ? 'text' : 'password'} name="vc-signup-secret2" autoComplete="new-password"
          readOnly={!fieldsReady} onFocus={unlockFields}
          placeholder="Confirm password"
          value={form.confirm} onChange={set('confirm')} />

        <label className="au-terms">
          <span className={`au-check-box ${agree ? 'on' : ''}`}>
            <input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setError('') }} />
            {agree && <Check size={12} />}
          </span>
          <span>I agree to the <b>Terms of Service</b> and <b>Privacy Policy</b></span>
        </label>

        {error && <p className="au-form-error">{error}</p>}

        <button type="submit" className="au-submit" disabled={busy}>
          {busy ? <><Loader2 size={17} className="au-spin" /> Creating account…</> : <>Create account <ArrowRight size={16} /></>}
        </button>
      </form>

      <p className="au-switch">
        Already have an account? <button type="button" onClick={onLogin}>Sign in</button>
      </p>
    </AuthShell>
  )
}


/* ══════════════════════ FORGOT PASSWORD ══════════════════════ */
export function ForgotPage({ onBack, onLogin }) {
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [devCode, setDevCode] = useState('')
  const [mailSent, setMailSent] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  /* browser autofill band — fields pehle readOnly rehti hain */
  const [fieldsReady, setFieldsReady] = useState(false)
  const unlockFields = () => setFieldsReady(true)

  const sendCode = async (e) => {
    e?.preventDefault()
    if (!email.trim()) { setError('Enter your account email'); return }
    setBusy(true); setError('')
    try {
      const { data } = await apiClient.post('/api/auth/request-code', { email: email.trim(), purpose: 'reset' })
      setDevCode(data?.devCode || '')
      setMailSent(Boolean(data?.delivered))
      setStep('code')
      setBusy(false)
    } catch (err) {
      setBusy(false)
      setError(err.response?.data?.error || 'Could not send the code')
    }
  }

  const reset = async (e) => {
    e.preventDefault()
    if (!code.trim()) { setError('Enter the 6-digit code'); return }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return }
    if (password !== confirm) { setError('Passwords do not match'); return }
    setBusy(true); setError('')
    try {
      await apiClient.post('/api/auth/reset-password', { email: email.trim(), code: code.trim(), password })
      setBusy(false)
      setStep('done')
    } catch (err) {
      setBusy(false)
      setError(err.response?.data?.error || 'Could not reset the password')
    }
  }

  return (
    <AuthShell back="Back to sign in" onBack={onLogin || onBack}>
      <div className="au-head">
        <span className="au-eyebrow"><KeyRound size={12} /> Password reset</span>
        <h2>{step === 'done' ? 'Password updated' : 'Reset your password'}</h2>
        <p>
          {step === 'email' && 'We will send a 6-digit code to your email.'}
          {step === 'code' && 'Enter the code from your inbox, then choose a new password.'}
          {step === 'done' && 'You can sign in with your new password now.'}
        </p>
      </div>

      {step === 'email' && (
        <form className="au-form" onSubmit={sendCode} noValidate autoComplete="off" onPointerDownCapture={unlockFields}>
          <AutofillGuard />
          <AuField icon={Mail} type="text" name="vc-reset-user" autoComplete="off"
            readOnly={!fieldsReady} onFocus={unlockFields}
            placeholder="Account email" value={email}
            onChange={(e) => { setEmail(e.target.value); setError('') }} />
          {error && <p className="au-form-error">{error}</p>}
          <button type="submit" className="au-submit" disabled={busy}>
            {busy ? <><Loader2 size={17} className="au-spin" /> Sending code…</> : <>Send code <ArrowRight size={16} /></>}
          </button>
        </form>
      )}

      {step === 'code' && (
        <form className="au-form" onSubmit={reset} noValidate autoComplete="off" onPointerDownCapture={unlockFields}>
          <AutofillGuard />
          {mailSent && <p className="au-hint"><Mail size={12} /> Code aapke email par bhej diya — inbox / spam folder check karo</p>}
          {devCode && <p className="au-devcode">Demo code: <strong>{devCode}</strong></p>}
          <AuField icon={KeyRound} type="text" inputMode="numeric" maxLength={6} placeholder="6-digit code"
            autoComplete="one-time-code"
            value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }} />
          <AuField icon={Lock} type={show ? 'text' : 'password'} name="vc-reset-secret" autoComplete="new-password"
            readOnly={!fieldsReady} onFocus={unlockFields}
            placeholder="New password"
            value={password} onChange={(e) => { setPassword(e.target.value); setError('') }}
            trailing={<EyeBtn show={show} onToggle={() => setShow((v) => !v)} />} />
          <AuField icon={Lock} type={show ? 'text' : 'password'} name="vc-reset-secret2" autoComplete="new-password"
            readOnly={!fieldsReady} onFocus={unlockFields}
            placeholder="Confirm new password"
            value={confirm} onChange={(e) => { setConfirm(e.target.value); setError('') }} />
          {error && <p className="au-form-error">{error}</p>}
          <button type="submit" className="au-submit" disabled={busy}>
            {busy ? <><Loader2 size={17} className="au-spin" /> Updating…</> : <>Update password <Check size={16} /></>}
          </button>
          <button type="button" className="au-ghost" onClick={sendCode} disabled={busy}>
            <RefreshCw size={14} /> Resend code
          </button>
        </form>
      )}

      {step === 'done' && (
        <div className="au-done">
          <span className="au-done-ic"><Check size={26} /></span>
          <p>Your password has been changed successfully.</p>
          <button type="button" className="au-submit" onClick={onLogin}>Go to sign in <ArrowRight size={16} /></button>
        </div>
      )}
    </AuthShell>
  )
}


/* ══════════════════════ EMAIL CODE (gmail) ══════════════════════ */
export function VerifyCodePage({ email, devCode = '', pending, onVerified, onBack }) {
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [code, setCodeNow] = useState(devCode)
  const [seconds, setSeconds] = useState(30)
  const refs = useRef([])

  useEffect(() => {
    if (seconds <= 0) return undefined
    const t = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000)
    return () => clearInterval(t)
  }, [seconds])

  const setDigit = (i, value) => {
    const clean = value.replace(/\D/g, '')
    setDigits((prev) => {
      const next = [...prev]
      if (clean.length > 1) {
        clean.slice(0, 6).split('').forEach((d, idx) => { next[idx] = d })
        refs.current[Math.min(5, clean.length)]?.focus()
        return next
      }
      next[i] = clean.slice(-1)
      if (clean && i < 5) refs.current[i + 1]?.focus()
      return next
    })
    setError('')
  }

  const verify = async (e) => {
    e?.preventDefault?.()
    const value = digits.join('')
    if (value.length !== 6) { setError('Enter all 6 digits'); return }
    setBusy(true); setError('')
    try {
      await apiClient.post('/api/auth/verify-code', { email, purpose: 'signup', code: value })
      setBusy(false)
      onVerified?.()
    } catch (err) {
      setBusy(false)
      setError(err.response?.data?.error || 'Verification failed')
    }
  }

  const resend = async () => {
    if (seconds > 0) return
    setBusy(true); setError('')
    try {
      const { data } = await apiClient.post('/api/auth/request-code', { email, purpose: 'signup' })
      setCodeNow(data?.devCode || '')
      setDigits(['', '', '', '', '', ''])
      setSeconds(30)
      refs.current[0]?.focus()
    } catch (err) {
      setError(err.response?.data?.error || 'Could not resend the code')
    } finally { setBusy(false) }
  }

  if (!pending) {
    return (
      <AuthShell back="Back to sign in" onBack={onBack}>
        <div className="au-done">
          <span className="au-done-ic"><KeyRound size={24} /></span>
          <h2 className="au-done-title">Sign in to continue</h2>
          <p>This verification session expired — sign in again to get a new code.</p>
          <button type="button" className="au-submit" onClick={onBack}>Go to sign in <ArrowRight size={16} /></button>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell back="Back to sign in" onBack={onBack}>
      <div className="au-head">
        <span className="au-eyebrow"><Mail size={12} /> Verify your email</span>
        <h2>Check your Gmail</h2>
        <p>We sent a 6-digit code to <b>{email}</b>.</p>
      </div>

      {code && <p className="au-devcode">Demo code: <strong>{code}</strong></p>}

      <form className="au-form" onSubmit={verify}>
        <div className="au-otp">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { refs.current[i] = el }}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus()
                if (e.key === 'Enter') verify(e)
              }}
              inputMode="numeric"
              maxLength={6}
              aria-label={`Digit ${i + 1}`}
            />
          ))}
        </div>
        {error && <p className="au-form-error">{error}</p>}

        <button type="submit" className="au-submit" disabled={busy}>
          {busy ? <><Loader2 size={17} className="au-spin" /> Verifying…</> : <>Verify &amp; continue <ArrowRight size={16} /></>}
        </button>

        <div className="au-resend">
          <span>{seconds > 0 ? `Resend in ${seconds}s` : 'Didn’t get the code?'}</span>
          <button type="button" onClick={resend} disabled={busy || seconds > 0}>
            <RefreshCw size={13} /> Resend code
          </button>
        </div>
      </form>

      <p className="au-switch au-tip">
        {code
          ? <><PartyPopper size={13} /> Demo mode: code upar dikh raha hai (mail service configured nahi)</>
          : <><Mail size={13} /> Code aapke email par bheja gaya hai — inbox / spam check karo</>}
      </p>
    </AuthShell>
  )
}

