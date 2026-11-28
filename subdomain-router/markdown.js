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
  return cleanName.replace(/^\d+_/, "");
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

export function markdownToHtml(rawContent) {
  const lines = String(rawContent || "").split(/\r?\n/);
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
      out.push(`<li>${renderInline(ulMatch[1])}</li>`);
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
      out.push(`<li>${renderInline(olMatch[1])}</li>`);
      continue;
    }

    flushList();

    if (!line.trim()) {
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
