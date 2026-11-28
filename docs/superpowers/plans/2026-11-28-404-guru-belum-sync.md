# 404 Guru Belum Sync + Hint Profil Guru — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guru tanpa materi (belum pernah sync) melihat halaman 404 sederhana milik router, dan hint Profil Guru superadmin tidak lagi menyuruh guru sync ulang.

**Architecture:** `subdomain-materi-router` tetap memakai fallback Pages untuk guru lama, tetapi respons 404 dari Pages diganti halaman 404 sederhana (`render404Page`); path tak dikenal pada situs yang sudah sync langsung dibalas 404 tanpa menyentuh Pages. Halaman 404 tidak pernah masuk edge cache.

**Tech Stack:** Cloudflare Worker (ESM), vitest.

**Spec:** `docs/superpowers/specs/2026-11-28-404-guru-belum-sync-design.md`

## Global Constraints

- Semua copy UI berbahasa Indonesia.
- Tanpa dependensi baru.
- Halaman 404 tidak boleh di-`cache.put` ke edge cache.
- Salinan halaman 404 persis: heading `404`, pesan `Materi belum tersedia di alamat ini.`, baris kecil `<subdomain>.manurhidma.my.id`.
- Header `X-Served-By: subdomain-materi-router-404` pada 404 sederhana.
- Hanya ubah file yang disebut di task; repo Simple_Materi punya perubahan user lain yang belum di-commit — jangan pernah `git add -A` / `git add .`.

## Review Focus

- Guru gaya build lama (KV kosong, Pages punya isi) → tetap diproxy 200. Test: Task 1 langkah 1 (kasus kedua).
- Guru sudah sync tapi materi nol → homepage tetap 200, bukan 404. Test: Task 2 langkah 1.
- 404 tidak masuk edge cache → begitu guru sync, pengunjung langsung lihat situs. Test: Task 1 langkah 1 (assert cache kosong).
- Path tak dikenal pada situs yang sudah sync → 404 sederhana, Pages tidak di-fetch. Test: Task 2 langkah 1.
- `/sync`, `/gambar/`, host excluded (www/app/api/materi) tidak berubah perilaku → seluruh suite lama tetap hijau. Test: Task 3 langkah 1 (suite penuh).

---

### Task 1: Fallback Pages 404 diganti halaman 404 sederhana

**Files:**
- Modify: `Simple_Materi/subdomain-router/render.js` (tambah ekspor `render404Page`)
- Modify: `Simple_Materi/subdomain-router/index.js` (blok fallback, baris ~378–400)
- Test: `Simple_Materi/subdomain-router/router.test.mjs` (di dalam `describe` pertama)

**Interfaces:**
- Produces: `render404Page(subdomain: string) -> string` (HTML lengkap, escape subdomain via `escapeHtml` dari `./markdown.js`). Diimpor `index.js` bersama render lainnya.

- [ ] **Step 1: Tulis dua test gagal di `router.test.mjs`**

```js
it("KV kosong + Pages 404 balas halaman 404 sederhana, bukan body Pages, dan tidak masuk edge cache", async () => {
  const kv = createMemoryKV();
  const cache = createMemoryCache();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("PAGES-NOT-FOUND", { status: 404 })));
  const env = { MATERI_KV: kv, __mockCache: cache };
  const res = await worker.fetch(new Request("https://baru.manurhidma.my.id/"), env);
  expect(res.status).toBe(404);
  const html = await res.text();
  expect(html).toContain("Materi belum tersedia di alamat ini.");
  expect(html).toContain("baru.manurhidma.my.id");
  expect(html).not.toContain("PAGES-NOT-FOUND");
  expect(cache._map.size).toBe(0);
});

it("KV kosong + Pages punya isi tetap diproxy utuh (guru gaya build lama)", async () => {
  const kv = createMemoryKV();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("PAGES-SITE", { status: 200 })));
  const env = { MATERI_KV: kv };
  const res = await worker.fetch(new Request("https://boy.manurhidma.my.id/"), env);
  expect(res.status).toBe(200);
  expect(await res.text()).toBe("PAGES-SITE");
});
```

- [ ] **Step 2: Jalankan test, pastikan hasilnya sesuai**

Run: `npx vitest run subdomain-router/router.test.mjs` (dari `Simple_Materi`)
Expected: test pertama FAIL (body masih `PAGES-NOT-FOUND`); test kedua kemungkinan sudah PASS (pin perilaku lama).

- [ ] **Step 3: Implementasi**

