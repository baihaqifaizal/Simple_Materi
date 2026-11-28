/**
 * Cloudflare Worker: subdomain-materi-router
 *
 * 1. Route: *.manurhidma.my.id -> KV/Edge-Cache (hasil sync Google Drive) atau fallback ke simple-materi.pages.dev/<guru>/...
 * 2. On-Demand Sync: GET/POST /sync?token=... -> fetch Google Drive publik (API Key) -> simpan KV -> purge Edge Cache.
 */

import { fetchDriveFolderData } from "./drive.js";
import { render404Page, renderHomePage, renderMateriPage, renderPelajaranPage, renderSyncPage } from "./render.js";

const PAGES_HOST = "simple-materi.pages.dev";
const EXCLUDED = new Set(["www", "app", "api", "materi"]);
const DRIVE_FILES_API = "https://www.googleapis.com/drive/v3/files";
const GAMBAR_MIME = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  avif: "image/avif",
};

function mimeGambar(nama) {
  const ext = String(nama).split(".").pop().toLowerCase();
  return GAMBAR_MIME[ext] || "application/octet-stream";
}

function extractSubdomain(hostname) {
  const host = String(hostname || "").toLowerCase();
  if (!host.endsWith(".manurhidma.my.id")) return "";
  return host.slice(0, -".manurhidma.my.id".length);
}

function getEdgeCache(env) {
  if (env && env.__mockCache) return env.__mockCache;
  if (typeof caches !== "undefined" && caches.default) return caches.default;
  return null;
}

