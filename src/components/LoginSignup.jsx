import { useEffect, useState } from 'react';
import { Mail, Lock, Eye, EyeOff, ArrowLeft, User, Smartphone, KeyRound } from 'lucide-react';
import { FcGoogle } from 'react-icons/fc';
import { FaApple, FaFacebook, FaLinkedin } from 'react-icons/fa';
import { supabase, friendlyError } from '../lib/supabase';
import { Logo } from './Splash.jsx';

const PROVIDERS = [
  { id: 'google', label: 'Google', icon: <FcGoogle size={24} /> },
  { id: 'apple', label: 'Apple', icon: <FaApple size={24} /> },
  { id: 'facebook', label: 'Facebook', icon: <FaFacebook size={24} color="#1877F2" /> },
  { id: 'linkedin_oidc', label: 'LinkedIn', icon: <FaLinkedin size={24} color="#0A66C2" /> },
];

const METHODS = [['password', 'Password', Lock], ['email', 'Email OTP', Mail], ['phone', 'Mobile OTP', Smartphone]];

// "98765 43210" -> "+919876543210"; keeps an explicit +country code
function toE164(raw, code) {
  const digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  return `${code}${digits.replace(/^0+/, '')}`;
}

function otpError(err, isLogin) {
  const m = (err && err.message) || '';
  if (/signups not allowed|user not found/i.test(m)) return 'No account found for this. Please sign up first.';
  if (/token has expired|invalid|expired/i.test(m)) return 'That code is wrong or has expired. Check it or request a new one.';
  if (/rate limit|too many|security purposes/i.test(m)) return 'Too many tries. Please wait a minute and try again.';
  if (/unsupported phone provider|sms|twilio|provider/i.test(m)) return 'Mobile OTP is not switched on yet. Enable Phone login and an SMS provider in Supabase (Authentication → Providers → Phone).';
  if (/error sending|smtp|email/i.test(m) && /send/i.test(m)) return 'The code could not be sent. Check the email settings in Supabase and try again.';
  return friendlyError(err);
}

