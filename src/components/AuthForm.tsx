import { useState, useEffect, FormEvent } from 'react';
import {
  User,
  Lock,
  Mail,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Building2,
  Briefcase,
  AtSign,
  Clock,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import {
  checkUsernameAvailability,
  validateUsernameFormat,
  registerTrader,
  loginTraderWithCredentials,
  loginWithGoogle,
  FirestoreUserDoc
} from '../lib/authService';

interface AuthFormProps {
  initialMode?: 'login' | 'register';
  onAuthSuccess: (userDoc: FirestoreUserDoc) => void;
  compact?: boolean;
}

type UsernameStatus = 'idle' | 'checking' | 'available' | 'unavailable' | 'invalid';

export function AuthForm({ initialMode = 'login', onAuthSuccess, compact = false }: AuthFormProps) {
  const [isRegister, setIsRegister] = useState<boolean>(initialMode === 'register');

  // Login state
  const [identifier, setIdentifier] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [showLoginPassword, setShowLoginPassword] = useState<boolean>(false);

  // Registration state
  const [username, setUsername] = useState<string>('');
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>('idle');
  const [usernameMessage, setUsernameMessage] = useState<string>('');
  const [fullName, setFullName] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');
  const [tradingFocus, setTradingFocus] = useState<string>('Cloud & Dev');
  const [motivation, setMotivation] = useState<string>('');
  const [regPassword, setRegPassword] = useState<string>('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState<string>('');
  const [showRegPassword, setShowRegPassword] = useState<boolean>(false);
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(false);

  // Shared UI state
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<{ username: string; email: string } | null>(null);

  useEffect(() => {
    setIsRegister(initialMode === 'register');
    setError(null);
    setPendingNotice(null);
  }, [initialMode]);

  // Debounced live username availability check in Firestore
  useEffect(() => {
    if (!isRegister) return;
    const raw = username.trim();
    if (!raw) {
      setUsernameStatus('idle');
      setUsernameMessage('');
      return;
    }

    const format = validateUsernameFormat(raw);
    if (!format.valid) {
      setUsernameStatus('invalid');
      setUsernameMessage(format.error || 'Ongeldige gebruikersnaam.');
      return;
    }

    setUsernameStatus('checking');
    setUsernameMessage('Beschikbaarheid controleren...');

    const timer = setTimeout(async () => {
      const result = await checkUsernameAvailability(raw);
      if (result.available) {
        setUsernameStatus('available');
        setUsernameMessage(`@${result.normalized} is beschikbaar!`);
      } else {
        setUsernameStatus('unavailable');
        setUsernameMessage(result.error || 'Gebruikersnaam is niet beschikbaar.');
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [username, isRegister]);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    setPendingNotice(null);
    try {
      const userDoc = await loginWithGoogle();
      onAuthSuccess(userDoc);
    } catch (err: any) {
      console.error('Google sign-in error:', err);
      if (err?.code === 'auth/popup-closed-by-user') {
        setError('Inloggen geannuleerd (Google venster gesloten).');
      } else if (err?.code === 'auth/unauthorized-domain') {
        setError('Dit domein is nog niet geautoriseerd in Firebase Authentication.');
      } else if (err?.code === 'auth/popup-blocked') {
        setError('Het Google pop-upvenster is geblokkeerd door je browser. Sta pop-ups toe.');
      } else {
        setError(err?.message || 'Er is een fout opgetreden bij Google inloggen.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setPendingNotice(null);

    try {
      const userDoc = await loginTraderWithCredentials(identifier, loginPassword);
      onAuthSuccess(userDoc);
    } catch (err: any) {
      console.error('Login error:', err);
      if (err?.code === 'auth/pending-approval') {
        setError(err.message);
      } else if (err?.code === 'auth/account-rejected') {
        setError(err.message);
      } else if (
        err?.code === 'auth/invalid-credential' ||
        err?.code === 'auth/wrong-password' ||
        err?.code === 'auth/user-not-found'
      ) {
        setError('Onjuiste gebruikersnaam/e-mailadres of wachtwoord.');
      } else if (err?.code === 'auth/too-many-requests') {
        setError('Te veel mislukte inlogpogingen. Probeer het later opnieuw.');
      } else {
        setError(err?.message || 'Inloggen mislukt. Controleer je gegevens.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    let currentUsernameStatus = usernameStatus;
    if (currentUsernameStatus === 'idle' || currentUsernameStatus === 'checking') {
      const check = await checkUsernameAvailability(username);
      if (check.available) {
        setUsernameStatus('available');
        setUsernameMessage(`@${check.normalized} is beschikbaar!`);
        currentUsernameStatus = 'available';
      } else {
        setUsernameStatus('unavailable');
        setUsernameMessage(check.error || 'Gebruikersnaam is niet beschikbaar.');
        setError(check.error || 'Kies eerst een beschikbare gebruikersnaam.');
        return;
      }
    }

    if (currentUsernameStatus !== 'available') {
      setError(usernameMessage || 'Kies eerst een beschikbare gebruikersnaam.');
      return;
    }
    if (!fullName.trim()) {
      setError('Vul je volledige naam in.');
      return;
    }
    if (regPassword.length < 8) {
      setError('Wachtwoord moet minimaal 8 tekens lang zijn.');
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      setError('Wachtwoorden komen niet overeen.');
      return;
    }
    if (!acceptedTerms) {
      setError('Ga akkoord met de platformvoorwaarden en het zekerheidsborgprotocol.');
      return;
    }

    setLoading(true);
    try {
      const { userDoc } = await registerTrader({
        username,
        fullName,
        email: regEmail,
        password: regPassword,
        companyName,
        tradingFocus,
        motivation
      });

      setPendingNotice({
        username: userDoc.username,
        email: userDoc.email
      });
      setUsername('');
      setFullName('');
      setRegEmail('');
      setCompanyName('');
      setMotivation('');
      setRegPassword('');
      setRegPasswordConfirm('');
      setAcceptedTerms(false);
    } catch (err: any) {
      console.error('Registration error:', err);
      if (err?.code === 'auth/email-already-in-use') {
        setError('Er bestaat al een account met dit e-mailadres. Probeer in te loggen.');
      } else if (err?.code === 'auth/weak-password') {
        setError('Het gekozen wachtwoord is te zwak. Gebruik minimaal 8 tekens met cijfers/letters.');
      } else if (err?.code === 'auth/invalid-email') {
        setError('Ongeldig e-mailadres.');
      } else {
        setError(err?.message || 'Aanmelding kon niet worden opgeslagen. Probeer het opnieuw.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (pendingNotice) {
    return (
      <div className="space-y-4 font-mono text-xs">
        <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
          <div className="flex items-center gap-2.5 text-amber-400 font-bold text-sm">
            <Clock className="w-5 h-5 shrink-0" />
            <span>Aanmelding ontvangen — Wacht op goedkeuring</span>
          </div>
          <p className="text-slate-300 font-sans leading-relaxed text-xs">
            Je aanvraag als handelaar met gebruikersnaam{' '}
            <strong className="text-white font-mono">@{pendingNotice.username}</strong> ({pendingNotice.email}) is
            opgeslagen in Firestore en staat klaar ter beoordeling door de beheerder.
          </p>
          <div className="p-3 rounded-xl bg-[#080C14] border border-slate-800 text-[11px] text-slate-400 space-y-1">
            <div>1. De beheerder controleert je handelaarsprofiel.</div>
            <div>2. Na goedkeuring kun je direct inloggen met je gebruikersnaam en wachtwoord.</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setPendingNotice(null);
            setIsRegister(false);
            setIdentifier(pendingNotice.username);
          }}
          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold border border-slate-700 transition"
        >
          Naar Inloggen
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mode switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#080C14] rounded-xl border border-slate-800 text-[11px] sm:text-xs font-mono">
        <button
          type="button"
          onClick={() => {
            setIsRegister(false);
            setError(null);
          }}
          className={`py-2 px-2 rounded-lg transition cursor-pointer leading-tight ${
            !isRegister ? 'bg-slate-800 text-emerald-400 font-bold shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
        >
          Inloggen
        </button>
        <button
          type="button"
          onClick={() => {
            setIsRegister(true);
            setError(null);
          }}
          className={`py-2 px-2 rounded-lg transition cursor-pointer leading-tight ${
            isRegister ? 'bg-slate-800 text-emerald-400 font-bold shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
        >
          Aanmelden als Handelaar
        </button>
      </div>

      {/* Google OAuth — strictly for Admin & designated test trader */}
      {!isRegister && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-mono text-xs font-bold transition shadow-lg shadow-white/10 disabled:opacity-70 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>{loading ? 'Bezig met inloggen...' : 'Inloggen met Google'}</span>
          </button>
          <p className="text-[10px] text-slate-500 text-center font-mono">
            Google OAuth is uitsluitend voor Admin &amp; geautoriseerd testaccount.
          </p>

          <div className="relative py-1 flex items-center justify-center">
            <span className="w-full border-t border-slate-800" />
            <span className="bg-[#0F172A] px-2 text-[10px] uppercase font-mono text-slate-500 whitespace-nowrap">
              of handelaar login
            </span>
            <span className="w-full border-t border-slate-800" />
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {!isRegister ? (
        <form onSubmit={handleLoginSubmit} className="space-y-3 font-mono text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Gebruikersnaam of E-mailadres</label>
            <div className="relative">
              <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setError(null);
                }}
                placeholder="bijv. alex_trader of naam@domein.nl"
                className="w-full bg-[#080C14] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Wachtwoord</label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
              <input
                type={showLoginPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => {
                  setLoginPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Voer je wachtwoord in"
                className="w-full bg-[#080C14] border border-slate-700 rounded-xl pl-9 pr-9 py-2 text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowLoginPassword((v) => !v)}
                className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-300"
                tabIndex={-1}
              >
                {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold py-2.5 rounded-xl transition shadow-lg shadow-emerald-500/20 text-xs mt-1 cursor-pointer flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? 'Verifiëren...' : 'Inloggen op Handelaar Terminal'}</span>
          </button>
        </form>
      ) : (
        <form onSubmit={handleRegisterSubmit} className="space-y-3 font-mono text-xs">
          {/* Username with live availability check */}
          <div>
            <label className="block text-slate-400 mb-1">
              Gebruikersnaam <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <AtSign className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
                  setError(null);
                }}
                placeholder="kies_gebruikersnaam"
                className={`w-full bg-[#080C14] border rounded-xl pl-9 pr-9 py-2 text-white focus:outline-none ${
                  usernameStatus === 'available'
                    ? 'border-emerald-500/70 focus:border-emerald-400'
                    : usernameStatus === 'unavailable' || usernameStatus === 'invalid'
                    ? 'border-rose-500/70 focus:border-rose-400'
                    : 'border-slate-700 focus:border-emerald-500'
                }`}
              />
              <div className="absolute right-2.5 top-2.5">
                {usernameStatus === 'checking' && <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />}
                {usernameStatus === 'available' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                {(usernameStatus === 'unavailable' || usernameStatus === 'invalid') && (
                  <XCircle className="w-4 h-4 text-rose-400" />
                )}
              </div>
            </div>
            {usernameMessage && (
              <p
                className={`text-[10px] mt-1 ${
                  usernameStatus === 'available'
                    ? 'text-emerald-400'
                    : usernameStatus === 'checking'
                    ? 'text-cyan-400'
                    : 'text-rose-400'
                }`}
              >
                {usernameMessage}
              </p>
            )}
          </div>

          <div className={compact ? 'space-y-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-3'}>
            <div>
              <label className="block text-slate-400 mb-1">
                Volledige naam <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Voor- en achternaam"
                  className="w-full bg-[#080C14] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">
                E-mailadres <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="naam@domein.nl"
                  className="w-full bg-[#080C14] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className={compact ? 'space-y-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-3'}>
            <div>
              <label className="block text-slate-400 mb-1">Bedrijfsnaam (optioneel)</label>
              <div className="relative">
                <Building2 className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Handelsnaam / B.V."
                  className="w-full bg-[#080C14] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Handelsfocus</label>
              <div className="relative">
                <Briefcase className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                <select
                  value={tradingFocus}
                  onChange={(e) => setTradingFocus(e.target.value)}
                  className="w-full bg-[#080C14] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="Cloud & Dev">Cloud &amp; Dev</option>
                  <option value="Social & Creators">Social &amp; Creators</option>
                  <option value="AI & Compute">AI &amp; Compute</option>
                  <option value="Zakelijke Accounts">Zakelijke Accounts</option>
                  <option value="Algemeen">Algemeen</option>
                </select>
              </div>
            </div>
          </div>

          {!compact && (
            <div>
              <label className="block text-slate-400 mb-1">Korte toelichting / ervaring (voor goedkeuring)</label>
              <textarea
                rows={2}
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                placeholder="Waarvoor wil je logs.rent gebruiken als handelaar?"
                className="w-full bg-[#080C14] border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500 resize-none"
              />
            </div>
          )}

          <div className={compact ? 'space-y-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-3'}>
            <div>
              <label className="block text-slate-400 mb-1">
                Wachtwoord <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimaal 8 tekens"
                  className="w-full bg-[#080C14] border border-slate-700 rounded-xl pl-9 pr-9 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-300"
                  tabIndex={-1}
                >
                  {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">
                Bevestig wachtwoord <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={regPasswordConfirm}
                  onChange={(e) => setRegPasswordConfirm(e.target.value)}
                  placeholder="Herhaal wachtwoord"
                  className="w-full bg-[#080C14] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-[11px] text-slate-300 font-sans cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 rounded border-slate-700 bg-[#080C14] text-emerald-500 focus:ring-emerald-500"
            />
            <span>
              Ik ga akkoord met de platformvoorwaarden en begrijp dat mijn handelaarsaccount eerst door de beheerder
              goedgekeurd moet worden.
            </span>
          </label>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold py-2.5 rounded-xl transition shadow-lg shadow-emerald-500/20 text-xs cursor-pointer flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? 'Aanmelding versturen...' : 'Aanmelden als Handelaar'}</span>
          </button>

          <div className="p-2.5 rounded-xl bg-[#080C14] border border-slate-800 text-[10px] text-slate-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Na goedkeuring krijg je direct toegang tot het orderboek, portfolio, handelskassa en API.</span>
          </div>
        </form>
      )}
    </div>
  );
}
