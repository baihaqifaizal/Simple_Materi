# Subdomain Otomatis: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambah guru di dashboard sekaligus membuat record DNS `CNAME <id>.manurhidma.my.id`, menghapusnya saat guru dihapus, dan otomatis deploy ke Cloudflare Pages.

**Architecture:** Logika Cloudflare dipisah ke `lib/cloudflare-dns.mjs` dengan `fetch` yang bisa di-inject. `server.mjs` diubah menjadi factory `createServer()` yang menerima `guruDir`, `dns`, `dnsConfig`, dan `deploy`, sehingga route bisa diuji tanpa menyentuh Cloudflare atau menjalankan build. Dashboard tetap HTML string di `server.mjs`, ditambah status DNS/deploy.

**Tech Stack:** Node 22 ESM, `node:http`, Vitest, Cloudflare API v4, Cloudflare Pages.

**Spec:** `docs/superpowers/specs/2026-11-18-subdomain-otomatis-design.md`

## Global Constraints

- Tidak menambah dependency npm baru.
- Token hanya dari environment/`.env`; `.env*` sudah di-`.gitignore`.
- ID guru mengikuti aturan `cleanId`: `[a-z0-9_-]+`.
- Domain default `manurhidma.my.id`, target default `simple-materi.pages.dev`.
- Record DNS: `type CNAME`, `proxied: true`, `comment: "Simple Materi guru"`.
- Kegagalan DNS atau deploy tidak boleh menggagalkan pembuatan folder guru.
- Deploy otomatis dibatasi 15 menit.
- Semua respons API tetap JSON `{ success, ... }`.

## Review Focus

- Token kosong/salah → guru tetap dibuat, pesan jelas, tidak ada crash.
- API Cloudflare error (403/429) → folder tetap ada, `dns.error` terisi.
- ID duplikat / karakter aneh → ditolak sebelum memanggil Cloudflare.
- Deploy gagal/timeout → folder + DNS tetap ada, `deploy.ok=false`.
- Record DNS sudah ada (mis. `boy`) → tidak dibuat dobel; hapus hanya record CNAME yang cocok.

---

### Task 1: Modul Cloudflare DNS

**Files:**
- Create: `lib/cloudflare-dns.mjs`
- Create: `lib/cloudflare-dns.test.mjs`
- Modify: `vitest.config.ts:12` (include test `.mjs` di `lib/`)

**Interfaces:**
- Produces:
  - `readCloudflareConfig(env) -> { token, zoneName, zoneId, target, enabled }`
  - `subdomainFor(id, config) -> string` (`agus.manurhidma.my.id`)
  - `subdomainUrl(id, config) -> string` (`https://agus.manurhidma.my.id`)
  - `ensureSubdomain(id, config, fetchImpl) -> Promise<{ ok, url, created, error? }>`
  - `removeSubdomain(id, config, fetchImpl) -> Promise<{ ok, url, removed, error? }>`

- [ ] **Step 1: Tulis test yang gagal**

Buat `lib/cloudflare-dns.test.mjs`. Pakai `vi.fn()` sebagai `fetchImpl` yang mengembalikan objek `{ ok: true, json: async () => ({ success: true, result: ... }) }` sesuai urutan panggilan.