export default function LoginSignup({ initialMode = 'login', onBack }) {
  const [isLogin, setIsLogin] = useState(initialMode === 'login');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [formData, setFormData] = useState({ fullName: '', email: '', password: '', phone: '' });
  const [method, setMethod] = useState('password');
  const [step, setStep] = useState('enter'); // 'enter' | 'code'
  const [code, setCode] = useState('');
  const [cc, setCc] = useState('+91');
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const update = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const switchMode = (login) => {
    setIsLogin(login);
    setError('');
    setInfo('');
    setStep('enter');
    setCode('');
  };

  const pickMethod = (m) => {
    setMethod(m);
    setStep('enter');
    setCode('');
    setError('');
    setInfo('');
  };

  const target = () => (method === 'email' ? { email: formData.email.trim() } : { phone: toE164(formData.phone, cc) });

  const sendCode = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setInfo('');
    if (!isLogin && !formData.fullName.trim()) return setError('Please enter your full name.');
    if (method === 'phone' && toE164(formData.phone, cc).replace(/\D/g, '').length < 10) return setError('Enter a valid mobile number.');
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        ...target(),
        options: { shouldCreateUser: !isLogin, data: !isLogin ? { full_name: formData.fullName.trim() } : undefined },
      });
      if (error) throw error;
      setStep('code');
      setCode('');
      setWait(30);
      setInfo(method === 'email' ? `We sent a 6-digit code to ${formData.email.trim()}.` : `We sent a 6-digit code by SMS to ${toE164(formData.phone, cc)}.`);
    } catch (err) {
      setError(otpError(err, isLogin));
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ ...target(), token: code.trim(), type: method === 'email' ? 'email' : 'sms' });
      if (error) throw error;
    } catch (err) {
      setError(otpError(err, isLogin));
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: formData.email.trim(),
          password: formData.password,
        });
        if (error) throw error;
      } else {
        if (formData.password.length < 6) throw new Error('Password must be at least 6 characters.');
        const { data, error } = await supabase.auth.signUp({
          email: formData.email.trim(),
          password: formData.password,
          options: {
            data: { full_name: formData.fullName.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        if (!data.session) setInfo('Check your email to confirm your account, then sign in.');
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async () => {
    setError('');
    setInfo('');
    if (!formData.email) return setError('Enter your email first, then tap Forgot Password.');
    const { error } = await supabase.auth.resetPasswordForEmail(formData.email.trim(), {
      redirectTo: window.location.origin,
    });
    if (error) setError(error.message);
    else setInfo('Password reset link sent. Check your email.');
  };

  const handleOAuth = async (provider) => {
    setError('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    });
    if (error) setError(error.message);
  };

  return (
    <div className="screen auth">
      <button className="back-btn" onClick={onBack} aria-label="Back">
        <ArrowLeft size={22} />
      </button>

      <Logo size="sm" />

      <h2 className="auth-title">{isLogin ? 'Welcome Back!' : 'Join Connections'}</h2>
      <p className="auth-sub">{isLogin ? 'Sign in to continue' : 'Create your account'}</p>

      <div className="tabs" role="tablist">
        <button
          role="tab"
          aria-selected={isLogin}
          className={`tab ${isLogin ? 'active' : ''}`}
          onClick={() => switchMode(true)}
        >
          Login
        </button>
        <button
          role="tab"
          aria-selected={!isLogin}
          className={`tab ${!isLogin ? 'active' : ''}`}
          onClick={() => switchMode(false)}
        >
          Sign Up
        </button>
      </div>

      <button type="button" className="google-btn" onClick={() => handleOAuth('google')}>
        <FcGoogle size={22} /> Continue with Google
      </button>

      <div className="divider">
        <span>or use</span>
      </div>

      <div className="methods" role="tablist">
        {METHODS.map(([id, label, Ic]) => (
          <button key={id} type="button" role="tab" aria-selected={method === id} className={method === id ? 'on' : ''} onClick={() => pickMethod(id)}>
            <Ic size={15} /> {label}
          </button>
        ))}
      </div>

      {method === 'password' && (
      <form onSubmit={handleSubmit} className="form">
        {!isLogin && (
          <label className="field">
            <User size={20} />
            <input
              name="fullName"
              placeholder="Full Name"
              value={formData.fullName}
              onChange={update}
              autoComplete="name"
              required
            />
          </label>
        )}

        <label className="field">
          <Mail size={20} />
          <input
            name="email"
            type="email"
            placeholder="Email Address"
            value={formData.email}
            onChange={update}
            autoComplete="email"
            required
          />
        </label>

        <label className="field">
          <Lock size={20} />
          <input
            name="password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Password"
            value={formData.password}
            onChange={update}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            required
          />
          <button
            type="button"
            className="eye"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </label>

        {isLogin && (
          <div className="row">
            <label className="check">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              <span>Remember Me</span>
            </label>
            <button type="button" className="link" onClick={handleForgot}>
              Forgot Password?
            </button>
          </div>
        )}

        {error && <p className="msg error">{error}</p>}
        {info && <p className="msg info">{info}</p>}

        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Please wait…' : isLogin ? 'Sign In' : 'Create Account'}
        </button>
      </form>

      )}

      {method !== 'password' && step === 'enter' && (
        <form onSubmit={sendCode} className="form">
          {!isLogin && (
            <label className="field">
              <User size={20} />
              <input name="fullName" placeholder="Full Name" value={formData.fullName} onChange={update} autoComplete="name" required />
            </label>
          )}
          {method === 'email' ? (
            <label className="field">
              <Mail size={20} />
              <input name="email" type="email" placeholder="Email Address" value={formData.email} onChange={update} autoComplete="email" required />
            </label>
          ) : (
            <label className="field">
              <Smartphone size={20} />
              <select className="cc" value={cc} onChange={(e) => setCc(e.target.value)} aria-label="Country code">
                {['+91', '+1', '+44', '+971', '+966', '+65', '+61', '+92', '+880', '+94', '+977'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input name="phone" type="tel" inputMode="tel" placeholder="Mobile Number" value={formData.phone} onChange={update} autoComplete="tel-national" required />
            </label>
          )}
          {error && <p className="msg error">{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send OTP'}</button>
          <p className="otp-note">{isLogin ? 'We will send a one-time code. No password needed.' : 'We will create your account after you verify the code.'}</p>
        </form>
      )}

      {method !== 'password' && step === 'code' && (
        <form onSubmit={verifyCode} className="form">
          {info && <p className="msg info">{info}</p>}
          <label className="field otp">
            <KeyRound size={20} />
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="Enter code"
              maxLength={8}
              autoFocus
              required
            />
          </label>
          {error && <p className="msg error">{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={busy || code.length < 6}>{busy ? 'Verifying…' : 'Verify & Continue'}</button>
          <div className="row otp-row">
            <button type="button" className="link" onClick={() => { setStep('enter'); setError(''); setInfo(''); }}>Change {method === 'email' ? 'email' : 'number'}</button>
            <button type="button" className="link" disabled={wait > 0 || busy} onClick={() => sendCode()}>{wait > 0 ? `Resend in ${wait}s` : 'Resend code'}</button>
          </div>
        </form>
      )}

      <div className="divider">
        <span>more options</span>
      </div>

      <div className="social">
        {PROVIDERS.filter((p) => p.id !== 'google').map((p) => (
          <button key={p.id} className="social-btn" onClick={() => handleOAuth(p.id)} aria-label={p.label}>
            {p.icon}
          </button>
        ))}
      </div>

      <p className="switch">
        {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
        <button className="link strong" onClick={() => switchMode(!isLogin)}>
          {isLogin ? 'Sign Up' : 'Sign In'}
        </button>
      </p>
    </div>
  );
}
