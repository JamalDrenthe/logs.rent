export type AccountCategory =
  | 'social'
  | 'ads_agency'
  | 'gaming'
  | 'flex'
  | 'developer'
  | 'fintech';

export type AccountGrade = 'A' | 'B' | 'C';

export type UserRole = 'visitor' | 'trader' | 'admin';

export interface AccountListing {
  id: number;
  title: string;
  category: AccountCategory;
  categoryName?: string;
  company: string;
  platform: string;
  grade: AccountGrade;
  price: number;
  rentPerDay: number;
  change24h: string;
  isPositiveChange: boolean;
  history: {
    '1D': number[];
    '1W': number[];
    '1M': number[];
    '1Y': number[];
    'ALL': number[];
  };
  volumeHistory: {
    '1D': number[];
    '1W': number[];
    '1M': number[];
    '1Y': number[];
    'ALL': number[];
  };
  labels: {
    '1D': string[];
    '1W': string[];
    '1M': string[];
    '1Y': string[];
    'ALL': string[];
  };
  followersOrRating: string;
  ageYears: string;
  verificationLevel: string;
  banRiskPercent: number;
  escrowBorg: number;
  icon: string;
  description: string;
  status: 'available' | 'rented' | 'sold' | 'paused';
}

export interface OrderBookEntry {
  price: number;
  amount: number;
  total: number;
  type: 'ask' | 'bid';
}

export interface RecentTrade {
  id: string;
  accountId: number;
  accountTitle: string;
  type: 'KOOP' | 'HUUR' | 'BOD';
  price: number;
  rentDays?: number;
  time: string;
  isBot: boolean;
}

export interface PortfolioItem {
  id: string;
  accountId: number;
  accountTitle: string;
  platform: string;
  grade: AccountGrade;
  currentValue: number;
  dailyRent: number;
  status: 'Actief Verhuurd' | 'Beschikbaar' | 'Gepauzeerd' | 'Eigendom (Gekocht)' | 'In Huur (Actief)';
  type: 'KOOP' | 'HUUR' | 'NOTERING';
  totalEarned: number;
  escrowLocked: number;
  renterOrBuyer: string;
  contractEnds: string;
  credentials?: {
    username?: string;
    email?: string;
    passwordMasked?: string;
    sessionCookies?: string;
    twoFactorSecret?: string;
    backupCodes?: string[];
  };
  sessionHealth?: 'actief' | 'verloopt_binnenkort' | 'verlopen' | 'ingetrokken';
  lastSessionCheck?: string;
  proxy?: {
    host: string;
    port: number;
    protocol: 'SOCKS5' | 'HTTP';
    country: string;
    countryCode: string;
    ipReputation: string;
    latencyMs?: number;
  };
  fingerprint?: {
    browser: string;
    os: string;
    userAgent: string;
    screenResolution: string;
  };
  autoRelist?: boolean;
}

export interface DisputeItem {
  id: string;
  accountId: number;
  accountTitle: string;
  claimant: string;
  reason: string;
  amountBorg: number;
  status: 'In Behandeling' | 'Borg Teruggestort' | 'Opgelost' | 'Afgewezen';
  date: string;
  auditDetail: string;
}

export interface WalletTransaction {
  id: string;
  type: 'Storting' | 'Opname' | 'Huur Inkomsten' | 'Zekerheidsborg' | 'Order Transactie';
  amount: number;
  method: string;
  date: string;
  status: 'Voltooid' | 'In Behandeling';
  isCredit: boolean;
}

export interface UserProfile {
  fullName: string;
  email: string;
  phone: string;
  iban: string;
  bic?: string;
  accountHolder: string;
  bankName?: string;
  companyName?: string;
  kvkNumber?: string;
  vatNumber?: string;
  addressStreet: string;
  addressCity: string;
  addressPostalCode: string;
  country: string;
  isVerified: boolean;
  verificationLevel?: 1 | 2 | 3;
  lastUpdated?: string;
  autoSweepEnabled?: boolean;
  autoSweepThreshold?: number;
}

export type AccountCenterSection =
  | 'overview'
  | 'accounts'
  | 'finance'
  | 'profile'
  | 'security'
  | 'api'
  | 'settings';


