import { API_URL } from "@/lib/config";

const API_BASE_URL = API_URL;

class ApiService {
  private baseURL: string;

  constructor() {
    this.baseURL = API_BASE_URL;
  }

  // ── Auth helpers ──────────────────────────────────────────────────────────
  getAuthHeader(): Record<string, string> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access') : null;
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  // ── Refresh token ─────────────────────────────────────────────────────────
  async refreshToken(): Promise<string> {
    const refreshToken = typeof window !== 'undefined' ? localStorage.getItem('refresh') : null;
    if (!refreshToken) throw new Error('No refresh token available');

    const response = await fetch(`${this.baseURL}/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: refreshToken }),
    });

    if (!response.ok) throw new Error('Token refresh failed');

    const data = await response.json();
    if (typeof window !== 'undefined') localStorage.setItem('access', data.access);
    return data.access;
  }

  // ── Request générique avec retry 401 ─────────────────────────────────────
  async request(
    endpoint: string,
    options: RequestInit = {},
    isFormData = false
  ): Promise<Response> {
    const url = `${this.baseURL}${endpoint}`;

    const buildConfig = (): RequestInit => ({
      ...options,
      headers: {
        ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
        'X-Client-App': 'dashboard', // contrôle d'accès par application et journal des connexions
        ...this.getAuthHeader(),
        ...(options.headers || {}),
      },
    });

    try {
      let response = await fetch(url, buildConfig());

      if (response.status === 401) {
        try {
          await this.refreshToken();
          response = await fetch(url, buildConfig());
        } catch {
          if (typeof window !== 'undefined') {
            localStorage.removeItem('access');
            localStorage.removeItem('refresh');
            localStorage.removeItem('user_data');
            window.location.href = '/login';
          }
          throw new Error('Session expired');
        }
      }

      return response;
    } catch (error) {
      console.error('API Request failed:', error);
      throw error;
    }
  }

  // ── HTTP methods ──────────────────────────────────────────────────────────
  async get(endpoint: string, params: Record<string, any> = {}): Promise<Response> {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const queryString = new URLSearchParams(cleaned).toString();
    const url = queryString ? `${endpoint}?${queryString}` : endpoint;
    return this.request(url, { method: 'GET' });
  }

  async post(endpoint: string, data: any = {}, isFormData = false): Promise<Response> {
    return this.request(
      endpoint,
      { method: 'POST', body: isFormData ? data : JSON.stringify(data) },
      isFormData
    );
  }

  async put(endpoint: string, data: any = {}, isFormData = false): Promise<Response> {
    return this.request(
      endpoint,
      { method: 'PUT', body: isFormData ? data : JSON.stringify(data) },
      isFormData
    );
  }

  async patch(endpoint: string, data: any = {}, isFormData = false): Promise<Response> {
    return this.request(
      endpoint,
      { method: 'PATCH', body: isFormData ? data : JSON.stringify(data) },
      isFormData
    );
  }

  async delete(endpoint: string): Promise<Response> {
    return this.request(endpoint, { method: 'DELETE' });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // AUTHENTIFICATION
  // ══════════════════════════════════════════════════════════════════════════
  async login(username: string, password: string): Promise<Response> {
    return this.post('/token/', { username, password });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // STATISTIQUES & RAPPORTS
  // ══════════════════════════════════════════════════════════════════════════
  async getDashboardSummary(filters?: any): Promise<Response> {
    return this.get('/statistics/dashboard_summary/', filters);
  }

  async getPOSStatistics(filters?: any): Promise<Response> {
    return this.get('/statistics/points_of_sale_stats/', filters);
  }

  async getMobileVendorStatistics(period = '30', filters?: any): Promise<Response> {
    return this.get('/statistics/mobile_vendors_stats/', { period, ...filters });
  }

  async getProductStatistics(period = '30', filters?: any): Promise<Response> {
    return this.get('/statistics/products_stats/', { period, ...filters });
  }

  async getSalesChart(filters?: any): Promise<Response> {
    return this.get('/statistics/sales_chart/', filters);
  }

  async getPerformanceChart(chartType = 'vendors', filters?: any): Promise<Response> {
    return this.get('/statistics/performance_chart/', { chart_type: chartType, ...filters });
  }

  async exportData(exportData: {
    format: 'csv' | 'excel' | 'pdf';
    report_type: string;
    filters?: any;
    columns?: string[];
  }): Promise<Response> {
    return this.post('/statistics/export_data/', exportData);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // FOURNISSEURS
  // ══════════════════════════════════════════════════════════════════════════
  async getSuppliers(): Promise<Response> { return this.get('/suppliers/'); }

  // ══════════════════════════════════════════════════════════════════════════
  // POINTS DE VENTE — CRUD CLASSIQUE
  // ══════════════════════════════════════════════════════════════════════════
  async getPointsVente(): Promise<Response> {
    return this.get('/points-vente/');
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POINTS DE VENTE — DASHBOARD ANALYTIQUE
  // ══════════════════════════════════════════════════════════════════════════
  async getPointsVenteAnalytics(params: Record<string, any> = {}): Promise<Response> {
    return this.get('/points-of-vente/', params);
  }

  async getPointVenteDetail(id: number): Promise<Response> {
    return this.get(`/points-of-vente/${id}/`);
  }

  async createPointVenteFormData(data: FormData): Promise<Response> {
    return this.post('/points-of-vente/', data, true);
  }

  async patchPointVente(id: number, data: FormData): Promise<Response> {
    return this.patch(`/points-of-vente/${id}/`, data, true);
  }

  async deletePointVenteById(id: number): Promise<Response> {
    return this.delete(`/points-of-vente/${id}/`);
  }

  async getFilterOptions(): Promise<Response> {
    return this.get('/points-of-vente/filter-options/');
  }

  async getAgentsPerformance(): Promise<Response> {
    return this.get('/points-of-vente/agents-performance/');
  }

  async addPhotosToPointVente(posId: number, formData: FormData): Promise<Response> {
    return this.post(`/points-of-vente/${posId}/photos/`, formData, true);
  }

  async deletePhotoFromPointVente(posId: number, photoId: number): Promise<Response> {
    return this.delete(`/points-of-vente/${posId}/photos/${photoId}/`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LOCALISATION (Districts, Villes, Quartiers)
  // ══════════════════════════════════════════════════════════════════════════
  async getDistricts(): Promise<Response> { return this.get('/districts/'); }

  // /districts/{id}/villes/  ← action @detail
  async getVilles(districtId: number): Promise<Response> {
    return this.get(`/districts/${districtId}/villes/`);
  }

  // /villes/{id}/quartiers/  ← action @detail
  async getQuartiers(villeId: number): Promise<Response> {
    return this.get(`/villes/${villeId}/quartiers/`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // UTILISATEURS
  // ⚠️ FIX PRINCIPAL : updateUser utilise désormais PATCH (partial update)
  //    et non PUT (full replace) — évite les erreurs de champs requis manquants
  // ══════════════════════════════════════════════════════════════════════════
  async getUsers(): Promise<Response> { return this.get('/users/'); }
  async createUser(data: any): Promise<Response> { return this.post('/users/', data); }

  /**
   * Mise à jour partielle d'un utilisateur.
   * PATCH au lieu de PUT : seuls les champs envoyés sont modifiés côté Django.
   * Cela évite les ValidationError sur les champs non fournis (ex: password en edit).
   */
  async updateUser(id: number, data: any): Promise<Response> {
    return this.patch(`/users/${id}/`, data);   // ← PATCH, plus PUT
  }

  // ══════════════════════════════════════════════════════════════════════════
  // RÔLES & PERMISSIONS
  // ══════════════════════════════════════════════════════════════════════════
  async getRoles(): Promise<Response> { return this.get('/roles/'); }
  async createRole(data: any): Promise<Response> { return this.post('/roles/', data); }

  async getPermissions(): Promise<Response> { return this.get('/permissions/'); }

  // ══════════════════════════════════════════════════════════════════════════
  // OPÉRATIONS GÉNÉRIQUES CRUD
  // ══════════════════════════════════════════════════════════════════════════

  async createResource(endpoint: string, data: any, isFormData = false): Promise<Response> {
    return this.post(`${endpoint}/`, data, isFormData);
  }

  async updateResource(endpoint: string, id: string | number, data: any, isFormData = false): Promise<Response> {
    // ⚠️ FIX : patch au lieu de put pour la cohérence globale
    return this.patch(`${endpoint}/${id}/`, data, isFormData);
  }

  async deleteResource(endpoint: string, id: string | number): Promise<Response> {
    return this.delete(`${endpoint}/${id}/`);
  }

  

}

export const apiService = new ApiService();
export default ApiService;