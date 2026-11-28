# Tab Materi Dashboard Guru Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menggantikan placeholder tab Materi di dashboard guru (`manurhidma.my.id/guru/materi`) dengan pengelolaan materi berbasis Google Drive: sync on-demand ke subdomain guru + status/daftar materi dari KV + panduan singkat alur AI chat.

**Architecture:** Worker `simulasi-platform` (Hono) membaca data `site:<username>` dan `config:<username>` dari KV namespace yang sama dengan `subdomain-materi-router`, dan memicu sync dengan POST server-side ke `https://<username>.manurhidma.my.id/sync` membawa token dari secret (token tidak pernah dikirim ke browser). Router yang sudah ada menjalankan fetch Drive → KV → purge edge cache.

**Tech Stack:** Hono + Cloudflare Workers, KV (binding bersama), D1 (session, tidak diubah), node:test untuk unit view.

**Spec:** `Simple_Materi/docs/superpowers/specs/2026-11-28-materi-drive-sync-design.md`

## Global Constraints

- Tanpa OAuth, tanpa RTE, tanpa perubahan schema D1 dan panel admin.
- Secret `MATERI_SYNC_TOKEN` tidak pernah tampil di HTML/URL browser.
- Alamat materi guru = `https://<username>.manurhidma.my.id` (username dari session).
- UI memakai class CSS yang sudah ada di `src/assets.js` (`card`, `tag`, `alert ok/err`, `btn`, `listrow`, `tabs`, `small muted`); tanpa framework baru.
- Salinan UI bahasa Indonesia, gaya sama dengan dashboard Simulasi.
- `subdomain-router` TIDAK diubah dalam rencana ini (proxy gambar dsb. ditunda).

## Review Focus

- Username mengandung `.` atau `_` (mis. `budi.santosa`): wildcard cert `*.manurhidma.my.id` hanya menutup 1 level, jadi URL `budi.santosa.manurhidma.my.id` bisa gagal TLS. Harapan: halaman tetap menampilkan URL turunan, tapi memunculkan peringatan saat username mengandung `.` atau `_`. → Test di Task 2 (`peringatan username`).
- KV kosong (guru belum pernah sync): halaman harus empty state jelas, bukan error/crash. → Test di Task 2 (`empty state`).
- Judul/settings dari Drive mengandung karakter HTML (`<`, `"`): wajib ter-escape lewat `safe()`. → Test di Task 2 (`escaping`).
- Router menolak sync (token salah / folder Drive belum diisi): guru melihat alert err berisi pesan router, bukan halaman 500. → Verifikasi manual Task 3.
- Sync folder Drive besar berlangsung beberapa detik: tetap berakhir redirect dengan feedback ok/err. → Verifikasi manual Task 3.

---

### Task 1: Binding KV + secret lokal

**Files:**
- Modify: `simulasi-platform/wrangler.toml` (setelah blok `[[r2_buckets]]`)
- Modify: `simulasi-platform/.dev.vars`

**Interfaces:**
- Produces: `c.env.MATERI_KV` (KV namespace, id sama dengan router) dan `c.env.MATERI_SYNC_TOKEN` (string) — dipakai Task 3.

- [ ] **Step 1: Tambah binding KV di `wrangler.toml`**

```toml
[[kv_namespaces]]
binding = "MATERI_KV"
id = "699d48d88bfa4a00a03e9bc98ac090f7"
```

- [ ] **Step 2: Tambah baris di `.dev.vars`**

```
MATERI_SYNC_TOKEN=token-sync-lokal-untuk-dev
```

- [ ] **Step 3: Verifikasi konfigurasi valid**

Run: `npx wrangler deploy --dry-run` (di folder `simulasi-platform`)
Expected: build sukses tanpa error binding.

---

### Task 2: View `renderMateri` + unit test

