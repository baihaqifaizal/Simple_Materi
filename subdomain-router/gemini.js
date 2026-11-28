/**
 * Resolusi gambar share Gemini (port lib/gemini-image.ts untuk Cloudflare Worker).
 * Dipakai SAAT SYNC saja: tautan share di-fetch sekali, URL gambar langsung
 * (lh3.googleusercontent.com) disimpan di KV sehingga render tidak pernah fetch.
 */

const GEMINI_LOGO_SUBSTR = "gemini_sparkle";

/** Cek apakah URL merupakan tautan share Gemini. */
export function isGeminiShareUrl(rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl || "").trim());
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

// Nama entitas disambung agar tidak pernah tertukar dengan karakter aslinya.
const ENT_AMP = "&" + "amp;";
const ENT_QUOT = "&" + "quot;";
const ENT_LT = "&" + "lt;";
const ENT_GT = "&" + "gt;";

function decodeHtmlAttr(val) {
  return String(val || "")
    .replace(new RegExp(ENT_AMP, "g"), "&")
    .replace(new RegExp(ENT_QUOT, "g"), '"')
    .replace(/&#39;/g, "'")
    .replace(new RegExp(ENT_LT, "g"), "<")
    .replace(new RegExp(ENT_GT, "g"), ">");
}

function bacaMetaAttr(tag, attr) {
  const re = new RegExp(`\\b${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = tag.match(re);
  return m ? decodeHtmlAttr(m[1] ?? m[2] ?? "") : null;
}

/** Ekstrak URL gambar utama dari HTML halaman share Gemini (og:image / twitter:image / lh3). */
export function extractGeminiImageFromHtml(html) {
  const metaTags = String(html || "").match(/<meta\b[^>]*>/gi) ?? [];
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

  const lh3 = String(html || "").match(/https:\/\/lh3\.googleusercontent\.com\/[^"'<\s\\]+/i);
  if (lh3) return decodeHtmlAttr(lh3[0]);

  return null;
}

/** Ambil URL gambar langsung dari satu tautan share; gagal → null (src asli dipertahankan). */
async function resolveGeminiShareUrl(shareUrl) {
  const key = String(shareUrl || "").trim();
  if (!isGeminiShareUrl(key)) return null;

  try {
    const res = await fetch(key, {
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      },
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
  } catch (err) {
    console.warn(`[gemini-image] gagal resolve ${key}:`, err instanceof Error ? err.message : err);
    return null;
  }
}

const IMG_SRC_REG = /(<img\b[^>]*?\bsrc\s*=\s*)(["'])([^"']+)\2/gi;

/** Ganti src <img> yang berisi tautan share Gemini dengan URL gambar langsung. */
export async function resolveGeminiImagesInHtml(html) {
  const matches = [...String(html || "").matchAll(IMG_SRC_REG)];
  const targets = new Set();

  for (const m of matches) {
    const src = decodeHtmlAttr(m[3]);
    if (isGeminiShareUrl(src)) {
      targets.add(src);
    }
  }

  if (targets.size === 0) return html;

  const resolvedMap = new Map();
  await Promise.all(
    [...targets].map(async (url) => {
      const resolved = await resolveGeminiShareUrl(url);
      if (resolved) resolvedMap.set(url, resolved);
    })
  );

  if (resolvedMap.size === 0) return html;

  return String(html).replace(IMG_SRC_REG, (full, prefix, quote, rawSrc) => {
    const decoded = decodeHtmlAttr(rawSrc);
    const resolved = resolvedMap.get(decoded);
    if (!resolved) return full;
    return `${prefix}${quote}${resolved}${quote}`;
  });
}
