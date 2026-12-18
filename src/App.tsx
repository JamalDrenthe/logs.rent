import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import {
  INITIAL_ACCOUNTS,
  INITIAL_ORDERBOOK_ASKS,
  INITIAL_ORDERBOOK_BIDS,
  INITIAL_TRADES,
  INITIAL_PORTFOLIO,
  INITIAL_DISPUTES,
  INITIAL_WALLET_TRANSACTIONS,
  INITIAL_USER_PROFILE
} from './data/mockData';
import {
  AccountListing,
  OrderBookEntry,
  RecentTrade,
  PortfolioItem,
  DisputeItem,
  WalletTransaction,
  UserRole,
  UserProfile,
  AccountCenterSection
} from './types';
import { Logo } from './components/Logo';
import { WalletModal } from './components/WalletModal';
import { BidTradeModal } from './components/BidTradeModal';
import { HandoffWizardModal } from './components/HandoffWizardModal';
import { ListingModal } from './components/ListingModal';
import { AuthModal } from './components/AuthModal';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import { crmos } from './lib/crmos';
import {
  FirestoreUserDoc,
  getUserDoc,
  isAdminEmail,
  isAllowedGoogleEmail
} from './lib/authService';

import { HomeTab } from './components/tabs/HomeTab';
import { BeursTab } from './components/tabs/BeursTab';
import { CatalogusTab } from './components/tabs/CatalogusTab';
import { PortfolioTab } from './components/tabs/PortfolioTab';

// Lazy-loaded secondary views for code-splitting
const AdminTab = lazy(() => import('./components/tabs/AdminTab').then((m) => ({ default: m.AdminTab })));
const ValuatieTab = lazy(() => import('./components/tabs/ValuatieTab').then((m) => ({ default: m.ValuatieTab })));
const InvestbotiqTab = lazy(() => import('./components/tabs/InvestbotiqTab').then((m) => ({ default: m.InvestbotiqTab })));
const DispuutTab = lazy(() => import('./components/tabs/DispuutTab').then((m) => ({ default: m.DispuutTab })));
const ApiPortalTab = lazy(() => import('./components/tabs/ApiPortalTab').then((m) => ({ default: m.ApiPortalTab })));
const AnonymityGuideTab = lazy(() => import('./components/tabs/AnonymityGuideTab').then((m) => ({ default: m.AnonymityGuideTab })));
const OverOnsTab = lazy(() => import('./components/tabs/OverOnsTab').then((m) => ({ default: m.OverOnsTab })));
const CareerTab = lazy(() => import('./components/tabs/CareerTab').then((m) => ({ default: m.CareerTab })));
const AuthTab = lazy(() => import('./components/tabs/AuthTab').then((m) => ({ default: m.AuthTab })));
const ContactTab = lazy(() => import('./components/tabs/ContactTab').then((m) => ({ default: m.ContactTab })));
const FaqTab = lazy(() => import('./components/tabs/FaqTab').then((m) => ({ default: m.FaqTab })));

import {
  Home,
  TrendingUp,
  Store,
  LayoutDashboard,
  Calculator,
  Bot,
  Wallet,
  CreditCard,
  ShieldCheck,
  ShieldAlert,
  Code,
  Eye,
  EyeOff,
  Plus,
  User,
  UserPlus,
  LogOut,
  CheckCircle2,
  Lock,
  Info,
  HelpCircle,
  Mail,
  Briefcase,
  Moon,
  Sun,
  Languages,
  Menu,
  X
} from 'lucide-react';

