/**
 * CRMos REST API Client — logs.rent integratie
 * Bi-directionele communicatie met CRMos Cloud API (https://crmos.one/api/v1)
 *
 * Dedicated Bedrijfs-API-Key: crm_live_logs_rent_logistics_2026
 * Bedrijfstag: #logs-rent
 */

export interface CrmosContactUpsert {
  first_name: string;
  last_name?: string;
  email: string;
  phone?: string;
  company?: string;
  company_tags?: string[];
  tags?: string[];
  notes?: string;
  status?: 'lead' | 'qualified' | 'customer' | 'active' | 'applicant';
  source?: string;
}

export interface CrmosCandidate {
  first_name: string;
  last_name?: string;
  email: string;
  phone?: string;
  role_applied?: string;
  deal_model?: 'no_cure_no_pay' | 'fixed' | 'commission' | string;
  company?: string;
  skills?: string[];
  experience_years?: number;
  location?: string;
  contract_type?: string;
  hours?: string;
  role_id?: string;
  role_title?: string;
  linkedin_url?: string;
  tags?: string[];
  notes?: string;
  source?: string;
}

export interface CrmosDeal {
  name: string;
  value: number;
  stage: 'lead' | 'qualified' | 'contacted' | 'proposal' | 'negotiation' | 'won' | 'lost';
  company_name: string;
  contact_id?: string;
  contact_email?: string;
  probability?: number;
  tags?: string[];
  notes?: string;
}

export interface CrmosActivity {
  contact_id?: string;
  email?: string;
  type: 'call' | 'email' | 'meeting' | 'note' | 'trade' | 'application';
  title: string;
  description: string;
  performed_by?: string;
}

export interface CrmosWebhookRegistration {
  company: string;
  url: string;
  events: ('candidate.placed' | 'deal.won' | 'contact.upserted' | string)[];
  secret: string;
}

class CrmosClient {
  public readonly baseUrl: string;
  public readonly apiKey: string;
  public readonly companyTag = '#logs-rent';
  public readonly companyName = 'Logs.rent';

  constructor() {
    this.baseUrl = (typeof process !== 'undefined' && process.env?.VITE_CRMOS_API_URL) || 'https://crmos.one/api/v1';
    // Dedicated Logs.rent API key met fallback naar master key
    this.apiKey =
      (typeof process !== 'undefined' && process.env?.VITE_CRMOS_API_KEY) ||
      'crm_live_logs_rent_logistics_2026';
  }

