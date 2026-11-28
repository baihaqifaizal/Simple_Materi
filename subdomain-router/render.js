/**
 * HTML renderer for Cloudflare Worker KV-backed pages + /sync UI.
 * Port visual dari desain Neubrutalism situs lama (Simple_Materi / boy).
 */

import { escapeHtml, postProcessMateriHtml } from "./markdown.js";

const FONT_CSS =
  "@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap');";

export const SITE_CSS = `
${FONT_CSS}
:root {
  color-scheme: light;
  --radius: 0.5rem;
  --background: #fdfbf7; --foreground: #121212;
  --card: #ffffff; --card-foreground: #121212;
  --primary: #ffeb3b; --primary-foreground: #121212;
  --secondary: #ff5252; --secondary-foreground: #ffffff;
  --tertiary: #2196f3;
  --muted: #f4f0e6; --muted-foreground: #404040;
  --border: #121212; --ring: #121212;
}
.dark {
  color-scheme: dark;
  --background: #141414; --foreground: #fdfbf7;
  --card: #1f1f1f; --card-foreground: #fdfbf7;
  --primary: #ffeb3b; --primary-foreground: #121212;
  --secondary: #ff5252; --secondary-foreground: #ffffff;
  --tertiary: #2196f3;
  --muted: #2a2a2a; --muted-foreground: #a3a3a3;
  --border: #ffffff; --ring: #ffeb3b;
}
/* Tema warna dinamis (data-tema) — default biru seperti situs lama */
[data-tema="biru"] { --primary: #2563eb; --primary-foreground: #ffffff; --ring: #2563eb; }
.dark[data-tema="biru"] { --primary: #3b82f6; --primary-foreground: #ffffff; --ring: #3b82f6; }
[data-tema="merah"] { --primary: #e11d48; --primary-foreground: #ffffff; --ring: #e11d48; }
.dark[data-tema="merah"] { --primary: #f43f5e; --primary-foreground: #ffffff; --ring: #f43f5e; }
[data-tema="kuning"] { --primary: #f59e0b; --primary-foreground: #121212; --ring: #f59e0b; }
.dark[data-tema="kuning"] { --primary: #fbbf24; --primary-foreground: #121212; --ring: #fbbf24; }
[data-tema="hijau"] { --primary: #059669; --primary-foreground: #ffffff; --ring: #059669; }
.dark[data-tema="hijau"] { --primary: #10b981; --primary-foreground: #121212; --ring: #10b981; }
[data-tema="ungu"] { --primary: #7c3aed; --primary-foreground: #ffffff; --ring: #7c3aed; }
.dark[data-tema="ungu"] { --primary: #8b5cf6; --primary-foreground: #ffffff; --ring: #8b5cf6; }
[data-tema="jingga"] { --primary: #ea580c; --primary-foreground: #ffffff; --ring: #ea580c; }
.dark[data-tema="jingga"] { --primary: #f97316; --primary-foreground: #ffffff; --ring: #f97316; }

* { box-sizing: border-box; }
html { scroll-behavior: smooth; font-size: 16px; }
@media (min-width: 768px) { html { font-size: 17px; } }
body {
  margin: 0; min-height: 100dvh; display: flex; flex-direction: column;
  background: var(--background); color: var(--foreground);
  font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;
  line-height: 1.6; -webkit-font-smoothing: antialiased;
}
a, button, summary { cursor: pointer; }
::selection { background: #ffeb3b; color: #121212; }
svg { width: 1em; height: 1em; flex-shrink: 0; }

/* ── Neubrutalist shadows ── */
.neu-shadow { box-shadow: 3px 3px 0 var(--border); }
.neu-shadow-lg { box-shadow: 5px 5px 0 var(--border); }
.neu-shadow-sm { box-shadow: 2px 2px 0 var(--border); }
.neu-btn { border: 2px solid var(--border); box-shadow: 3px 3px 0 var(--border); transition: transform .15s ease, box-shadow .15s ease; }
.neu-btn:hover { transform: translate(-1px,-1px); box-shadow: 4px 4px 0 var(--border); }
.neu-btn:active { transform: translate(2px,2px); box-shadow: 1px 1px 0 var(--border); }
.neu-card { border: 2.5px solid var(--border); box-shadow: 4px 4px 0 var(--border); transition: transform .15s ease, box-shadow .15s ease; }
.neu-card:hover { transform: translate(-2px,-2px); box-shadow: 6px 6px 0 var(--border); }

/* ── Header ── */
.site-header { position: sticky; top: 0; z-index: 50; border-bottom: 2px solid var(--border); background: var(--background); }
.hd-in { max-width: 56rem; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .75rem 1rem; }
.brand { display: flex; align-items: center; gap: .65rem; min-width: 0; text-decoration: none; color: var(--foreground); }
.brand-chip { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; border-radius: .375rem; border: 2px solid var(--border); background: var(--primary); color: var(--primary-foreground); box-shadow: 2px 2px 0 var(--border); font-size: 1.25rem; }
.brand-title { display: block; font-weight: 800; letter-spacing: -.01em; line-height: 1.2; }
.brand-sub { display: block; font-size: .75rem; font-weight: 700; color: var(--muted-foreground); line-height: 1.2; }
.theme-btn { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; border-radius: .375rem; background: var(--card); color: var(--foreground); font-size: 1rem; }
.icon-sun { display: none; } .dark .icon-sun { display: block; } .dark .icon-moon { display: none; }

/* ── Layout ── */
main { flex: 1; width: 100%; max-width: 56rem; margin: 0 auto; padding: 1.5rem 1rem 4rem; padding-bottom: calc(4rem + env(safe-area-inset-bottom)); }
main.narrow { max-width: 48rem; }
.site-footer { margin-top: auto; border-top: 2px solid var(--border); background: var(--card); }
.ft-in { max-width: 56rem; margin: 0 auto; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: .75rem; padding: 2rem 1rem; text-align: center; }
@media (min-width: 640px) { .ft-in { flex-direction: row; text-align: left; } }
.ft-title { margin: 0; font-size: .9rem; font-weight: 800; }
.ft-sub { margin: 0; font-size: .75rem; font-weight: 700; color: var(--muted-foreground); }
.ft-right { margin: 0; font-size: .75rem; font-weight: 700; color: var(--muted-foreground); }
.ft-right a, .ft-right span { color: var(--foreground); text-decoration: underline; text-underline-offset: 2px; }

/* ── Animasi ── */
@keyframes fadein { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
.anim-fadein { animation: fadein .4s ease-out both; }
@media (prefers-reduced-motion: reduce) { .anim-fadein { animation: none; } * { scroll-behavior: auto; } }

/* ── Banner profil (home) ── */
.banner { border-radius: 1rem; border: 3px solid var(--border); background: var(--card); padding: 1.5rem; box-shadow: 5px 5px 0 var(--border); }
@media (min-width: 640px) { .banner { padding: 2rem; } }
.banner-row { display: flex; flex-direction: column; align-items: flex-start; gap: 1.5rem; }
@media (min-width: 640px) { .banner-row { flex-direction: row; align-items: center; } }
.avatar-wrap { position: relative; flex-shrink: 0; }
.avatar { width: 6rem; height: 6rem; border-radius: 9999px; border: 3px solid var(--border); background: var(--muted); object-fit: cover; display: block; box-shadow: 3px 3px 0 var(--border); }
@media (min-width: 640px) { .avatar { width: 7rem; height: 7rem; } }
.avatar-chip { position: absolute; bottom: -.25rem; right: -.25rem; display: grid; place-items: center; width: 1.75rem; height: 1.75rem; border-radius: 9999px; border: 2px solid var(--border); background: var(--secondary); color: var(--secondary-foreground); box-shadow: 2px 2px 0 var(--border); font-size: .85rem; }
.banner-name { margin: 0; font-size: clamp(1.75rem, 5vw, 2.75rem); font-weight: 800; letter-spacing: -.025em; line-height: 1.1; }
.banner-desc { margin: .5rem 0 0; max-width: 36rem; font-size: .95rem; font-weight: 600; line-height: 1.6; color: var(--muted-foreground); }
.banner-txt { flex: 1; min-width: 0; }
.notif { margin-top: 1.5rem; border-radius: .75rem; border: 2px solid var(--border); background: color-mix(in srgb, var(--secondary) 12%, var(--card)); padding: 1rem 1.25rem; display: flex; align-items: flex-start; gap: .85rem; }
.notif-chip { display: grid; place-items: center; border-radius: .5rem; border: 2px solid var(--border); background: var(--secondary); color: var(--secondary-foreground); padding: .5rem; font-size: 1.15rem; flex-shrink: 0; box-shadow: 2px 2px 0 var(--border); }
.notif-title { margin: 0; font-size: .72rem; font-weight: 800; text-transform: uppercase; letter-spacing: .08em; }
.notif-body { margin: .25rem 0 0; font-size: .9rem; font-weight: 600; line-height: 1.6; color: color-mix(in srgb, var(--foreground) 90%, transparent); }

/* ── Chip / badge ── */
.chip { display: inline-flex; align-items: center; gap: .35rem; border-radius: .25rem; border: 2px solid var(--border); padding: .15rem .6rem; font-size: .72rem; font-weight: 800; text-transform: uppercase; }
.chip-primary { background: var(--primary); color: var(--primary-foreground); }
.chip-muted { background: var(--muted); color: var(--foreground); font-weight: 700; text-transform: none; }

/* ── Section heading ── */
.section { margin-top: 2.5rem; }
.section-head { display: flex; align-items: center; justify-content: space-between; gap: .75rem; margin-bottom: 1.25rem; }
.section-title { margin: 0; display: flex; align-items: center; gap: .6rem; font-size: clamp(1.25rem, 3vw, 1.6rem); font-weight: 800; letter-spacing: -.02em; }
.section-title svg { color: var(--primary); font-size: 1.6rem; }
.section-meta { font-size: .75rem; font-weight: 700; color: var(--muted-foreground); }

/* ── Kartu pelajaran & materi ── */
.grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
@media (min-width: 640px) { .grid { grid-template-columns: 1fr 1fr; gap: 1.25rem; } }
.pel-card, .mat-card { position: relative; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; border-radius: .75rem; padding: 1.25rem; text-decoration: none; color: var(--foreground); background: var(--card); }
@media (min-width: 640px) { .pel-card, .mat-card { padding: 1.5rem; } }
.pel-card:hover, .mat-card:hover { transform: translate(-2px,-2px); box-shadow: 6px 6px 0 var(--border); }
.card-kelas-x { background-color: #ffeb3b1c; } .card-kelas-xi { background-color: #ff52521a; } .card-kelas-xii { background-color: #2196f31a; }
.dark .card-kelas-x { background-color: #ffeb3b12; } .dark .card-kelas-xi { background-color: #ff525212; } .dark .card-kelas-xii { background-color: #2196f312; }
.big-num { pointer-events: none; position: absolute; right: .5rem; bottom: -.5rem; user-select: none; font-weight: 800; color: color-mix(in srgb, var(--foreground) 14%, transparent); line-height: 1; letter-spacing: -.05em; font-size: clamp(5rem, 16vw, 7.5rem); }
.card-top { position: relative; display: flex; align-items: center; justify-content: space-between; gap: .75rem; }
.buka { display: inline-flex; align-items: center; gap: .25rem; font-size: .72rem; font-weight: 800; text-transform: uppercase; transition: transform .15s ease; }
.pel-card:hover .buka, .mat-card:hover .buka { transform: translate(2px,-2px); }
.card-mid { position: relative; margin: .75rem 0; }
.pel-title { margin: 0; font-size: clamp(1.25rem, 3vw, 1.5rem); font-weight: 800; line-height: 1.3; letter-spacing: -.02em; transition: color .15s ease; }
.mat-title { margin: 0; font-size: 1.1rem; font-weight: 800; line-height: 1.35; letter-spacing: -.02em; transition: color .15s ease; }
.pel-card:hover .pel-title, .mat-card:hover .mat-title { color: var(--primary); }
.card-foot { position: relative; padding-top: .25rem; display: flex; align-items: center; justify-content: space-between; font-size: .72rem; font-weight: 700; color: var(--muted-foreground); }
.card-foot span { display: inline-flex; align-items: center; gap: .35rem; }

/* ── Halaman pelajaran/materi ── */
.page-head { margin-top: 1.5rem; border-radius: 1rem; border: 3px solid var(--border); background: var(--card); padding: 1.5rem; box-shadow: 5px 5px 0 var(--border); }
@media (min-width: 640px) { .page-head { padding: 2rem; } }
.head-chips { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.head-count { font-size: .75rem; font-weight: 700; color: var(--muted-foreground); }
.page-title { margin: 1rem 0 0; font-size: clamp(1.75rem, 5vw, 2.75rem); font-weight: 800; letter-spacing: -.025em; line-height: 1.1; }
.page-desc { margin: .5rem 0 0; font-size: .95rem; font-weight: 600; color: var(--muted-foreground); }
.empty { border-radius: .75rem; border: 3px dashed var(--border); background: var(--card); padding: 2.5rem 1rem; text-align: center; font-weight: 800; }

/* ── Tombol kembali (statis + sticky) ── */
.back-wrap { position: relative; z-index: 40; }
.back-btn { display: inline-flex; align-items: center; gap: .5rem; min-height: 2.75rem; border-radius: .375rem; background: var(--card); color: var(--foreground); padding: .5rem 1rem; font-size: .72rem; font-weight: 800; text-transform: uppercase; text-decoration: none; }
.back-sticky { position: fixed; top: 4.5rem; left: 0; right: 0; z-index: 40; pointer-events: none; padding-top: 1rem; transform: translateY(-1rem); opacity: 0; transition: transform .3s ease-out, opacity .3s ease-out; }
.back-sticky.show { transform: translateY(0); opacity: 1; }
.back-sticky-in { max-width: 48rem; margin: 0 auto; padding: 0 1rem; }
.back-sticky .back-btn { pointer-events: auto; }

/* ── Prose (konten materi) ── */
.prose { color: var(--foreground); line-height: 1.75; margin-top: 2rem; }
.prose :is(h1, h2, h3, h4) { color: var(--foreground); letter-spacing: -.025em; font-weight: 800; }
.prose h2 { font-size: clamp(1.28rem, 3.8vw, 1.55rem); font-weight: 800; margin: 1.75em 0 .65em; line-height: 1.3; display: flex; align-items: center; gap: .5rem; }
.prose h2::before { content: ""; display: inline-block; width: .35rem; height: 1.15em; background: var(--primary); border-radius: 9999px; flex-shrink: 0; }
.prose h3 { font-size: 1.12rem; font-weight: 700; margin: 1.4em 0 .45em; line-height: 1.35; opacity: .92; }
.prose h4 { font-size: 1.02rem; font-weight: 700; margin: 1.2em 0 .35em; opacity: .85; }
.prose p { margin: 1.15em 0; }
.prose ul, .prose ol { margin: 1.25em 0; padding-left: 1.25rem; }
.prose li { margin: .35rem 0; line-height: 1.6; }
.prose li::marker { font-weight: 800; color: var(--foreground); }
.prose img { border-radius: var(--radius); border: 2px solid var(--border); box-shadow: 4px 4px 0 var(--border); margin-block: 1.5em; max-width: 100%; height: auto; cursor: zoom-in; }
.prose figure.materi-gambar { margin: 1.5em 0; }
.prose figure.materi-gambar img { margin-block: 0; }
.prose figcaption { margin-top: .5rem; font-size: .85rem; font-weight: 600; color: var(--muted-foreground); text-align: center; }
.prose table { width: 100%; text-align: left; border-collapse: separate; border-spacing: 0; font-size: .9rem; margin-block: 1.5em; border: 2px solid var(--border); border-radius: var(--radius); overflow: hidden; box-shadow: 3px 3px 0 var(--border); }
.prose th { padding: .75rem 1rem; background: var(--primary); color: var(--primary-foreground); border-bottom: 2px solid var(--border); font-weight: 800; }
.prose td { padding: .75rem 1rem; border-bottom: 1.5px solid var(--border); background: var(--card); }
.prose tr:last-child td { border-bottom: none; }
.prose pre { background: var(--card); color: var(--card-foreground); border: 2px solid var(--border); border-radius: var(--radius); box-shadow: 3px 3px 0 var(--border); padding: 1rem 1.2rem; font-size: .88rem; overflow-x: auto; }
.prose pre code { color: inherit; background: transparent; padding: 0; border: none; font-weight: 500; }
.prose code:not(pre code) { background: var(--primary); color: var(--primary-foreground); padding: .2em .4em; border: 1.5px solid var(--border); border-radius: .3rem; font-size: .85em; font-weight: 700; }
.prose a { color: var(--foreground); font-weight: 700; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; }
.prose a:hover { background: var(--primary); }
.prose blockquote { border: 2px solid var(--border); background: var(--card); box-shadow: 3px 3px 0 var(--border); border-radius: var(--radius); padding: 1rem 1.25rem; margin-block: 1.5em; font-style: normal; font-weight: 500; }
.prose blockquote p:first-of-type { margin-top: 0; }
.prose blockquote p:last-of-type { margin-bottom: 0; }
.prose hr { border: 0; border-top: 2.5px solid var(--border); margin-block: 2.5em; }

/* ── Toggle heading (#) ── */
details.materi-toggle { margin: 2rem 0 1.25rem; }
details.materi-toggle summary.materi-toggle-summary { display: flex; align-items: center; gap: .6rem; font-size: clamp(1.4rem, 4vw, 1.8rem); font-weight: 800; line-height: 1.25; letter-spacing: -.025em; cursor: pointer; user-select: none; list-style: none; transition: opacity .15s ease; }
details.materi-toggle summary.materi-toggle-summary:hover { opacity: .8; }
details.materi-toggle summary.materi-toggle-summary::-webkit-details-marker { display: none; }
details.materi-toggle summary.materi-toggle-summary::before { content: ""; display: inline-block; width: .65rem; height: .65rem; border-top: 3px solid var(--foreground); border-right: 3px solid var(--foreground); transform: rotate(45deg); transition: transform .2s cubic-bezier(.4,0,.2,1); flex-shrink: 0; margin-right: .2rem; }
details.materi-toggle[open] > summary.materi-toggle-summary::before { transform: rotate(135deg); }
details.materi-toggle .materi-toggle-content { margin-top: .75rem; }
details.materi-toggle .materi-toggle-content > :first-child { margin-top: 0; }

/* ── YouTube click-to-play ── */
.yt-embed { position: relative; display: block; width: 100%; aspect-ratio: 16/9; margin: 1.5rem auto; border-radius: .5rem; border: 2px solid var(--border); box-shadow: 3px 3px 0 var(--border); overflow: hidden; padding: 0; background: var(--card) center/cover no-repeat; cursor: pointer; }
.yt-embed .yt-shade { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0,0,0,.25); transition: background .15s ease; }
.yt-embed:hover .yt-shade { background: rgba(0,0,0,.35); }
.yt-play { display: grid; place-items: center; width: 3.5rem; height: 3.5rem; border-radius: .5rem; border: 2px solid var(--border); background: var(--primary); color: var(--primary-foreground); box-shadow: 3px 3px 0 var(--border); font-size: 1.5rem; transition: transform .15s ease; }
.yt-embed:hover .yt-play { transform: scale(1.05); }
.yt-embed iframe { width: 100%; height: 100%; border: 0; display: block; }

/* ── Zoom gambar ── */
.zoom-overlay { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; background: rgba(0,0,0,.8); padding: 1rem; cursor: zoom-out; }
.zoom-img { max-height: 90dvh; max-width: 96vw; border-radius: .5rem; border: 3px solid var(--border); background: var(--card); object-fit: contain; }
.zoom-close { position: absolute; top: 1rem; right: 1rem; display: grid; place-items: center; width: 2.75rem; height: 2.75rem; border-radius: .5rem; border: 3px solid var(--border); background: var(--card); color: var(--foreground); box-shadow: 3px 3px 0 #000; font-size: 1.15rem; }

/* ── Form (halaman sync) ── */
.field { display: block; font-weight: 700; font-size: .9rem; }
.field input { width: 100%; margin-top: .35rem; padding: .6rem .75rem; border: 2px solid var(--border); border-radius: .375rem; font-size: 1rem; font-family: inherit; background: var(--background); color: var(--foreground); }
.hint { display: block; margin-top: .3rem; font-size: .78rem; font-weight: 500; color: var(--muted-foreground); }
.sync-msg { padding: .75rem 1rem; border: 2px solid var(--border); border-radius: .375rem; margin: .25rem 0 1rem; font-weight: 600; font-size: .9rem; }
.sync-msg.ok { background: #dcfce7; color: #14532d; }
.sync-msg.err { background: #fee2e2; color: #7f1d1d; }
.dark .sync-msg.ok { background: #14532d; color: #dcfce7; }
.dark .sync-msg.err { background: #7f1d1d; color: #fee2e2; }
.stat-list { margin: .5rem 0 0; padding: 0; list-style: none; font-size: .88rem; }
.stat-list li { display: flex; justify-content: space-between; gap: 1rem; padding: .4rem 0; border-bottom: 1.5px solid color-mix(in srgb, var(--border) 25%, transparent); }
.stat-list li:last-child { border-bottom: none; }
.stat-list b { font-variant-numeric: tabular-nums; }

/* ─── Paritas tampilan engine lama ─── */
/* Counter "N Pelajaran": kotak mono ber-border (page.tsx:81-83) */
.count-box { display: inline-block; border-radius: .25rem; border: 2px solid var(--border); background: var(--card); padding: .25rem .75rem; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; font-size: .75rem; font-weight: 800; color: var(--foreground); box-shadow: 3px 3px 0 var(--border); }

/* Rata kanan-kiri teks prose; heading tetap kiri (globals.css:582-597) */
.prose p, .prose li, .prose blockquote { text-align: justify; text-justify: inter-word; }
.prose :is(h1, h2, h3, h4, h5, h6) { text-align: left; }

/* Tint badge per kelas (globals.css:240-251) */
.badge-kelas-x { background-color: #ffeb3b30; }
.badge-kelas-xi { background-color: #ff525228; }
.badge-kelas-xii { background-color: #2196f328; }
.dark .badge-kelas-x { background-color: #ffeb3b22; }
.dark .badge-kelas-xi { background-color: #ff525222; }
.dark .badge-kelas-xii { background-color: #2196f322; }

/* Tab indentation di bawah poin list item (globals.css:555-580) */
.materi-tab-indent { display: block; margin-top: 0.3rem; margin-bottom: 0.2rem; padding-left: 1.25rem; border-left: 2px solid rgba(0, 0, 0, 0.12); line-height: 1.6; }
.dark .materi-tab-indent { border-left-color: rgba(255, 255, 255, 0.15); }
.materi-tab-indent.lvl-2 { padding-left: 2.25rem; border-left-width: 3px; }
.materi-tab-indent.lvl-3 { padding-left: 3.25rem; }
.materi-tab-indent.lvl-4 { padding-left: 4.25rem; }

/* Empty state home: dua baris teks (globals.css home) */
.empty p { margin: 0; }
.empty .empty-hint { display: block; margin-top: .25rem; font-size: .875rem; font-weight: 600; color: var(--muted-foreground); }

/* Padding atas main di layar lebar (home pt-10, halaman lain pt-8) */
@media (min-width: 640px) { main { padding-top: 2rem; } main.home-pad { padding-top: 2.5rem; } }
`;