```js
import { describe, expect, it, vi } from "vitest";
import { ensureSubdomain, readCloudflareConfig, removeSubdomain, subdomainUrl } from "./cloudflare-dns.mjs";

const cfg = { token: "t", zoneName: "manurhidma.my.id", zoneId: "z1", target: "simple-materi.pages.dev", enabled: true };

function jsonResponse(result) {
  return { ok: true, status: 200, json: async () => ({ success: true, result }) };
}

describe("ensureSubdomain", () => {
  it("membuat CNAME saat record belum ada", async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse([]))                 // GET dns_records
      .mockResolvedValueOnce(jsonResponse({ id: "r1" }));      // POST dns_records
    const res = await ensureSubdomain("agus", cfg, fetchImpl);
    expect(res).toEqual({ ok: true, url: "https://agus.manurhidma.my.id", created: true });
    const [, post] = fetchImpl.mock.calls;
    expect(JSON.parse(post[1].body)).toMatchObject({
      type: "CNAME", name: "agus.manurhidma.my.id", content: "simple-materi.pages.dev", proxied: true,
    });
  });

  it("tidak membuat record dobel", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse([{ id: "r1" }]));
    const res = await ensureSubdomain("boy", cfg, fetchImpl);
    expect(res.created).toBe(false);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("tanpa token tidak memanggil API", async () => {
    const fetchImpl = vi.fn();
    const res = await ensureSubdomain("agus", { ...cfg, enabled: false, token: "" }, fetchImpl);
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/CLOUDFLARE_API_TOKEN/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("menolak id tidak valid", async () => {
    const fetchImpl = vi.fn();
    const res = await ensureSubdomain("Agus/xx", cfg, fetchImpl);
    expect(res.ok).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("meneruskan pesan error API", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: false, status: 403,
      json: async () => ({ success: false, errors: [{ message: "Authentication error" }] }),
    });
    const res = await ensureSubdomain("agus", cfg, fetchImpl);
    expect(res.ok).toBe(false);
    expect(res.error).toContain("Authentication error");
  });
});

describe("removeSubdomain", () => {
  it("menghapus semua record yang cocok", async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse([{ id: "r1" }, { id: "r2" }]))
      .mockResolvedValueOnce(jsonResponse({}))
      .mockResolvedValueOnce(jsonResponse({}));
    const res = await removeSubdomain("agus", cfg, fetchImpl);
    expect(res).toEqual({ ok: true, url: "https://agus.manurhidma.my.id", removed: 2 });
  });

  it("record tidak ada berarti sukses tanpa hapus", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse([]));
    const res = await removeSubdomain("agus", cfg, fetchImpl);
    expect(res.removed).toBe(0);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe("konfigurasi", () => {
  it("memakai default domain dan pages host", () => {
    expect(readCloudflareConfig({})).toEqual({
      token: "", zoneName: "manurhidma.my.id", zoneId: "",
      target: "simple-materi.pages.dev", enabled: false,
    });
    expect(subdomainUrl("agus", cfg)).toBe("https://agus.manurhidma.my.id");
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `npx vitest run lib/cloudflare-dns.test.mjs`
Expected: FAIL — module `./cloudflare-dns.mjs` tidak ditemukan.

- [ ] **Step 3: Implementasi `lib/cloudflare-dns.mjs`**

Aturan yang harus dipenuhi:

- `readCloudflareConfig(env = process.env)`: nilai env di-trim; `enabled` = token tidak kosong.
- `ensureSubdomain`:
  1. `enabled === false` → `{ ok:false, url, created:false, error:"CLOUDFLARE_API_TOKEN belum diisi" }` tanpa fetch.
  2. `!/^[a-z0-9_-]+$/.test(id)` → `{ ok:false, ... , error:"ID guru tidak valid" }` tanpa fetch.
  3. Zone: pakai `config.zoneId`, kalau kosong `GET /zones?name=<zoneName>` (ambil `result[0].id`).
  4. `GET /zones/<zoneId>/dns_records?type=CNAME&name=<fqdn>` → ada isinya = `created:false`.
  5. Kosong → `POST /zones/<zoneId>/dns_records` body `{ type:"CNAME", name, content: target, proxied:true, comment:"Simple Materi guru" }` → `created:true`.
  6. Semua error (HTTP non-2xx, `success:false`, fetch throw) ditangkap → `{ ok:false, url, created:false, error }`; pesan diambil dari `errors[].message` lalu `HTTP <status>`.
- `removeSubdomain`: validasi & token sama; cari record, `DELETE` tiap `id`; `{ ok:true, url, removed: n }`.
- Header semua request: `Authorization: Bearer <token>` dan `Content-Type: application/json`.

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `npx vitest run lib/cloudflare-dns.test.mjs`
Expected: PASS (8 test).

- [ ] **Step 5: Commit**

```bash
git add lib/cloudflare-dns.mjs lib/cloudflare-dns.test.mjs vitest.config.ts
git commit -m "feat: modul Cloudflare DNS untuk subdomain guru"
```

---

### Task 2: Server factory + create guru (DNS + auto deploy)

**Files:**
- Create: `lib/env.mjs` (loader `.env` tanpa dependency)
- Create: `server.test.mjs`
- Modify: `server.mjs:1-11` (import, `loadEnvFile`), `server.mjs:49` (`http.createServer` → `export function createServer({...})`), `server.mjs:93-141` (POST /api/guru), `server.mjs:1095-1098` (listen hanya saat dijalankan langsung)

**Interfaces:**
- Consumes: `readCloudflareConfig`, `ensureSubdomain`, `subdomainUrl` dari Task 1.
- Produces:
  - `loadEnvFile(filePath, env) -> void` (tidak menimpa key yang sudah ada)
  - `createServer({ guruDir, dnsConfig, dns, deploy }) -> http.Server`
    - `dns` opsional: `{ ensureSubdomain(id), removeSubdomain(id) }`; default memakai modul Task 1 dengan `dnsConfig`
    - `deploy()` → `Promise<{ ok, error? }>`

- [ ] **Step 1: Tulis test yang gagal**

Buat `server.test.mjs`:

```js
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer } from "./server.mjs";

