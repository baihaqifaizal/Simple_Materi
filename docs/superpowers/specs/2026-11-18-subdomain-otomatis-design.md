# Desain: Subdomain Otomatis Saat Tambah Guru

Tanggal: 2026-11-18
Status: disetujui

## Maksud

Menambah guru di dashboard sekarang hanya membuat folder `guru/<id>/`.
Subdomain `https://<id>.manurhidma.my.id` tidak pernah dibuat, sehingga guru
baru tidak bisa diakses sampai DNS-nya didaftarkan manual di Cloudflare.
Perubahan ini membuat dashboard sekaligus mendaftarkan DNS-nya lewat
Cloudflare API.

## Temuan yang mendasari

- Worker route `*.manurhidma.my.id/*` → `subdomain-materi-router` sudah ada
  dan bekerja (dibuktikan `boy.*` → `X-Served-By: subdomain-materi-router`).
- `agus.manurhidma.my.id` dan `zzztest.manurhidma.my.id` NXDOMAIN; `boy.*`
  punya record A sendiri. Artinya tidak ada wildcard DNS, hanya record manual
  per guru.
- `https://simple-materi.pages.dev/agus/` sudah 200, jadi build + deploy
  Agus sudah benar. Satu-satunya yang hilang adalah record DNS.

## Tujuan

- `POST /api/guru` membuat record DNS `CNAME <id>.manurhidma.my.id` →
  `simple-materi.pages.dev` (proxied) setelah folder berhasil dibuat.
- `DELETE /api/guru/:id` menghapus record DNS guru tersebut (best-effort).
- Endpoint sinkron untuk mendaftarkan subdomain guru yang sudah ada
  (mis. `agus`) tanpa membuat ulang folder.
- Kegagalan Cloudflare tidak menggagalkan pembuatan folder; dashboard
  menampilkan status DNS secara jelas.
- Tanpa token, aplikasi tetap jalan seperti sekarang (folder saja) dan
  memberi pesan bahwa DNS dilewati.

## Non-tujuan

- Wildcard DNS `*.manurhidma.my.id` (satu record untuk semua guru).
- Mengubah worker router, halaman sekolah, atau Firebase.
- Menyimpan token di repo. Token hanya dari `.env` (sudah di-`.gitignore`).
- Migrasi record `boy` yang sudah ada; dibiarkan apa adanya.

## Pendekatan

**Per-guru CNAME via Cloudflare API saat create (dipilih).** Eksplisit, mudah
dihapus saat guru dihapus, dan tidak mengubah perilaku subdomain lain.

Alternatif yang dibuang:

- *Wildcard DNS sekali pasang*: paling sedikit kerja, tapi bertabrakan dengan
  rencana subdomain lain dan tidak memberi kontrol per guru.
- *Cloudflare Pages custom domain per guru*: Cloudflare memang membuatkan
  DNS-nya, tetapi menambah entri custom domain di project Pages, propagasinya
  lebih lambat, dan tidak perlu karena routing sudah ditangani worker.

## Cara kerja

### Konfigurasi

Dibaca dari environment (`.env` di root dimuat saat server start, tanpa
menimpa env yang sudah ada):

| Variabel | Wajib | Default |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | ya, untuk DNS | — |
| `CLOUDFLARE_ZONE_NAME` | tidak | `manurhidma.my.id` |
| `CLOUDFLARE_ZONE_ID` | tidak | dicari via API dari zone name |
| `CLOUDFLARE_PAGES_HOST` | tidak | `simple-materi.pages.dev` |

Token butuh izin **Zone.DNS:Edit** (dan Zone:Read bila zone id tidak diisi).

### Modul baru `lib/cloudflare-dns.mjs`

Fungsi murni dengan `fetch` yang bisa di-inject untuk pengujian:

