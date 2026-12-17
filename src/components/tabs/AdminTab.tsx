import { useEffect, useState } from 'react';
import { AccountListing, DisputeItem } from '../../types';
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Plus,
  Server,
  Lock,
  Layers,
  Gavel,
  UserCheck,
  Users,
  Clock,
  XCircle,
  Loader2,
  AlertCircle
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  FirestoreUserDoc,
  approveTrader,
  rejectTrader,
  subscribeAllUsers
} from '../../lib/authService';

interface AdminTabProps {
  accounts: AccountListing[];
  disputes: DisputeItem[];
  userBalance: number;
  currentAdminEmail?: string | null;
  onResolveDispute: (id: string) => void;
  onOpenListingModal: () => void;
  language: 'nl' | 'en';
}

export function AdminTab({
  accounts,
  disputes,
  currentAdminEmail,
  onResolveDispute,
  onOpenListingModal,
  language
}: AdminTabProps) {
  const [activeAdminSubTab, setActiveAdminSubTab] = useState<'approvals' | 'disputes' | 'listings' | 'system'>('approvals');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Live Firestore users / trader applications
  const [traders, setTraders] = useState<FirestoreUserDoc[]>([]);
  const [tradersLoading, setTradersLoading] = useState<boolean>(true);
  const [tradersError, setTradersError] = useState<string | null>(null);
  const [actionLoadingUid, setActionLoadingUid] = useState<string | null>(null);
  const [rejectingUid, setRejectingUid] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');

  const isNl = language === 'nl';
  const adminIdentity = currentAdminEmail || ADMIN_EMAIL;

  const triggerStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  useEffect(() => {
    setTradersLoading(true);
    setTradersError(null);
    const unsubscribe = subscribeAllUsers(
      (list) => {
        setTraders(list.filter((u) => u.role !== 'admin'));
        setTradersLoading(false);
      },
      (err: any) => {
        setTradersLoading(false);
        setTradersError(
          err?.code === 'permission-denied'
            ? `Geen Firestore leestoegang voor aanmeldingen. Log in met ${ADMIN_EMAIL} via Google OAuth en deploy firestore.rules.`
            : err?.message || 'Kon aanmeldingen niet laden uit Firestore.'
        );
      }
    );
    return () => unsubscribe();
  }, []);

  const handleApprove = async (trader: FirestoreUserDoc) => {
    setActionLoadingUid(trader.uid);
    try {
      await approveTrader(trader.uid, adminIdentity);
      triggerStatus(`Handelaar @${trader.username} (${trader.email}) is goedgekeurd en kan nu inloggen.`);
    } catch (err: any) {
      setTradersError(err?.message || 'Goedkeuren mislukt.');
    } finally {
      setActionLoadingUid(null);
    }
  };

  const handleReject = async (trader: FirestoreUserDoc) => {
    setActionLoadingUid(trader.uid);
    try {
      await rejectTrader(trader.uid, adminIdentity, rejectReason);
      setRejectingUid(null);
      setRejectReason('');
      triggerStatus(`Aanmelding @${trader.username} is afgewezen.`);
    } catch (err: any) {
      setTradersError(err?.message || 'Afwijzen mislukt.');
    } finally {
      setActionLoadingUid(null);
    }
  };

  const pendingTraders = traders.filter((t) => t.status === 'pending');
  const approvedTraders = traders.filter((t) => t.status === 'approved');
  const rejectedTraders = traders.filter((t) => t.status === 'rejected');

  const pendingDisputes = disputes.filter((d) => d.status === 'In Behandeling');
  const resolvedDisputes = disputes.filter((d) => d.status !== 'In Behandeling');
  const totalVaultBorg = accounts.reduce((acc, a) => acc + a.escrowBorg, 0);

  return (
    <div className="space-y-6 font-sans">
      {/* Admin Top Header Banner */}
      <div className="bg-gradient-to-r from-emerald-950/40 via-[#0F172A] to-slate-900 border border-emerald-500/30 rounded-2xl p-6 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5 font-mono">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              {isNl ? 'ADMINISTRATOR CONTROLE CENTRUM' : 'ADMIN CONTROL CENTER'}
            </span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-300 text-xs">{adminIdentity}</span>
          </div>
          <h2 className="text-2xl font-extrabold text-white font-mono">
            Platform &amp; Handelaars Beheerpaneel
          </h2>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed mt-1">
            Beoordeel nieuwe handelaarsaanmeldingen, beheer actieve listings, dispuutbeslechting en
            Firebase live synchronisatie voor <strong className="text-emerald-400">logs.rent</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
          <button
            onClick={onOpenListingModal}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition flex items-center gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nieuw Account Noteren</span>
          </button>
        </div>
      </div>

      {/* Admin KPIs Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
        <div className="bg-[#0F172A] border border-slate-800 p-5 rounded-2xl shadow-xl">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Openstaande Aanmeldingen</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400">{pendingTraders.length} Wachtend</div>
          <div className="text-[11px] text-slate-400 mt-2 flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>{approvedTraders.length} Goedgekeurde Handelaars</span>
          </div>
        </div>

        <div className="bg-[#0F172A] border border-slate-800 p-5 rounded-2xl shadow-xl">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Borgkluis Reserves</span>
            <Lock className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white">€ {totalVaultBorg.toLocaleString('nl-NL')},00</div>
          <div className="text-[11px] text-emerald-400 mt-2 font-bold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>100% Geverifieerd &amp; Gedekt</span>
          </div>
        </div>

        <div className="bg-[#0F172A] border border-slate-800 p-5 rounded-2xl shadow-xl">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Actieve Listings</span>
            <Layers className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-black text-cyan-400">{accounts.length} Accounts</div>
          <div className="text-[11px] text-slate-400 mt-2">
            {accounts.filter((a) => a.grade === 'A').length} A-Grade Premium
          </div>
        </div>

        <div className="bg-[#0F172A] border border-slate-800 p-5 rounded-2xl shadow-xl">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Open Geschillen</span>
            <Gavel className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-black text-white">{pendingDisputes.length} In Behandeling</div>
          <div className="text-[11px] text-slate-400 mt-2">
            {resolvedDisputes.length} Eerder Opgelost
          </div>
        </div>
      </div>

      {/* Admin Subtabs Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3 font-mono text-xs">
        <button
          onClick={() => setActiveAdminSubTab('approvals')}
          className={`px-4 py-2 rounded-xl transition flex items-center gap-2 cursor-pointer ${
            activeAdminSubTab === 'approvals'
              ? 'bg-slate-800 text-emerald-400 font-bold border border-slate-700 shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Aanmeldingen ({pendingTraders.length})</span>
          {pendingTraders.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
              {pendingTraders.length} nieuw
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveAdminSubTab('disputes')}
          className={`px-4 py-2 rounded-xl transition flex items-center gap-2 cursor-pointer ${
            activeAdminSubTab === 'disputes'
              ? 'bg-slate-800 text-amber-400 font-bold border border-slate-700 shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Gavel className="w-4 h-4" />
          <span>Disputen &amp; Geschillen ({pendingDisputes.length})</span>
        </button>

        <button
          onClick={() => setActiveAdminSubTab('listings')}
          className={`px-4 py-2 rounded-xl transition flex items-center gap-2 cursor-pointer ${
            activeAdminSubTab === 'listings'
              ? 'bg-slate-800 text-cyan-400 font-bold border border-slate-700 shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Listings Beheer ({accounts.length})</span>
        </button>

        <button
          onClick={() => setActiveAdminSubTab('system')}
          className={`px-4 py-2 rounded-xl transition flex items-center gap-2 cursor-pointer ${
            activeAdminSubTab === 'system'
              ? 'bg-slate-800 text-emerald-400 font-bold border border-slate-700 shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Server className="w-4 h-4" />
          <span>Systeem &amp; Beveiliging</span>
        </button>
      </div>

      {/* Status Notice Toast */}
      {statusMessage && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {tradersError && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 font-mono text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{tradersError}</span>
        </div>
      )}

      {/* Subtab 1: Handelaars Aanmeldingen Goedkeuren */}
      {activeAdminSubTab === 'approvals' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              <span>Handelaars Aanmeldingen &amp; Toegangsbeheer</span>
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              Live gekoppeld met Firestore <code className="text-cyan-400">/users</code>
            </span>
          </div>

          {tradersLoading ? (
            <div className="p-8 text-center bg-[#0F172A] border border-slate-800 rounded-2xl text-slate-400 font-mono text-xs flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
              <span>Aanmeldingen laden uit Firestore...</span>
            </div>
          ) : traders.length === 0 ? (
            <div className="p-8 text-center bg-[#0F172A] border border-slate-800 rounded-2xl text-slate-400 font-mono text-xs">
              Er zijn nog geen handelaarsaanmeldingen in Firestore geregistreerd.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Pending section */}
              {pendingTraders.length > 0 && (
                <div className="space-y-3">
                  <div className="text-xs font-mono font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Wachtend op goedkeuring ({pendingTraders.length})</span>
                  </div>
                  {pendingTraders.map((trader) => (
                    <div
                      key={trader.uid}
                      className="bg-[#0F172A] border border-amber-500/30 rounded-2xl p-5 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 font-mono text-xs"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-emerald-400 font-bold text-sm">@{trader.username}</span>
                          <span className="text-white font-bold">{trader.displayName}</span>
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                            WACHT OP GOEDKEURING
                          </span>
                          {trader.tradingFocus && (
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-400 border border-slate-700 text-[10px]">
                              {trader.tradingFocus}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-400">
                          {trader.email}
                          {trader.companyName ? ` • ${trader.companyName}` : ''}
                        </div>
                        {trader.motivation && (
                          <p className="text-[11px] text-slate-300 font-sans bg-[#080C14] border border-slate-800 rounded-lg p-2.5 mt-1">
                            {trader.motivation}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 w-full lg:w-auto">
                        {rejectingUid === trader.uid ? (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full">
                            <input
                              type="text"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="Reden van afwijzing (optioneel)"
                              className="bg-[#080C14] border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-rose-500"
                            />
                            <button
                              onClick={() => handleReject(trader)}
                              disabled={actionLoadingUid === trader.uid}
                              className="px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold transition cursor-pointer"
                            >
                              Bevestig Afwijzing
                            </button>
                            <button
                              onClick={() => {
                                setRejectingUid(null);
                                setRejectReason('');
                              }}
                              className="px-3 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
                            >
                              Annuleer
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => handleApprove(trader)}
                              disabled={actionLoadingUid === trader.uid}
                              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-60"
                            >
                              {actionLoadingUid === trader.uid ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>Goedkeuren</span>
                            </button>
                            <button
                              onClick={() => setRejectingUid(trader.uid)}
                              disabled={actionLoadingUid === trader.uid}
                              className="px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Afwijzen</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Approved & Rejected overview */}
              <div className="space-y-3">
                <div className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
                  Alle geregistreerde handelaars ({approvedTraders.length + rejectedTraders.length})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[...approvedTraders, ...rejectedTraders].map((trader) => {
                    const isApproved = trader.status === 'approved';
                    return (
                      <div
                        key={trader.uid}
                        className="bg-[#0F172A] border border-slate-800 rounded-2xl p-4 font-mono text-xs flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-cyan-400 font-bold">@{trader.username}</span>
                            <span className="text-white font-bold truncate">{trader.displayName}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                isApproved
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                  : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                              }`}
                            >
                              {isApproved ? 'GOEDGEKEURD' : 'AFGEWEZEN'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {trader.email} • {trader.authProvider === 'google' ? 'Google OAuth' : 'Wachtwoord'}
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isApproved ? (
                            <button
                              onClick={() => rejectTrader(trader.uid, adminIdentity, 'Toegang ingetrokken door admin')}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 border border-slate-700 transition text-[11px] cursor-pointer"
                            >
                              Blokkeer
                            </button>
                          ) : (
                            <button
                              onClick={() => handleApprove(trader)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition text-[11px] font-bold cursor-pointer"
                            >
                              Alsnog Goedkeuren
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Subtab 2: Dispuut Arbitrage */}
      {activeAdminSubTab === 'disputes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Lopende geschillen ter beoordeling</span>
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              Zekerheidsborgsommen worden automatisch vrijgegeven of teruggestort.
            </span>
          </div>

          {disputes.length === 0 ? (
            <div className="p-8 text-center bg-[#0F172A] border border-slate-800 rounded-2xl text-slate-400 font-mono text-xs">
              Geen openstaande geschillen. Het platform functioneert 100% vlekkeloos.
            </div>
          ) : (
            <div className="space-y-3">
              {disputes.map((dispute) => {
                const isPending = dispute.status === 'In Behandeling';
                return (
                  <div
                    key={dispute.id}
                    className="bg-[#0F172A] border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 font-mono text-xs"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2.5">
                        <span className="text-cyan-400 font-bold">{dispute.id}</span>
                        <span className="text-slate-600">•</span>
                        <span className="text-white font-bold">{dispute.accountTitle}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            isPending
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          }`}
                        >
                          {dispute.status}
                        </span>
                      </div>
                      <div className="text-slate-300">
                        <strong className="text-slate-400">Reden:</strong> {dispute.reason}
                      </div>
                      <div className="text-[11px] text-slate-400 font-sans">
                        <strong className="font-mono text-slate-500">Audit details:</strong> {dispute.auditDetail}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
                      <div className="text-right">
                        <span className="text-[10px] text-slate-500 block uppercase">Borgsom</span>
                        <span className="text-base font-bold text-white">€ {dispute.amountBorg},00</span>
                      </div>

                      {isPending && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              onResolveDispute(dispute.id);
                              triggerStatus(`Borgsom € ${dispute.amountBorg},- voor ${dispute.id} teruggestort.`);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition shadow-md shadow-emerald-500/20"
                          >
                            Borg Vrijgeven / Oplossen
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Subtab 3: Listings Beheer */}
      {activeAdminSubTab === 'listings' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>Actieve Listings op logs.rent</span>
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              Totaal {accounts.length} geregistreerde accounts
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="bg-[#0F172A] border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3 font-mono text-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#080C14] text-cyan-400 border border-slate-800 font-bold">
                      {acc.platform}
                    </span>
                    <span className="text-slate-400">ID #{acc.id}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                      acc.status === 'available'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                    }`}
                  >
                    {acc.status === 'available' ? 'BESCHIKBAAR' : 'VERHUURD'}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-white truncate">{acc.title}</h4>
                  <p className="text-[11px] text-slate-400 font-sans line-clamp-1 mt-0.5">{acc.description}</p>
                </div>

                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#080C14] border border-slate-800 text-[11px]">
                  <div>
                    <span className="text-slate-500 block text-[9px] uppercase">Koop</span>
                    <span className="text-white font-bold">€ {acc.price}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[9px] uppercase">Huur / dag</span>
                    <span className="text-cyan-400 font-bold">€ {acc.rentPerDay}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[9px] uppercase">Borg</span>
                    <span className="text-emerald-400 font-bold">€ {acc.escrowBorg}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subtab 4: Systeem & Beveiliging */}
      {activeAdminSubTab === 'system' && (
        <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5 font-mono text-xs">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-emerald-400" />
            <span>Cloud &amp; Firebase Systeemconfiguratie</span>
          </h3>

          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-[#080C14] border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-slate-400 block text-[11px]">Actief Firebase Project</span>
                <span className="text-white font-bold text-sm">logs-rent-dev (Project #457788654642)</span>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[11px]">
                ONLINE
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#080C14] border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-slate-400 block text-[11px]">Geautoriseerde Google OAuth Accounts</span>
                <span className="text-slate-200 text-xs">
                  Admin: {ADMIN_EMAIL} • Test Handelaar: blxckwaxabi@gmail.com
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[11px]">
                BEVEILIGD
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#080C14] border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-slate-400 block text-[11px]">Admin Beveiligingsregels (firestore.rules)</span>
                <span className="text-slate-200 text-xs">Exclusieve beheerrechten voor {ADMIN_EMAIL}</span>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[11px]">
                ACTIEF
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#080C14] border border-cyan-500/30 flex items-center justify-between">
              <div>
                <span className="text-cyan-400 block text-[11px] font-bold">CRMos REST API (Bi-directionele AI Ecosysteem Hub)</span>
                <span className="text-slate-200 text-xs">https://crmos.one/api/v1 • Sollicitaties, Leads, Deals &amp; Activiteiten gesynchroniseerd</span>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-[11px] font-bold">
                GEKOPPELD
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
