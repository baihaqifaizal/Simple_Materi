# Desain: Paritas Tampilan Engine Materi (dwi = boy)

Tanggal: 2026-11-28
Status: menunggu persetujuan pemilik

## Masalah

`boy.manurhidma.my.id` dan `dwi.manurhidma.my.id` tampak berbeda padahal isinya salinan
data yang sama. Akar masalah: keduanya dilayani **dua engine berbeda**:

| | boy (lama) | dwi (baru) |
|---|---|---|
| Dilayani | router → proxy ke `simple-materi.pages.dev` (Next.js static export) | router → render dari KV `site:<sub>` |
| Generator HTML | aplikasi Next.js (`app/`, dibuild per guru) | `subdomain-router/render.js` (template tulisan tangan) |

Perbandingan mendapat kedua engine (laporan 2026-11-28) menemukan 10 perbedaan yang
terlihat pengunjung; yang paling mencolok: tema warna guru hilang (selalu biru),
shorthand gambar lokal `!nama.png` tidak dikenali sehingga gambar jadi teks, judul H1
materi dobel, tanpa animasi stagger, counter pelajaran tanpa kotak mono, dan meta
description tidak per halaman.

## Keputusan arah (disetujui pemilik)

**Acuan = engine lama (boy).** Boy dan aplikasi Next.js TIDAK diubah sedikit pun.
Yang diubah hanya sisi engine baru: `subdomain-router/drive.js`, `markdown.js`,
`render.js` (+ `index.js` bila perlu). Setelah selesai, situs hasil Sync Drive harus
tak bisa dibedakan dari situs Next.js oleh pengunjung: tampilan, tema, dan fitur.

## Ruang lingkup perubahan

Semua di `Simple_Materi/subdomain-router/` kecuali disebut lain.

### A. Tema warna per guru (perbedaan paling mencolok)

- `drive.js` `flattenSettings` (baris 36-44): berhenti membuang `temaWarna`.
- `render.js` `layoutHtml` (baris 440): `data-tema` dari `settings.temaWarna`,
  divalidasi terhadap 6 palet yang sudah ada di CSS (`biru/merah/kuning/hijau/ungu/jingga`),
  fallback `biru`.
- CSS 6 palet + varian `.dark` sudah ada dan identik di kedua engine — tidak diubah.

### B. Paritas markdown (perbedaan konten paling merusak)

`markdown.js` disamakan dengan perilaku `marked` + postprocess engine lama
(`lib/content.ts` sebagai spesifikasi):

1. **Shorthand gambar lokal** `!nama.ext` → `<img src="/gambar/nama.ext">`, termasuk
   fallback ekstensi jpg/jpeg seperti engine lama (content.ts:250-275). Konten boy
   memakai sintaks ini massal; saat ini melebar jadi teks.
2. **H1 pertama dokumen dibuang** (content.ts:100-109) — membasmi judul dobel di
   halaman materi.
3. **HTML mentah di markdown lolos**, tidak di-escape (perilaku marked default).
4. **List bersarang**, **blockquote multiline**, **strikethrough** `~~teks~~`,
   **autolink URL telanjang** — perilaku marked.
5. **Tab-indent Obsidian** → wrapper `.materi-tab-indent .lvl-2..4` (content.ts:342-383)
   + CSS `.materi-tab-indent` dari globals.css:556-580 diport ke `SITE_CSS`.
6. **Gambar Gemini share**: link `gemini.google.com/share/...` di-resolve ke URL
   `lh3.googleusercontent.com` **saat sync** (port logika `lib/gemini-image.ts:122-173`
   ke `drive.js`), hasilnya disimpan di KV sehingga tidak ada fetch saat render.

### C. Struktur & mikro tampilan (`render.js`)

- Counter "N Pelajaran" jadi kotak mono ber-border + `neu-shadow` seperti
  page.tsx:81-83 (kelas disalin; tag tetap `h2` karena tidak terlihat mata).
- Animasi stagger kartu: port `FadeIn`/`Stagger` sebagai CSS animation + delay
  `nth-child`, menghormati `prefers-reduced-motion` seperti globals.css:222-231.
- Hapus `.card-foot` kosong di kartu materi (render.js:556).
- `.prose h1` diberi ukuran eksplisit sesuai globals.css.
- Port `.badge-kelas-*` light & dark (globals.css:240-251) — belum dipakai render
  tetapi bagian tema.
- `<link rel="preload" as="image">` untuk foto profil di home, seperti engine lama.

### D. Meta per halaman (`render.js`)

- Title: home = `judulSitus`; pelajaran = `<judul> — Materi Pelajaran`; materi = judul.
- Description: materi = `ringkasan` (fallback deskripsi situs); pelajaran =
  "Daftar materi untuk <judul>."; home = deskripsi situs.

