/**
 * Lightweight Markdown -> HTML compiler for Cloudflare Worker (zero dependencies).
 * Matches Simple_Materi's slugify(), H1 collapsible <details>, and H2-H6 heading IDs.
 */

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
  const text = String(raw || "");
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

function renderInline(text) {
  let out = escapeHtml(text);
  // Inline code
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  // Images ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, url) => {
    const src = url.startsWith("gambar/") ? `/gambar/${url.slice(7)}` : url;
    return `<img src="${src}" alt="${alt}" loading="lazy" />`;
  });
  // Links [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => {
    const isInternal = href.startsWith("/") || href.startsWith("#");
    const targetAttr = isInternal ? "" : ' target="_blank" rel="noopener noreferrer"';
    return `<a href="${href}"${targetAttr}>${label}</a>`;
  });
  // Bold & italic
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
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

// Konten <li>: embed mentah hasil preprocess lolos tanpa di-escape
function barisList(konten) {
  if (/^<(?:div data-youtube=|figure class="materi-gambar"|img )/.test(konten)) return konten;
  return renderInline(konten);
}

// Baris tunggal !<url> [caption] -> <figure>/<img> (kecuali URL YouTube).
// Marker list (- / 1.) di depan diizinkan seperti perilaku sistem lama.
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
      const alt = /gemini\.google/i.test(tautan) ? "Gambar Gemini" : "Gambar";
      return `${awalan}<img src="${src}" alt="${alt}" loading="lazy" />`;
    }
  );
}

export function markdownToHtml(rawContent) {
  const lines = preprocessGambar(preprocessYoutube(rawContent)).split(/\r?\n/);
  const out = [];
  let inDetails = false;
  let inCode = false;
  let codeLines = [];
  let listType = null;
  let tableLines = [];

  const flushList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  const flushTable = () => {
    if (tableLines.length > 0) {
      out.push(renderTable(tableLines));
      tableLines = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Fenced code block
    if (/^```/.test(line.trim())) {
      flushList();
      flushTable();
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

    // Blockquote
    const bqMatch = line.match(/^>\s?(.*)$/);
    if (bqMatch) {
      flushList();
      out.push(`<blockquote><p>${renderInline(bqMatch[1])}</p></blockquote>`);
      continue;
    }

    // Unordered list
    const ulMatch = line.match(/^\s*[-*+]\s+(.+)$/);
    if (ulMatch) {
      if (listType !== "ul") {
        flushList();
        listType = "ul";
        out.push("<ul>");
      }
      out.push(`<li>${barisList(ulMatch[1])}</li>`);
      continue;
    }

    // Ordered list
    const olMatch = line.match(/^\s*\d+\.\s+(.+)$/);
    if (olMatch) {
      if (listType !== "ol") {
        flushList();
        listType = "ol";
        out.push("<ol>");
      }
      out.push(`<li>${barisList(olMatch[1])}</li>`);
      continue;
    }

    flushList();

    if (!line.trim()) {
      continue;
    }

    // Embed mentah hasil preprocess lolos apa adanya (jangan dibungkus <p>)
    const trimmed = line.trim();
    if (/^<(?:div data-youtube="[A-Za-z0-9_-]+"|figure class="materi-gambar"|img )/.test(trimmed)) {
      if (listType) {
        out.push(`<li>${trimmed}</li>`);
      } else {
        out.push(trimmed);
      }
      continue;
    }

    out.push(`<p>${renderInline(line.trim())}</p>`);
  }

  flushList();
  flushTable();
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
