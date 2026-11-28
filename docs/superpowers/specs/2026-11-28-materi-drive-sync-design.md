# Desain: Materi via Google Drive + Dashboard Guru

Tanggal: 2026-11-28

> Cakupan final (permintaan pemilik): **hanya dashboard guru `/guru`** — tab Materi
> di simulasi-platform. Bagian proxy gambar, perubahan `drive.js`, dan file prompt
> ditunda ke fase berikutnya (lihat "Ditunda ke fase berikutnya").

## Intent & Kenapa

Guru menulis/mengedit materi **lewat AI chat** (ChatGPT/Gemini) lalu menyimpannya
di **folder Google Drive masing-masing** (satu guru = satu email = satu folder).
Website tetap melayani halaman **statis ter-cache di edge Cloudflare**; update
masuk lewat **sync on-demand** (tombol di dashboard guru), bukan rebuild repo.
Tanpa OAuth, tanpa RTE — guru tidak pernah menyentuh repo atau Cloudflare.

Struktur folder Drive per guru meniru `guru/<nama>` di repo (minus `.obsidian`):

```
Materi_Web/            ← dibagikan "Anyone with the link can view"
├── settings.json      ← AI boleh ikut mengedit (daftar pelajaran/materi)
├── materi/            ← file .md
└── gambar/            ← gambar yang dipakai .md
```

## Goals

1. Gambar ikut hidup dari Drive: `!foto.png` di .md tersinkron tampil tanpa deploy.
2. Tab **Materi** di dashboard guru (`manurhidma.my.id/guru`, worker simulasi-platform)
   menggantikan placeholder: guru bisa sync, lihat status & daftar materi, buka
   halaman publiknya, dan lihat panduan + prompt siap-tempel untuk AI chat.
3. Guru tidak perlu tahu token sync — dashboard memakainya server-side.
4. Simulasi di dashboard tidak berubah.

## Non-Goals / Anti-Goals

- Tidak ada RTE/editor browser, tidak ada OAuth Google, tidak ada login Google.
- Tidak mengubah schema D1, panel admin lokal, atau alur build/deploy Pages lama.
- Repo `guru/<nama>` tetap ada sebagai fallback statis, tapi bukan jalur utama lagi.

## Pendekatan (dipilih: A)

**A. Proxy gambar di Worker** — sync mencatat peta `nama → fileID Drive` ke KV;
route `/gambar/<nama>` di subdomain router mengambil file dari Drive (API key,
server-side) dan meng-cache-nya di edge. Dipilih karena: URL bersih, gambar baru
langsung hidup setelah sync, satu pola purge, tanpa kuota KV besar.

Ditolak: **B** simpan byte gambar ke KV (limit 25 MB/value, boros tulis);
**C** link `drive.google.com/uc?id=` langsung di HTML (redirect, caching buruk,
pecah saat file diganti).

## Bagian

### Dikerjakan sekarang: simulasi-platform — Tab Materi

- Bind `MATERI_KV` (namespace yang sama dengan router) untuk **baca** `site:` & `config:`.
- Secret `MATERI_SYNC_TOKEN` = nilai sama dengan `SYNC_TOKEN` router.
- Alamat materi guru = **username**-nya → `https://<username>.manurhidma.my.id`.
  (Regex username `^[a-z0-9_.-]{3,32}$` aman untuk subdomain; kalau suatu saat
  username ≠ folder guru, baru tambahkan kolom override di admin panel.)
- Halaman `/guru/materi`:
  - Form **Link/ID Folder Drive** (prefill dari `config:<subdomain>`) + tombol
    **Sync Sekarang** → worker memanggil `https://<subdomain>.manurhidma.my.id/sync?token=…&folderId=…`
    dan menampilkan hasil (jumlah file, waktu, purge count).
  - **Status & daftar materi** dari `site:<subdomain>`: pelajaran → materi
    (judul, tanggal, `modifiedTime`), tiap materi bisa diklik ke halaman publik.
  - **Panduan singkat** alur kerja AI chat: siapkan folder publik → tulis/edit
    via ChatGPT/Gemini → tempel/simpan di Drive → klik Sync. Cukup teks singkat
    di halaman, tanpa file prompt terpisah.
- Semua aksi butuh session guru (sudah ada); token tidak pernah dikirim ke browser.

### Ditunda ke fase berikutnya

- Proxy gambar `/gambar/<nama>` di subdomain-router (manifest Drive, purge gambar).
- `drive.js`: dukung nama subfolder `materi/` (selain `md/`) dan manifest gambar.
- File `prompt-ai-materi.md` + seksi README "Alur Drive".
- Fix sisi router: catch `/sync` membalas JSON saat `wantsJson` (dashboard sudah
  mengirim `Accept: application/json`, jadi fix ini teradopsi otomatis).

## Keputusan minor (buat pembangun)

- Nama KV key manifest: `gambar:<subdomain>` (jika fase gambar dieksekusi).
- Panduan ditampilkan di halaman Materi (collapsible), bukan halaman terpisah.

## Verifikasi

- Simulasi-platform: verifikasi manual via `npm run dev` + worker lokal
  (login guru → sync → daftar tampil). Tidak ada test suite di proyek ini sebelumnya.
- Uji ujung-ke-ujung dengan folder Drive sungguhan (settings.json + materi/ + gambar/).

## Revisi 1 (2026-11-28) — mobile-first & rapikan tumpang tindih