const NOFLASH_SCRIPT = `
<script>
  (function () {
    try {
      var t = localStorage.getItem("tema");
      if (t === "dark") document.documentElement.classList.add("dark");
    } catch (e) {}
  })();
</script>`;

const UI_SCRIPT = `
<script>
  (function () {
    // ── Toggle tema ──
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.addEventListener("click", function () {
        var jadi = !document.documentElement.classList.contains("dark");
        document.documentElement.classList.toggle("dark", jadi);
        try { localStorage.setItem("tema", jadi ? "dark" : "light"); } catch (e) {}
      });
    }

    // ── Tombol kembali: muncul menempel saat scroll ke atas ──
    var wrap = document.querySelector("[data-back]");
    if (wrap) {
      var sticky = wrap.querySelector(".back-sticky");
      var lastY = 0;
      window.addEventListener("scroll", function () {
        var y = window.scrollY;
        var naik = y < lastY;
        var lewat = y > (wrap.offsetTop + wrap.offsetHeight || 120);
        if (sticky) sticky.classList.toggle("show", naik && lewat);
        lastY = y;
      }, { passive: true });
    }

    // ── Buka hash terkait (details + scroll) ──
    function openHash() {
      var hash = window.location.hash ? window.location.hash.slice(1) : "";
      if (!hash) return;
      var el = document.getElementById(hash);
      if (!el) return;
      if (el.tagName.toLowerCase() === "details") el.open = true;
      var parent = el.closest ? el.closest("details") : null;
      if (parent) parent.open = true;
      setTimeout(function () { el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 80);
    }
    window.addEventListener("hashchange", openHash);
    openHash();

    // ── Zoom gambar materi ──
    var article = document.querySelector("article.prose");
    if (article) {
      article.addEventListener("click", function (e) {
        var img = e.target && e.target.closest ? e.target.closest("img") : null;
        if (!img || !article.contains(img)) return;
        e.preventDefault();
        bukaZoom(img.getAttribute("src") || "", img.getAttribute("alt") || "");
      });
    }
    function bukaZoom(src, alt) {
      var ov = document.createElement("div");
      ov.className = "zoom-overlay";
      ov.setAttribute("role", "dialog");
      ov.setAttribute("aria-modal", "true");
      ov.innerHTML =
        '<button type="button" class="zoom-close" aria-label="Tutup perbesaran gambar">\\u2715</button>' +
        '<img class="zoom-img" src="' + src.replace(/"/g, "%22") + '" alt="' + (alt || "").replace(/"/g, "%22") + '">';
      function tutup() {
        ov.remove();
        document.body.style.overflow = "";
        document.removeEventListener("keydown", esc);
      }
      function esc(e) { if (e.key === "Escape") tutup(); }
      ov.addEventListener("click", tutup);
      ov.querySelector(".zoom-img").addEventListener("click", function (e) { e.stopPropagation(); });
      ov.querySelector(".zoom-close").addEventListener("click", function (e) { e.stopPropagation(); tutup(); });
      document.addEventListener("keydown", esc);
      document.body.appendChild(ov);
      document.body.style.overflow = "hidden";
    }

    // ── YouTube click-to-play (thumbnail dulu, iframe saat diklik) ──
    document.querySelectorAll("div[data-youtube]").forEach(function (el) {
      var id = el.getAttribute("data-youtube");
      if (!id) return;
      el.className = "yt-embed";
      el.style.backgroundImage = "url(https://i.ytimg.com/vi/" + id + "/hqdefault.jpg)";
      el.setAttribute("role", "button");
      el.setAttribute("aria-label", "Tonton video materi");
      el.innerHTML = '<span class="yt-shade"><span class="yt-play">\\u25B6</span></span>';
      el.addEventListener("click", function () {
        var iframe = document.createElement("iframe");
        iframe.src = "https://www.youtube-nocookie.com/embed/" + id + "?rel=0&autoplay=1";
        iframe.title = "Video materi";
        iframe.allow = "autoplay; encrypted-media; picture-in-picture";
        iframe.allowFullscreen = true;
        iframe.loading = "lazy";
        el.replaceChildren(iframe);
        el.removeAttribute("role");
        el.removeAttribute("aria-label");
      });
    });
  })();
</script>`;

