import axios from 'axios';

const api = axios.create({ baseURL: '/api/v1', withCredentials: true });

function csrfToken() {
  const match = document.cookie.match(/(?:^|;\s*)cp_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

api.interceptors.request.use((config) => {
  if (!['get', 'head', 'options'].includes((config.method || 'get').toLowerCase())) {
    config.headers['x-csrf-token'] = csrfToken();
  }
  return config;
});

let refreshing = null;
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const url = original?.url || '';
    if (error.response?.status === 401 && !original._retried
      && !url.includes('/auth/login') && !url.includes('/auth/refresh') && !url.includes('/auth/me')) {
      original._retried = true;
      try {
        refreshing = refreshing || api.post('/auth/refresh');
        await refreshing;
        return api(original);
      } catch {
        return Promise.reject(error);
      } finally {
        refreshing = null;
      }
    }
    return Promise.reject(error);
  },
);

export function apiError(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.message) return error.response.data.message;
  // No response at all: server not running / wrong address. Say so plainly
  // instead of a generic failure (login looked "broken" with no clue why).
  if (error?.request || error?.code === 'ERR_NETWORK') {
    return 'Cannot reach the server. Please check the site is running, then refresh and try again.';
  }
  return fallback;
}

export default api;
