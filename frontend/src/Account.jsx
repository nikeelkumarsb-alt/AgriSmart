import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword, onIdTokenChanged, sendEmailVerification,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
  GoogleAuthProvider, signInWithPopup, browserPopupRedirectResolver
} from 'firebase/auth';
import { auth } from './firebase';

const genericError = 'Could not complete the request. Check your details or try again in a moment.';
const verificationHelp = 'Look for a message from noreply@agrismart-nikeel-2026.firebaseapp.com. Check Spam and mark the email as Not spam if found.';

export default function Account({ children }) {
  const [session, setSession] = useState(undefined);
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!auth) return;
    return onIdTokenChanged(auth, user => setSession(user ? { user, verified: user.emailVerified } : null));
  }, []);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setMessage('If an account exists for that email, you will receive a password reset link.');
      } else if (mode === 'signup') {
        const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(result.user);
        setMessage('Verification email sent. Check your inbox and Spam folder.');
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      setPassword('');
      setShowPassword(false);
    } catch (err) {
      if (mode === 'reset' && err.code === 'auth/user-not-found') {
        setMessage('If an account exists for that email, you will receive a password reset link.');
      } else {
        setError(err.code === 'auth/too-many-requests' ? 'Too many attempts. Try again later.' : genericError);
      }
    } finally {
      setBusy(false);
    }
  }

  async function googleSignIn() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider, browserPopupRedirectResolver);
      setPassword('');
    } catch (err) {
      if (err.code === 'auth/popup-blocked') setError('Allow pop-ups for AgriSmart and try again.');
      else if (err.code === 'auth/account-exists-with-different-credential') setError('This email already has an account. Sign in using its original method.');
      else if (err.code !== 'auth/popup-closed-by-user') setError(genericError);
    } finally {
      setBusy(false);
    }
  }

  async function verify(action) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (action === 'resend') {
        await sendEmailVerification(session.user);
        setMessage('Verification email sent. Check your inbox and Spam folder.');
      } else {
        await session.user.reload();
        await session.user.getIdToken(true);
        setSession({ user: session.user, verified: session.user.emailVerified });
        if (!session.user.emailVerified) setError('Email is not verified yet. Check your inbox and Spam folder, then mark the message as Not spam.');
      }
    } catch {
      setError(genericError);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setError('');
    setMessage('');
    setMode('login');
    setPassword('');
    setShowPassword(false);
    try {
      await signOut(auth);
    } catch {
      setError('Sign out failed. Please try again.');
    }
  }

  if (session?.verified) return children(session.user, logout, error);

  return <main className="account-shell">
    <section className="account-intro">
      <span className="logo">🌱</span>
      <h1>AgriSmart</h1>
      <p>Grow smarter. Farm sustainably.</p>
      <p>Sign in to access crop recommendations, soil insights, weather and your private farm workspace.</p>
    </section>
    <section className="panel account-panel">
      {!auth ? <><h2>Account service unavailable</h2><p>AgriSmart authentication is being configured. Try again later.</p></>
        : session === undefined ? <p role="status">Checking your session…</p>
        : session ? <>
          <h2>Verify your email</h2><p>Open the verification link sent to {session.user.email} and return here.</p><p className="muted">{verificationHelp}</p>
          <button className="primary" disabled={busy} onClick={() => verify('refresh')}>I've verified my email</button>
          <button className="account-link" disabled={busy} onClick={() => verify('resend')}>Resend email</button>
          <button className="google-signin" type="button" disabled={busy} onClick={googleSignIn}>Continue with Google</button>
          <button className="account-link" onClick={logout}>Sign out</button>
        </> : <>
          <h2>{mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Welcome back'}</h2>
          <form onSubmit={submit}>
            <label>Email address<input autoComplete="email" type="email" maxLength={254} required value={email} onChange={e => setEmail(e.target.value)}/></label>
            {mode !== 'reset' && <label>Password<span className="password-control"><input type={showPassword?'text':'password'} aria-label="Password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={mode === 'signup' ? 12 : undefined} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)}/><button className="password-toggle" type="button" aria-label={showPassword?'Hide password':'Show password'} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}>{showPassword?'Hide':'Show'}</button></span></label>}
            {mode === 'signup' && <p className="muted">Use at least 12 characters.</p>}
            <button className="primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}</button>
          </form>
          {mode !== 'reset' && <button className="google-signin" type="button" disabled={busy} onClick={googleSignIn}>Continue with Google</button>}
          {mode === 'login' ? <>
            <button className="account-link" onClick={() => { setMode('signup'); setError(''); setMessage(''); }}>Create an account</button>
            <button className="account-link" onClick={() => { setMode('reset'); setError(''); setMessage(''); }}>Forgot password?</button>
          </> : <button className="account-link" onClick={() => { setMode('login'); setError(''); setMessage(''); setPassword(''); }}>Back to sign in</button>}
        </>}
      {error && <p role="alert" className="error">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  </main>;
}
