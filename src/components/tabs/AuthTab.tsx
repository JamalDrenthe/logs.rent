import { User, ArrowRight, ShieldCheck } from 'lucide-react';
import { Logo } from '../Logo';
import { FirestoreUserDoc, isAdminEmail } from '../../lib/authService';
import { AuthForm } from '../AuthForm';

interface AuthTabProps {
  initialMode?: 'login' | 'register';
  onLoginSuccess: (userEmail: string, userDoc?: FirestoreUserDoc) => void;
  currentUser: string | null;
  currentUserDoc?: FirestoreUserDoc | null;
  onNavigate: (tab: string) => void;
}

export function AuthTab({
  initialMode = 'login',
  onLoginSuccess,
  currentUser,
  currentUserDoc,
  onNavigate
}: AuthTabProps) {
  const isAdmin = isAdminEmail(currentUser);

  return (
    <div className="max-w-lg mx-auto py-8 font-sans space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 mb-2">
          <Logo className="w-12 h-12" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          {currentUser
            ? 'Je bent momenteel ingelogd'
            : initialMode === 'register'
            ? 'Aanmelden als Handelaar'
            : 'Inloggen op logs.rent'}
        </h1>
        <p className="text-xs text-slate-400 font-mono">
          {currentUser
            ? 'Beheer je actieve accounts, transacties en sessies'
            : 'De betrouwbare account- en logmarktplaats met borgbescherming'}
        </p>
      </div>

      <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl relative font-sans">
        {currentUser ? (
          <div className="space-y-4 font-mono text-xs">
            <div className="p-4 rounded-xl bg-[#080C14] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">Actieve Sessie</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    isAdmin
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                      : 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                  }`}
                >
                  {isAdmin ? 'ADMINISTRATOR' : 'ACTIEF LID / HANDELAAR'}
                </span>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-cyan-400 shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-white font-bold truncate text-xs">
                    {currentUserDoc?.displayName || currentUser}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {currentUserDoc?.username ? `@${currentUserDoc.username} • ` : ''}
                    {currentUser}
                  </div>
                  <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>{isAdmin ? 'Volledige Beheerrechten (info@jamaldrenthe.com)' : 'Goedgekeurde Handelaar'}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={() => onNavigate(isAdmin ? 'admin' : 'portfolio')}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 rounded-xl transition flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer"
              >
                <span>{isAdmin ? 'Naar Admin Dashboard' : 'Naar Mijn Handelaar Dashboard'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => onNavigate('home')}
                className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-xl transition border border-slate-700 cursor-pointer"
              >
                Terug naar Home
              </button>
            </div>
          </div>
        ) : (
          <AuthForm
            initialMode={initialMode}
            onAuthSuccess={(userDoc) => {
              onLoginSuccess(userDoc.email, userDoc);
              onNavigate(userDoc.role === 'admin' ? 'admin' : 'portfolio');
            }}
          />
        )}
      </div>
    </div>
  );
}