function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const item = window.localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'dark';
    return (window.localStorage.getItem('logs-rent-theme') as 'dark' | 'light' | null) ?? 'dark';
  });
  const [language, setLanguage] = useState<'nl' | 'en'>(() => {
    if (typeof window === 'undefined') return 'nl';
    return (window.localStorage.getItem('logs-rent-language') as 'nl' | 'en' | null) ?? 'nl';
  });

  // State management with localStorage persistence
  const [activeTab, setActiveTab] = useState<string>('home');
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const headerMenu = useRef<HTMLDivElement>(null);
  const headerTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!headerMenuOpen) return;
    const dismissOutside = (event: PointerEvent | FocusEvent) => {
      if (event.target instanceof Node && !headerMenu.current?.contains(event.target)) setHeaderMenuOpen(false);
    };
    const dismissWithEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setHeaderMenuOpen(false);
      headerTrigger.current?.focus();
    };
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('keydown', dismissWithEscape);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('keydown', dismissWithEscape);
    };
  }, [headerMenuOpen]);
  const [accounts, setAccounts] = useState<AccountListing[]>(() =>
    loadFromStorage('logs-rent-accounts-v3', INITIAL_ACCOUNTS)
  );
  const [selectedAccount, setSelectedAccount] = useState<AccountListing>(
    () => accounts[0] || INITIAL_ACCOUNTS[0]
  );
  const [orderBookAsks, setOrderBookAsks] = useState<OrderBookEntry[]>(INITIAL_ORDERBOOK_ASKS);
  const [orderBookBids, setOrderBookBids] = useState<OrderBookEntry[]>(INITIAL_ORDERBOOK_BIDS);
  const [recentTrades, setRecentTrades] = useState<RecentTrade[]>(() =>
    loadFromStorage('logs-rent-trades', INITIAL_TRADES)
  );
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>(() =>
    loadFromStorage('logs-rent-portfolio', INITIAL_PORTFOLIO)
  );
  const [disputes, setDisputes] = useState<DisputeItem[]>(() =>
    loadFromStorage('logs-rent-disputes', INITIAL_DISPUTES)
  );
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>(() =>
    loadFromStorage('logs-rent-txs', INITIAL_WALLET_TRANSACTIONS)
  );

  const [userBalance, setUserBalance] = useState<number>(() =>
    loadFromStorage('logs-rent-balance', 14250.0)
  );
  const [unclaimedYield, setUnclaimedYield] = useState<number>(() =>
    loadFromStorage('logs-rent-yield', 285.0)
  );
  const [currentUser, setCurrentUser] = useState<string | null>(() => auth.currentUser?.email ?? null);
  const [currentUserDoc, setCurrentUserDoc] = useState<FirestoreUserDoc | null>(null);
  const [disputePrefillId, setDisputePrefillId] = useState<number | null>(null);
  const [disputeAutoOpen, setDisputeAutoOpen] = useState<boolean>(false);
  const [accountCenterSection, setAccountCenterSection] = useState<AccountCenterSection>('overview');

  const userRole: UserRole =
    !currentUser
      ? 'visitor'
      : isAdminEmail(currentUser)
      ? 'admin'
      : 'trader';

  const isAdmin = userRole === 'admin';
  const isTrader = userRole === 'trader';
  const isVisitor = userRole === 'visitor';

  // Modals state
  const [isWalletOpen, setIsWalletOpen] = useState<boolean>(false);
  const [isBidModalOpen, setIsBidModalOpen] = useState<boolean>(false);
  const [bidModalMode, setBidModalMode] = useState<'buy' | 'rent' | 'bid'>('buy');
  const [bidModalPrice, setBidModalPrice] = useState<number | undefined>(undefined);
  const [isHandoffOpen, setIsHandoffOpen] = useState<boolean>(false);
  const [isListingOpen, setIsListingOpen] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.error('Signout error:', e);
    }
    setCurrentUser(null);
    triggerToast('Je bent succesvol uitgelogd.');
    if (activeTab === 'portfolio' || activeTab === 'admin') {
      setActiveTab('home');
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user?.email) {
        setCurrentUser(null);
        setCurrentUserDoc(null);
        return;
      }

      const emailLower = user.email.toLowerCase();

      if (isAdminEmail(emailLower)) {
        setCurrentUser(emailLower);
        try {
          const docData = await getUserDoc(user.uid);
          setCurrentUserDoc(
            docData || {
              uid: user.uid,
              username: 'admin_jamal',
              displayName: user.displayName || 'Jamal Drenthe (Admin)',
              email: emailLower,
              role: 'admin',
              status: 'approved',
              authProvider: 'google'
            }
          );
        } catch {
          setCurrentUserDoc({
            uid: user.uid,
            username: 'admin_jamal',
            displayName: user.displayName || 'Jamal Drenthe (Admin)',
            email: emailLower,
            role: 'admin',
            status: 'approved',
            authProvider: 'google'
          });
        }
        return;
      }

      try {
        const docData = await getUserDoc(user.uid);
        if (docData && docData.status === 'approved') {
          setCurrentUser(emailLower);
          setCurrentUserDoc(docData);
          setUserProfile((prev) => ({
            ...prev,
            fullName: docData.displayName || prev.fullName,
            email: docData.email || prev.email,
            company: docData.companyName || prev.company
          }));
        } else if (isAllowedGoogleEmail(emailLower)) {
          setCurrentUser(emailLower);
          setCurrentUserDoc({
            uid: user.uid,
            username: 'blxckwaxabi',
            displayName: user.displayName || 'Test Handelaar',
            email: emailLower,
            role: 'trader',
            status: 'approved',
            authProvider: 'google'
          });
        } else {
          // Unapproved or unregistered user must not remain signed in
          await signOut(auth).catch(() => {});
          setCurrentUser(null);
          setCurrentUserDoc(null);
        }
      } catch (err) {
        console.error('Auth state verification error:', err);
        if (isAllowedGoogleEmail(emailLower)) {
          setCurrentUser(emailLower);
        } else {
          setCurrentUser(null);
          setCurrentUserDoc(null);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  const [userProfile, setUserProfile] = useState<UserProfile>(() =>
    loadFromStorage('logs-rent-user-profile', INITIAL_USER_PROFILE)
  );

  useEffect(() => {
    window.localStorage.setItem('logs-rent-accounts-v3', JSON.stringify(accounts));
  }, [accounts]);
  useEffect(() => {
    window.localStorage.setItem('logs-rent-portfolio', JSON.stringify(portfolio));
  }, [portfolio]);
  useEffect(() => {
    window.localStorage.setItem('logs-rent-balance', JSON.stringify(userBalance));
  }, [userBalance]);
  useEffect(() => {
    window.localStorage.setItem('logs-rent-yield', JSON.stringify(unclaimedYield));
  }, [unclaimedYield]);
  useEffect(() => {
    window.localStorage.setItem('logs-rent-txs', JSON.stringify(walletTransactions));
  }, [walletTransactions]);
  useEffect(() => {
    window.localStorage.setItem('logs-rent-disputes', JSON.stringify(disputes));
  }, [disputes]);
  useEffect(() => {
    window.localStorage.setItem('logs-rent-trades', JSON.stringify(recentTrades));
  }, [recentTrades]);
  useEffect(() => {
    window.localStorage.setItem('logs-rent-user-profile', JSON.stringify(userProfile));
  }, [userProfile]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.classList.toggle('light', theme === 'light');
    window.localStorage.setItem('logs-rent-theme', theme);
    window.localStorage.setItem('logs-rent-language', language);
  }, [language, theme]);

  const copy = {
    nl: {
      subtitle: 'Digital Asset Exchange',
      version: 'v2.5 Pro',
      wallet: 'Handelskassa Saldo',
      list: 'Noteren',
      trader: 'Handelaar',
      login: 'Inloggen',
      register: 'Registreren',
      logout: 'Log uit',
      stats: ['24u Handelsvolume', 'Actieve Accounts', 'Zekerheidsborg', 'A-Grade Accounts', 'Succesvolle Overdrachten'],
      footer: 'Realtime Digitale Account & Flex Activa Marktplaats',
      theme: 'Donkere modus',
      heroEyebrow: 'De exchange voor digitale assets',
      heroTitle: 'Handel met overzicht.',
      heroDescription: 'Ontdek, vergelijk en beheer digitale accounts met realtime marktdata, borgbescherming en een portfolio dat met je meebeweegt.',
      liveMarket: 'Markt live',
      activeListings: '3.492 actieve listings',
      browse: 'Bekijk catalogus'
    },
    en: {
      subtitle: 'Digital Asset Exchange',
      version: 'v2.5 Pro',
      wallet: 'Trading Wallet',
      list: 'List asset',
      trader: 'Trader',
      login: 'Sign in',
      register: 'Register',
      logout: 'Log out',
      stats: ['24h Market Volume', 'Active Accounts', 'Security Deposits', 'A-Grade Accounts', 'Verified Handoffs'],
      footer: 'Realtime Digital Account & Flexible Asset Marketplace',
      theme: 'Light mode',
      heroEyebrow: 'The exchange for digital assets',
      heroTitle: 'Trade with clarity.',
      heroDescription: 'Discover, compare and manage digital accounts with realtime market data, deposit protection and a portfolio that moves with you.',
      liveMarket: 'Market live',
      activeListings: '3,492 active listings',
      browse: 'Browse catalog'
    }
  }[language];

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Open trade modal with pre-filled price and mode
  const handleOpenTradeModal = (mode: 'buy' | 'rent' | 'bid', price?: number) => {
    if (userRole === 'visitor') {
      triggerToast('Log in als handelaar om direct orders te plaatsen met zekerheidsborg.');
      setIsAuthOpen(true);
      return;
    }
    setBidModalMode(mode);
    setBidModalPrice(price);
    setIsBidModalOpen(true);
  };

  // Open listing modal guarded for visitors
  const handleOpenListing = () => {
    if (userRole === 'visitor') {
      triggerToast('Log in als handelaar om een account te noteren op de beurs.');
      setIsAuthOpen(true);
      return;
    }
    setIsListingOpen(true);
  };

  // Execute trade handler
  const handleExecuteTrade = (tradeData: {
    accountId: number;
    type: 'KOOP' | 'HUUR' | 'BOD';
    price: number;
    days?: number;
    escrowBorg: number;
  }) => {
    const totalCost =
      tradeData.type === 'HUUR'
        ? tradeData.price * (tradeData.days || 7) + tradeData.escrowBorg
        : tradeData.price;

    // Strict balance check: reject trade if balance is insufficient
    if (userBalance < totalCost) {
      triggerToast(
        `Onvoldoende saldo (€ ${userBalance.toLocaleString('nl-NL')}). Totaal vereist: € ${totalCost.toLocaleString('nl-NL')}. Waardeer uw handelskassa op.`
      );
      setIsWalletOpen(true);
      return;
    }

    setUserBalance((prev) => Math.max(0, prev - totalCost));

    const newTx: WalletTransaction = {
      id: `WTX-${Date.now().toString().slice(-4)}`,
      type: 'Order Transactie',
      amount: totalCost,
      method: `Logs Rent Kluis (${tradeData.type} ID #${tradeData.accountId})`,
      date: 'Zojuist',
      status: 'Voltooid',
      isCredit: false
    };
    setWalletTransactions((prev) => [newTx, ...prev]);

    const newTrade: RecentTrade = {
      id: `T-${Date.now().toString().slice(-4)}`,
      accountId: tradeData.accountId,
      accountTitle: selectedAccount.title,
      type: tradeData.type,
      price: tradeData.price,
      rentDays: tradeData.days,
      time: new Date().toLocaleTimeString(),
      isBot: false
    };
    setRecentTrades((prev) => [newTrade, ...prev]);

    // Add to portfolio if bought or rented
    if (tradeData.type === 'KOOP') {
      const newPortItem: PortfolioItem = {
        id: `P-BUY-${Date.now().toString().slice(-4)}`,
        accountId: selectedAccount.id,
        accountTitle: selectedAccount.title,
        platform: selectedAccount.platform,
        grade: selectedAccount.grade,
        currentValue: tradeData.price,
        dailyRent: selectedAccount.rentPerDay,
        status: 'Eigendom (Gekocht)',
        type: 'KOOP',
        totalEarned: 0,
        escrowLocked: 0,
        renterOrBuyer: 'Mijn Handelskassa (Volledig Eigendom)',
        contractEnds: 'Permanent in Eigendom',
        sessionHealth: 'actief',
        lastSessionCheck: 'Zojuist',
        credentials: {
          username: `${selectedAccount.platform.toLowerCase()}_trader_${selectedAccount.id}`,
          email: `oge_${selectedAccount.id}@privatemail.com`,
          passwordMasked: 'SuperSecurePass2026!#',
          sessionCookies: `lr_auth_token_${Date.now()}_sec_sess`,
          twoFactorSecret: 'JBSWY3DPEHPK3PXP',
          backupCodes: ['RC-9912-AA', 'RC-4412-BB', 'RC-8812-CC']
        },
        proxy: {
          host: 'ams-res1.proxies.logs.rent',
          port: 8443,
          protocol: 'SOCKS5',
          country: 'Nederland',
          countryCode: 'NL',
          ipReputation: 'Schoon (0% fraude risk)',
          latencyMs: 22
        },
        fingerprint: {
          browser: 'Chrome 124.0.6367.91',
          os: 'Windows 11 Pro 64-bit',
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          screenResolution: '1920x1080'
        },
        autoRelist: true
      };
      setPortfolio((prev) => [newPortItem, ...prev]);
      setAccounts((prev) =>
        prev.map((a) => (a.id === selectedAccount.id ? { ...a, status: 'sold' } : a))
      );
      triggerToast(`Account ID #${selectedAccount.id} gekocht en toegevoegd aan je Dashboard onder Eigendom!`);
      setIsHandoffOpen(true);
    } else if (tradeData.type === 'HUUR') {
      const newPortItem: PortfolioItem = {
        id: `P-LEASE-${Date.now().toString().slice(-4)}`,
        accountId: selectedAccount.id,
        accountTitle: selectedAccount.title,
        platform: selectedAccount.platform,
        grade: selectedAccount.grade,
        currentValue: selectedAccount.price,
        dailyRent: tradeData.price,
        status: 'In Huur (Actief)',
        type: 'HUUR',
        totalEarned: 0,
        escrowLocked: tradeData.escrowBorg,
        renterOrBuyer: 'Mijn Handelskassa (Huurder)',
        contractEnds: `Nog ${tradeData.days || 7} dagen`,
        sessionHealth: 'actief',
        lastSessionCheck: 'Zojuist',
        credentials: {
          username: `${selectedAccount.platform.toLowerCase()}_lease_${selectedAccount.id}`,
          email: `lease_${selectedAccount.id}@logs.rent`,
          passwordMasked: 'TijdelijkeHuurderPass2026!#',
          sessionCookies: `lr_lease_cookie_${Date.now()}`,
          twoFactorSecret: 'HXDMVJECJJWSRB3H',
          backupCodes: ['RC-3312-XX', 'RC-7712-YY']
        },
        proxy: {
          host: 'ams-res2.proxies.logs.rent',
          port: 8443,
          protocol: 'SOCKS5',
          country: 'Nederland',
          countryCode: 'NL',
          ipReputation: 'Schoon (0% fraude risk)',
          latencyMs: 25
        },
        fingerprint: {
          browser: 'Chrome 124.0.6367.91',
          os: 'Windows 11 Pro 64-bit',
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          screenResolution: '1920x1080'
        },
        autoRelist: false
      };
      setPortfolio((prev) => [newPortItem, ...prev]);
      setAccounts((prev) =>
        prev.map((a) => (a.id === selectedAccount.id ? { ...a, status: 'rented' } : a))
      );
      triggerToast(`Account ID #${selectedAccount.id} voor ${tradeData.days || 7} dagen gehuurd met zekerheidsborg!`);
      setIsHandoffOpen(true);
    } else {
      triggerToast(`Bod van € ${tradeData.price},00 voor ${selectedAccount.title} in orderboek geplaatst!`);
    }

    // Synchroniseer deal & activiteit naar CRMos
    crmos.createDeal({
      name: `${tradeData.type === 'KOOP' ? 'Aankoop' : tradeData.type === 'HUUR' ? 'Huur' : 'Order Bod'}: ${selectedAccount.title} (#${selectedAccount.id})`,
      value: totalCost,
      stage: tradeData.type === 'BOD' ? 'proposal' : 'won',
      company_name: selectedAccount.company || 'logs.rent Market',
      probability: tradeData.type === 'BOD' ? 60 : 100,
      tags: ['#logs-rent', tradeData.type, selectedAccount.platform, selectedAccount.category]
    }).catch(() => {});

    crmos.logActivity({
      type: 'trade',
      title: `${tradeData.type} transactie: ${selectedAccount.title}`,
      description: `Transactiewaarde: € ${totalCost} (${tradeData.type === 'HUUR' ? `${tradeData.days || 7} dagen huur` : 'Eigendomsoverdracht'}). Zekerheidsborg: € ${tradeData.escrowBorg}.`,
      performed_by: currentUser || 'Anonieme Handelaar'
    }).catch(() => {});
  };

  // Update account item in portfolio
  const handleUpdateAccountItem = (updatedItem: PortfolioItem) => {
    setPortfolio((prev) =>
      prev.map((item) => (item.id === updatedItem.id ? updatedItem : item))
    );
    triggerToast(`Account ID #${updatedItem.accountId} instellingen opgeslagen.`);
  };

  // Claim yield
  const handleClaimYield = () => {
    setUserBalance((prev) => prev + unclaimedYield);
    const newTx: WalletTransaction = {
      id: `WTX-${Date.now().toString().slice(-4)}`,
      type: 'Huur Inkomsten',
      amount: unclaimedYield,
      method: 'Logs Rent Huur Yield Uitkering',
      date: 'Zojuist',
      status: 'Voltooid',
      isCredit: true
    };
    setWalletTransactions((prev) => [newTx, ...prev]);
    setUnclaimedYield(0);
    triggerToast('Passieve huurinkomsten bijgeschreven op uw handelskassa!');
  };

  // Add new listing
  const handleAddListing = (newListing: AccountListing) => {
    setAccounts((prev) => [newListing, ...prev]);
    setSelectedAccount(newListing);
    triggerToast(`Account ID #${newListing.id} genoteerd op de beurs!`);
  };

  // Toggle portfolio item status (Handelaar)
  const handleTogglePortfolioStatus = (id: string) => {
    setPortfolio((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          if (item.status === 'Eigendom (Gekocht)') {
            return {
              ...item,
              status: 'Actief Verhuurd',
              type: 'NOTERING',
              contractEnds: 'Verhuurd op Beurs (Dagopbrengst)'
            };
          }
          const nextStatus =
            item.status === 'Actief Verhuurd' ? 'Gepauzeerd' : 'Actief Verhuurd';
          return { ...item, status: nextStatus };
        }
        return item;
      })
    );
    triggerToast('Account verhuurstatus bijgewerkt in je portfolio.');
  };

  // Moderate listing handler (Admin)
  const handleModerateListing = (
    accountId: number,
    newStatus: 'available' | 'rented' | 'paused' | 'sold'
  ) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === accountId ? { ...a, status: newStatus } : a))
    );
    triggerToast(
      newStatus === 'available'
        ? `Listing ID #${accountId} is heractiveerd door Admin.`
        : `Listing ID #${accountId} status is gewijzigd naar '${newStatus}' door Admin.`
    );
  };

  // Reset all data to factory demo defaults
  const handleResetData = () => {
    if (window.confirm('Weet u zeker dat u alle marktdata, portfolio en transacties wilt resetten naar de standaard beginwaarden?')) {
      window.localStorage.removeItem('logs-rent-accounts-v3');
      window.localStorage.removeItem('logs-rent-portfolio');
      window.localStorage.removeItem('logs-rent-balance');
      window.localStorage.removeItem('logs-rent-yield');
      window.localStorage.removeItem('logs-rent-txs');
      window.localStorage.removeItem('logs-rent-disputes');
      window.localStorage.removeItem('logs-rent-trades');
      window.localStorage.removeItem('logs-rent-user-profile');
      setAccounts(INITIAL_ACCOUNTS);
      setPortfolio(INITIAL_PORTFOLIO);
      setUserBalance(14250.0);
      setUnclaimedYield(285.0);
      setWalletTransactions(INITIAL_WALLET_TRANSACTIONS);
      setDisputes(INITIAL_DISPUTES);
      setRecentTrades(INITIAL_TRADES);
      setUserProfile(INITIAL_USER_PROFILE);
      triggerToast('Demo data gereset naar fabrieksinstellingen.');
    }
  };

  // Resolve dispute
  const handleResolveDispute = (id: string) => {
    const dispute = disputes.find((d) => d.id === id);
    if (!dispute) return;

    setUserBalance((prev) => prev + dispute.amountBorg);
    const newTx: WalletTransaction = {
      id: `WTX-${Date.now().toString().slice(-4)}`,
      type: 'Storting',
      amount: dispute.amountBorg,
      method: `Borg Teruggave (${dispute.id})`,
      date: 'Zojuist',
      status: 'Voltooid',
      isCredit: true
    };
    setWalletTransactions((prev) => [newTx, ...prev]);

    setDisputes((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: 'Borg Teruggestort' } : d))
    );
    triggerToast(`€ ${dispute.amountBorg},00 borgsom teruggestort op uw handelskassa!`);
  };

  // Add dispute
  const handleAddDispute = (newDispute: DisputeItem) => {
    setDisputes((prev) => [newDispute, ...prev]);
  };

  // Handle wallet balance update
  const handleUpdateBalance = (newBalance: number, tx: WalletTransaction) => {
    setUserBalance(newBalance);
    setWalletTransactions((prev) => [tx, ...prev]);
  };

  // Handle user profile and IBAN update
  const handleUpdateUserProfile = (updated: UserProfile) => {
    setUserProfile(updated);
    triggerToast('Accountgegevens en IBAN uitbetalingsrekening succesvol opgeslagen.');
  };

  const navTabs = [
    { key: 'home', label: 'Home', icon: Home },
    { key: 'logs', label: 'Logs', icon: Store },
    { key: 'rent', label: 'Rent', icon: TrendingUp },
    { key: 'about', label: 'About', icon: Info },
    { key: 'career', label: language === 'nl' ? 'Vacatures' : 'Careers', icon: Briefcase },
    { key: 'contact', label: 'Contact', icon: Mail },
    { key: 'portfolio', label: language === 'nl' ? 'Account Centrum' : 'Account Center', icon: LayoutDashboard },
    ...(isAdmin ? [{ key: 'admin', label: 'Admin', icon: ShieldAlert }] : []),
    { key: 'investbotiq', label: language === 'nl' ? 'Automatisering' : 'Automation', icon: Bot },
    { key: 'valuatie', label: language === 'nl' ? 'Valuatie' : 'Valuation', icon: Calculator },
    { key: 'escrow', label: 'Borg & 2FA', icon: ShieldCheck },
    { key: 'dispuut', label: language === 'nl' ? 'Dispuut Centrum' : 'Dispute Center', icon: ShieldAlert },
    { key: 'api', label: 'API Portal', icon: Code },
    { key: 'veiligheid', label: language === 'nl' ? 'ToS Veiligheid' : 'ToS Safety', icon: EyeOff },
    { key: 'faq', label: 'FAQ', icon: HelpCircle }
  ];

  const visibleTabKeys =
    userRole === 'visitor'
      ? ['home', 'logs', 'rent', 'about', 'career', 'contact']
      : userRole === 'trader'
      ? ['home', 'logs', 'rent', 'about', 'career', 'contact']
      : ['home', 'logs', 'rent', 'about', 'career', 'contact', 'admin'];

  return (
    <div className={`${theme === 'light' ? 'theme-light bg-slate-50 text-slate-900' : 'bg-[#080C14] text-slate-200'} min-w-0 overflow-x-hidden min-h-screen flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-300`}>
      {/* Top Ticker Bar with dynamic price action */}
      <div className="bg-slate-950 border-b border-slate-800 py-1.5 text-xs font-mono text-slate-400 select-none flex items-center justify-between px-3 sm:px-6">
        <div className="overflow-hidden whitespace-nowrap min-w-0 flex-1">
          <div className="animate-ticker flex items-center gap-8">
            {accounts.concat(accounts).map((acc, index) => (
              <span
                key={`${acc.id}-${index}`}
                onClick={() => {
                  setSelectedAccount(acc);
                  setActiveTab('rent');
                }}
                className="inline-flex items-center gap-1.5 cursor-pointer hover:text-white transition"
              >
                <span className="text-cyan-400 font-bold">{acc.platform}</span>
                <span className="text-slate-300">ID #{acc.id}</span>
                <span className="text-emerald-400 font-bold">€{acc.price}</span>
                <span
                  className={`text-[10px] font-bold ${
                    acc.isPositiveChange ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {acc.change24h}
                </span>
                <span className="text-slate-600">•</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Main Sticky Header with Monogram Logo & Handelskassa Wallet Module */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-[1600px] mx-auto w-full min-w-0 px-3 sm:px-6 lg:px-8 min-h-16 py-2 flex flex-nowrap items-center justify-between gap-2">
          {/* Brand Monogram L.R */}
          <div
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-3 cursor-pointer group shrink-0"
          >
            <Logo className="w-10 h-10" variant={theme === 'light' ? 'light' : 'dark'} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-base tracking-wider text-white">
                  LOGS.RENT
                </span>
                <span className="hidden sm:inline-block bg-emerald-500/10 text-emerald-400 text-[10px] font-mono px-1.5 py-0.5 rounded border border-emerald-500/30 uppercase">
                  {copy.version}
                </span>
              </div>
              <p className="hidden sm:block text-[10px] text-slate-400 uppercase tracking-widest font-mono truncate">
                {copy.subtitle}
              </p>
            </div>
          </div>

          <div className="relative shrink-0" ref={headerMenu}>
            <button type="button" ref={headerTrigger} aria-expanded={headerMenuOpen} aria-controls="header-navigation"
              aria-label={language === 'nl' ? 'Navigatiemenu' : 'Navigation menu'}
              onClick={() => setHeaderMenuOpen(open => !open)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-700 bg-[#0F172A] text-slate-100 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              {headerMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
            <div id="header-navigation" hidden={!headerMenuOpen}
              className="absolute right-0 top-full mt-2 max-h-[75dvh] w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0F172A] p-3 shadow-xl"
            >
              {/* Navigation Tabs bar */}
              <nav aria-label={language === 'nl' ? 'Hoofdnavigatie' : 'Main navigation'} className="grid gap-1 min-w-0 text-xs font-mono">
                {navTabs.filter((tab) => visibleTabKeys.includes(tab.key)).map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.key;
                  const isAdminTab = tab.key === 'admin';
                  return (
                    <button
                      key={tab.key}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => {
                        setActiveTab(tab.key);
                        setHeaderMenuOpen(false);
                        headerTrigger.current?.focus();
                      }}
                      className={`px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap ${
                        isActive
                          ? tab.key === 'home'
                            ? 'text-white bg-slate-800 border border-slate-700 font-bold shadow-sm'
                            : tab.key === 'logs'
                            ? 'text-cyan-400 bg-slate-800 border border-slate-700 font-bold shadow-sm'
                            : isAdminTab
                            ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 font-bold shadow-sm'
                            : 'text-emerald-400 bg-slate-800 border border-slate-700 font-bold shadow-sm'
                          : isAdminTab
                          ? 'text-emerald-400/80 hover:text-emerald-300 hover:bg-emerald-500/10'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                      {isAdminTab && (
                        <span className="bg-emerald-500/20 text-emerald-400 text-[9px] px-1 py-0.5 rounded font-mono font-bold leading-none">
                          PRO
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
    
              {/* Actions: Handelskassa Wallet Module & Account Noteren */}
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-700 pt-3">
                {/* If Visitor: Show Inloggen and Registreren buttons */}
                {userRole === 'visitor' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => {
                        setAuthModalMode('login');
                        setHeaderMenuOpen(false);
                        setIsAuthOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5 font-mono text-xs cursor-pointer"
                      title={copy.login}
                    >
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>{copy.login}</span>
                    </button>
                    <button
                      onClick={() => {
                        setAuthModalMode('register');
                        setHeaderMenuOpen(false);
                        setIsAuthOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition flex items-center gap-1.5 font-mono text-xs shadow-md shadow-emerald-500/20 cursor-pointer"
                      title={copy.register}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{copy.register}</span>
                    </button>
                  </div>
                ) : (
                  /* If Trader or Admin: Show Handelskassa, Noteren, Account Centrum, and Log uit */
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => { setHeaderMenuOpen(false); setIsWalletOpen(true); }}
                      className="inline-flex items-center gap-2 bg-[#0F172A] hover:bg-slate-800 border border-slate-700/80 px-3 py-1.5 rounded-xl cursor-pointer transition shadow-sm group"
                      title="Klik voor storting of opname uit de Handelskassa"
                    >
                      <div className="text-right font-mono">
                        <span className="text-[9px] text-slate-400 block leading-none">
                          {copy.wallet}
                        </span>
                        <span className="text-xs font-bold text-emerald-400">
                          € {userBalance.toLocaleString('nl-NL')},00
                        </span>
                      </div>
                      <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs group-hover:scale-110 transition-transform">
                        <Plus className="w-3.5 h-3.5" />
                      </div>
                    </button>
    
                    <button
                      onClick={() => { setHeaderMenuOpen(false); handleOpenListing(); }}
                      className="inline-flex bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs px-3 py-1.5 rounded-xl transition items-center gap-1.5 shadow-lg shadow-emerald-500/20 font-mono"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{copy.list}</span>
                    </button>
    
                    <button
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        headerTrigger.current?.focus();
                        setAccountCenterSection('overview');
                        setActiveTab('portfolio');
                      }}
                      className={`text-xs px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 font-mono border ${
                        activeTab === 'portfolio'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold'
                          : userRole === 'admin'
                          ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30 font-bold'
                          : 'bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border-cyan-500/30 font-bold'
                      }`}
                      title="Open Account Centrum"
                    >
                      {userRole === 'admin' ? (
                        <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <User className="w-3.5 h-3.5 text-cyan-400" />
                      )}
                      <span>
                        {userRole === 'admin' ? 'Admin' : 'Account'}
                      </span>
                    </button>
    
                    <button
                      onClick={() => { setHeaderMenuOpen(false); void handleLogout(); }}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition flex items-center gap-1.5 font-mono text-xs font-bold cursor-pointer"
                      title={copy.logout}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{copy.logout}</span>
                    </button>
                  </div>
                )}
                <button
                  onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                  className="bg-[#0F172A] hover:bg-slate-800 text-slate-300 border border-slate-700 p-2 rounded-xl transition"
                  aria-label={copy.theme}
                  title={copy.theme}
                >
                  {theme === 'dark' ? (
                    <Sun className="w-3.5 h-3.5 text-amber-300" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 text-indigo-500" />
                  )}
                </button>
                <button
                  onClick={() => setLanguage(language === 'nl' ? 'en' : 'nl')}
                  className="bg-[#0F172A] hover:bg-slate-800 text-slate-300 border border-slate-700 px-2.5 py-2 rounded-xl transition flex items-center gap-1.5 font-mono text-[10px]"
                  aria-label={`Switch to ${language === 'nl' ? 'English' : 'Nederlands'}`}
                  title={language === 'nl' ? 'English' : 'Nederlands'}
                >
                  <Languages className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{language.toUpperCase()}</span>
                </button>
              </div>

              {/* Active Session Status & Quick Role Info */}
              <div className="mt-3 flex flex-col gap-2 border-t border-slate-700 pt-3 text-[11px] font-mono">
                {userRole !== 'visitor' ? (
                  <div className="p-2.5 rounded-xl bg-[#080C14] border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400 truncate">
                        {currentUserDoc?.username ? `@${currentUserDoc.username}` : currentUser}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          userRole === 'admin'
                            ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                            : 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                        }`}
                      >
                        {userRole === 'admin' ? 'ADMIN' : 'HANDELAAR'}
                      </span>
                    </div>
                    {userRole === 'admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setHeaderMenuOpen(false);
                          headerTrigger.current?.focus();
                          setActiveTab('admin');
                        }}
                        className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Open Admin Dashboard</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="px-2.5 py-2 rounded-xl bg-[#080C14] border border-slate-800 text-[10px] text-slate-400 text-center">
                    Niet ingelogd • Meld je aan als handelaar
                  </div>
                )}

                {userRole !== 'visitor' && userProfile.iban && (
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderMenuOpen(false);
                      headerTrigger.current?.focus();
                      setAccountCenterSection('finance');
                      setActiveTab('portfolio');
                    }}
                    className="w-full cursor-pointer inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono font-bold hover:bg-emerald-500/20 transition text-[11px]"
                    title={`SEPA IBAN Gekoppeld: ${userProfile.iban} (t.n.v. ${userProfile.accountHolder || userProfile.fullName})`}
                  >
                    <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                    <span>IBAN: {userProfile.iban.slice(0, 4)} •••• {userProfile.iban.slice(-4)}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content View Switcher */}
      <main className="flex-grow max-w-7xl w-full min-w-0 mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center min-h-[350px] gap-3 font-mono text-xs text-slate-400">
              <div className="w-8 h-8 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
              <span>Gegevens laden...</span>
            </div>
          }
        >
        {activeTab === 'home' && (
          <HomeTab
            accounts={accounts}
            onNavigate={(tab) => setActiveTab(tab)}
            onSelectAccount={(acc) => {
              setSelectedAccount(acc);
              setActiveTab('rent');
            }}
            onOpenTradeModal={(acc, mode) => {
              setSelectedAccount(acc);
              handleOpenTradeModal(mode, mode === 'buy' ? acc.price : acc.rentPerDay);
            }}
            onOpenListingModal={handleOpenListing}
            onOpenHandoffModal={() => setIsHandoffOpen(true)}
            language={language}
            userRole={userRole}
            currentUser={currentUser}
            onOpenAuthModal={(mode = 'login') => {
              setAuthModalMode(mode);
              setIsAuthOpen(true);
            }}
          />
        )}

        {(activeTab === 'rent' || activeTab === 'beurs') && (
          <BeursTab
            selectedAccount={selectedAccount}
            onSelectAccount={setSelectedAccount}
            accounts={accounts}
            orderBookAsks={orderBookAsks}
            orderBookBids={orderBookBids}
            recentTrades={recentTrades}
            onOpenTradeModal={handleOpenTradeModal}
            onOpenHandoffModal={() => setIsHandoffOpen(true)}
            userRole={userRole}
            onModerateListing={handleModerateListing}
            onNavigateToDisputes={() => setActiveTab('dispuut')}
          />
        )}

        {(activeTab === 'logs' || activeTab === 'catalogus') && (
          <CatalogusTab
            accounts={accounts}
            onSelectAccount={(acc) => {
              setSelectedAccount(acc);
              setActiveTab('rent');
            }}
            onOpenTradeModal={(acc, mode) => {
              setSelectedAccount(acc);
              handleOpenTradeModal(mode, mode === 'buy' ? acc.price : acc.rentPerDay);
            }}
            userRole={userRole}
            onModerateListing={handleModerateListing}
          />
        )}

        {activeTab === 'valuatie' && (
          <ValuatieTab onOpenListingModal={handleOpenListing} />
        )}

        {activeTab === 'investbotiq' && <InvestbotiqTab />}

        {activeTab === 'portfolio' && (
          <PortfolioTab
            portfolio={portfolio}
            unclaimedYield={unclaimedYield}
            onClaimYield={handleClaimYield}
            onOpenListingModal={handleOpenListing}
            onOpenWalletModal={() => setIsWalletOpen(true)}
            onToggleAccountStatus={handleTogglePortfolioStatus}
            userRole={userRole}
            onOpenAuthModal={(mode = 'login') => {
              setAuthModalMode(mode);
              setIsAuthOpen(true);
            }}
            onOpenHandoffModal={() => setIsHandoffOpen(true)}
            onOpenDisputeModal={(accId) => {
              setDisputePrefillId(accId);
              setDisputeAutoOpen(true);
              setActiveTab('dispuut');
            }}
            onSwitchToTraderDemo={() => {
              setCurrentUser('trader_pro@logs.rent');
              triggerToast('Demo Handelaar sessie geactiveerd.');
            }}
            onUpdateAccount={handleUpdateAccountItem}
            userProfile={userProfile}
            onUpdateUserProfile={handleUpdateUserProfile}
            userBalance={userBalance}
            walletTransactions={walletTransactions}
            onUpdateBalance={handleUpdateBalance}
            initialSection={accountCenterSection}
          />
        )}

        {activeTab === 'admin' && isAdmin && (
          <AdminTab
            accounts={accounts}
            disputes={disputes}
            userBalance={userBalance}
            currentAdminEmail={currentUser}
            onResolveDispute={handleResolveDispute}
            onOpenListingModal={handleOpenListing}
            language={language}
          />
        )}

        {activeTab === 'dispuut' && (
          <DispuutTab
            disputes={disputes}
            onResolveDispute={handleResolveDispute}
            onAddDispute={handleAddDispute}
            initialAccountId={disputePrefillId}
            autoOpenModal={disputeAutoOpen}
          />
        )}

        {activeTab === 'api' && <ApiPortalTab />}

        {activeTab === 'veiligheid' && <AnonymityGuideTab />}

        {(activeTab === 'overons' || activeTab === 'about') && (
          <OverOnsTab onNavigate={(tab) => setActiveTab(tab)} />
        )}

        {(activeTab === 'career' || activeTab === 'vacatures') && (
          <CareerTab />
        )}

        {activeTab === 'login' && (
          <AuthTab
            initialMode="login"
            onLoginSuccess={(userEmail, userDoc) => {
              setCurrentUser(userEmail);
              if (userDoc) setCurrentUserDoc(userDoc);
              triggerToast(`Welkom terug, ${userDoc?.username ? `@${userDoc.username}` : userEmail}`);
            }}
            currentUser={currentUser}
            currentUserDoc={currentUserDoc}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'register' && (
          <AuthTab
            initialMode="register"
            onLoginSuccess={(userEmail, userDoc) => {
              setCurrentUser(userEmail);
              if (userDoc) setCurrentUserDoc(userDoc);
              triggerToast('Account succesvol aangemaakt');
            }}
            currentUser={currentUser}
            currentUserDoc={currentUserDoc}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'faq' && <FaqTab />}

        {activeTab === 'contact' && <ContactTab />}
        </Suspense>
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 border-t border-slate-800/80 py-6 sm:py-8 px-4 sm:px-6 lg:px-8 text-xs font-mono text-slate-400 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6">
          <div
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-3 cursor-pointer group text-center md:text-left"
          >
            <Logo className="w-7 h-7 shrink-0" variant={theme === 'light' ? 'light' : 'dark'} />
            <span className="group-hover:text-white transition leading-snug">
              LOGS.RENT • {copy.footer}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-5 gap-y-2.5 text-slate-400">
            <button
              onClick={() => setActiveTab('about')}
              className="hover:text-emerald-400 transition cursor-pointer"
            >
              About
            </button>
            <span className="hidden sm:inline text-slate-700" aria-hidden="true">•</span>
            <button
              onClick={() => setActiveTab('career')}
              className="hover:text-emerald-400 transition cursor-pointer"
            >
              {language === 'nl' ? 'Vacatures' : 'Careers'}
            </button>
            <span className="hidden sm:inline text-slate-700" aria-hidden="true">•</span>
            <button
              onClick={() => setActiveTab('contact')}
              className="hover:text-emerald-400 transition cursor-pointer"
            >
              Contact
            </button>
            <span className="hidden sm:inline text-slate-700" aria-hidden="true">•</span>
            <button
              onClick={() => setIsHandoffOpen(true)}
              className="hover:text-emerald-400 transition cursor-pointer"
            >
              Borg &amp; 2FA
            </button>
            <span className="hidden sm:inline text-slate-700" aria-hidden="true">•</span>
            <button
              onClick={() => setActiveTab('dispuut')}
              className="hover:text-emerald-400 transition cursor-pointer"
            >
              {language === 'nl' ? 'Dispuut Centrum' : 'Dispute Center'}
            </button>
            <span className="hidden sm:inline text-slate-700" aria-hidden="true">•</span>
            <button
              onClick={() => setActiveTab('faq')}
              className="hover:text-emerald-400 transition cursor-pointer"
            >
              FAQ
            </button>
            <span className="hidden sm:inline text-slate-700" aria-hidden="true">•</span>
            {userRole === 'visitor' ? (
              <>
                <button
                  onClick={() => {
                    setAuthModalMode('login');
                    setIsAuthOpen(true);
                  }}
                  className="hover:text-emerald-400 transition cursor-pointer font-bold text-white"
                >
                  Inloggen
                </button>
                <span className="hidden sm:inline text-slate-700" aria-hidden="true">•</span>
                <button
                  onClick={() => {
                    setAuthModalMode('register');
                    setIsAuthOpen(true);
                  }}
                  className="hover:text-emerald-400 transition cursor-pointer font-bold text-emerald-400"
                >
                  Registreren
                </button>
              </>
            ) : (
              <button
                onClick={handleLogout}
                className="hover:text-rose-400 transition cursor-pointer font-bold text-rose-400"
              >
                Log uit
              </button>
            )}
            <span className="hidden sm:inline text-slate-700" aria-hidden="true">•</span>
            <button
              onClick={handleResetData}
              className="text-slate-500 hover:text-amber-400 transition cursor-pointer"
              title="Herstel alle markt- en portfolio beginwaarden"
            >
              Reset Demo
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <WalletModal
        isOpen={isWalletOpen}
        onClose={() => setIsWalletOpen(false)}
        balance={userBalance}
        onUpdateBalance={handleUpdateBalance}
        transactions={walletTransactions}
        userProfile={userProfile}
        onUpdateUserProfile={handleUpdateUserProfile}
      />

      <BidTradeModal
        isOpen={isBidModalOpen}
        onClose={() => setIsBidModalOpen(false)}
        account={selectedAccount}
        initialMode={bidModalMode}
        initialPrice={bidModalPrice}
        userBalance={userBalance}
        onExecuteTrade={handleExecuteTrade}
        onOpenHandoffWizard={() => setIsHandoffOpen(true)}
      />

      <HandoffWizardModal
        isOpen={isHandoffOpen}
        onClose={() => setIsHandoffOpen(false)}
        accountId={selectedAccount.id}
        accountTitle={selectedAccount.title}
        onSuccess={() => triggerToast('Veilige handoff en contractoverdracht succesvol afgerond!')}
      />

      <ListingModal
        isOpen={isListingOpen}
        onClose={() => setIsListingOpen(false)}
        onAddListing={handleAddListing}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onLoginSuccess={(email, userDoc) => {
          setCurrentUser(email);
          if (userDoc) setCurrentUserDoc(userDoc);
          triggerToast(
            `Ingelogd als ${userDoc?.username ? `@${userDoc.username}` : email}${
              isAdminEmail(email) ? ' (Admin)' : ''
            }`
          );
          if (isAdminEmail(email)) {
            setActiveTab('admin');
          } else {
            setActiveTab('portfolio');
          }
        }}
        onLogout={handleLogout}
        currentUser={currentUser}
        currentUserDoc={currentUserDoc}
        initialMode={authModalMode}
      />

      {/* Toast popup */}
      {toastMessage && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 sm:max-w-md z-50 bg-[#0F172A] border border-emerald-500/50 text-white font-mono text-xs px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
