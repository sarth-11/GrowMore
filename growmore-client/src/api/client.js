const BASE = '/api/v1';

export class ApiError extends Error {
  constructor(message, fieldErrors) {
    super(message);
    this.fieldErrors = fieldErrors || [];
  }
}

const request = async (path, { method = 'GET', body } = {}) => {
  const response = await fetch(`${BASE}${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok || !payload.success) {
    throw new ApiError(payload.message || 'Something went wrong', payload.errors);
  }

  return payload.data;
};

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
  listCampaigns: ({ live = false } = {}) => request(`/campaigns${live ? '?live=true' : ''}`),
  getInsights: () => request('/insights'),
  getCampaign: (id) => request(`/campaigns/${id}`),
  terminateCampaign: (id) => request(`/campaigns/${id}/terminate`, { method: 'PATCH' }),
  listPledges: (id) => request(`/campaigns/${id}/pledges`),
  pledge: (id, amount) => request(`/campaigns/${id}/pledges`, { method: 'POST', body: { amount } }),
  myStartups: () => request('/startups/mine'),
  getStartup: (id) => request(`/startups/${id}`),
  createStartup: (body) => request('/startups', { method: 'POST', body }),
  updateStartup: (id, body) => request(`/startups/${id}`, { method: 'PATCH', body }),
  createStartupCampaign: (id, body) =>
    request(`/startups/${id}/campaigns`, { method: 'POST', body }),
};