**Files:**
- Modify: `simulasi-platform/src/views.js` (ganti `renderMateriPlaceholder`, baris 221-249; ubah label tab di `renderDashboard` baris 176)
- Create: `simulasi-platform/test/materi.test.mjs`

**Interfaces:**
- Consumes: `layout(body, title, assetBase)`, `safe(s)` dari `views.js`; bentuk data: `teacher = { id, username, name }`, `config = { driveFolderId?, syncToken? } | null`, `site = { syncedAt, fileCount, settings: { namaGuru, judulSitus }, pelajaran: [{ judul, slug, kelas, materi: [{ slug, judul, tanggal }] }] } | null`, `feedback = { error?, ok? }`.
- Produces: `renderMateri(teacher, data, feedback)` → string HTML lengkap; `renderMateriPlaceholder` dihapus.

- [ ] **Step 1: Tulis test yang gagal** — `test/materi.test.mjs` memakai `node:test` + `assert`, import `{ renderMateri }` dari `../src/views.js`. Kasus:
  1. `empty state`: `site: null` → HTML memuat "Belum pernah sync" dan tidak memuat daftar pelajaran.
  2. `daftar materi`: site dengan 1 pelajaran ("Seni X", slug `seni-x`) berisi 1 materi (slug `1_x_seni_arus-sinyal`, judul "Arus Sinyal") → HTML memuat link `https://boy.manurhidma.my.id/materi/1_x_seni_arus-sinyal/` dan teks "Arus Sinyal".
  3. `prefill folder`: `config = { driveFolderId: "abc123" }` → input `name="folderId"` berisi `value="abc123"`.
  4. `feedback`: `feedback = { ok: "Sync berhasil" }` → memuat `alert ok`; `{ error: "Folder tidak valid" }` → memuat `alert err`.
  5. `escaping`: judul materi `<img src=x onerror=alert(1)>` → HTML hasil tidak memuat string itu apa adanya (ter-escape).
  6. `peringatan username`: `teacher.username = "budi.santosa"` → HTML memuat peringatan tentang subdomain; `username = "boy"` → tidak memuat peringatan.
  7. `status sync`: `site.syncedAt` dan `site.fileCount = 12` → ditampilkan di halaman.

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node --test test/` (di `simulasi-platform`)
Expected: FAIL — `renderMateri` belum diekspor.

- [ ] **Step 3: Implementasi `renderMateri`** di `views.js` menggantikan `renderMateriPlaceholder`; susunan: header + tabs sama (tab Materi aktif), lalu (a) card "Sinkron Google Drive": alamat materi `https://<username>.manurhidma.my.id` (link + peringatan bila ada `.`/`_`), status sync terakhir (`syncedAt`, `fileCount`) bila ada, form `method="post" action="/guru/materi/sync"` dengan input `folderId` (prefill dari config) + tombol submit; (b) card "Materi Saya": per pelajaran `listrow` berisi link materi ke `https://<username>.manurhidma.my.id/materi/<slug>/`; (c) card kecil "Panduan" (collapsible `<details>`): 4 langkah alur AI chat singkat. Semua nilai dinamis lewat `safe()`. Hapus `renderMateriPlaceholder`.

- [ ] **Step 4: Label tab dashboard** — di `renderDashboard` baris 176, ganti `<a class="tab" href="/guru/materi">Materi <span class="tag">segera</span></a>` menjadi `<a class="tab" href="/guru/materi">Materi</a>`.

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run: `node --test test/`
Expected: PASS semua kasus.

---

### Task 3: Rute `/guru/materi` + aksi sync

**Files:**
- Create: `simulasi-platform/src/materi.js`
- Modify: `simulasi-platform/src/index.js` (ganti rute `GET /guru/materi` baris 97-102; tambah rute `POST /guru/materi/sync`)

