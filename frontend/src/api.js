import { useEffect, useState } from "react";
import axios from "axios";
import { API_URL, getToken, clearSession } from "./utils";

const API = axios.create({ baseURL: API_URL });

// Attach the logged-in user's JWT to every request (public endpoints ignore it).
API.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Expired / invalid / disabled session -> clear it and go to the login page.
API.interceptors.response.use(
  (res) => res,
  (error) => {
    const isLoginCall = error.config?.url?.includes("/auth/login");
    if (error.response?.status === 401 && getToken() && !isLoginCall) {
      clearSession();
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

// Pull a readable message out of an axios error.
export const errorMessage = (error, fallback = "Something went wrong") =>
  error?.response?.data?.message ||
  (error?.code === "ERR_NETWORK" ? "Cannot reach the server. Is the backend running?" : null) ||
  fallback;

// GET helper:  const { data, loading, error, reload } = useApi("/events", { time: "upcoming" })
// - fetches again when url/params change, or when reload() is called
// - ignores out-of-date responses (fast typing, quick navigation)
// - keeps the previous data on screen while the next request loads
export function useApi(url, params, enabled = true) {
  const key = url + JSON.stringify(params || {});
  const [tick, setTick] = useState(0);
  const [state, setState] = useState({ key: null, tick: -1, data: null, error: null });

  useEffect(() => {
    if (!enabled) return undefined;
    let ignore = false;
    API.get(url, { params })
      .then((res) => {
        if (!ignore) setState({ key, tick, data: res.data, error: null });
      })
      .catch((error) => {
        if (!ignore) setState({ key, tick, data: null, error });
      });
    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick, enabled]);

  const loading = enabled && (state.key !== key || state.tick !== tick);
  return {
    data: state.data,
    error: loading ? null : state.error,
    loading,
    reload: () => setTick((t) => t + 1),
  };
}

export default API;
