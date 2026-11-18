// Klien tipis Cloudflare DNS untuk subdomain guru.
// Semua fungsi mengembalikan { ok, ... } dan tidak pernah melempar error.

const API_BASE = "https://api.cloudflare.com/client/v4";
const ID_PATTERN = /^[a-z0-9_-]+$/;

export function readCloudflareConfig(env = process.env) {
  const token = (env.CLOUDFLARE_API_TOKEN || "").trim();
  return {
    token,
    zoneName: (env.CLOUDFLARE_ZONE_NAME || "").trim() || "manurhidma.my.id",
    zoneId: (env.CLOUDFLARE_ZONE_ID || "").trim(),
    target: (env.CLOUDFLARE_PAGES_HOST || "").trim() || "simple-materi.pages.dev",
    enabled: Boolean(token),
  };
}

export function subdomainFor(id, config) {
  return `${id}.${config.zoneName}`;
}

export function subdomainUrl(id, config) {
  return `https://${subdomainFor(id, config)}`;
}

async function callApi(config, path, init, fetchImpl) {
  const res = await fetchImpl(`${API_BASE}${path}`, {
    signal: AbortSignal.timeout(10_000),
    ...init,
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    const detail = Array.isArray(data.errors)
      ? data.errors.map((e) => e.message).filter(Boolean).join("; ")
      : "";
    throw new Error(detail || `HTTP ${res.status}`);
  }
  return data.result;
}

async function resolveZoneId(config, fetchImpl) {
  if (config.zoneId) return config.zoneId;
  const zones = await callApi(
    config,
    `/zones?name=${encodeURIComponent(config.zoneName)}`,
    {},
    fetchImpl,
  );
  if (!Array.isArray(zones) || zones.length === 0) {
    throw new Error(`Zone ${config.zoneName} tidak ditemukan`);
  }
  return zones[0].id;
}

async function findRecords(config, zoneId, name, fetchImpl, type) {
  const filter = type ? `&type=${encodeURIComponent(type)}` : "";
  return callApi(
    config,
    `/zones/${zoneId}/dns_records?name=${encodeURIComponent(name)}${filter}`,
    {},
    fetchImpl,
  );
}

function unavailable(id, config, error) {
  return { ok: false, url: subdomainUrl(id, config), created: false, error };
}

export async function ensureSubdomain(id, config, fetchImpl = fetch) {
  if (!config.enabled) {
    return unavailable(id, config, "CLOUDFLARE_API_TOKEN belum diisi");
  }
  if (!ID_PATTERN.test(id || "")) {
    return unavailable(id, config, "ID guru tidak valid");
  }

  try {
    const zoneId = await resolveZoneId(config, fetchImpl);
    const name = subdomainFor(id, config);
    const existing = await findRecords(config, zoneId, name, fetchImpl);
    if (Array.isArray(existing) && existing.length > 0) {
      return { ok: true, url: subdomainUrl(id, config), created: false };
    }

    await callApi(
      config,
      `/zones/${zoneId}/dns_records`,
      {
        method: "POST",
        body: JSON.stringify({
          type: "CNAME",
          name,
          content: config.target,
          proxied: true,
          comment: "Simple Materi guru",
        }),
      },
      fetchImpl,
    );
    return { ok: true, url: subdomainUrl(id, config), created: true };
  } catch (err) {
    return { ok: false, url: subdomainUrl(id, config), created: false, error: err.message };
  }
}

export async function removeSubdomain(id, config, fetchImpl = fetch) {
  const url = subdomainUrl(id, config);
  if (!config.enabled) {
    return { ok: false, url, removed: 0, error: "CLOUDFLARE_API_TOKEN belum diisi" };
  }
  if (!ID_PATTERN.test(id || "")) {
    return { ok: false, url, removed: 0, error: "ID guru tidak valid" };
  }

  let removed = 0;
  try {
    const zoneId = await resolveZoneId(config, fetchImpl);
    const records = await findRecords(config, zoneId, subdomainFor(id, config), fetchImpl, "CNAME");
    if (!Array.isArray(records) || records.length === 0) {
      return { ok: true, url, removed: 0 };
    }
    for (const record of records) {
      await callApi(
        config,
        `/zones/${zoneId}/dns_records/${record.id}`,
        { method: "DELETE" },
        fetchImpl,
      );
      removed += 1;
    }
    return { ok: true, url, removed };
  } catch (err) {
    return { ok: false, url, removed, error: err.message };
  }
}