let guruDir, server, base, dns, deploy;

beforeEach(async () => {
  guruDir = fs.mkdtempSync(path.join(os.tmpdir(), "guru-"));
  dns = {
    ensureSubdomain: vi.fn(async (id) => ({ ok: true, url: `https://${id}.manurhidma.my.id`, created: true })),
    removeSubdomain: vi.fn(async () => ({ ok: true, removed: 1 })),
  };
  deploy = vi.fn(async () => ({ ok: true }));
  server = createServer({
    guruDir, deploy, dns,
    dnsConfig: { token: "t", zoneName: "manurhidma.my.id", zoneId: "z1", target: "simple-materi.pages.dev", enabled: true },
  });
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  server.closeAllConnections?.();
  await new Promise((r) => server.close(r));
  fs.rmSync(guruDir, { recursive: true, force: true });
});

describe("POST /api/guru", () => {
  it("membuat folder, DNS, lalu deploy", async () => {
    const res = await fetch(`${base}/api/guru`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subdomain: "agus", namaGuru: "Agus Aminudin" }),
    });
    const body = await res.json();
    expect(res.status).toBe(201);
    expect(fs.existsSync(path.join(guruDir, "agus", "settings.json"))).toBe(true);
    expect(dns.ensureSubdomain).toHaveBeenCalledWith("agus");
    expect(deploy).toHaveBeenCalledTimes(1);
    expect(body.dns.ok).toBe(true);
    expect(body.deploy.ok).toBe(true);
  });

  it("deploy gagal tidak membatalkan guru", async () => {
    deploy.mockResolvedValue({ ok: false, error: "build error" });
    const res = await fetch(`${base}/api/guru`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subdomain: "agus", namaGuru: "Agus" }),
    });
    const body = await res.json();
    expect(res.status).toBe(201);
    expect(body.deploy.ok).toBe(false);
    expect(fs.existsSync(path.join(guruDir, "agus"))).toBe(true);
  });

  it("id duplikat ditolak tanpa DNS/deploy", async () => {
    fs.mkdirSync(path.join(guruDir, "agus"), { recursive: true });
    const res = await fetch(`${base}/api/guru`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subdomain: "agus" }),
    });
    expect(res.status).toBe(400);
    expect(dns.ensureSubdomain).not.toHaveBeenCalled();
    expect(deploy).not.toHaveBeenCalled();
  });
});

