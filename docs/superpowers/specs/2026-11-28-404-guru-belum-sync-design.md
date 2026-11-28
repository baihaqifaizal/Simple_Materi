# Design: 404 sederhana untuk guru belum sync + perbaikan hint Profil Guru

Tanggal: 2026-11-28

## Intent & why

Dua masalah yang muncul dari alur "superadmin mengganti subdomain guru":

1. Hint di form Profil Guru (superadmin) masih menyuruh guru klik Sync ulang,
   padahal kode `superadmin/src/index.js` sudah memindahkan cache KV
   (`site:`/`config:`/`synced:`) otomatis ke subdomain baru. Teks menyesatkan.
2. Guru yang belum pernah sync Drive tidak punya `site:<sub>` di KV. Request ke
   subdomainnya jatuh ke fallback `simple-materi.pages.dev/<sub>/...` dan balas
   halaman 404 bawaan Pages — tidak jelas dan tidak rapi. Diinginkan halaman
   404 sederhana milik router untuk semua guru yang materinya masih kosong.

## Goals

- Halaman 404 sederhana bergaya situs (Plus Jakarta Sans, satu kartu) untuk:
  - Subdomain tanpa data situs di KV (belum pernah sync) **dan** Pages juga
    tidak punya isinya.
  - Path tidak dikenal pada situs yang sudah sync.
- Guru gaya build lama (KV kosong tapi Pages punya isi) tetap tampil normal.
- Guru yang sudah sync tapi materinya nol tetap menampilkan homepage biasa.
- Halaman 404 tidak masuk edge cache.
- Hint Profil Guru sesuai perilaku kode (cache dipindah otomatis).

## Non-goals / anti-goals

- Tidak menambah tombol Sync atau auto-sync fresh dari Drive di superadmin.
- Tidak menyentuh DNS, D1, atau alur sync guru.
- Tidak mengubah perilaku `/sync` dan `/gambar/`.

## Pendekatan

Dipertimbangkan:

1. **404 hanya saat Pages juga 404** (dipilih) — fallback Pages dipertahankan
   untuk guru lama; hanya respons 404 dari Pages yang badannya diganti halaman
   404 router. Aman untuk semua kondisi existing.
2. Langsung 404 tanpa cek Pages saat KV kosong — lebih hemat 1 fetch, tapi
   merusak guru gaya build lama yang isinya hanya ada di Pages. Ditolak.
3. Tombol/auto-sync dari superadmin — butuh token sync di panel lokal; tidak
   dibutuhkan karena pemindahan cache sudah menyelesaikan kasus rename. Ditolak.

## Keputusan

- Fungsi baru `render404Page(subdomain) -> string` di
  `Simple_Materi/subdomain-router/render.js`; dipakai `index.js`.
- Salinan halaman 404 (fixed): heading `404`, pesan
  `Materi belum tersedia di alamat ini.`, baris kecil berisi
  `<subdomain>.manurhidma.my.id`. Status HTTP tetap 404.
- Header `X-Served-By: subdomain-materi-router-404` pada 404 sederhana.
- Kondisi "kosong" = tidak ada `site:<sub>` di KV. Bukan "sync tapi nol materi".
- Hint baru Profil Guru: mengubah subdomain otomatis memindahkan cache materi;
  guru tidak perlu sync ulang; alamat lama tidak lagi aktif; guru yang belum
  pernah sync tetap mengisi link Drive dan sync pertama kali dari dashboard-nya.

## Yang tersisa untuk pelaksana

- Penataan visual halaman 404 (sederhana, satu layar, tanpa nav).
- Penempatan kasus uji di `router.test.mjs`.
