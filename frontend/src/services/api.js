import axios from 'axios';
import { localFarmService } from './localFarmEngine';

const CONFIGURED_API_URL = import.meta.env.VITE_API_URL;

const api = axios.create({
  baseURL: CONFIGURED_API_URL || '/api',
  timeout: 6000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error.response?.data?.error ||
      error.message ||
      'Network error. Please check your connection.';
    return Promise.reject(new Error(message));
  }
);

async function withFallback(remoteFn, localFn) {
  if (!CONFIGURED_API_URL) {
    return localFn();
  }
  try {
    return await remoteFn();
  } catch {
    return localFn();
  }
}

// ─── Farm API ─────────────────────────────────────────────────────────────────
export const farmAPI = {
  /** Fetch full farm state (user + all plots) */
  getFarm: () => withFallback(() => api.get('/farm'), () => localFarmService.getFarm()),

  /** Plant a crop: { plotIndex, cropType } */
  plantCrop: (plotIndex, cropType) =>
    withFallback(
      () => api.post('/plant', { plotIndex, cropType }),
      () => localFarmService.plantCrop(plotIndex, cropType)
    ),

  /** Harvest a crop: { plotIndex } */
  harvestCrop: (plotIndex) =>
    withFallback(
      () => api.post('/harvest', { plotIndex }),
      () => localFarmService.harvestCrop(plotIndex)
    ),

  /** Refill water to 100% */
  waterFarm: () =>
    withFallback(() => api.post('/water'), () => localFarmService.waterFarm()),

  /** Get analytics stats */
  getStats: () =>
    withFallback(() => api.get('/stats'), () => localFarmService.getStats()),

  /** Get AI advisor recommendations */
  getAdvisor: () =>
    withFallback(() => api.get('/advisor'), () => localFarmService.getAdvisor()),
};

export default api;