  private getHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'X-CRMOS-API-KEY': this.apiKey,
      'Authorization': `Bearer ${this.apiKey}`
    };
  }

  private async request<T = any>(endpoint: string, options: RequestInit = {}): Promise<{ success: boolean; data?: T; error?: string }> {
    const url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...this.getHeaders(),
          ...(options.headers || {})
        }
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return {
          success: response.ok,
          data: undefined,
          error: response.ok ? undefined : `HTTP ${response.status}: ${response.statusText}`
        };
      }

      const json = await response.json();
      if (!response.ok) {
        return {
          success: false,
          error: json.message || json.error || `HTTP ${response.status}`
        };
      }

      return {
        success: true,
        data: json
      };
    } catch (err: any) {
      console.warn(`[CRMos API] Error connecting to ${url}:`, err.message || err);
      return {
        success: false,
        error: err.message || 'Verbindingsfout met CRMos'
      };
    }
  }

  /**
   * 0. HEALTH CHECK
   * GET /api/v1/health
   */
  async healthCheck(): Promise<{ online: boolean; data?: any }> {
    const res = await this.request('/health', { method: 'GET' });
    return {
      online: res.success,
      data: res.data
    };
  }

  /**
   * 1. DATA OPHALEN & REALTIME ZOEKEN
   */

  // Universeel Zoeken: Doorzoekt contacten, deals, kandidaten en teams tegelijk
  async search(query: string) {
    return this.request(`/search?q=${encodeURIComponent(query)}`, {
      method: 'GET'
    });
  }

  // Contacten filteren (bijv. op e-mail, company_tag of tag)
  async getContacts(params?: { q?: string; email?: string; company_tag?: string; tag?: string }) {
    const query = new URLSearchParams();
    if (params?.q) query.append('q', params.q);
    if (params?.email) query.append('email', params.email);
    if (params?.company_tag) query.append('company_tag', params.company_tag);
    if (params?.tag) query.append('tag', params.tag);
    const qs = query.toString();
    return this.request(`/contacts${qs ? `?${qs}` : ''}`, {
      method: 'GET'
    });
  }

  // Enkel contact op ID
  async getContactById(id: string) {
    return this.request(`/contacts/${encodeURIComponent(id)}`, {
      method: 'GET'
    });
  }

  // VVC Tag lookup
  async lookupVvcTag(tag: string) {
    return this.request(`/vvc/lookup?tag=${encodeURIComponent(tag)}`, {
      method: 'GET'
    });
  }

  // Referral Teams & Kernleiders
  async getTeams() {
    return this.request('/teams', { method: 'GET' });
  }

  // Bedrijven & Pipelines
  async getCompanies() {
    return this.request('/companies', { method: 'GET' });
  }

  async getDeals(company?: string) {
    const qs = company ? `?company=${encodeURIComponent(company)}` : '';
    return this.request(`/deals${qs}`, { method: 'GET' });
  }

  async getCandidates() {
    return this.request('/candidates', { method: 'GET' });
  }

  /**
   * 2. DATA TERUGSCHRIJVEN & VERRIJKEN
   */

  // A. Contact Inschrijven of Slim Verrijken (Upsert)
  async upsertContact(data: CrmosContactUpsert) {
    const tags = Array.from(new Set([this.companyTag, ...(data.tags || [])]));
    return this.request('/contacts/upsert', {
      method: 'POST',
      body: JSON.stringify({
        ...data,
        company: data.company || this.companyName,
        tags,
        source: data.source || 'logs.rent'
      })
    });
  }

  // B. Nieuw Contact Aanmaken
  async createContact(data: CrmosContactUpsert) {
    const tags = Array.from(new Set([this.companyTag, ...(data.tags || [])]));
    return this.request('/contacts', {
      method: 'POST',
      body: JSON.stringify({
        ...data,
        company: data.company || this.companyName,
        tags,
        source: data.source || 'logs.rent'
      })
    });
  }

  // C. Bestaand Contact Bijwerken
  async updateContact(id: string, data: Partial<CrmosContactUpsert>) {
    return this.request(`/contacts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  // D. Deal / Verkoopkans Inschrijven in de Sales Pipeline
  async createDeal(deal: CrmosDeal) {
    return this.request('/deals', {
      method: 'POST',
      body: JSON.stringify({
        ...deal,
        company_name: deal.company_name || 'logs-rent'
      })
    });
  }

  // E. Activiteit / Notitie Loggen
  async logActivity(activity: CrmosActivity) {
    return this.request('/activities', {
      method: 'POST',
      body: JSON.stringify({
        ...activity,
        performed_by: activity.performed_by || 'logs.rent Agent'
      })
    });
  }

  // F. Sollicitant Inschrijven (No Cure No Pay funnel & Contact sync)
  async registerCandidate(candidate: CrmosCandidate) {
    const tags = Array.from(new Set([this.companyTag, '#careers', 'Sollicitant', ...(candidate.tags || [])]));
    return this.request('/candidates', {
      method: 'POST',
      body: JSON.stringify({
        ...candidate,
        company: candidate.company || this.companyName,
        role_applied: candidate.role_applied || candidate.role_title || 'Remote Professional',
        deal_model: candidate.deal_model || 'no_cure_no_pay',
        tags,
        source: candidate.source || 'logs.rent / Career'
      })
    });
  }

  // G. Webhook Registratie
  async registerWebhook(webhook: CrmosWebhookRegistration) {
    return this.request('/webhooks', {
      method: 'POST',
      body: JSON.stringify(webhook)
    });
  }
}

export const crmos = new CrmosClient();
