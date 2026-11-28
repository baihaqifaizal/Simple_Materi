/**
 * HTML renderer for Cloudflare Worker KV-backed pages + /sync UI.
 */

import { escapeHtml } from "./markdown.js";

const BASE_CSS = `
  :root { --bg:#fafafa; --card:#ffffff; --fg:#18181b; --muted:#52525b; --border:#18181b; --primary:#2563eb; --primary-fg:#ffffff; --secondary:#facc15; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#09090b; --card:#18181b; --fg:#fafafa; --muted:#a1a1aa; --border:#e4e4e7; --primary:#3b82f6; --primary-fg:#ffffff; --secondary:#eab308; }
  }
  * { box-sizing: border-box; }
  body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:var(--bg); color:var(--fg); line-height:1.65; }
  a { color:var(--primary); }
  .wrap { max-width:52rem; margin:0 auto; padding:1.5rem 1rem 4rem; }
  .topbar { border-bottom:2px solid var(--border); background:var(--card); padding:.85rem 1rem; display:flex; justify-content:space-between; align-items:center; gap:1rem; }
  .topbar a { color:var(--fg); text-decoration:none; font-weight:800; }
  .card { border:3px solid var(--border); border-radius:14px; background:var(--card); padding:1.5rem; box-shadow:4px 4px 0 var(--border); }
  .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(240px, 1fr)); gap:1rem; margin-top:1.25rem; }
  .item-card { display:block; text-decoration:none; color:var(--fg); border:2px solid var(--border); border-radius:12px; background:var(--card); padding:1rem 1.15rem; box-shadow:3px 3px 0 var(--border); transition:transform .1s; }
  .item-card:hover { transform:translate(-1px,-1px); }
  .badge { display:inline-block; font-size:.72rem; font-weight:800; text-transform:uppercase; padding:.2rem .55rem; border:2px solid var(--border); border-radius:6px; background:var(--primary); color:var(--primary-fg); }
  .back { display:inline-block; margin-bottom:1rem; font-weight:700; text-decoration:none; padding:.35rem .75rem; border:2px solid var(--border); border-radius:8px; background:var(--card); color:var(--fg); }
  details.materi-toggle { border:2px solid var(--border); border-radius:10px; margin:1rem 0; background:var(--card); }
  summary.materi-toggle-summary { cursor:pointer; padding:.85rem 1rem; font-weight:800; font-size:1.1rem; }
  .materi-toggle-content { padding:0 1rem 1rem; border-top:1px solid color-mix(in srgb, var(--border) 20%, transparent); }
  .table-wrap { overflow-x:auto; margin:1rem 0; }
  table { width:100%; border-collapse:collapse; font-size:.92rem; }
  th, td { border:1.5px solid var(--border); padding:.5rem .65rem; text-align:left; }
  th { background:color-mix(in srgb, var(--primary) 14%, var(--card)); }
  blockquote { margin:1rem 0; padding:.6rem 1rem; border-left:4px solid var(--primary); background:color-mix(in srgb, var(--primary) 8%, var(--card)); border-radius:0 8px 8px 0; }
  pre { overflow-x:auto; padding:.85rem; border:2px solid var(--border); border-radius:8px; background:#111827; color:#f9fafb; }
  footer { border-top:2px solid var(--border); background:var(--card); padding:1.25rem 1rem; text-align:center; font-size:.82rem; color:var(--muted); }
`;

const HASH_SCRIPT = `
<script>
  (function () {
    function openHash() {
      var hash = window.location.hash ? window.location.hash.slice(1) : "";
      if (!hash) return;
      var el = document.getElementById(hash);
      if (!el) return;
      if (el.tagName.toLowerCase() === "details") {
        el.open = true;
      } else {
        var parent = el.closest("details");
        if (parent) parent.open = true;
      }
      setTimeout(function () {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    }
    window.addEventListener("DOMContentLoaded", openHash);
    window.addEventListener("hashchange", openHash);
  })();
</script>
`;