/* ── Ikon (lucide, inline SVG) ── */
const ICONS = {
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  sparkles: '<path d="M9.9 4.2 11 1l1.1 3.2a2 2 0 0 0 1.3 1.3L15.5 6.6l-3.2 1.1a2 2 0 0 0-1.3 1.3L9.9 12.2 8.8 9a2 2 0 0 0-1.3-1.3L4.3 6.6l3.2-1.1a2 2 0 0 0 1.4-1.3z"/><path d="M18 14l.7 2.1a1 1 0 0 0 .7.7l2.1.7-2.1.7a1 1 0 0 0-.7.7L18 21l-.7-2.1a1 1 0 0 0-.7-.7l-2.1-.7 2.1-.7a1 1 0 0 0 .7-.7z"/>',
  upRight: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  grad: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16c6 3 6 3 12 0v-3.5"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

/* ── Teks bertaut: URL & [label](url) jadi tautan (port lib/tautan.ts) ── */
const TLD = "com|net|org|id|io|dev|app|co|edu|gov|sch|ac|my|web|site|online|tech|info|biz|xyz|me|tv|us|uk|sg|au|jp|kr|cn|in|de|fr|nl|ru|br|ca|ly|to|gg|so|sh|ai|cloud|page|blog|store|shop";
const POLA_TAUTAN = new RegExp(
  String.raw`\[([^\]]+)\]\(((?:https?:\/\/|www\.)[^\s)]+|(?:[a-z0-9-]+\.)+(?:${TLD})(?:\/[^\s)]*)?)\)` +
    "|" +
    String.raw`(?:https?:\/\/|www\.)[^\s<>"']+|(?:[a-z0-9-]+\.)+(?:${TLD})(?:\/[^\s<>"']*)?`,
  "gi"
);

function potongBuntut(url) {
  let hasil = url;
  while (/[.,;:!?]$/.test(hasil)) hasil = hasil.slice(0, -1);
  while (hasil.endsWith(")")) {
    const buka = (hasil.match(/\(/g) || []).length;
    const tutup = (hasil.match(/\)/g) || []).length;
    if (buka >= tutup) break;
    hasil = hasil.slice(0, -1);
  }
  return hasil;
}

function rapikanHref(url) {
  const bersih = url.trim();
  if (!bersih) return null;
  if (/^https?:\/\//i.test(bersih)) {
    try {
      const parsed = new URL(bersih);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
      return parsed.toString();
    } catch {
      return null;
    }
  }
  if (/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/|$)/i.test(bersih)) return `https://${bersih}`;
  return null;
}