describe("GET /api/guru", () => {
  it("menyertakan subdomainUrl", async () => {
    fs.mkdirSync(path.join(guruDir, "agus"), { recursive: true });
    const body = await (await fetch(`${base}/api/guru`)).json();
    expect(body.gurus[0].subdomainUrl).toBe("https://agus.manurhidma.my.id");
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `npx vitest run server.test.mjs`
Expected: FAIL — `createServer` bukan export dari `server.mjs` (atau server langsung listen dan menggantung).

- [ ] **Step 3: Implementasi `lib/env.mjs`**

`loadEnvFile(filePath, env = process.env)`: baca file bila ada; per baris, abaikan kosong/`#`; pecah pada `=` pertama; trim; buang kutip tunggal/ganda di ujung; **jangan** timpa key yang sudah ada di `env`.

- [ ] **Step 4: Refactor `server.mjs` menjadi factory**

- Import `loadEnvFile` dan fungsi DNS Task 1.
- `const GURU_DIR = path.resolve("guru")` dihapus dari scope modul; di dalam `createServer` lakukan `const GURU_DIR = guruDir;` agar semua route yang sudah ada tidak perlu diubah.
- Tanda tangan: `export function createServer({ guruDir = path.resolve("guru"), dnsConfig = readCloudflareConfig(), dns, deploy = runDeploy } = {})`. Panggil `fs.mkdirSync(guruDir, { recursive: true })` di awal.
- Karena `ensureSubdomain`/`removeSubdomain` butuh `config`, buat klien di dalam factory:
  `const dnsClient = dns ?? { ensureSubdomain: (id) => ensureSubdomain(id, dnsConfig), removeSubdomain: (id) => removeSubdomain(id, dnsConfig) };` dan semua route memakai `dnsClient`.
- `runDeploy()`: `exec("node build-all.mjs && npx wrangler pages deploy dist --project-name=\"simple-materi\" --branch=\"main\" --commit-dirty=true", { timeout: 15*60*1000, maxBuffer: 20*1024*1024 }, cb)` → resolve `{ ok:true }` atau `{ ok:false, error }`; jangan reject.
- Route `/api/deploy` memakai `deploy()` yang sama dan mengembalikan `{ success, ...hasil }`.
- `POST /api/guru`: setelah `settings.json`, gambar, dan md contoh ditulis, panggil `const dnsResult = await dns.ensureSubdomain(id)` lalu `const deployResult = await deploy()`. Respons `201` `{ success:true, id, dns, deploy, message }`.
- `GET /api/guru`: tambahkan `subdomainUrl: subdomainUrl(id, dnsConfig)` pada tiap item.
- Ganti blok `server.listen(...)` di akhir file dengan guard:

```js
import { pathToFileURL } from "node:url";
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  loadEnvFile(path.resolve(".env"));
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`[OK] Backend & Dashboard Admin berjalan di http://localhost:${PORT}`);
    exec(`start http://localhost:${PORT}`, () => {});
  });
}
```

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run: `npx vitest run server.test.mjs`
Expected: PASS (4 test).

- [ ] **Step 6: Commit**

```bash
git add lib/env.mjs server.mjs server.test.mjs
git commit -m "feat: tambah guru langsung bikin DNS dan deploy"
```

---

### Task 3: Hapus guru + sinkron subdomain

**Files:**
- Modify: `server.mjs` (route DELETE `/api/guru/:id`, tambah `POST /api/subdomain/sync`)
- Modify: `server.test.mjs`

**Interfaces:**
- Consumes: `dns.removeSubdomain(id)`, `dns.ensureSubdomain(id)` dari Task 2.
- Produces: `POST /api/subdomain/sync` → `{ success:true, results:[{ id, ok, created, url, error? }] }`.

- [ ] **Step 1: Tambah test yang gagal**

Tambahkan ke `server.test.mjs`:

```js
describe("DELETE /api/guru/:id", () => {
  it("menghapus folder dan record DNS", async () => {
    fs.mkdirSync(path.join(guruDir, "agus"), { recursive: true });
    const res = await fetch(`${base}/api/guru/agus`, { method: "DELETE" });
    expect(res.status).toBe(200);
    expect(fs.existsSync(path.join(guruDir, "agus"))).toBe(false);
    expect(dns.removeSubdomain).toHaveBeenCalledWith("agus");
  });

  it("guru tidak ada tidak memanggil DNS", async () => {
    const res = await fetch(`${base}/api/guru/tidakada`, { method: "DELETE" });
    expect(res.status).toBe(404);
    expect(dns.removeSubdomain).not.toHaveBeenCalled();
  });
});

describe("POST /api/subdomain/sync", () => {
  it("memastikan DNS untuk semua folder guru", async () => {
    fs.mkdirSync(path.join(guruDir, "agus"), { recursive: true });
    fs.mkdirSync(path.join(guruDir, "boy"), { recursive: true });
    const body = await (await fetch(`${base}/api/subdomain/sync`, { method: "POST" })).json();
    expect(dns.ensureSubdomain.mock.calls.map(([id]) => id).sort()).toEqual(["agus", "boy"]);
    expect(body.results).toHaveLength(2);
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `npx vitest run server.test.mjs`
Expected: FAIL — `dns.removeSubdomain` belum dipanggil; `/api/subdomain/sync` 404.

- [ ] **Step 3: Implementasi**

- Route DELETE: setelah `fs.rmSync(...)`, `await dns.removeSubdomain(id)` (best-effort; jangan gagalkan respons), respons `{ success:true, dns: hasil }`.
- Route sync: hanya folder (`withFileTypes`), urut `localeCompare`, `await dns.ensureSubdomain(id)` per folder, kumpulkan hasil, respons `200`.
- Tidak memanggil deploy di kedua route ini.

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `npx vitest run server.test.mjs`
Expected: PASS (8 test).

- [ ] **Step 5: Commit**

```bash
git add server.mjs server.test.mjs
git commit -m "feat: hapus DNS saat guru dihapus + endpoint sinkron subdomain"
```

---

### Task 4: Dashboard + dokumentasi

**Files:**
- Modify: `server.mjs` (`getDashboardHtml`: header, kartu guru, `submitTambahGuru`, tambah `syncSubdomains`)
- Modify: `server.test.mjs` (uji HTML)
- Create: `.env.example`
- Modify: `.gitignore`, `README.md`

**Interfaces:**
- Consumes: `POST /api/subdomain/sync` (Task 3), `dns`/`deploy` di respons create (Task 2).
- Produces: tombol `#btnSyncSubdomain`, link subdomain di kartu guru.

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan ke `server.test.mjs`:

```js
import { getDashboardHtml } from "./server.mjs";

describe("dashboard", () => {
  it("punya tombol sinkron subdomain", () => {
    const html = getDashboardHtml();
    expect(html).toContain("Sinkron Subdomain");
    expect(html).toContain("/api/subdomain/sync");
    expect(html).toContain("manurhidma.my.id");
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `npx vitest run server.test.mjs`
Expected: FAIL — `getDashboardHtml` belum diexport / tombol belum ada.

- [ ] **Step 3: Implementasi UI**

- `export function getDashboardHtml()`.
- Header: tombol `id="btnSyncSubdomain"` dengan teks `🌐 Sinkron Subdomain` di samping tombol deploy.
- `syncSubdomains()`: disable tombol, `POST /api/subdomain/sync`, hitung `ok`/gagal, toast ringkas (`x berhasil, y gagal`), restore tombol.
- Kartu guru: ganti `<div ...>${g.id}.manurhidma.my.id</div>` dengan `<a href="https://${g.id}.manurhidma.my.id" target="_blank" rel="noreferrer" class="...">${g.id}.manurhidma.my.id</a>`.
- `submitTambahGuru()`: disable tombol, teks `⏳ Membuat + deploy...`; setelah respons, toast sukses menyebut `data.dns.url` dan status deploy; bila `dns.ok === false` tampilkan toast peringatan berisi `dns.error`; bila `deploy.ok === false` beri tahu deploy gagal tapi folder sudah dibuat. Selalu restore tombol di `finally`.
- Modal tambah guru: keterangan kecil "Subdomain, DNS, dan deploy dibuat otomatis."

- [ ] **Step 4: Dokumentasi**

- `.env.example`:
  ```
  CLOUDFLARE_API_TOKEN=
  CLOUDFLARE_ZONE_NAME=manurhidma.my.id
  CLOUDFLARE_PAGES_HOST=simple-materi.pages.dev
  ```
- `.gitignore`: tambah `!.env.example` setelah `.env*`.
- `README.md`: bagian "Subdomain otomatis" — cara membuat API token (Zone.DNS:Edit + Zone.Read), isi `.env`, tombol Sinkron Subdomain untuk guru lama, dan catatan bahwa tambah guru kini otomatis deploy.

- [ ] **Step 5: Jalankan seluruh test**

Run: `npm test`
Expected: PASS semua suite.

- [ ] **Step 6: Commit**

```bash
git add server.mjs server.test.mjs .env.example .gitignore README.md
git commit -m "feat: UI subdomain otomatis di dashboard + dokumentasi"
```

---

### Task 5: Verifikasi manual (butuh token pengguna)

**Files:** tidak ada perubahan.

- [ ] **Step 1:** Pastikan `.env` berisi `CLOUDFLARE_API_TOKEN` valid (Zone.DNS:Edit, Zone.Read).
- [ ] **Step 2:** Jalankan `node server.mjs`, buka dashboard, klik **🌐 Sinkron Subdomain**.
- [ ] **Step 3:** Verifikasi DNS:

```powershell
Resolve-DnsName agus.manurhidma.my.id -Type A
```

Expected: record A milik Cloudflare (104.x/172.x), bukan NXDOMAIN.

- [ ] **Step 4:** Verifikasi situs:

```powershell
(Invoke-WebRequest https://agus.manurhidma.my.id/ -TimeoutSec 20).Headers['X-Served-By']
```

Expected: `subdomain-materi-router`.
