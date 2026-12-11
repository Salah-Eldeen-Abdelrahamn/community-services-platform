const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function getAuthToken() {
  return localStorage.getItem('auth_token');
}

async function apiRequest(endpoint, { method = 'GET', body = null } = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {})
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || 'حدث خطأ في الاتصال بالخادم');
  }
  return data;
}

export const authAPI = {
  login: (credentials) => apiRequest('/auth/login', { method: 'POST', body: credentials }),
  register: (payload) => apiRequest('/auth/register', { method: 'POST', body: payload })
};

export const requestsAPI = {
  list: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/requests${query ? `?${query}` : ''}`);
  },
  create: (data) => apiRequest('/requests', { method: 'POST', body: data }),
  accept: (id) => apiRequest(`/requests/${id}/accept`, { method: 'PATCH' }),
  complete: (id) => apiRequest(`/requests/${id}/complete`, { method: 'PATCH' }),
  rate: (id, ratingData) => apiRequest(`/requests/${id}/rate`, { method: 'POST', body: ratingData })
};

export const chatAPI = {
  getMessages: (requestId) => apiRequest(`/requests/${requestId}/messages`),
  sendMessage: (requestId, text) =>
    apiRequest(`/requests/${requestId}/messages`, { method: 'POST', body: { text } }),
  createReport: (reportData) => apiRequest('/reports', { method: 'POST', body: reportData })
};

export const adminAPI = {
  getStats: () => apiRequest('/admin/stats'),
  getReports: () => apiRequest('/admin/reports'),
  updateReportStatus: (reportId, status) =>
    apiRequest(`/admin/reports/${reportId}`, { method: 'PATCH', body: { status } })
};