**Interfaces:**
- Consumes: `getSession(c)` → `{ id, username, name }`; `c.env.MATERI_KV`, `c.env.MATERI_SYNC_TOKEN` (Task 1); `renderMateri` (Task 2).
- Produces: dari `src/materi.js` — `readMateriData(kv, subdomain)` → `Promise<{ config: object|null, site: object|null }>` (baca `config:<subdomain>` dan `site:<subdomain>` via `kv.get(..., "json")`); `syncDriveMateri(env, subdomain, folderId)` → `Promise<{ ok: true, summary: { syncedAt, fileCount, purgedCount } } | { ok: false, error: string }>`.

- [ ] **Step 1: Implementasi `src/materi.js`** — `readMateriData`: dua `get` paralel, aman bila `kv` null (balikin `{ config: null, site: null }`). `syncDriveMateri`: bila `!env.MATERI_SYNC_TOKEN` → `{ ok: false, error: "Token sync belum dikonfigurasi di worker." }`; POST ke `https://${subdomain}.manurhidma.my.id/sync${folderId ? `?folderId=${encodeURIComponent(folderId)}` : ""}` dengan header `Authorization: Bearer <token>`; parse JSON; bila `!res.ok || !json.ok` → `{ ok: false, error: json.error || "Sync gagal (status <res.status>)." }`; else `{ ok: true, summary: json }`.

- [ ] **Step 2: Sambungkan rute di `index.js`** — import `renderMateri` menggantikan `renderMateriPlaceholder`, import kedua fungsi dari `./materi.js`:
  - `GET /guru/materi`: session check → `const data = await readMateriData(c.env.MATERI_KV, teacher.username)` → `c.html(renderMateri(teacher, data, { error: c.req.query('err') || '', ok: c.req.query('ok') || '' }))`.
  - `POST /guru/materi/sync`: session check → `folderId = String(fd.get('folderId') || '').trim()` → `const result = await syncDriveMateri(c.env, teacher.username, folderId)` → redirect `/guru/materi?ok=` + `Sync berhasil — <fileCount> file · <purgedCount> cache dibersihkan` atau `?err=` + `result.error` (dua-duanya `encodeURIComponent`).

- [ ] **Step 3: Verifikasi manual lokal**

Run (folder `simulasi-platform`):
1. `node scripts/create-teacher.js testguru "Guru Test" sandi-rahasia` → salin SQL hasilnya.
2. `npx wrangler d1 execute simulasi-db --local --command "<SQL hasil langkah 1>"`.
3. `npm run dev` → buka `http://localhost:8787/guru`, login `testguru`.
4. Buka tab Materi: form tampil, status "Belum pernah sync" muncul, alamat `https://testguru.manurhidma.my.id` tampil.
5. POST sync dengan folder ID kosong/palsu → kembali ke tab Materi dengan alert err berisi pesan dari router (bukan halaman 500).

Expected: semua sesuai harapan di atas.

---

### Task 4: Dokumentasi + commit dokumen

**Files:**
- Modify: `simulasi-platform/README.md` (seksi "Dashboard guru")
- Commit (repo `Simple_Materi`): spec + plan

- [ ] **Step 1: Update README `simulasi-platform`** — ganti kalimat "Tab **Materi** masih placeholder sampai RTE siap." dengan: tab Materi kini sinkron materi dari Google Drive guru (folder publik berisi `settings.json`, `materi/`, `gambar/`); butuh secret `MATERI_SYNC_TOKEN` (nilai sama dengan `SYNC_TOKEN` di worker `subdomain-materi-router`) dan binding `MATERI_KV`; alamat materi guru = `https://<username>.manurhidma.my.id`.

- [ ] **Step 2: Commit dokumen di repo `Simple_Materi`**

```bash
git add docs/superpowers/specs/2026-11-28-materi-drive-sync-design.md docs/superpowers/plans/2026-11-28-materi-drive-dashboard.md
git commit -m "docs: desain & rencana tab Materi dashboard guru (Drive sync)"
```

Catatan: `simulasi-platform` bukan repo git — perubahan kode di sana tidak di-commit dalam rencana ini.