function layoutHtml({ title, siteTitle, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>${BASE_CSS}</style>
</head>
<body>
  <header class="topbar">
    <a href="/">${escapeHtml(siteTitle || "Simple Materi")}</a>
    <a href="/sync" style="font-size:.82rem; opacity:.8;">Sync Materi</a>
  </header>
  <main class="wrap">${bodyHtml}</main>
  <footer>manurhidma.my.id • <a href="/sync">Sync</a></footer>
  ${HASH_SCRIPT}
</body>
</html>`;
}

export function renderHomePage(site) {
  const { settings, pelajaran } = site;
  const cards = pelajaran
    .map(
      (p) => `
      <a class="item-card" href="/pelajaran/${escapeHtml(p.slug)}/">
        ${p.kelas ? `<span class="badge">Kelas ${escapeHtml(p.kelas)}</span>` : ""}
        <h3 style="margin:.5rem 0 .25rem;">${escapeHtml(p.judul)}</h3>
        <div style="font-size:.85rem; color:var(--muted);">${p.materi.length} materi</div>
      </a>`
    )
    .join("");

  return layoutHtml({
    title: settings.judulSitus || settings.namaGuru,
    siteTitle: settings.judulSitus || settings.namaGuru,
    bodyHtml: `
      <section class="card">
        <span class="badge">${escapeHtml(settings.namaGuru)}</span>
        <h1 style="margin:.6rem 0 .35rem;">${escapeHtml(settings.judulSitus || settings.namaGuru)}</h1>
        ${settings.deskripsi ? `<p style="margin:0; color:var(--muted);">${escapeHtml(settings.deskripsi)}</p>` : ""}
      </section>
      <h2 style="margin-top:2rem;">Pelajaran</h2>
      <div class="grid">${cards}</div>
    `,
  });
}

export function renderPelajaranPage(site, pel) {
  const { settings } = site;
  const list = pel.materi
    .map(
      (m, i) => `
      <a class="item-card" href="/materi/${escapeHtml(m.slug)}/">
        <span class="badge">#${i + 1}</span>
        <h3 style="margin:.45rem 0 0;">${escapeHtml(m.judul)}</h3>
      </a>`
    )
    .join("");

  return layoutHtml({
    title: `${pel.judul} — ${settings.namaGuru}`,
    siteTitle: settings.judulSitus || settings.namaGuru,
    bodyHtml: `
      <a class="back" href="/">← Kembali</a>
      <section class="card">
        ${pel.kelas ? `<span class="badge">Kelas ${escapeHtml(pel.kelas)}</span>` : ""}
        <h1 style="margin:.6rem 0 0;">${escapeHtml(pel.judul)}</h1>
      </section>
      <div class="grid">${list}</div>
    `,
  });
}

export function renderMateriPage(site, materi) {
  const { settings } = site;
  const backHref = materi.pelajaranSlug ? `/pelajaran/${escapeHtml(materi.pelajaranSlug)}/` : "/";
  const backLabel = materi.pelajaranJudul ? `← Kembali ke ${escapeHtml(materi.pelajaranJudul)}` : "← Kembali";

  return layoutHtml({
    title: `${materi.judul} — ${settings.namaGuru}`,
    siteTitle: settings.judulSitus || settings.namaGuru,
    bodyHtml: `
      <a class="back" href="${backHref}">${backLabel}</a>
      <header class="card" style="margin-bottom:1.5rem;">
        <span class="badge">${escapeHtml(settings.namaGuru)}</span>
        <h1 style="margin:.6rem 0 0;">${escapeHtml(materi.judul)}</h1>
      </header>
      <article>${materi.html}</article>
    `,
  });
}

export function renderSyncPage({ subdomain, status, message, result, savedFolderId = "" }) {
  return layoutHtml({
    title: `Sync Materi — ${subdomain}`,
    siteTitle: `Sync ${subdomain}`,
    bodyHtml: `
      <a class="back" href="/">← Kembali ke Halaman Guru</a>
      <section class="card">
        <span class="badge">On-Demand Sync</span>
        <h1 style="margin:.6rem 0 .5rem;">Sync Google Drive → Cloudflare</h1>
        ${
          message
            ? `<p style="padding:.75rem; border:2px solid var(--border); border-radius:8px; background:${
                status === "ok" ? "#dcfce7; color:#14532d;" : "#fee2e2; color:#7f1d1d;"
              }">${escapeHtml(message)}</p>`
            : ""
        }
        ${
          result
            ? `<p><strong>Waktu Sync:</strong> ${escapeHtml(result.syncedAt)}<br/>
               <strong>File .md tersinkron:</strong> ${result.fileCount} file<br/>
               <strong>Cache di-purge:</strong> ${result.purgedCount} URL</p>`
            : ""
        }
        <form method="GET" action="/sync" style="margin-top:1rem; display:flex; flex-direction:column; gap:.75rem;">
          <label style="font-weight:700;">Link atau ID Folder Google Drive
            <input type="text" name="folderId" value="${escapeHtml(savedFolderId)}" ${savedFolderId ? "" : "required"} placeholder="https://drive.google.com/drive/folders/... atau ID folder" style="width:100%; margin-top:.35rem; padding:.6rem; border:2px solid var(--border); border-radius:8px; font-size:1rem;" />
            <span style="display:block; margin-top:.25rem; font-size:.78rem; font-weight:500; color:var(--muted);">Pastikan folder Drive di-set "Anyone with the link can view". Cukup isi sekali, otomatis tersimpan.</span>
          </label>
          <label style="font-weight:700;">Token Sync
            <input type="password" name="token" required placeholder="Masukkan token sync..." style="width:100%; margin-top:.35rem; padding:.6rem; border:2px solid var(--border); border-radius:8px; font-size:1rem;" />
          </label>
          <button type="submit" style="padding:.7rem 1.2rem; font-weight:800; border:2px solid var(--border); border-radius:8px; background:var(--primary); color:var(--primary-fg); cursor:pointer;">Sync Sekarang</button>
        </form>
      </section>
    `,
  });
}