async function fetchPagesSettings(subdomain) {
  try {
    const res = await fetch(`https://${PAGES_HOST}/${subdomain}/settings.json`, {
      headers: { Host: PAGES_HOST },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function extractDriveFolderId(input) {
  const val = String(input || "").trim();
  if (!val) return "";
  const match = val.match(/\/folders\/([A-Za-z0-9_-]+)/);
  if (match) return match[1];
  return val;
}

async function resolveDriveConfig(subdomain, url, env, pagesSettings) {
  const kvConfig = env.MATERI_KV ? await env.MATERI_KV.get(`config:${subdomain}`, "json") : null;
  let envMap = {};
  if (env.GURU_DRIVE_MAP) {
    try {
      envMap = JSON.parse(env.GURU_DRIVE_MAP);
    } catch {
      envMap = {};
    }
  }

  const queryFolderId = extractDriveFolderId(url.searchParams.get("folderId"));
  const folderId =
    queryFolderId ||
    kvConfig?.driveFolderId ||
    envMap[subdomain] ||
    pagesSettings?.driveFolderId ||
    "";

  const validToken = kvConfig?.syncToken || env.SYNC_TOKEN || "";
  return { folderId, queryFolderId, savedFolderId: kvConfig?.driveFolderId || "", validToken };
}

// Versi kunci cache halaman: naikkan saat renderer berubah agar entri lama
// otomatis tidak ter-match lagi (tanpa purge manual).
export const CACHE_VERSION = "v4";

function pageCacheKey(origin, path) {
  return new Request(`${origin}${path}?__cv=${CACHE_VERSION}`);
}

export async function purgeGuruCache(cache, origin, sites) {
  if (!cache || typeof cache.delete !== "function") return 0;

  const list = Array.isArray(sites) ? sites : [sites];
  const paths = new Set(["/"]);
  for (const site of list) {
    if (!site) continue;
    for (const p of site.pelajaran || []) {
      paths.add(`/pelajaran/${p.slug}`);
      paths.add(`/pelajaran/${p.slug}/`);
    }
    for (const slug of Object.keys(site.materiBySlug || {})) {
      paths.add(`/materi/${slug}`);
      paths.add(`/materi/${slug}/`);
    }
  }

  let count = 0;
  await Promise.all(
    Array.from(paths).map(async (p) => {
      await cache.delete(pageCacheKey(origin, p));
      count++;
    })
  );
  return count;
}

function htmlResponse(html, status = 200, extraHeaders = {}) {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...extraHeaders,
    },
  });
}

/** 404 sederhana milik router: selalu no-store agar begitu guru sync, pengunjung langsung melihat situs. */
function notFoundResponse(subdomain) {
  return htmlResponse(render404Page(subdomain), 404, {
    "X-Served-By": "subdomain-materi-router-404",
    "Cache-Control": "no-store",
  });
}

async function handleSync(request, url, subdomain, env) {
  const wantsJson =
    request.method === "POST" || (request.headers.get("Accept") || "").includes("application/json");
  const authHeader = request.headers.get("Authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const token = url.searchParams.get("token") || bearerToken;

  if (request.method === "GET" && !token && !wantsJson) {
    const kvConfig = env.MATERI_KV ? await env.MATERI_KV.get(`config:${subdomain}`, "json") : null;
    return htmlResponse(
      renderSyncPage({
        subdomain,
        status: null,
        message: null,
        result: null,
        savedFolderId: kvConfig?.driveFolderId || "",
      })
    );
  }

  const pagesSettings = await fetchPagesSettings(subdomain);
  const { folderId, queryFolderId, savedFolderId, validToken } = await resolveDriveConfig(
    subdomain,
    url,
    env,
    pagesSettings
  );

  if (!validToken || token !== validToken) {
    if (wantsJson) {
      return Response.json({ ok: false, error: "Token sync tidak valid." }, { status: 401 });
    }
    return htmlResponse(
      renderSyncPage({ subdomain, status: "error", message: "Token sync tidak valid.", result: null, savedFolderId }),
      401
    );
  }

  if (!env.GOOGLE_DRIVE_API_KEY) {
    const msg = "GOOGLE_DRIVE_API_KEY belum dikonfigurasi di Worker.";
    return wantsJson
      ? Response.json({ ok: false, error: msg }, { status: 500 })
      : htmlResponse(renderSyncPage({ subdomain, status: "error", message: msg, result: null, savedFolderId }), 500);
  }

  if (!folderId) {
    const msg = `Link atau ID Folder Google Drive untuk '${subdomain}' belum diisi.`;
    return wantsJson
      ? Response.json({ ok: false, error: msg }, { status: 400 })
      : htmlResponse(renderSyncPage({ subdomain, status: "error", message: msg, result: null, savedFolderId }), 400);
  }

  if (!env.MATERI_KV) {
    const msg = "Binding MATERI_KV belum dikonfigurasi.";
    return wantsJson
      ? Response.json({ ok: false, error: msg }, { status: 500 })
      : htmlResponse(renderSyncPage({ subdomain, status: "error", message: msg, result: null, savedFolderId }), 500);
  }

  const prevSite = await env.MATERI_KV.get(`site:${subdomain}`, "json");
  const prevManifest = await env.MATERI_KV.get(`synced:${subdomain}`, "json");
  // site & manifest ditulis berpasangan; kalau KV masih propagasi dan hanya
  // satu yang terbaca, anggap belum pernah sync (unduh penuh, tanpa state
  // setengah jadi).
  const prev = prevSite && prevManifest ? { site: prevSite, manifest: prevManifest } : null;
  const result = await fetchDriveFolderData(
    folderId,
    env.GOOGLE_DRIVE_API_KEY,
    pagesSettings,
    prev
  );

  if (result.changed) {
    await env.MATERI_KV.put(`site:${subdomain}`, JSON.stringify(result.site));
    await env.MATERI_KV.put(`synced:${subdomain}`, JSON.stringify(result.manifest));
  }

  // Jika folderId dikirim lewat query/form, simpan ke config KV untuk sync berikutnya
  if (queryFolderId) {
    const prevConfig = (await env.MATERI_KV.get(`config:${subdomain}`, "json")) || {};
    await env.MATERI_KV.put(
      `config:${subdomain}`,
      JSON.stringify({ ...prevConfig, driveFolderId: queryFolderId })
    );
  }

  // Purge menyertakan snapshot lama agar path file yang dihapus juga bersih
  const cache = getEdgeCache(env);
  const purgedCount = result.changed
    ? await purgeGuruCache(cache, url.origin, [prevSite, result.site].filter(Boolean))
    : 0;

  const summary = {
    ok: true,
    subdomain,
    syncedAt: result.site?.syncedAt || null,
    fileCount: result.fileCount,
    gambarCount: result.gambarCount ?? 0,
    changedCount: result.downloaded,
    changed: result.changed,
    purgedCount,
  };

  if (wantsJson) {
    return Response.json(summary);
  }

  return htmlResponse(
    renderSyncPage({
      subdomain,
      status: "ok",
      message: result.changed
        ? "Berhasil sinkronisasi materi dari Google Drive dan membersihkan cache Cloudflare."
        : "Sync selesai — tidak ada perubahan di Drive, cache tidak perlu dibersihkan.",
      result: summary,
    })
  );
}

export default {
  async fetch(request, env = {}, ctx = null) {
    const url = new URL(request.url);
    const subdomain = extractSubdomain(url.hostname);

    if (!subdomain) {
      return new Response("Not found", { status: 404 });
    }

    // Host non-materi (www/app/api/materi) dilewaskan ke origin semula -
    // penting begitu route wildcard *.manurhidma.my.id aktif.
    if (EXCLUDED.has(subdomain)) {
      return fetch(request);
    }

    // 1. On-Demand Sync endpoint
    if (url.pathname === "/sync" || url.pathname === "/sync/") {
      const wantsJsonErr =
        request.method === "POST" ||
        (request.headers.get("Accept") || "").includes("application/json");
      try {
        return await handleSync(request, url, subdomain, env);
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        const msg = /\(403\)|\(429\)/.test(raw)
          ? `${raw} — kuota Google Drive sedang penuh; tunggu 1-2 menit lalu Sync lagi.`
          : raw;
        if (wantsJsonErr) {
          return Response.json({ ok: false, error: msg }, { status: 500 });
        }
        return htmlResponse(
          renderSyncPage({ subdomain, status: "error", message: msg, result: null }),
          500
        );
      }
    }

    // 2. Cek Edge Cache + KV untuk halaman materi/pelajaran/beranda
    if (request.method === "GET" || request.method === "HEAD") {
      const cache = getEdgeCache(env);
      const cacheKey = pageCacheKey(url.origin, url.pathname);

      if (cache) {
        const cached = await cache.match(cacheKey);
        if (cached) {
          const hitHeaders = new Headers(cached.headers);
          hitHeaders.set("X-Cache", "HIT");
          return new Response(cached.body, { status: cached.status, headers: hitHeaders });
        }
      }

      // 2b. Proxy gambar dari folder Drive (manifest gambar tersimpan di synced:<sub>)
      if (url.pathname.startsWith("/gambar/")) {
        const nama = decodeURIComponent(url.pathname.slice("/gambar/".length));
        const manifest = env.MATERI_KV ? await env.MATERI_KV.get(`synced:${subdomain}`, "json") : null;
        const info = manifest?.gambar?.[nama];

        if (info && env.GOOGLE_DRIVE_API_KEY) {
          try {
            const mediaRes = await fetch(
              `${DRIVE_FILES_API}/${encodeURIComponent(info.id)}?alt=media&key=${encodeURIComponent(env.GOOGLE_DRIVE_API_KEY)}`
            );
            if (mediaRes.ok && mediaRes.body) {
              const imgRes = new Response(mediaRes.body, {
                status: 200,
                headers: {
                  "Content-Type": mediaRes.headers.get("content-type") || mimeGambar(nama),
                  "Cache-Control": "public, max-age=86400",
                  "X-Served-By": "subdomain-materi-router-gambar",
                },
              });
              if (cache) {
                const putPromise = cache.put(cacheKey, imgRes.clone());
                if (ctx && typeof ctx.waitUntil === "function") {
                  ctx.waitUntil(putPromise);
                } else {
                  await putPromise;
                }
              }
              return imgRes;
            }
          } catch {
            // Drive gagal -> jatuh ke 404 di bawah
          }
        }

        return new Response("Gambar tidak ditemukan", {
          status: 404,
          headers: { "X-Served-By": "subdomain-materi-router" },
        });
      }

      if (env.MATERI_KV) {
        const site = await env.MATERI_KV.get(`site:${subdomain}`, "json");
        if (site) {
          let rendered = null;
          const cleanPath = url.pathname.replace(/\/+$/, "") || "/";

          if (cleanPath === "/") {
            rendered = renderHomePage(site);
          } else if (cleanPath.startsWith("/pelajaran/")) {
            const pelSlug = decodeURIComponent(cleanPath.slice("/pelajaran/".length));
            const pel = (site.pelajaran || []).find((p) => p.slug === pelSlug);
            if (pel) rendered = renderPelajaranPage(site, pel);
          } else if (cleanPath.startsWith("/materi/")) {
            const matSlug = decodeURIComponent(cleanPath.slice("/materi/".length));
            const mat = site.materiBySlug?.[matSlug];
            if (mat) rendered = renderMateriPage(site, mat);
          }

          if (rendered !== null) {
            const res = htmlResponse(rendered, 200, {
              "Cache-Control": "public, max-age=31536000, s-maxage=31536000",
              "X-Cache": "MISS",
              "X-Served-By": "subdomain-materi-router-kv",
            });
            if (cache) {
              const putPromise = cache.put(cacheKey, res.clone());
              if (ctx && typeof ctx.waitUntil === "function") {
                ctx.waitUntil(putPromise);
              } else {
                await putPromise;
              }
            }
            return res;
          }

          // Site tersinkron tapi path tidak dikenal: 404 sederhana milik
          // router, tanpa fallback Pages.
          return notFoundResponse(subdomain);
        }
      }
    }

    // 3. Fallback ke static Cloudflare Pages
    const targetPath = `/${subdomain}${url.pathname}${url.search}`;
    const targetUrl = `https://${PAGES_HOST}${targetPath}`;
    const newRequest = new Request(targetUrl, {
      method: request.method,
      headers: (() => {
        const h = new Headers(request.headers);
        h.set("Host", PAGES_HOST);
        return h;
      })(),
      body: ["GET", "HEAD"].includes(request.method) ? null : request.body,
      redirect: "follow",
    });

    const response = await fetch(newRequest);

    // 404 dari Pages (guru belum sync / folder tak ada) diganti halaman 404
    // sederhana milik router.
    if (response.status === 404) {
      return notFoundResponse(subdomain);
    }

    const newHeaders = new Headers(response.headers);
    newHeaders.set("X-Served-By", "subdomain-materi-router");

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: newHeaders,
    });
  },
};
