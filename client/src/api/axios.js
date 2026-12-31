import axios from "axios";

const api = axios.create({ baseURL: "/api", withCredentials: true });

// A 401 from these means "bad credentials/link" or "already logged out", not "token expired"
const NO_REFRESH = [
  "/auth/login",
  "/auth/signup",
  "/auth/refresh",
  "/auth/logout",
  "/auth/forgot-password",
  "/auth/reset-password",
];

let refreshPromise = null;

function refreshSession() {
  refreshPromise ??= api.post("/auth/refresh").finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;

    const shouldRefresh =
      response?.status === 401 &&
      config &&
      !config._retried &&
      !NO_REFRESH.some((path) => config.url?.includes(path));

    if (!shouldRefresh) return Promise.reject(error);

    config._retried = true;
    try {
      await refreshSession();
      return api(config); // cookies were rotated by the refresh response, replay the original call
    } catch (refreshError) {
      window.dispatchEvent(new Event("auth:logout")); // AuthContext clears the user, router sends them to /login
      return Promise.reject(error);
    }
  }
);

export default api;