- `readCloudflareConfig(env)` → `{ token, zoneName, zoneId, target, enabled }`
- `resolveZoneId(config, fetchImpl)` → pakai `zoneId`, atau `GET /zones?name=`
- `ensureSubdomain(id, config, fetchImpl)` →
  cek `GET /dns_records?name=<fqdn>&type=CNAME`; kalau belum ada,
  `POST /dns_records` `{ type: "CNAME", name, content: target, proxied: true,
  comment: "Simple Materi guru" }`. Hasil `{ ok, url, created, error? }`.
- `removeSubdomain(id, config, fetchImpl)` → cari lalu `DELETE`; hasil
  `{ ok, removed, error? }`.

Validasi `id` memakai aturan yang sama dengan folder: `^[a-z0-9_-]+$`.
Semua error API dikembalikan sebagai `ok: false`, tidak dilempar.

### Endpoint server

- `POST /api/guru`: setelah folder + settings ditulis, panggil
  `ensureSubdomain`. Respons `201` berisi `dns: { ok, created, url, error? }`.
- `DELETE /api/guru/:id`: setelah folder dihapus, panggil `removeSubdomain`
  (best-effort, kegagalan hanya dicatat).
- `POST /api/subdomain/sync`: iterasi semua folder di `guru/`, pastikan record
  ada. Respons berisi daftar `{ id, ok, created, url, error? }`.
- `GET /api/guru`: tambahkan `subdomainUrl` per guru (tanpa memanggil API).

### Dashboard (`getDashboardHtml`)

- Setelah tambah guru: toast sukses menyebut subdomain; bila DNS gagal,
  toast peringatan berisi pesan error Cloudflare, folder tetap dibuat.
- Tombol baru **🌐 Sinkron Subdomain** di header → `POST /api/subdomain/sync`,
  ringkas hasilnya di toast.
- Kartu guru menampilkan link `https://<id>.manurhidma.my.id` (target baru).

### Deploy

Setelah guru dibuat (folder + DNS), deploy dijalankan di latar belakang dan
respons `POST /api/guru` langsung kembali dengan `deploy: { pending: true }`.
Dashboard memantau `GET /api/deploy/status` (`idle`/`running`/`done`/`failed`)
sampai selesai. Deploy yang diminta saat deploy lain berjalan digabung ke
putaran berikutnya (satu deploy pada satu waktu), jadi build tidak saling
menghapus folder `dist/`.

Hapus guru juga menunggu deploy selesai agar materi guru yang dihapus berhenti
disajikan dari Cloudflare Pages. Kegagalan DNS/deploy tidak membatalkan
perubahan folder; pengguna bisa klik **Simpan & Deploy** lagi.

Batas waktu proses deploy 15 menit; saat habis, seluruh proses anak
dihentikan (`taskkill /T` di Windows). Deploy juga tetap bisa dipicu manual
lewat tombol yang sudah ada / `build.ps1`.

## File yang disentuh

- `lib/cloudflare-dns.mjs` (baru) — logika API Cloudflare.
- `lib/cloudflare-dns.test.mjs` (baru) — uji dengan `fetch` palsu.
- `server.mjs` — pemuat `.env`, endpoint create/delete/sync, UI dashboard.
- `.env.example` (baru) + `.gitignore` (`!.env.example`).
- `README.md` — langkah token & subdomain otomatis.
- `docs/superpowers/specs/2026-11-18-subdomain-otomatis-design.md` — dokumen ini.

## Verifikasi

- `npm test` hijau, termasuk kasus: record belum ada → dibuat; sudah ada →
  tidak dobel; hapus record; token kosong → `ok: false` tanpa panggilan API;
  id tidak valid ditolak.
- Uji manual: isi token, jalankan `node server.mjs`, klik **Sinkron
  Subdomain**, lalu `Resolve-DnsName agus.manurhidma.my.id` harus mengarah ke
  Cloudflare dan `https://agus.manurhidma.my.id/` harus 200 dengan header
  `X-Served-By: subdomain-materi-router`.

## Keputusan terbuka

- **Deploy otomatis setelah tambah guru:** dipilih ya. Server menjalankan
  build + deploy setelah folder & DNS dibuat, dengan batas waktu 15 menit.
