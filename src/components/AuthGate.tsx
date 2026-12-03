import { useEffect, useState, type FormEvent } from 'react';
import {
  browserLocalPersistence, createUserWithEmailAndPassword, getRedirectResult, GoogleAuthProvider, onAuthStateChanged,
  signInWithEmailAndPassword, signInWithPopup, signInWithRedirect,
  setPersistence, signOut, updateProfile, type User,
} from 'firebase/auth';
import { auth } from '../firebase';
import { Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react';
import ArcadeHub from './ArcadeHub';
import './authGate.css';

function accountEmail(input: string) {
  const value = input.trim().toLowerCase();
  if (/^[6-9][0-9]{9}$/.test(value)) return `in${value}@phone.tigerspin.invalid`;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return value;
  throw new Error('Enter a valid 10-digit mobile number or email address.');
}

function readableError(error: unknown) {
  if (error instanceof Error && error.message.startsWith('Enter a valid')) return error.message;
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  if (code === 'auth/email-already-in-use') return 'This number or email already has an account. Log in instead.';
  if (code === 'auth/invalid-email') return 'Enter a valid number or email address.';
  if (code === 'auth/weak-password') return 'Choose a stronger password (at least 6 characters).';
  if (code === 'auth/invalid-credential') return 'Number/email or password is incorrect.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please try again later.';
  if (code === 'auth/unauthorized-domain') return 'Add this website to Firebase Authorized domains.';
  if (code === 'auth/operation-not-allowed') return 'Enable Email/Password and Google sign-in in Firebase Console.';
  if (code === 'auth/unsupported-persistence-type') return 'This browser cannot save login. Enable browser storage and try again.';
  return 'Could not complete sign-in. Check your details and try again.';
}

export default function AuthGate() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, current => {
      setUser(current);
      setReady(true);
    });
    void getRedirectResult(auth).catch(cause => setError(readableError(cause)));
    return unsubscribe;
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const identifier = String(form.get('identifier') || '').trim();
    const password = String(form.get('password') || '');
    setPending(true);
    try {
      await setPersistence(auth, browserLocalPersistence);
      const email = accountEmail(identifier);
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
      await setPersistence(auth, browserLocalPersistence);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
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
    <div className="tiger-auth-wrap">
      <header className="tiger-auth-hero">
        <div className="tiger-auth-mascot"><img src="/arcade-art/avatar.webp" alt="" width="130" height="130" /></div>
        <h1>Tiger Spin</h1>
        <p>Practice arcade account</p>
      </header>
    <section className="tiger-auth-card">
      <div className="tiger-auth-tabs">
        <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>Login</button>
        <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setError(''); }}>Sign up</button>
      </div>
      <form onSubmit={submit}>
        {mode === 'signup' && <label>Name<span className="tiger-auth-input"><UserRound aria-hidden="true" size={20} /><input name="name" autoComplete="name" required /></span></label>}
        <label>Mobile number or email<span className="tiger-auth-input"><UserRound aria-hidden="true" size={20} /><input name="identifier" type="text" autoComplete="username" placeholder="10-digit number or you@gmail.com" required /></span></label>
        <label>Password<span className="tiger-auth-input"><LockKeyhole aria-hidden="true" size={20} /><input name="password" type={showPassword ? 'text' : 'password'} minLength={6} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required /><button type="button" className="tiger-auth-eye" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={21} /> : <Eye size={21} />}</button></span></label>
        <button className="tiger-auth-primary" disabled={pending}>{pending ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Login'}</button>
      </form>
      <div className="tiger-auth-divider">or</div>
      <button type="button" className="tiger-auth-google" onClick={google} disabled={pending}><svg aria-hidden="true" viewBox="0 0 48 48" width="22" height="22"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.27 5.48-4.79 7.18l7.73 6C44.39 38.03 46.98 31.88 46.98 24.55z"/><path fill="#FBBC05" d="M10.53 28.59A14.47 14.47 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.94 23.94 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.97 6.19C6.51 42.62 14.62 48 24 48z"/></svg>{mode === 'signup' ? 'Sign up with Google' : 'Login with Google'}</button>
      {error && <p role="alert" className="tiger-auth-error">{error}</p>}
      <small>Free practice game. No real money or cash prizes.</small>
      <p className="tiger-auth-note">Number signup does not verify number ownership.</p>
    </section>
    </div>
  </main>;
}
