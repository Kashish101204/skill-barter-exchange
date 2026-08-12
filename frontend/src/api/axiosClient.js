import axios from 'axios';

/**
 * Single Axios instance used across the whole app.
 * - `withCredentials: true` lets the browser send/receive the httpOnly
 *   refresh-token cookie set by the backend.
 * - The access token is kept in memory (see AuthContext) and attached
 *   here via a request interceptor, so no component has to remember to
 *   add the header manually.
 * - The response interceptor transparently retries a request once if
 *   it failed with 401, after silently calling /auth/refresh.
 */
const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  withCredentials: true,
});

let accessToken = null;
let onRefreshFailure = () => {};

export function setAccessToken(token) {
  accessToken = token;
}

export function setOnRefreshFailure(callback) {
  onRefreshFailure = callback;
}

axiosClient.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

let refreshPromise = null;

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const isAuthEndpoint = originalRequest.url?.includes('/auth/login')
      || originalRequest.url?.includes('/auth/register')
      || originalRequest.url?.includes('/auth/refresh');

    if (status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      try {
        // De-dupe concurrent 401s into a single refresh call.
        if (!refreshPromise) {
          refreshPromise = axiosClient.post('/auth/refresh').finally(() => {
            refreshPromise = null;
          });
        }
        const { data } = await refreshPromise;
        setAccessToken(data.data.accessToken);
        originalRequest.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return axiosClient(originalRequest);
      } catch (refreshError) {
        setAccessToken(null);
        onRefreshFailure();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default axiosClient;
