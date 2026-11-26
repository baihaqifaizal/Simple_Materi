# Simple Materi

Materi guru ditulis di **Markdown**, tampil sebagai website statis yang indah. Firebase Hosting, tanpa server.

```
guru/
└── boy/              → tampil di boy.manurhidma.my.id
    ├── settings.json  (namaGuru, mapel, judulSitus, deskripsi, temaWarna)
    ├── md/            ← materi ditulis di sini
    └── gambar/        ← gambar yang dipakai MD
```

## Alur harian guru

1. **Menulis/edit** `.md` di `guru/<nama>/md/` (taruh gambar di `guru/<nama>/gambar/`).
   - Setiap nama folder di `guru/<nama>` otomatis menjadi subdomain `https://<nama>.manurhidma.my.id`.
2. **Cara Menjalankan & Deploy**:
   - **Cukup 1-Klik**: Jalankan `menu.cmd` -> Pilih `[2] 1-Klik Deploy Cloudflare Pages (Semua Guru Otomatis)`
   - Atau lewat PowerShell:
     - `.\build.ps1 -Deploy` — otomatis build seluruh folder guru sekaligus & deploy ke Cloudflare project `simple-materi`.
     - `.\build.ps1 -Target boy -Watch` — mode live preview materi lokal di http://localhost:3000

### Menambah materi baru lewat prompt

Buka `prompt-tambah-materi.md`, salin seluruh isinya ke AI agent yang punya akses file ke repo, lalu beri perintah. Contoh:

> Masukan materi Tata Suara Panggung untuk kelas XI semester 2 pelajaran Seni.

Prompt akan membuat file `.md` kosong dengan nama yang benar dan mendaftarkannya di `guru/<nama>/settings.json`. Isi materi tetap ditulis terpisah.

## Subdomain Otomatis (Cloudflare API)

Tambah guru di dashboard sekarang sekaligus membuat DNS, build, dan deploy —
tidak ada langkah manual di Cloudflare.

1. Buat **API token** di Cloudflare: My Profile → API Tokens → Create Token,
   izin **Zone → DNS → Edit** dan **Zone → Zone → Read**.
2. Salin `.env.example` menjadi `.env`, isi `CLOUDFLARE_API_TOKEN`.
   Token ini khusus DNS. Untuk deploy Pages lewat token, isi juga
   `CLOUDFLARE_PAGES_TOKEN` dengan token berizin
   **Account → Cloudflare Pages → Edit**. Kalau dikosongkan, deploy memakai
   sesi `npx wrangler login` di komputer ini.
3. Jalankan dashboard (`menu.cmd` → `[1]`).
4. Tambah guru → folder `guru/<nama>/`, record
   `CNAME <nama>.manurhidma.my.id → simple-materi.pages.dev`, dan deploy
   dibuat otomatis.
5. Guru yang sudah ada sebelum fitur ini: klik **🌐 Sinkron Subdomain** di
   dashboard untuk mendaftarkan DNS-nya.
6. Hapus guru juga mencabut record DNS dan men-deploy ulang, jadi materi yang
   sudah dihapus tidak lagi tampil di halaman publik.

Tanpa token, dashboard tetap bisa dipakai: folder guru dibuat, tetapi DNS
dilewati dan statusnya muncul sebagai peringatan.

Worker route `*.manurhidma.my.id/*` → `subdomain-materi-router` sudah
menangani semua subdomain, jadi tidak perlu menambah custom domain per guru
di project Cloudflare Pages.

## Sintaks khusus di MD

| Kebutuhan  | Cara menulis                                                            |
| ---------- | ----------------------------------------------------------------------- |
| Judul & tanggal | Baris teratas file (frontmatter): `judul:` / `tanggal:` / `ringkasan:` |
| Gambar     | `!foto.png` — baris sendiri, file di `guru/<nama>/gambar/`. Format: `jpg`, `jpeg`, `png`, `webp`, `gif`, `svg`, `avif`. Nama dasar dicocokkan, jadi `!foto.jpg` tetap menemukan `foto.jpeg`. Format lama `![keterangan](gambar/foto.png)` masih jalan |
| Video YouTube | Tempel URL-nya di baris sendiri: `https://www.youtube.com/watch?v=KODE` (parameter `&pp=`, `&t=` ikut dibuang). `:::youtube KODE` tetap jalan |
| Perbesar gambar | Klik/tap gambar di materi → tampil penuh. Tutup lewat tombol X, klik area gelap, atau tombol `Esc` |

Nama file mengikuti pola `semester_kelas_pelajaran_materi.md`, misal
`1_xi_seni_arus-sinyal.md`. Angka semester di awal hanya penanda dan tidak ikut
ke alamat: file itu tampil di `/materi/xi_seni_arus-sinyal/`.
Urutan tampil diatur oleh `settings.json`, bukan nama file.

## Setup sekali (terbit ke domain)

1. `npm install -g firebase-tools`
2. `firebase login`
3. Buat 2 site di Console → Hosting: `manurhidma-school` dan `boy-manurhidma`
4. `firebase targets:apply hosting boy boy-manurhidma --project <ID-PROJECT>`
5. `firebase targets:apply hosting school manurhidma-school --project <ID-PROJECT>`
6. Sambungkan domain di Console: site `manurhidma-school` → `manurhidma.my.id`,
   site `boy-manurhidma` → `boy.manurhidma.my.id` (ikuti catatan DNS dari Firebase).
7. Terbit: `.\build.ps1 -Deploy -Target boy` atau `-Target school`.
