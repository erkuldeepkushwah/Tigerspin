import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  EmailAuthProvider, GoogleAuthProvider, RecaptchaVerifier, linkWithCredential,
  onAuthStateChanged, signInWithEmailAndPassword, signInWithPhoneNumber,
  signInWithPopup, signInWithRedirect, signOut, updateProfile,
  type ConfirmationResult, type User,
} from 'firebase/auth';
import { auth, phoneEmail } from '../firebase';
import ArcadeHub from './ArcadeHub';
import './authGate.css';

function readableError(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Number or password is incorrect.';
  if (code.includes('email-already-in-use') || code.includes('credential-already-in-use')) return 'This number already has an account. Log in instead.';
  if (code.includes('invalid-verification-code')) return 'Incorrect OTP. Please try again.';
  if (code.includes('too-many-requests')) return 'Too many attempts. Please try again later.';
  if (code.includes('unauthorized-domain')) return 'Add this website to Firebase Authorized domains.';
  if (code.includes('operation-not-allowed')) return 'Enable Phone, Email/Password and Google sign-in in Firebase Console.';
  return 'Could not complete sign-in. Check your details and try again.';
}

export default function AuthGate() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [pending, setPending] = useState(false);
  const [otp, setOtp] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [draft, setDraft] = useState({ name: '', phone: '', password: '' });
  const confirmation = useRef<ConfirmationResult | null>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => onAuthStateChanged(auth, current => {
    setUser(current);
    setReady(true);
  }), []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const phone = String(form.get('phone') || '').trim();
    const password = String(form.get('password') || '');
    if (!/^[6-9][0-9]{9}$/.test(phone)) { setError('Enter a valid 10-digit Indian mobile number.'); return; }
    if (password.length < 6) { setError('Password must contain at least 6 characters.'); return; }
    setPending(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, phoneEmail(phone), password);
      } else {
        const name = String(form.get('name') || '').trim();
        if (!name) { setError('Enter your name.'); return; }
        setDraft({ name, phone, password });
        if (!verifier.current) verifier.current = new RecaptchaVerifier(auth, 'tiger-recaptcha', { size: 'normal' });
        confirmation.current = await signInWithPhoneNumber(auth, `+91${phone}`, verifier.current);
        setOtp(true);
      }
    } catch (cause) {
      setError(readableError(cause));
      verifier.current?.clear();
      verifier.current = null;
    } finally { setPending(false); }
  };

  const confirm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      if (!confirmation.current) throw new Error('Missing verification');
      const credential = await confirmation.current.confirm(code);
      await linkWithCredential(credential.user, EmailAuthProvider.credential(phoneEmail(draft.phone), draft.password));
      await updateProfile(credential.user, { displayName: draft.name });
      setUser(credential.user);
      setDraft({ name: '', phone: '', password: '' });
    } catch (cause) {
      // Phone confirmation signs in before the password link completes. Keep the gate closed.
      setError(readableError(cause));
      if (auth.currentUser) await signOut(auth);
    } finally { setPending(false); }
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
  if (user && user.providerData.some(provider => provider.providerId === 'password' || provider.providerId === 'google.com')) return <ArcadeHub user={user} onLogout={() => signOut(auth)} />;
  return <main className="tiger-auth">
    <section className="tiger-auth-card">
      <img src="/arcade-art/avatar.webp" alt="" width="80" height="80" />
      <h1>Tiger Spin</h1>
      <p>Practice arcade account</p>
      <div className="tiger-auth-tabs">
        <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setOtp(false); setError(''); }}>Login</button>
        <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setOtp(false); setError(''); }}>Sign up</button>
      </div>
      {otp ? <form onSubmit={confirm}>
        <p>Enter the SMS code sent to +91 {draft.phone}.</p>
        <label>Verification code<input value={code} onChange={event => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required /></label>
        <button className="tiger-auth-primary" disabled={pending}>Verify and create account</button>
      </form> : <form onSubmit={submit}>
        {mode === 'signup' && <label>Name<input name="name" autoComplete="name" required /></label>}
        <label>Mobile number<input name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10-digit number" pattern="[6-9][0-9]{9}" required /></label>
        <label>Password<input name="password" type="password" minLength={6} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required /></label>
        <button className="tiger-auth-primary" disabled={pending}>{pending ? 'Please wait…' : mode === 'signup' ? 'Send OTP and sign up' : 'Login'}</button>
      </form>}
      <div id="tiger-recaptcha" />
      {!otp && <><div className="tiger-auth-divider">or</div><button type="button" className="tiger-auth-google" onClick={google} disabled={pending}>Continue with Google</button></>}
      {error && <p role="alert" className="tiger-auth-error">{error}</p>}
      <small>Free practice game. No real money or cash prizes.</small>
    </section>
  </main>;
}
