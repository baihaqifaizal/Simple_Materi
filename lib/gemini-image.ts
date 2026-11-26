import http from "node:http";
import https from "node:https";

const GEMINI_SHARE_CACHE = new Map<string, Promise<string | null>>();

const GEMINI_LOGO_SUBSTR = "gemini_sparkle";
const MAX_HEADER_SIZE = 131072; // Google Gemini mengirim header > 16KB (batas default undici)
const MAX_REDIRECTS = 5;

/** Cek apakah URL merupakan tautan share Gemini. */
export function isGeminiShareUrl(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "share.gemini.google") {
    return url.pathname.length > 1;
  }
  if (host === "gemini.google.com") {
    return /^\/share\/[^/]+/.test(url.pathname);
  }
  if (host === "g.co") {
    return /^\/gemini\/share\/[^/]+/.test(url.pathname);
  }
  return false;
}

function decodeHtmlAttr(val: string): string {
  return val
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function bacaMetaAttr(tag: string, attr: string): string | null {
  const re = new RegExp(`\\b${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = tag.match(re);
  return m ? decodeHtmlAttr(m[1] ?? m[2] ?? "") : null;
}

/** Ekstrak URL gambar utama dari HTML halaman share Gemini (og:image / twitter:image / lh3). */
export function extractGeminiImageFromHtml(html: string): string | null {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const kandidatKey = ["og:image:secure_url", "og:image", "twitter:image"];

  for (const key of kandidatKey) {
    for (const tag of metaTags) {
      const prop = (bacaMetaAttr(tag, "property") ?? bacaMetaAttr(tag, "name") ?? "").toLowerCase();
      if (prop !== key) continue;
      const content = bacaMetaAttr(tag, "content")?.trim();
      if (content && /^https?:\/\//i.test(content) && !content.includes(GEMINI_LOGO_SUBSTR)) {
        return content;
      }
    }
  }

  const lh3 = html.match(/https:\/\/lh3\.googleusercontent\.com\/[^"'<\s\\]+/i);
  if (lh3) return decodeHtmlAttr(lh3[0]);

  return null;
}

function fetchViaNodeHttp(
  targetUrl: string,
  redirectsLeft = MAX_REDIRECTS
): Promise<{ status: number; url: string; contentType: string; body: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const client = parsed.protocol === "https:" ? https : http;
    const req = client.request(
      parsed,
      {
        method: "GET",
        maxHeaderSize: MAX_HEADER_SIZE,
        timeout: 8000,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const location = res.headers.location;
        if (status >= 300 && status < 400 && location && redirectsLeft > 0) {
          res.resume();
          const nextUrl = new URL(location, targetUrl).toString();
          fetchViaNodeHttp(nextUrl, redirectsLeft - 1).then(resolve, reject);
          return;
        }

        const contentType = String(res.headers["content-type"] ?? "");
        if (contentType.startsWith("image/")) {
          res.resume();
          resolve({ status, url: targetUrl, contentType, body: "" });
          return;
        }

        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          resolve({
            status,
            url: targetUrl,
            contentType,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      }
    );
    req.on("timeout", () => req.destroy(new Error("Request timeout")));
    req.on("error", reject);
    req.end();
  });
}

/** Resolve tautan share Gemini menjadi URL gambar langsung (lh3.googleusercontent.com), dengan cache in-memory. */
export function resolveGeminiShareUrl(
  shareUrl: string,
  fetcher?: typeof fetch
): Promise<string | null> {
  const key = shareUrl.trim();
  if (!isGeminiShareUrl(key)) return Promise.resolve(null);

  if (!fetcher && GEMINI_SHARE_CACHE.has(key)) {
    return GEMINI_SHARE_CACHE.get(key)!;
  }

  const task = (async (): Promise<string | null> => {
    try {
      if (fetcher) {
        const res = await fetcher(key, {
          redirect: "follow",
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) {
          console.warn(`[gemini-image] gagal mengambil ${key}: HTTP ${res.status}`);
          return null;
        }
        const ct = res.headers.get("content-type") ?? "";
        if (ct.startsWith("image/")) return res.url || key;
        const imageUrl = extractGeminiImageFromHtml(await res.text());
        if (!imageUrl) console.warn(`[gemini-image] og:image tidak ditemukan pada ${key}`);
        return imageUrl;
      }

      const res = await fetchViaNodeHttp(key);
      if (res.status < 200 || res.status >= 300) {
        console.warn(`[gemini-image] gagal mengambil ${key}: HTTP ${res.status}`);
        return null;
      }
      if (res.contentType.startsWith("image/")) return res.url;
      const imageUrl = extractGeminiImageFromHtml(res.body);
      if (!imageUrl) {
        console.warn(`[gemini-image] og:image tidak ditemukan pada ${key}`);
      }
      return imageUrl;
    } catch (err) {
      console.warn(`[gemini-image] gagal resolve ${key}:`, err instanceof Error ? err.message : err);
      return null;
    }
  })();

  if (!fetcher) {
    GEMINI_SHARE_CACHE.set(key, task);
  }
  return task;
}

const IMG_SRC_REG = /(<img\b[^>]*?\bsrc\s*=\s*)(["'])([^"']+)\2/gi;

/** Mengganti atribut src pada <img> yang berisi tautan share Gemini dengan URL gambar langsung. */
export async function resolveGeminiImagesInHtml(
  html: string,
  fetcher?: typeof fetch
): Promise<string> {
  const matches = [...html.matchAll(IMG_SRC_REG)];
  const targets = new Set<string>();

  for (const m of matches) {
    const src = decodeHtmlAttr(m[3]);
    if (isGeminiShareUrl(src)) {
      targets.add(src);
    }
  }

  if (targets.size === 0) return html;

  const resolvedMap = new Map<string, string>();
  await Promise.all(
    [...targets].map(async (url) => {
      const resolved = await resolveGeminiShareUrl(url, fetcher);
      if (resolved) resolvedMap.set(url, resolved);
    })
  );

  if (resolvedMap.size === 0) return html;

  return html.replace(IMG_SRC_REG, (full, prefix: string, quote: string, rawSrc: string) => {
    const decoded = decodeHtmlAttr(rawSrc);
    const resolved = resolvedMap.get(decoded);
    if (!resolved) return full;
    return `${prefix}${quote}${resolved}${quote}`;
  });
}
