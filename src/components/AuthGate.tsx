import { useEffect, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword, GoogleAuthProvider, onAuthStateChanged,
  signInWithEmailAndPassword, signInWithPopup, signInWithRedirect,
  signOut, updateProfile, type User,
} from 'firebase/auth';
import { auth } from '../firebase';
import ArcadeHub from './ArcadeHub';
import './authGate.css';

function readableError(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  if (code === 'auth/email-already-in-use') return 'This email already has an account. Log in instead.';
  if (code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (code === 'auth/weak-password') return 'Choose a stronger password (at least 6 characters).';
  if (code === 'auth/invalid-credential') return 'Email or password is incorrect.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please try again later.';
  if (code === 'auth/unauthorized-domain') return 'Add this website to Firebase Authorized domains.';
  if (code === 'auth/operation-not-allowed') return 'Enable Email/Password and Google sign-in in Firebase Console.';
  return 'Could not complete sign-in. Check your details and try again.';
}

export default function AuthGate() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => onAuthStateChanged(auth, current => {
    setUser(current);
    setReady(true);
  }), []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') || '').trim().toLowerCase();
    const password = String(form.get('password') || '');
    setPending(true);
    try {
      if (mode === 'signup') {
        const name = String(form.get('name') || '').trim();
        if (!name) { setError('Enter your name.'); return; }
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(credential.user, { displayName: name });
        setUser(credential.user);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (cause) { setError(readableError(cause)); }
    finally { setPending(false); }
  };

  const google = async () => {
    setError('');
    setPending(true);
    try {
      const provider = new GoogleAuthProvider();
      try { await signInWithPopup(auth, provider); }
      catch (cause) {
        const code = typeof cause === 'object' && cause && 'code' in cause ? String(cause.code) : '';
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') await signInWithRedirect(auth, provider);
        else throw cause;
      }
    } catch (cause) { setError(readableError(cause)); }
    finally { setPending(false); }
  };

  if (!ready) return <div className="tiger-auth tiger-auth-loading">Loading Tiger Spin…</div>;
  if (user) return <ArcadeHub user={user} onLogout={() => signOut(auth)} />;
  return <main className="tiger-auth">
    <section className="tiger-auth-card">
      <img src="/arcade-art/avatar.webp" alt="" width="80" height="80" />
      <h1>Tiger Spin</h1>
      <p>Practice arcade account</p>
      <div className="tiger-auth-tabs">
        <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>Login</button>
        <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setError(''); }}>Sign up</button>
      </div>
      <form onSubmit={submit}>
        {mode === 'signup' && <label>Name<input name="name" autoComplete="name" required /></label>}
        <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@gmail.com" required /></label>
        <label>Password<input name="password" type="password" minLength={6} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required /></label>
        <button className="tiger-auth-primary" disabled={pending}>{pending ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Login'}</button>
      </form>
      <div className="tiger-auth-divider">or</div>
      <button type="button" className="tiger-auth-google" onClick={google} disabled={pending}>Continue with Google</button>
      {error && <p role="alert" className="tiger-auth-error">{error}</p>}
      <small>Free practice game. No real money or cash prizes.</small>
    </section>
  </main>;
}