### E. Slug URL

`fileToSlug`/`slugify` membuang prefix `^\d+[-_]` (dash ATAU underscore) sama seperti
engine lama (content.ts:75-77); saat ini hanya `^\d+_` (markdown.js:15-18). Tanpa ini,
URL materi berkas `1-...` berbeda antar engine.

## Pengecualian yang disengaja (tetap dari engine baru)

Hal-hal ini TIDAK disamakan ke engine lama, dengan alasan:

1. **404**: tetap halaman 404 neubrutalist engine baru. 404 lama = default Next.js
   polos tanpa gaya. Hanya terlihat di URL salah; menyamakan = menurunkan kualitas.
2. **`/sync`**: tetap halaman fungsional (di engine lama link footer ini 404).
3. **Fitur tambahan tanpa efek pada halaman biasa**: caption gambar (`figure/figcaption`
   bila penulis menulis caption), `loading="lazy"`, foto profil berupa URL eksternal,
   listener `hashchange`, materi di luar daftar pelajaran tetap terjangkau via URL.
4. **Font**: tetap Google Fonts CDN. Tampilan huruf identik; self-host `next/font`
   bukan bagian paritas visual.
5. **Navigasi antar halaman**: engine lama ber-SPA (Next link + skeleton "Memuat
   materi…" saat pindah halaman dalam sesi yang sama). Engine baru full page load.
   Meniru SPA berarti menulis ulang router client — di luar ruang lingkup. Halaman
   pertama dan isi halaman identik; hanya transisi antar halaman yang berbeda rasa.
   Skeleton TIDAK ditambahkan (di engine lama skeleton tidak muncul saat load pertama).
6. **Cache edge 1 tahun + purge saat sync**: tetap (infrastruktur, bukan tampilan).
   `CACHE_VERSION` dinaikkan (v3 → v4) saat deploy supaya semua halaman tersimpan
   dirender dengan template baru.

## Data & efek produksi

- Perubahan `drive.js`/`markdown.js` baru terasa penuh setelah guru **sync ulang**
  (KV `site:<sub>` ditulis ulang saat `/sync`). Dilakukan pemilik dari panel.
- Deploy worker (`wrangler deploy`) = aksi produksi, dilakukan setelah verifikasi
  dan persetujuan pemilik. Dampak: hanya subdomain ber-KV (saat ini dwi).
- boy/agus (fallback Pages) tidak tersentuh perubahan apa pun.

## Verifikasi

1. **TDD** (`npm test` = vitest, `subdomain-router/router.test.mjs`): setiap butir
   ruang lingkup diawali test merah. Fixtures diambil dari build nyata boy (`out/`
   hasil `GURU=boy`) dan file asli `guru/boy/md/*.md` sebagai input markdown.js.
2. **Paritas struktur**: test membandingkan markup kunci render.js dengan pola dari
   `out/index.html`, `out/pelajaran/*`, `out/materi/*` (atribut `data-tema`, kelas
   counter, struktur kartu, title/description).
3. **Verifikasi mata**: setelah deploy + sync ulang dwi, buka boy dan dwi berdampingan
   (home, satu pelajaran, satu materi, dark/light, ganti tema) — pemilik yang menilai.
4. File `guru/boy/settings.json` dipakai sebagai fixture data settings.

## Di luar ruang lingkup

- Aplikasi Next.js (`app/`, `lib/`, `components/`), folder `guru/`, Pages — tidak disentuh.
- Panel superadmin — tidak disentuh.
- Pencarian, filter kelas, embed non-YouTube — tidak ada di KEDUA engine, bukan bagian
  paritas.

## Amandemen (hasil verifikasi kode, 2026-11-28)

1. Butir C "`.prose h1` diberi ukuran eksplisit" **dihapus**: setelah H1 pertama dibuang
   dan H1 lainnya menjadi toggle `<details>`, tidak ada `<h1>` yang bisa muncul di
   `article.prose` — aturan itu tak pernah berlaku.
2. Butir C "preload foto profil" **dihapus**: tidak ada `<link rel=preload>` di engine
   lama (dicek `app/page.tsx`, `app/layout.tsx`, seluruh `components/`).
3. Tambahan temuan verifikasi yang masuk ruang lingkup: teks prose di-engine lama
   di-**justify** (`article.prose p/li/blockquote { text-align: justify }`,
   globals.css:582-597) — belum ada di engine baru; **margin `ul`/`ol`** berasal dari
   basis Tailwind Typography (1.25em, hanya padding yang dioverride globals.css) vs 1em
   di engine baru; **state kosong home** engine lama punya kotak dashed "Belum ada
   pelajaran" + baris petunjuk (hint disesuaikan ke konteks Drive); **padding atas
   `main`** di layar ≥640px: home 2.5rem, halaman lain 2rem.
