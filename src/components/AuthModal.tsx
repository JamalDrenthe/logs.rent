import { User, X, LogOut, ShieldCheck } from 'lucide-react';
import { Logo } from './Logo';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { FirestoreUserDoc, isAdminEmail } from '../lib/authService';
import { AuthForm } from './AuthForm';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (userEmail: string, userDoc?: FirestoreUserDoc) => void;
  onLogout?: () => void;
  currentUser: string | null;
  currentUserDoc?: FirestoreUserDoc | null;
  initialMode?: 'login' | 'register';
}

export function AuthModal({
  isOpen,
  onClose,
  onLoginSuccess,
  onLogout,
  currentUser,
  currentUserDoc,
  initialMode = 'login'
}: AuthModalProps) {
  if (!isOpen) return null;

  const isAdmin = isAdminEmail(currentUser);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Sign out error:', err);
    }
    if (onLogout) {
      onLogout();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#0F172A] border border-slate-700/80 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl p-4 sm:p-6 shadow-2xl relative font-sans my-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition p-1.5 rounded-lg hover:bg-slate-800"
          aria-label="Sluiten"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <Logo className="w-10 h-10" />
          <div>
            <h3 className="text-base font-bold text-white">
              {currentUser ? 'Mijn Account & Sessie' : initialMode === 'register' ? 'Aanmelden als Handelaar' : 'Inloggen op logs.rent'}
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              Digital Account &amp; Flex Activa Beurs
            </p>
          </div>
        </div>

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
                  {isAdmin ? 'ADMINISTRATOR' : 'GOEDGEKEURDE HANDELAAR'}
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
                    <span>{isAdmin ? 'Volledige Beheerrechten (info@jamaldrenthe.com)' : 'Geverifieerde Handelaar'}</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-mono text-xs border border-rose-500/30 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Uitloggen</span>
            </button>
          </div>
        ) : (
          <AuthForm
            initialMode={initialMode}
            compact
            onAuthSuccess={(userDoc) => {
              onLoginSuccess(userDoc.email, userDoc);
              onClose();
            }}
          />
        )}
      </div>
    </div>
  );
}