- `render.js`: tambah `export function render404Page(subdomain)` — HTML satu kartu: font Plus Jakarta Sans via `@import`, heading `404`, pesan `Materi belum tersedia di alamat ini.`, baris kecil berisi `${escapeHtml(subdomain)}.manurhidma.my.id`. Tanpa nav, tanpa JS.
- `index.js`: di blok fallback (setelah `const response = await fetch(newRequest);`), bila `response.status === 404` balas `htmlResponse(render404Page(subdomain), 404, { "X-Served-By": "subdomain-materi-router-404" })` dan jangan `cache.put` apa pun; status lain tetap lewat jalur proxy lama.

- [ ] **Step 4: Jalankan test, pastikan pass**

Run: `npx vitest run subdomain-router/router.test.mjs`
Expected: PASS (termasuk suite lama).

- [ ] **Step 5: Commit**

```bash
git add subdomain-router/render.js subdomain-router/index.js subdomain-router/router.test.mjs docs/superpowers/specs/2026-11-28-404-guru-belum-sync-design.md docs/superpowers/plans/2026-11-28-404-guru-belum-sync.md
git commit -m "feat(router): halaman 404 sederhana untuk guru belum sync (ganti 404 Pages)"
```

### Task 2: Path tak dikenal pada situs yang sudah sync → 404 langsung

**Files:**
- Modify: `Simple_Materi/subdomain-router/index.js` (blok `if (env.MATERI_KV)` bagian GET/HEAD)
- Test: `Simple_Materi/subdomain-router/router.test.mjs`

**Interfaces:**
- Consumes: `render404Page(subdomain)` dari Task 1.

- [ ] **Step 1: Tulis dua test gagal**

```js
it("Site ada + path tak dikenal balas 404 sederhana tanpa fetch Pages", async () => {
  const kv = createMemoryKV({
    "site:boy": JSON.stringify({ pelajaran: [], materiBySlug: {} }),
  });
  const fetchMock = vi.fn(async () => new Response("PAGES-SITE", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  const env = { MATERI_KV: kv };
  const res = await worker.fetch(new Request("https://boy.manurhidma.my.id/tidak-ada"), env);
  expect(res.status).toBe(404);
  expect(await res.text()).toContain("Materi belum tersedia di alamat ini.");
  expect(fetchMock).not.toHaveBeenCalled();
});

it("Site ada tapi materi nol → homepage tetap 200 (bukan 404)", async () => {
  const kv = createMemoryKV({
    "site:boy": JSON.stringify({ pelajaran: [], materiBySlug: {} }),
  });
  vi.stubGlobal("fetch", vi.fn(async () => new Response("PAGES-SITE", { status: 200 })));
  const env = { MATERI_KV: kv };
  const res = await worker.fetch(new Request("https://boy.manurhidma.my.id/"), env);
  expect(res.status).toBe(200);
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `npx vitest run subdomain-router/router.test.mjs`
Expected: test pertama FAIL (`fetchMock` terpanggil ke Pages); test kedua kemungkinan sudah PASS (pin perilaku).

- [ ] **Step 3: Implementasi**

Di `index.js`, dalam blok `if (env.MATERI_KV)` GET/HEAD: bila `site` ada dan `rendered === null` (path tak dikenal), balas `htmlResponse(render404Page(subdomain), 404, { "X-Served-By": "subdomain-materi-router-404" })` tanpa menyentuh fallback Pages dan tanpa `cache.put`.

- [ ] **Step 4: Jalankan test, pastikan pass**

Run: `npx vitest run subdomain-router/router.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add subdomain-router/index.js subdomain-router/router.test.mjs
git commit -m "feat(router): path tak dikenal pada situs tersinkron balas 404 sederhana"
```

### Task 3: Hint Profil Guru (superadmin) + verifikasi penuh

**Files:**
- Modify: `superadmin/src/views.js` (baris 285, teks di `renderProfil`)

Catatan: folder `superadmin` bukan repo git — tidak ada langkah commit untuk task ini.

- [ ] **Step 1: Ganti teks hint**

Old: `⚠️ Mengubah subdomain mengganti alamat materi publik. Guru perlu klik Sync ulang di dashboard-nya setelah ini.`
New: `⚠️ Mengubah subdomain mengganti alamat materi publik. Cache materi otomatis dipindah ke alamat baru — guru tidak perlu sync ulang; alamat lama tidak lagi aktif. Guru yang belum pernah sync tetap mengisi link Drive dan sync pertama kali dari dashboard-nya.`

- [ ] **Step 2: Verifikasi**

Run: `npx vitest run` dari folder `Simple_Materi` — seluruh suite Simple_Materi PASS (menjamin `/sync`, `/gambar/`, host excluded tidak berubah).
Run: grep `superadmin/src/views.js` — teks lama tidak ada, teks baru ada.

- [ ] **Step 3: Catat kebutuhan deploy (jangan eksekusi tanpa persetujuan)**

Router baru hanya berlaku setelah deploy: `npx wrangler deploy` di `Simple_Materi/subdomain-router` (produksi). Minta konfirmasi user sebelum menjalankan.
