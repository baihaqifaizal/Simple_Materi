/**
 * Lightweight Markdown -> HTML compiler for Cloudflare Worker (zero dependencies).
 * Matches Simple_Materi's slugify(), H1 collapsible <details>, and H2-H6 heading IDs.
 */

import { isGeminiShareUrl } from "./gemini.js";

export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

export function fileToSlug(fileName) {
  const cleanName = String(fileName || "").replace(/\.md$/i, "");
  return cleanName.replace(/^\d+[-_]/, "");
}

export function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function parseFrontmatter(raw) {
  // BOM (hasil upload tooling Windows) dan spasi/baris kosong awal tidak boleh
  // menggagalkan deteksi --- (paritas gray-matter yang toleran keduanya).
  let text = String(raw || "");
  while (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  text = text.replace(/^[ \t\r\n]+/, "");
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, content: text };

  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_]+)\s*:\s*(.+)$/);
    if (kv) {
      data[kv[1].trim()] = kv[2].trim().replace(/^["']|["']$/g, "");
    }
  }
  return { data, content: match[2] };
}

export function extractTitle(content, fallbackSlug) {
  const h1 = String(content || "")
    .split(/\r?\n/)
    .find((l) => /^#\s+/.test(l));
  if (h1) return h1.replace(/^#\s+/, "").replace(/\*\*/g, "").replace(/__/g, "").trim();
  return fallbackSlug;
}

/** Ringkasan = paragraf pertama non-heading non-gambar, polos, maks 160 kar (paritas lib/content.ts). */
export function ringkasanDariDokumen(isi) {
  const paragraf = String(isi || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !/^#\s+/.test(p) && !p.startsWith("!["));
  const pertama = paragraf[0] ?? "";
  const polos = pertama.replace(/\*\*|__|`/g, "").replace(/\n/, " ");
  return polos.length > 160 ? polos.slice(0, 157) + "..." : polos;
}

/** Heading H1 pertama = judul halaman; jangan dobel di isi (paritas lib/content.ts). */
function pangkasHeadingPertama(isi) {
  const baris = String(isi || "").split("\n");
  const idx = baris.findIndex((b) => b.trim() !== "");
  if (idx >= 0 && /^#\s+/.test(baris[idx].trim())) {
    baris.splice(idx, 1);
    return baris.join("\n");
  }
  return isi;
}

/** Baris berindentasi di bawah list item (gaya Obsidian) jadi span materi-tab-indent. */
function preprocessObsidianTabs(isi) {
  const lines = String(isi || "").split("\n");
  const result = [];
  let inList = false;

  for (const line of lines) {
    if (/^(\s*)[-*+]\s+/.test(line) || /^(\s*)\d+\.\s+/.test(line)) {
      inList = true;
      result.push(line);
    } else if (inList && /^(\t+|(?:  )+)([^\s].*)$/.test(line)) {
      const match = line.match(/^(\t+|(?:  )+)(.*)$/);
      if (!match) {
        result.push(line);
        continue;
      }
      const indentStr = match[1];
      const content = match[2];
      const lvl = indentStr.startsWith("\t")
        ? indentStr.length
        : Math.max(1, Math.round(indentStr.length / 2));

      // Konten itu sendiri list marker: biarkan compiler memproses sebagai sublist
      if (/^[-*+]\s+/.test(content) || /^\d+\.\s+/.test(content)) {
        result.push(line);
      } else {
        result.push(
          `<span class="materi-tab-indent lvl-${Math.min(lvl, 4)}">${content}</span>`
        );
      }
    } else {
      if (line.trim() !== "" && !/^\s+/.test(line)) {
        inList = false;
      }
      result.push(line);
    }
  }

  return result.join("\n");
}

// Tag-shaped HTML lolos mentah (paritas marked); teks di sekitarnya tetap di-escape.
const TAG_TOKEN_SPLIT = /(<\/?[A-Za-z][^<>]*>)/g;

// Tag level blok: baris yang diawalinya lolos tanpa dibungkus <p> (paritas marked)
const BLOCK_TAG_RE =
  /^<\/?(?:div|p|table|thead|tbody|tr|ul|ol|li|blockquote|pre|h[1-6]|hr|details|summary|figure|figcaption|iframe|video|audio|center)\b/i;

// Escape gaya marked: & hanya bila BELUM berbentuk entitas (hindari escape ganda
// pada HTML hasil preprocessor), lalu < > "
function escapeHtmlMarked(teks) {
  return String(teks || "")
    .replace(/&(?!(?:#\d+|#x[0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);)/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;");
}

function escapeHtmlRawHtml(text) {
  return String(text || "")
    .split(TAG_TOKEN_SPLIT)
    .map((bagian, i) => (i % 2 === 1 ? bagian : escapeHtmlMarked(bagian)))
    .join("");
}

function renderInline(text) {
  let out = escapeHtmlRawHtml(text);
  // Inline code
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  // Images ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, url) => {
    const src = url.startsWith("gambar/") ? `/gambar/${url.slice(7)}` : url;
    return `<img src="${src}" alt="${alt}" loading="lazy" />`;
  });
  // Links [text](url) — SEMUA target _blank (renderer marked kustom lib/content.ts:9-11)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => {
    return `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  // Bold, italic & strikethrough
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  out = out.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  // Autolink URL telanjang (GFM) — paling akhir; URL setelah `"` (href existing) tidak kena.
  // Backpedal marked: tanda baca akhir & kurung tutup tak seimbang bukan bagian URL.
  out = out.replace(/(^|[>\s(])(https?:\/\/[^\s<>"]+)/g, (_m, awal, url) => {
    let href = url.replace(/[.,;:!?]+$/, "");
    while (
      href.endsWith(")") &&
      (href.match(/\(/g) || []).length < (href.match(/\)/g) || []).length
    ) {
      href = href.slice(0, -1);
    }
    const sisa = url.slice(href.length);
    return `${awal}<a href="${href}" target="_blank" rel="noopener noreferrer">${href}</a>${sisa}`;
  });
  return out;
}

function renderTable(lines) {
  if (lines.length < 2) return "";
  const parseRow = (line) =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((c) => c.trim());

  const headers = parseRow(lines[0]);
  const bodyRows = lines.slice(2).map(parseRow);

  const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join("")}</tr></thead>`;
  const tbody = `<tbody>${bodyRows
    .map((row) => `<tr>${row.map((cell) => `<td>${renderInline(cell)}</td>`).join("")}</tr>`)
    .join("")}</tbody>`;
  return `<div class="table-wrap"><table>${thead}${tbody}</table></div>`;
}

// ── YouTube: directive :::youtube & URL berdiri sendiri -> placeholder div ──
const YT_ID_REG = /^[A-Za-z0-9_-]+$/;

function idDariUrlYoutube(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;

  let id;
  if (parsed.hostname === "youtu.be") {
    id = parsed.pathname.split("/").filter(Boolean)[0] ?? null;
  } else if (parsed.pathname === "/watch") {
    id = parsed.searchParams.get("v");
  } else {
    const cocok = parsed.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/);
    id = cocok ? cocok[1] : null;
  }

  return id && YT_ID_REG.test(id) ? id : null;
}

function ambilIdYoutube(token) {
  const bersih = token.trim();
  if (/^https?:\/\//i.test(bersih)) return idDariUrlYoutube(bersih);
  const id = bersih.replace(/^.*(?:v=|youtu\.be\/|embed\/)/, "");
  return YT_ID_REG.test(id) ? id : null;
}

export function preprocessYoutube(isi) {
  const denganDirective = String(isi || "").replace(
    /^\s*:::youtube\s+(\S+)\s*$/gm,
    (_m, token) => {
      const id = ambilIdYoutube(token);
      return id ? `\n\n<div data-youtube="${id}"></div>\n\n` : "";
    }
  );

  // URL YouTube biasa, hanya bila berdiri sendiri di satu baris.
  return denganDirective.replace(
    /^[ \t]*(https?:\/\/\S+)[ \t]*$/gm,
    (cocok, tautan) => {
      const id = idDariUrlYoutube(tautan);
      return id ? `\n\n<div data-youtube="${id}"></div>\n\n` : cocok;
    }
  );
}

/** Encode path per segmen; jangan double-encode nama yang sudah ber-%20. */
function encodeAlamat(alamat) {
  return String(alamat || "")
    .split("/")
    .map((bagian) => {
      try {
        return encodeURIComponent(decodeURIComponent(bagian));
      } catch {
        return encodeURIComponent(bagian);
      }
    })
    .join("/");
}

// Konten <li>: renderInline kini meloloskan tag HTML mentah apa adanya
function barisList(konten) {
  return renderInline(konten);
}

// Baris tunggal !<url> [caption] -> <figure>/<img> (kecuali URL YouTube).
// Marker list (- / 1.) di depan diizinkan seperti perilaku sistem lama.
/** Cari di daftar gambar guru: persis → jpg/jpeg setara → ekstensi apa pun (paritas lib/content.ts). */
const EXT_GAMBAR = /^\.(?:jpe?g|png|gif|webp|svg|avif)$/i;
const POLA_GAMBAR_RINGKAS =
  /^([ \t]*(?:[-*+]\s+|\d+\.\s+)?)!([^\n]+?)\.(jpe?g|png|gif|webp|svg|avif)[ \t]*$/gim;
const peringatanGambar = new Set();

function cariGambar(nama, daftar) {
  const kandidat = String(nama || "").replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();

  const persis = daftar.find((f) => f.toLowerCase() === kandidat);
  if (persis) return persis;

  const titik = kandidat.lastIndexOf(".");
  const ekstensi = titik >= 0 ? kandidat.slice(titik) : "";
  if (!EXT_GAMBAR.test(ekstensi)) return null;
  const dasar = kandidat.slice(0, -ekstensi.length);

  const pasangan = ekstensi === ".jpg" ? ".jpeg" : ekstensi === ".jpeg" ? ".jpg" : null;
  if (pasangan) {
    const ketemu = daftar.find((f) => f.toLowerCase() === dasar + pasangan);
    if (ketemu) return ketemu;
  }

  return (
    daftar.find((f) => {
      const kecil = f.toLowerCase();
      const titikF = kecil.lastIndexOf(".");
      if (titikF < 0) return false;
      const ek = kecil.slice(titikF);
      return EXT_GAMBAR.test(ek) && kecil.slice(0, -ek.length) === dasar;
    }) ?? null
  );
}

/** !nama.ext (satu baris) → <img> dari folder gambar Drive (paritas lib/content.ts). */
function preprocessGambarRingkas(isi, gambar) {
  const daftar = gambar || [];
  return String(isi || "").replace(
    POLA_GAMBAR_RINGKAS,
    (cocok, awalan, nama, ekstensi) => {
      if (/^https?:\/\//i.test(nama.trim())) return cocok;
      const lengkap = `${nama}.${ekstensi}`;
      const ketemu = cariGambar(lengkap, daftar);
      if (!ketemu) {
        const kunci = lengkap.toLowerCase();
        if (!peringatanGambar.has(kunci)) {
          peringatanGambar.add(kunci);
          console.warn(`[gambar] tidak ditemukan di folder Drive: ${lengkap}`);
        }
        return cocok;
      }

      const namaFile = ketemu.split("/").pop() || ketemu;
      const titik = namaFile.lastIndexOf(".");
      const alt = escapeHtml(titik >= 0 ? namaFile.slice(0, titik) : namaFile);
      return `${awalan}<img src="/gambar/${encodeAlamat(ketemu)}" alt="${alt}" loading="lazy" />`;
    }
  );
}

export function preprocessGambar(isi) {
  return String(isi || "").replace(
    /^([ \t]*(?:[-*+]\s+|\d+\.\s+)?)!(https?:\/\/\S+)([ \t]+[^\n]+)?[ \t]*$/gm,
    (cocok, awalan, tautan, caption) => {
      if (idDariUrlYoutube(tautan)) return cocok;
      const src = escapeHtml(tautan.trim());
      const ket = caption ? caption.trim() : "";
      if (ket) {
        return `${awalan}<figure class="materi-gambar"><img src="${src}" alt="${escapeHtml(ket)}" loading="lazy" /><figcaption>${escapeHtml(ket)}</figcaption></figure>`;
      }
      const alt = isGeminiShareUrl(tautan) ? "Gambar Gemini" : "Gambar";
      return `${awalan}<img src="${src}" alt="${alt}" loading="lazy" />`;
    }
  );
}

export function markdownToHtml(rawContent, { gambar = [] } = {}) {
  const lines = preprocessGambar(
    preprocessGambarRingkas(
      preprocessYoutube(
        preprocessObsidianTabs(pangkasHeadingPertama(String(rawContent || "")))
      ),
      gambar
    )
  ).split(/\r?\n/);
  const out = [];
  let inDetails = false;
  let inCode = false;
  let codeLines = [];
  let listStack = [];
  let liTerbuka = false;
  let tableLines = [];
  let bqLines = [];

  const flushList = () => {
    if (!listStack.length) return;
    if (liTerbuka) {
      out.push("</li>");
      liTerbuka = false;
    }
    while (listStack.length) out.push(`</${listStack.pop().tag}>`);
  };

  const flushTable = () => {
    if (tableLines.length > 0) {
      out.push(renderTable(tableLines));
      tableLines = [];
    }
  };

  // Baris `>` bertetangga = satu blockquote; baris `>` kosong memecah paragraf (paritas marked)
  const flushBq = () => {
    if (!bqLines.length) return;
    const paras = [];
    let cur = [];
    for (const item of bqLines) {
      if (item === null) {
        if (cur.length) {
          paras.push(cur);
          cur = [];
        }
      } else {
        cur.push(item);
      }
    }
    if (cur.length) paras.push(cur);
    out.push(`<blockquote>${paras.map((p) => `<p>${p.join("\n")}</p>`).join("")}</blockquote>`);
    bqLines = [];
  };

  // Indentasi: 2 spasi = 1 satuan, 1 tab = 2 satuan
  const hitungIndent = (whitespace) => {
    let unit = 0;
    for (const ch of whitespace) unit += ch === "\t" ? 2 : 1;
    return unit;
  };

  // Item list baru: buka sublist bila lebih dalam, tutup level/item bila selevel (paritas marked).
  // nomorAwal ≠ 0 → <ol start="n"> (CommonMark: nomor item pertama, paritas marked).
  const bukaItem = (tag, indent, konten, nomorAwal = 0) => {
    const atributAwal = tag === "ol" && nomorAwal !== 1 ? ` start="${nomorAwal || 1}"` : "";
    let top = listStack[listStack.length - 1];
    if (!top || indent > top.indent) {
      listStack.push({ tag, indent });
      out.push(`<${tag}${atributAwal}>`);
    } else {
      while (listStack.length && listStack[listStack.length - 1].indent > indent) {
        if (liTerbuka) {
          out.push("</li>");
        }
        out.push(`</${listStack.pop().tag}>`);
        // Level induk kembali menjadi item terbuka
        liTerbuka = listStack.length > 0;
      }
      if (listStack.length) {
        if (liTerbuka) {
          out.push("</li>");
          liTerbuka = false;
        }
        top = listStack[listStack.length - 1];
        if (top.tag !== tag) {
          out.push(`</${listStack.pop().tag}>`);
          listStack.push({ tag, indent });
          out.push(`<${tag}${atributAwal}>`);
        }
      } else {
        listStack.push({ tag, indent });
        out.push(`<${tag}${atributAwal}>`);
      }
    }
    out.push(`<li>${barisList(konten)}`);
    liTerbuka = true;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Fenced code block
    if (/^```/.test(line.trim())) {
      flushList();
      flushTable();
      flushBq();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    // Blockquote
    const bqMatch = line.match(/^>\s?(.*)$/);
    if (bqMatch) {
      flushTable();
      flushList();
      bqLines.push(bqMatch[1].trim() ? renderInline(bqMatch[1]) : null);
      continue;
    }
    flushBq();

    // Table row
    if (/^\s*\|/.test(line)) {
      flushList();
      tableLines.push(line);
      continue;
    } else {
      flushTable();
    }

    // H1 -> Collapsible <details>
    const h1Match = line.match(/^#\s+(.+)$/);
    if (h1Match) {
      flushList();
      if (inDetails) {
        out.push("</div></details>");
      }
      const cleanTitle = h1Match[1].replace(/\*\*/g, "").replace(/__/g, "").trim();
      const id = slugify(cleanTitle);
      out.push(`<details class="materi-toggle" id="${id}">`);
      out.push(`<summary class="materi-toggle-summary"><span>${escapeHtml(cleanTitle)}</span></summary>`);
      out.push(`<div class="materi-toggle-content">`);
      inDetails = true;
      continue;
    }

    // H2-H6 -> Heading with id
    const hMatch = line.match(/^(#{2,6})\s+(.+)$/);
    if (hMatch) {
      flushList();
      const level = hMatch[1].length;
      const rawTitle = hMatch[2].trim();
      const plain = rawTitle.replace(/\*\*/g, "").replace(/__/g, "").trim();
      const id = slugify(plain);
      out.push(`<h${level} id="${id}">${renderInline(rawTitle)}</h${level}>`);
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_]){3,}\s*$/.test(line)) {
      flushList();
      out.push("<hr />");
      continue;
    }

    // Unordered / ordered list — bersarang berdasarkan indentasi (paritas marked)
    const ulMatch = line.match(/^(\s*)[-*+]\s+(.+)$/);
    const olMatch = ulMatch ? null : line.match(/^(\s*)(\d+)\.\s+(.+)$/);
    if (ulMatch || olMatch) {
      const m = ulMatch || olMatch;
      bukaItem(
        ulMatch ? "ul" : "ol",
        hitungIndent(m[1]),
        ulMatch ? m[2] : m[3],
        olMatch ? parseInt(olMatch[2], 10) : 0
      );
      continue;
    }

    // Span tab-indent setelah item list = lanjutan malas DI DALAM <li> terbuka (paritas marked)
    if (liTerbuka && /^\s*<span class="materi-tab-indent/.test(line)) {
      out.push(renderInline(line.trim()));
      continue;
    }

    flushList();

    if (!line.trim()) {
      continue;
    }

    // Embed mentah hasil preprocess lolos apa adanya (jangan dibungkus <p>)
    const trimmed = line.trim();
    if (/^<(?:div data-youtube="[A-Za-z0-9_-]+"|figure class="materi-gambar"|img )/.test(trimmed)) {
      if (listStack.length) {
        if (liTerbuka) {
          out.push("</li>");
          liTerbuka = false;
        }
        out.push(`<li>${trimmed}</li>`);
      } else {
        out.push(trimmed);
      }
      continue;
    }

    // HTML mentah (paritas marked): tag blok lolos langsung, tag inline dibungkus <p>
    if (/^<[A-Za-z]/.test(trimmed)) {
      if (listStack.length) {
        if (liTerbuka) {
          out.push("</li>");
          liTerbuka = false;
        }
        out.push(`<li>${trimmed}</li>`);
      } else if (BLOCK_TAG_RE.test(trimmed)) {
        out.push(trimmed);
      } else {
        out.push(`<p>${renderInline(trimmed)}</p>`);
      }
      continue;
    }

    out.push(`<p>${renderInline(line.trim())}</p>`);
  }

  flushList();
  flushTable();
  flushBq();
  if (inDetails) {
    out.push("</div></details>");
  }

  return out.join("\n");
}

/**
 * Perbaiki HTML lama yang tersimpan di KV (di-parse sebelum dukungan
 * :::youtube / !URL) saat dirender, tanpa perlu sync ulang. Idempoten:
 * HTML yang sudah benar lewat tanpa perubahan.
 */
export function postProcessMateriHtml(html) {
  let out = String(html || "");

  // <p>:::youtube ID</p> -> placeholder embed
  out = out.replace(
    /<p>\s*:::youtube\s+([A-Za-z0-9_-]+)\s*<\/p>/g,
    (_m, id) => `\n<div data-youtube="${id}"></div>\n`
  );

  // <p>https://youtu.be/ID</p> (dan varian watch/shorts/embed) -> placeholder embed
  out = out.replace(
    /<p>\s*(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})\s*<\/p>/g,
    (_m, id) => `\n<div data-youtube="${id}"></div>\n`
  );

  // <p>!URL caption</p> / <li>!URL</li> dari HTML lama -> gambar
  out = out.replace(
    /<(p|li)>!(https?:\/\/[^\s<]+)((?:[ \t]+[^<]*?)?)<\/\1>/g,
    (m, tag, tautan, caption) => {
      if (idDariUrlYoutube(tautan)) return m;
      const src = escapeHtml(tautan);
      const ket = (caption || "").trim();
      const isi = ket
        ? `<figure class="materi-gambar"><img src="${src}" alt="${escapeHtml(ket)}" loading="lazy" /><figcaption>${escapeHtml(ket)}</figcaption></figure>`
        : `<img src="${src}" alt="Gambar" loading="lazy" />`;
      return tag === "li" ? `<li>${isi}</li>` : isi;
    }
  );

  return out;
}
