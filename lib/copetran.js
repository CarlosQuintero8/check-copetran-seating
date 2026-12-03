const { normalizeStations, normalizeSearch, normalizeBusMap } = require("./normalize");

const WEB_URL = "https://tiquetes.copetran.com/";
const API_URL = "https://node-bffv.pinbus.co";
const REQUEST_TIMEOUT_MS = 15_000;

class CopetranError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = "CopetranError";
    this.status = status;
  }
}

class CopetranClient {
  constructor() {
    this.token = null;
    this.tokenExpiresAt = 0;
    this.tokenPromise = null;
    this.encryptedKey = null;
    this.encryptedKeyExpiresAt = 0;
    this.stationsCache = null;
    this.stationsCacheExpiresAt = 0;
    this.searchCache = new Map();
  }

  async fetchWithTimeout(url, options = {}) {
    return fetch(url, {
      ...options,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  }

  async getEncryptedKey() {
    if (this.encryptedKey && Date.now() < this.encryptedKeyExpiresAt) {
      return this.encryptedKey;
    }

    const response = await this.fetchWithTimeout(WEB_URL);
    const html = await response.text();

    if (!response.ok) {
      throw new CopetranError("No se pudo leer la configuración de Copetran.");
    }

    const match = html.match(/encripted_key:"([^"]+)"/);
    if (!match) {
      throw new CopetranError("Copetran cambió su formato de acceso y no se pudo identificar la configuración.");
    }

    this.encryptedKey = match[1];
    this.encryptedKeyExpiresAt = Date.now() + 60 * 60 * 1000;
    return this.encryptedKey;
  }

  async login() {
    const encryptedData = await this.getEncryptedKey();
    const response = await this.fetchWithTimeout(`${API_URL}/auth/login/additional`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://tiquetes.copetran.com",
        referer: "https://tiquetes.copetran.com/"
      },
      body: JSON.stringify({ encryptedData })
    });

    const data = await response.json().catch(() => null);
    const token = data?.content?.token;

    if (!response.ok || data?.success === false || !token) {
      throw new CopetranError("No se pudo obtener el acceso a la API de Copetran.");
    }

    this.token = token;
    this.tokenExpiresAt = Date.now() + 30 * 60 * 1000;
    return token;
  }

  async getToken(forceRefresh = false) {
    if (!forceRefresh && this.token && Date.now() < this.tokenExpiresAt) {
      return this.token;
    }

    if (!this.tokenPromise) {
      this.tokenPromise = this.login().finally(() => {
        this.tokenPromise = null;
      });
    }

    return this.tokenPromise;
  }

  async request(path, options = {}) {
    let token = await this.getToken();
    let response = await this.fetchWithTimeout(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        authorization: token,
        origin: "https://tiquetes.copetran.com",
        referer: "https://tiquetes.copetran.com/"
      }
    });

    if (response.status === 401) {
      token = await this.getToken(true);
      response = await this.fetchWithTimeout(`${API_URL}${path}`, {
        ...options,
        headers: {
          ...(options.headers || {}),
          authorization: token,
          origin: "https://tiquetes.copetran.com",
          referer: "https://tiquetes.copetran.com/"
        }
      });
    }

    const data = await response.json().catch(() => null);

    if (!response.ok || data?.success === false) {
      throw new CopetranError(data?.message || "La API de Copetran no respondió correctamente.");
    }

    return data;
  }

  async getStations() {
    if (this.stationsCache && Date.now() < this.stationsCacheExpiresAt) {
      return this.stationsCache;
    }

    const data = await this.request("/station/stations");
    this.stationsCache = normalizeStations(data);
    this.stationsCacheExpiresAt = Date.now() + 60 * 60 * 1000;
    return this.stationsCache;
  }

  async search(originId, destinationId, date) {
    const cacheKey = `${originId}/${destinationId}/${date}`;
    const cached = this.searchCache.get(cacheKey);

    if (cached && Date.now() < cached.expiresAt) {
      return cached.data;
    }

    const data = await this.request(`/search/${encodeURIComponent(originId)}/${encodeURIComponent(destinationId)}/${encodeURIComponent(date)}`);
    const trips = normalizeSearch(data);
    this.searchCache.set(cacheKey, { data: trips, expiresAt: Date.now() + 30_000 });

    if (this.searchCache.size > 100) {
      const oldestKey = this.searchCache.keys().next().value;
      this.searchCache.delete(oldestKey);
    }

    return trips;
  }

  async getBusMap(internalIds) {
    const data = await this.request("/busmap/busmap", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ internal_ids: internalIds })
    });

    return normalizeBusMap(data);
  }
}

module.exports = {
  CopetranClient,
  CopetranError
};