function escapeAttr(s) {
  return escapeHtml(String(s)).replace(/'/g, "&#39;");
}

function teksBertaut(teks) {
  const hasil = [];
  let posisi = 0;
  for (const cocok of String(teks || "").matchAll(POLA_TAUTAN)) {
    const mulai = cocok.index ?? 0;
    const mentah = cocok[0];
    const label = cocok[1];
    const alamat = potongBuntut(cocok[2] ?? mentah);
    const href = rapikanHref(alamat);
    if (!href) continue;
    if (mulai > posisi) hasil.push(escapeHtml(teks.slice(posisi, mulai)));
    hasil.push(
      `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer" style="font-weight:700;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:2px;word-break:break-word;">${escapeHtml(label ?? alamat)}</a>`
    );
    posisi = label ? mulai + mentah.length : mulai + alamat.length;
  }
  if (posisi < String(teks || "").length) hasil.push(escapeHtml(teks.slice(posisi)));
  return hasil.length > 0 ? hasil.join("") : escapeHtml(teks || "");
}

function namaGuruTampil(nama) {
  return /^(Pak|Bu) /.test(nama) ? nama : `Pak ${nama}`;
}

/* Palet tema guru — nilai persis lib/theme.ts */
const PALET_TEMA = ["biru", "merah", "kuning", "hijau", "ungu", "jingga"];

function temaValid(input) {
  return PALET_TEMA.includes(input) ? input : "biru";
}

function badge(text, extraClass = "") {
  return `<span class="chip chip-primary ${extraClass}">${text}</span>`;
}

function backButton(href, label) {
  const safeHref = escapeAttr(href);
  const safeLabel = escapeHtml(label);
  return `
    <div class="back-wrap" data-back>
      <a class="neu-btn back-btn" href="${safeHref}">${icon("arrowLeft")} ${safeLabel}</a>
      <div class="back-sticky">
        <div class="back-sticky-in">
          <a class="neu-btn back-btn" href="${safeHref}">${icon("arrowLeft")} ${safeLabel}</a>
        </div>
      </div>
    </div>`;
}

function layoutHtml({ title, description = "", site, bodyHtml, narrow = false, homePad = false }) {
  const settings = site?.settings || {};
  return `<!DOCTYPE html>
<html lang="id" data-tema="${temaValid(settings.temaWarna)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeAttr(description || "")}" />
<style>${SITE_CSS}</style>
${NOFLASH_SCRIPT}
</head>
<body>
<header class="site-header">
  <div class="hd-in">
    <a class="brand" href="/">
      <span class="brand-chip">${icon("book")}</span>
      <span class="brand-txt">
        <span class="brand-title">Materi</span>
        <span class="brand-sub">MA Nurul Hidayah Majalangu</span>
      </span>
    </a>
    <button type="button" id="theme-toggle" class="neu-btn theme-btn" aria-label="Ganti tema gelap/terang">
      <span class="icon-moon">${icon("moon")}</span><span class="icon-sun">${icon("sun")}</span>
    </button>
  </div>
</header>
<main class="${narrow ? "narrow" : ""}${homePad ? " home-pad" : ""}">${bodyHtml}</main>
<footer class="site-footer">
  <div class="ft-in">
    <div>
      <p class="ft-title">Materi</p>
      <p class="ft-sub">MA Nurul Hidayah Majalangu</p>
    </div>
    <p class="ft-right"><span>manurhidma.my.id</span> &bull; <a href="/sync">Sync</a></p>
  </div>
</footer>
${UI_SCRIPT}
</body>
</html>`;
}

export function renderHomePage(site) {
  const { settings, pelajaran } = site;
  const nama = namaGuruTampil(settings.namaGuru || "Guru");
  const fotoSrc = settings.fotoProfil
    ? /^https?:\/\//i.test(settings.fotoProfil)
      ? settings.fotoProfil
      : `/gambar/${settings.fotoProfil}`
    : "";

  const cards = (pelajaran || [])
    .map((p, i) => {
      const kelasClass = p.kelas && ["X", "XI", "XII"].includes(p.kelas) ? `card-kelas-${p.kelas.toLowerCase()}` : "";
      const delay = Math.min(i * 0.04, 0.4);
      const delayStyle = delay > 0 ? ` style="animation-delay:${delay}s"` : "";
      return `
      <a class="neu-card pel-card ${kelasClass} anim-fadein"${delayStyle} href="/pelajaran/${escapeHtml(p.slug)}/">
        ${p.kelas ? `<span class="big-num" aria-hidden="true">${escapeHtml(p.kelas)}</span>` : ""}
        <div class="card-top">
          ${p.kelas ? badge(`Kelas ${escapeHtml(p.kelas)}`) : badge(`#${String(i + 1).padStart(2, "0")}`)}
          <span class="buka">Buka ${icon("upRight")}</span>
        </div>
        <div class="card-mid"><h2 class="pel-title">${escapeHtml(p.judul)}</h2></div>
        <div class="card-foot"><span>${icon("book")} ${p.materi.length} BAB</span></div>
      </a>`;
    })
    .join("");

  return layoutHtml({
    title: settings.judulSitus || settings.namaGuru || "Materi",
    description: settings.deskripsi || "",
    site,
    homePad: true,
    bodyHtml: `
    <section class="banner anim-fadein">
      <div class="banner-row">
        ${
          fotoSrc
            ? `<div class="avatar-wrap">
                 <img class="avatar" src="${escapeHtml(fotoSrc)}" alt="${escapeAttr(nama)}" />
                 <span class="avatar-chip">${icon("sparkles")}</span>
               </div>`
            : ""
        }
        <div class="banner-txt">
          <h1 class="banner-name">${escapeHtml(nama)}</h1>
          <p class="banner-desc">${teksBertaut(settings.deskripsi || `Portal materi dan tugas siswa untuk pelajaran ${nama}`)}</p>
        </div>
      </div>
      ${
        settings.pemberitahuan
          ? `<div class="notif">
               <div class="notif-chip">${icon("megaphone")}</div>
               <div>
                 <h2 class="notif-title">Pemberitahuan Guru</h2>
                 <p class="notif-body">${teksBertaut(settings.pemberitahuan)}</p>
               </div>
             </div>`
          : ""
      }
    </section>
    <section class="section">
      <div class="section-head">
        <h2 class="section-title">${icon("book")} Pelajaran</h2>
        <span class="count-box">${(pelajaran || []).length} Pelajaran</span>
      </div>
      ${
        (pelajaran || []).length === 0
          ? `<div class="empty"><p>Belum ada pelajaran</p><span class="empty-hint">Atur daftar pelajaran di settings.json pada folder Drive guru.</span></div>`
          : `<div class="grid">${cards}</div>`
      }
    </section>`,
  });
}

export function renderPelajaranPage(site, pel) {
  const { settings } = site;
  const cards = (pel.materi || [])
    .map(
      (m, i) => {
        const delay = Math.min(i * 0.04, 0.4);
        const delayStyle = delay > 0 ? ` style="animation-delay:${delay}s"` : "";
        return `
      <a class="neu-card mat-card anim-fadein"${delayStyle} href="/materi/${escapeHtml(m.slug)}/">
        <div class="card-top">
          ${badge(`#${String(i + 1).padStart(2, "0")}`)}
          <span class="buka">Buka Materi ${icon("upRight")}</span>
        </div>
        <div class="card-mid"><h2 class="mat-title">${escapeHtml(m.judul)}</h2></div>
      </a>`;
      }
    )
    .join("");

  const n = (pel.materi || []).length;

  return layoutHtml({
    title: `${pel.judul} — Materi Pelajaran`,
    description: `Daftar materi untuk ${pel.judul}`,
    site,
    bodyHtml: `
    ${backButton("/", "Kembali ke halaman utama")}
    <header class="page-head anim-fadein">
      <div class="head-chips">
        ${badge(`${icon("grad")} Pelajaran`)}
        <span class="head-count">${n} Materi Pembelajaran</span>
      </div>
      <h1 class="page-title">${escapeHtml(pel.judul)}</h1>
      <p class="page-desc">Pilih salah satu materi di bawah ini untuk mulai membaca modul dan mengerjakan latihan.</p>
    </header>
    <section class="section">
      <div class="section-head">
        <h2 class="section-title">${icon("book")} Daftar Materi</h2>
        <span class="section-meta">Urut Pembelajaran</span>
      </div>
      ${n === 0 ? `<div class="empty">Belum ada materi untuk pelajaran ini.</div>` : `<div class="grid">${cards}</div>`}
    </section>`,
  });
}

export function renderMateriPage(site, materi) {
  const { settings } = site;
  const backHref = materi.pelajaranSlug ? `/pelajaran/${escapeHtml(materi.pelajaranSlug)}/` : "/";
  const backLabel = materi.pelajaranJudul ? `Kembali ke ${materi.pelajaranJudul}` : "Kembali";

  return layoutHtml({
    title: materi.judul || "Materi",
    description: materi.ringkasan || "",
    site,
    narrow: true,
    bodyHtml: `
    ${backButton(backHref, backLabel)}
    <header class="page-head anim-fadein">
      <div class="head-chips">
        ${badge(`${icon("user")} ${escapeHtml(settings.namaGuru || "Guru")}`)}
        ${materi.tanggal ? `<span class="chip chip-muted">${icon("calendar")} ${escapeHtml(materi.tanggal)}</span>` : ""}
      </div>
      <h1 class="page-title">${escapeHtml(materi.judul)}</h1>
    </header>
    <article class="prose anim-fadein">${postProcessMateriHtml(materi.html)}</article>`,
  });
}

export function renderSyncPage({ subdomain, status, message, result, savedFolderId = "" }) {
  return layoutHtml({
    title: `Sync Materi — ${subdomain}`,
    site: { settings: {} },
    narrow: true,
    bodyHtml: `
    ${backButton("/", "Kembali ke Halaman Guru")}
    <header class="page-head anim-fadein">
      <div class="head-chips">${badge("On-Demand Sync")}</div>
      <h1 class="page-title">Sync Google Drive &rarr; Cloudflare</h1>
      <p class="page-desc">Sinkronkan materi dari folder Google Drive ke situs ini.</p>
    </header>
    <section style="margin-top:1.5rem">
      ${
        message
          ? `<div class="sync-msg ${status === "ok" ? "ok" : "err"}">${escapeHtml(message)}</div>`
          : ""
      }
      ${
        result
          ? `<ul class="stat-list">
               <li><span>Waktu Sync</span><b>${escapeHtml(result.syncedAt || "-")}</b></li>
               <li><span>File .md tersinkron</span><b>${result.fileCount ?? 0} file</b></li>
               ${result.gambarCount != null ? `<li><span>Gambar tersedia</span><b>${result.gambarCount} file</b></li>` : ""}
               <li><span>Cache di-purge</span><b>${result.purgedCount ?? 0} URL</b></li>
             </ul>`
          : ""
      }
      <form method="GET" action="/sync" class="card neu-card" style="margin-top:1rem;padding:1.25rem;display:flex;flex-direction:column;gap:1rem">
        <label class="field">Link atau ID Folder Google Drive
          <input type="text" name="folderId" value="${escapeAttr(savedFolderId)}" ${savedFolderId ? "" : "required"} placeholder="https://drive.google.com/drive/folders/... atau ID folder" />
          <span class="hint">Pastikan folder Drive di-set "Anyone with the link can view". Cukup isi sekali, otomatis tersimpan.</span>
        </label>
        <label class="field">Token Sync
          <input type="password" name="token" required placeholder="Masukkan token sync..." />
        </label>
        <button type="submit" class="neu-btn" style="padding:.7rem 1.2rem;font-weight:800;background:var(--primary);color:var(--primary-foreground);border-radius:.375rem;cursor:pointer">Sync Sekarang</button>
      </form>
    </section>`,
  });
}

/** Halaman 404 sederhana untuk guru yang belum sync (tanpa data situs di KV). */
export function render404Page(subdomain) {
  const host = `${escapeHtml(String(subdomain || ""))}.manurhidma.my.id`;
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>404 - ${host}</title>
<style>
${FONT_CSS}
* { box-sizing: border-box; }
body {
  margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 1.5rem;
  background: #fdfbf7; color: #121212; font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;
}
.card {
  max-width: 24rem; width: 100%; text-align: center; padding: 2.5rem 2rem;
  background: #ffffff; border: 2.5px solid #121212; border-radius: .5rem; box-shadow: 5px 5px 0 #121212;
}
.kode { margin: 0; font-size: 3rem; font-weight: 800; letter-spacing: -.02em; line-height: 1; }
.pesan { margin: .75rem 0 0; font-weight: 600; }
.host { margin: 1rem 0 0; font-size: .8rem; font-weight: 700; color: #404040; }
</style>
</head>
<body>
  <main class="card">
    <h1 class="kode">404</h1>
    <p class="pesan">Materi belum tersedia di alamat ini.</p>
    <p class="host">${host}</p>
  </main>
</body>
</html>`;
}