Permintaan owner: enak di hape, hilangkan fitur/navigasi yang tumpang tindih,
Materi di depan Simulasi. Diterapkan di dashboard `simulasi-platform`:

- **Materi jadi halaman utama**: urutan tab `Materi | Simulasi` di kedua halaman;
  login dan `GET /guru` (sudah login) mendarat di `/guru/materi`.
- **Navigasi tidak dobel**: tombol "← Simulasi" di header halaman Materi dihapus —
  pindah tab cukup lewat baris tab.
- **Pesan tidak dobel**: empty state "Belum pernah sync." muncul tepat satu kali
  (di kartu Sinkron); kartu Materi Saya memakai kalimat berbeda.
- **Label tidak berbenturan**: field "Materi" pada form upload/edit simulasi
  diganti "Nama Simulasi" (kolom DB `material` tidak berubah).
- **Hape**: header boleh wrap (`flex-wrap`) agar brand + tombol tidak sesak di
  layar sempit; sisanya (target tap 44px+, grid menumpuk, filter bertumpuk)
  sudah ada dari sebelumnya.
- Verifikasi: test view diperluas jadi 21 kasus (urutan tab, tanpa navigasi dobel,
  empty state tunggal, label baru) — RED→GREEN, `node --test` 21/21; smoke test
  wrangler dev: login → `/guru/materi`, dashboard memuat label baru.

## Revisi 2 (2026-11-28) — tab Pengaturan

Permintaan owner: tambah tab **Pengaturan** berisi profil dan tempat memasukkan
link Drive. Urutan tab menjadi `Materi | Simulasi | Pengaturan`.

- **`/guru/pengaturan`**: kartu **Profil** (nama, username, alamat materi —
  baca-saja; identitas situs dari `settings.json` Drive tampil bila sudah sync)
  dan kartu **Google Drive** (form link/ID folder + tombol **Simpan Link**).
- **`POST /guru/pengaturan/drive`**: normalisasi link → ID murni
  (`normalizeDriveFolderId`), simpan ke `config:<username>` dengan merge
  (`saveDriveConfig` — properti config lain tidak tertimpa).
- **Tab Materi dirapikan**: form folder dipindah ke Pengaturan; Materi kini hanya
  tombol **Sync Sekarang** + petunjuk link ke Pengaturan. Sync tetap memakai
  folder yang tersimpan di config (router juga menyimpan hasil normalisasinya).
- Verifikasi: `node --test` 30/30 (view + lib, termasuk 3 kasus normalize/save);
  smoke wrangler dev: simpan link Drive penuh → tersimpan sebagai ID murni,
  prefill benar, tab Materi tanpa input folder.

## Revisi 3 (2026-11-28) - sync inkremental per file + prompt AI

Permintaan owner: guru mengelola `.md` **dan** `settings.json` lewat AI chat;
klik **Sync** cukup memvalidasi ulang per file (bukan mengunduh ulang seluruh
folder), termasuk `settings.json`.

### Router (subdomain-router)

- **Manifest sync**: KV key baru `synced:<subdomain>` berisi
  `{ settings: {id, modifiedTime, parsed} | null, files: { [namaFile]: {id, modifiedTime} } }`.
- **`fetchDriveFolderData(folderId, apiKey, fallbackSettings, prev)`** menerima
  snapshot sebelumnya (`{ site, manifest }`) dan melakukan:
  - list root + subfolder `md/` **atau** `materi/` (penamaan baru kini didukung);
  - `settings.json` diunduh ulang hanya jika `id`/`modifiedTime` berubah;
  - `.md` diunduh ulang hanya jika `id`/`modifiedTime` berubah atau file baru;
  - file yang hilang dari Drive dihapus dari snapshot;
  - judul item pelajaran dihitung ulang dari `settings.json` tanpa unduh ulang
    (entry materi menyimpan `judulMd` = judul frontmatter);
  - tidak ada perubahan sama sekali -> `changed: false`, KV & cache tidak disentuh.
- **`/sync`** menulis `site:` + `synced:` hanya saat `changed`; purge edge cache
  menyertakan snapshot lama agar path file terhapus ikut bersih; ringkasan JSON
  kini berisi `changed`, `changedCount`, `fileCount`, `purgedCount`.
- Kontrak lama tetap: sync pertama (tanpa manifest) = unduh penuh; site tanpa
  manifest (deploy lama) otomatis full re-sync.

### Dashboard (simulasi-platform)

- Panduan tab Materi menambah blok **"Prompt untuk AI"** siap tempel (tombol
  `Salin Prompt` via `data-copy-text` - salin teks mentah, bukan URL) berisi
  aturan format .md, penamaan file, sintaks gambar `![ket](gambar/nama.png)`,
  dan **kewajiban memperbarui `settings.json`** tiap tambah/ubah/hapus file -
  sesuai skema asli Simple_Materi (`judulMateri`, `visible`, `kelas`).
- Sintaks gambar di panduan dikoreksi: `!namafile.png` (tak didukung parser)
  diganti `![keterangan gambar](gambar/nama-file.png)`.

### Verifikasi

- Router: `npx vitest run` 87/87 (termasuk 5 kasus inkremental baru: no-change
  tanpa unduh/tulis, satu .md berubah, settings-only berubah, file terhapus,
  subfolder `materi/`); vitest.config include diperluas ke `subdomain-router/`.
- Dashboard: `node --test` 34/34 (4 kasus baru: blok prompt, aturan settings.json,
  sintaks gambar, handler `data-copy-text`).
