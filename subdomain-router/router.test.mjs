import { describe, it, expect, vi, beforeEach } from "vitest";
import worker, { CACHE_VERSION } from "./index.js";
import { markdownToHtml, parseFrontmatter, postProcessMateriHtml, slugify, fileToSlug, ringkasanDariDokumen } from "./markdown.js";
import { renderHomePage, renderMateriPage, renderPelajaranPage, SITE_CSS } from "./render.js";

function createMemoryKV(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    async get(key, type) {
      const val = store.get(key);
      if (val === undefined) return null;
      return type === "json" ? JSON.parse(val) : val;
    },
    async put(key, val) {
      store.set(key, val);
    },
    _store: store,
  };
}

function createMemoryCache() {
  const map = new Map();
  return {
    async match(req) {
      const key = typeof req === "string" ? req : req.url;
      const hit = map.get(key);
      return hit ? hit.clone() : undefined;
    },
    async put(req, res) {
      const key = typeof req === "string" ? req : req.url;
      map.set(key, res);
    },
    async delete(req) {
      const key = typeof req === "string" ? req : req.url;
      return map.delete(key);
    },
    _map: map,
  };
}

// Helper lintas-describe: dipakai test sync inkremental dan test paritas tampilan.
function createDriveEnv(kv, cache, handler) {
  const downloads = { count: 0, ids: [] };
  const fetchMock = vi.fn(async (url) => {
    const u = String(url && url.url ? url.url : url);
    if (u.includes("?q=")) {
      return new Response(JSON.stringify({ files: handler.list(u) }), { status: 200 });
    }
    const m = u.match(/\/files\/([^?/]+)\?/);
    if (m) {
      const id = decodeURIComponent(m[1]);
      downloads.count += 1;
      downloads.ids.push(id);
      const body = handler.file(id);
      if (body === undefined) return new Response("not found", { status: 404 });
      return new Response(body, { status: 200 });
    }
    return new Response("not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    downloads,
    env: {
      SYNC_TOKEN: "rahasia",
      GOOGLE_DRIVE_API_KEY: "api-key",
      MATERI_KV: kv,
      __mockCache: cache,
    },
  };
}

async function sync(env) {
  const res = await worker.fetch(
    new Request("https://boy.manurhidma.my.id/sync?token=rahasia", { method: "POST" }),
    env
  );
  expect(res.status).toBe(200);
  return res.json();
}

const SETTINGS = {
  namaGuru: "Boy",
  pelajaran: [
    { judul: "Seni XII", kelas: "XII", visible: "active", materi: [{ judulMateri: "Genre", file: "1_seni-opera.md" }] },
  ],
};
const ROOT_FILES = [
  { id: "f-set", name: "settings.json", mimeType: "application/json", modifiedTime: "2026-11-28T00:00:00Z" },
  { id: "f-md1", name: "1_seni-opera.md", mimeType: "text/markdown", modifiedTime: "2026-11-28T00:00:00Z" },
];

describe("subdomain-router markdown & sync", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("markdownToHtml: H1 pertama = judul halaman (dibuang), H1 berikutnya jadi toggle, H2 dapat id", () => {
    const html = markdownToHtml("# 1. Ritme\nIsi ritme\n\n## **13. Opera**\nIsi opera\n\n# Bagian Dua\nIsi dua");
    expect(html).not.toContain('id="1-ritme"');
    expect(html).toContain('<details class="materi-toggle" id="bagian-dua">');
    expect(html).toContain('<h2 id="13-opera"><strong>13. Opera</strong></h2>');
    expect(slugify("13. Opera")).toBe("13-opera");
  });

  it("fileToSlug membuang prefix angka dengan dash ATAU underscore (paritas engine lama)", () => {
    expect(fileToSlug("1_xii_informatika.md")).toBe("xii_informatika");
    expect(fileToSlug("1-xii_informatika.md")).toBe("xii_informatika");
    expect(fileToSlug("12-sejarah-teknologi.md")).toBe("sejarah-teknologi");
  });

  it("GET /sync without token renders form", async () => {
    const res = await worker.fetch(new Request("https://boy.manurhidma.my.id/sync"), {});
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain("Sync Google Drive");
  });

  it("POST /sync rejects invalid token with 401", async () => {
    const res = await worker.fetch(
      new Request("https://boy.manurhidma.my.id/sync?token=salah", { method: "POST" }),
      { SYNC_TOKEN: "rahasia" }
    );
    expect(res.status).toBe(401);
  });

  it("POST /sync saat Drive gagal (mis. rate limit 403) balas JSON berisi pesan + hint kuota", async () => {
    const kv = createMemoryKV({
      "config:boy": JSON.stringify({ driveFolderId: "folder-123" }),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ error: { errors: [{ message: "rateLimitExceeded" }] } }), { status: 403 })
      )
    );
    const env = { SYNC_TOKEN: "rahasia", GOOGLE_DRIVE_API_KEY: "api-key", MATERI_KV: kv };
    const res = await worker.fetch(
      new Request("https://boy.manurhidma.my.id/sync?token=rahasia", {
        method: "POST",
        headers: { Accept: "application/json" },
      }),
      env
    );
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error).toContain("Google Drive list gagal (403)");
    expect(json.error).toContain("kuota");
  });

  it("KV setengah-jadi (site ada, manifest belum) tetap sync sukses tanpa crash", async () => {
    const kv = createMemoryKV({
      "config:boy": JSON.stringify({ driveFolderId: "folder-123" }),
      // site ada tapi synced: (manifest) belum — kondisi propagasi KV
      "site:boy": JSON.stringify({ syncedAt: "2026-11-28T00:00:00Z", materiBySlug: {}, pelajaran: [] }),
    });
    const fetchMock = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes("files?q=")) {
        return new Response(
          JSON.stringify({
            files: [
              { id: "f-set", name: "settings.json", mimeType: "application/json", modifiedTime: "2026-11-28T00:00:00Z" },
              { id: "f-md1", name: "1_seni-opera.md", mimeType: "text/markdown", modifiedTime: "2026-11-28T00:00:00Z" },
            ],
          }),
          { status: 200 }
        );
      }
      if (u.includes("/f-set?")) {
        return new Response(
          JSON.stringify({
            namaGuru: "Boy",
            pelajaran: [{ judul: "Seni XII", kelas: "XII", visible: "active", materi: [{ judulMateri: "Genre", file: "1_seni-opera.md" }] }],
          }),
          { status: 200 }
        );
      }
      if (u.includes("/f-md1?")) {
        return new Response("## **13. Opera**\nSeni panggung megah.", { status: 200 });
      }
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const env = { SYNC_TOKEN: "rahasia", GOOGLE_DRIVE_API_KEY: "api-key", MATERI_KV: kv };
    const res = await worker.fetch(
      new Request("https://boy.manurhidma.my.id/sync?token=rahasia", { method: "POST" }),
      env
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.fileCount).toBe(1);
    // manifest kini ikut tersimpan agar sync berikutnya benar-benar inkremental
    expect(kv._store.has("synced:boy")).toBe(true);
  });

  it("POST /sync menyimpan site ke KV; cache ber-stempel syncedAt lama diabaikan tanpa cache.delete", async () => {
    const kv = createMemoryKV({
      "config:boy": JSON.stringify({ driveFolderId: "folder-123" }),
    });
    const cache = createMemoryCache();

    // Seed entri cache lama BER-stempel syncedAt lama (harus diabaikan saat GET)
    await cache.put(
      `https://boy.manurhidma.my.id/materi/seni-opera/?__cv=${CACHE_VERSION}`,
      new Response("stale", { headers: { "X-Site-Synced-At": "lama" } })
    );

    const fetchMock = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes("files?q=")) {
        return new Response(
          JSON.stringify({
            files: [
              { id: "f-set", name: "settings.json", mimeType: "application/json", modifiedTime: "2026-11-28T00:00:00Z" },
              { id: "f-md1", name: "1_seni-opera.md", mimeType: "text/markdown", modifiedTime: "2026-11-28T00:00:00Z" },
            ],
          }),
          { status: 200 }
        );
      }
      if (u.includes("/f-set?")) {
        return new Response(
          JSON.stringify({
            namaGuru: "Boy",
            pelajaran: [{ judul: "Seni XII", kelas: "XII", visible: "active", materi: [{ judulMateri: "Genre", file: "1_seni-opera.md" }] }],
          }),
          { status: 200 }
        );
      }
      if (u.includes("/f-md1?")) {
        return new Response("## **13. Opera**\nSeni panggung megah.", { status: 200 });
      }
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const env = {
      SYNC_TOKEN: "rahasia",
      GOOGLE_DRIVE_API_KEY: "api-key",
      MATERI_KV: kv,
      __mockCache: cache,
    };

    const syncRes = await worker.fetch(
      new Request("https://boy.manurhidma.my.id/sync?token=rahasia", { method: "POST" }),
      env
    );
    expect(syncRes.status).toBe(200);
    const syncJson = await syncRes.json();
    expect(syncJson.ok).toBe(true);
    expect(syncJson.fileCount).toBe(1);

    // Sync tidak menghapus cache (hemat subrequest); entri lama masih ada tapi tak dilayani
    expect(cache._map.has(`https://boy.manurhidma.my.id/materi/seni-opera/?__cv=${CACHE_VERSION}`)).toBe(true);

    // First visit: stempel beda → MISS, render dari KV, put ulang ber-stempel baru
    const page1 = await worker.fetch(new Request("https://boy.manurhidma.my.id/materi/seni-opera/"), env);
    expect(page1.status).toBe(200);
    expect(page1.headers.get("X-Cache")).toBe("MISS");
    expect(page1.headers.get("X-Site-Synced-At")).toBe(syncJson.syncedAt);
    const html = await page1.text();
    expect(html).toContain('id="13-opera"');

    // Second visit: stempel cocok → HIT
    const page2 = await worker.fetch(new Request("https://boy.manurhidma.my.id/materi/seni-opera/"), env);
    expect(page2.status).toBe(200);
    expect(page2.headers.get("X-Cache")).toBe("HIT");

    // Entri cache TANPA stempel (sisa versi lama) juga dianggap basi
    await cache.put(`https://boy.manurhidma.my.id/?__cv=${CACHE_VERSION}`, new Response("tanpa-stempel"));
    const home = await worker.fetch(new Request("https://boy.manurhidma.my.id/"), env);
    expect(home.headers.get("X-Cache")).toBe("MISS");
    expect(await home.text()).not.toBe("tanpa-stempel");
  });

  it("passes through non-materi hosts (www/app/api/materi) to origin instead of 404", async () => {
    const passthrough = vi.fn(async (req) => new Response(`ORIGIN:${new URL(req.url).host}`, { status: 200 }));
    vi.stubGlobal("fetch", passthrough);

    const res = await worker.fetch(new Request("https://app.manurhidma.my.id/suatu/path"), {});
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("ORIGIN:app.manurhidma.my.id");
    expect(passthrough).toHaveBeenCalledTimes(1);

    const resApi = await worker.fetch(new Request("https://api.manurhidma.my.id/v1/x"), {});
    expect(await resApi.text()).toBe("ORIGIN:api.manurhidma.my.id");

    const resMateri = await worker.fetch(new Request("https://materi.manurhidma.my.id/"), {});
    expect(await resMateri.text()).toBe("ORIGIN:materi.manurhidma.my.id");
  });

  it("extracts folderId from full Google Drive URL and saves it to KV", async () => {
    const kv = createMemoryKV();
    const cache = createMemoryCache();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        if (String(url).includes("files?q=")) {
          expect(String(url)).toContain("folder-xyz");
          return new Response(JSON.stringify({ files: [] }), { status: 200 });
        }
        return new Response("not found", { status: 404 });
      })
    );

    const env = {
      SYNC_TOKEN: "rahasia",
      GOOGLE_DRIVE_API_KEY: "api-key",
      MATERI_KV: kv,
      __mockCache: cache,
    };

    const driveUrl = encodeURIComponent("https://drive.google.com/drive/folders/folder-xyz?usp=sharing");
    const res = await worker.fetch(
      new Request(`https://siti.manurhidma.my.id/sync?token=rahasia&folderId=${driveUrl}`, { method: "POST" }),
      env
    );
    expect(res.status).toBe(200);
    const savedConfig = await kv.get("config:siti", "json");
    expect(savedConfig.driveFolderId).toBe("folder-xyz");
  });

  it("KV kosong + Pages 404 balas halaman 404 sederhana, bukan body Pages, dan tidak masuk edge cache", async () => {
    const kv = createMemoryKV();
    const cache = createMemoryCache();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("PAGES-NOT-FOUND", { status: 404 })));
    const env = { MATERI_KV: kv, __mockCache: cache };
    const res = await worker.fetch(new Request("https://baru.manurhidma.my.id/"), env);
    expect(res.status).toBe(404);
    expect(res.headers.get("X-Served-By")).toBe("subdomain-materi-router-404");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const html = await res.text();
    expect(html).toContain("Materi belum tersedia di alamat ini.");
    expect(html).toContain("baru.manurhidma.my.id");
    expect(html).toContain('<h1 class="kode">404</h1>');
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

  it("Site ada + path tak dikenal balas 404 sederhana tanpa fetch Pages", async () => {
    const kv = createMemoryKV({
      "site:boy": JSON.stringify({ pelajaran: [], materiBySlug: {} }),
    });
    const fetchMock = vi.fn(async () => new Response("PAGES-SITE", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const env = { MATERI_KV: kv };
    const res = await worker.fetch(new Request("https://boy.manurhidma.my.id/tidak-ada"), env);
    expect(res.status).toBe(404);
    expect(res.headers.get("X-Served-By")).toBe("subdomain-materi-router-404");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.text()).toContain("Materi belum tersedia di alamat ini.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Site ada tapi materi nol → homepage tetap 200 (bukan 404)", async () => {
    const kv = createMemoryKV({
      "site:boy": JSON.stringify({ settings: { namaGuru: "Boy" }, pelajaran: [], materiBySlug: {} }),
    });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("PAGES-SITE", { status: 200 })));
    const env = { MATERI_KV: kv };
    const res = await worker.fetch(new Request("https://boy.manurhidma.my.id/"), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Served-By")).toBe("subdomain-materi-router-kv");
    expect(await res.text()).not.toBe("PAGES-SITE");
  });
});

describe("subdomain-router incremental sync", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("sync kedua tanpa perubahan tidak mengunduh apa pun dan tidak menulis ulang KV", async () => {
    const kv = createMemoryKV({ "config:boy": JSON.stringify({ driveFolderId: "folder-123" }) });
    const cache = createMemoryCache();
    const { downloads, env } = createDriveEnv(kv, cache, {
      list: () => ROOT_FILES,
      file: (id) => (id === "f-set" ? JSON.stringify(SETTINGS) : "## **13. Opera**\nSeni panggung megah."),
    });

    const first = await sync(env);
    expect(first.changed).toBe(true);
    const firstSite = await kv.get("site:boy", "json");
    expect(firstSite.materiBySlug["seni-opera"].html).toContain('id="13-opera"');
    const rawSiteAfterFirst = kv._store.get("site:boy");
    const downloadsAfterFirst = downloads.count;

    const second = await sync(env);
    expect(second.changed).toBe(false);
    expect(second.changedCount).toBe(0);
    expect(downloads.count).toBe(downloadsAfterFirst);
    expect(kv._store.get("site:boy")).toBe(rawSiteAfterFirst); // tidak ditulis ulang
  });

  it("hanya file .md yang berubah diunduh ulang, sisanya dipakai dari KV", async () => {
    const kv = createMemoryKV({ "config:boy": JSON.stringify({ driveFolderId: "folder-123" }) });
    const cache = createMemoryCache();
    let mdTime = "2026-11-28T00:00:00Z";
    let mdBody = "## **13. Opera**\nSeni panggung megah.";
    const { downloads, env } = createDriveEnv(kv, cache, {
      list: () => [
        ROOT_FILES[0],
        { id: "f-md1", name: "1_seni-opera.md", mimeType: "text/markdown", modifiedTime: mdTime },
      ],
      file: (id) => (id === "f-set" ? JSON.stringify(SETTINGS) : mdBody),
    });

    await sync(env);
    const downloadsAfterFirst = downloads.count; // settings + md

    mdTime = "2026-11-28T09:00:00Z";
    mdBody = "## **13. Opera**\nIsi baru hasil edit guru.";
    // cache lama ber-stempel syncedAt lama → harus diabaikan setelah sync
    await cache.put(
      `https://boy.manurhidma.my.id/materi/seni-opera/?__cv=${CACHE_VERSION}`,
      new Response("stale", { headers: { "X-Site-Synced-At": "sync-pertama" } })
    );

    const second = await sync(env);
    expect(second.changed).toBe(true);
    expect(second.changedCount).toBe(1);
    expect(downloads.ids.slice(downloadsAfterFirst)).toEqual(["f-md1"]);
    const site = await kv.get("site:boy", "json");
    expect(site.materiBySlug["seni-opera"].html).toContain("Isi baru hasil edit guru.");

    const page = await worker.fetch(new Request("https://boy.manurhidma.my.id/materi/seni-opera/"), env);
    expect(page.headers.get("X-Cache")).toBe("MISS");
    const body = await page.text();
    expect(body).toContain("Isi baru hasil edit guru.");
    expect(body).not.toContain("stale");
  });

  it("settings.json berubah hanya mengunduh settings, bukan semua .md", async () => {
    const kv = createMemoryKV({ "config:boy": JSON.stringify({ driveFolderId: "folder-123" }) });
    const cache = createMemoryCache();
    let setTime = "2026-11-28T00:00:00Z";
    let judul = "Genre";
    const { downloads, env } = createDriveEnv(kv, cache, {
      list: () => [
        { id: "f-set", name: "settings.json", mimeType: "application/json", modifiedTime: setTime },
        ROOT_FILES[1],
      ],
      file: (id) =>
        id === "f-set"
          ? JSON.stringify({
              ...SETTINGS,
              pelajaran: [{ ...SETTINGS.pelajaran[0], materi: [{ judulMateri: judul, file: "1_seni-opera.md" }] }],
            })
          : "## **13. Opera**\nSeni panggung megah.",
    });

    await sync(env);
    const afterFirst = downloads.count;
    const unchanged = await sync(env);
    expect(unchanged.changed).toBe(false);
    expect(downloads.count).toBe(afterFirst);

    setTime = "2026-11-28T10:00:00Z";
    judul = "Genre Musik Dunia";
    const third = await sync(env);
    expect(third.changed).toBe(true);
    expect(third.changedCount).toBe(1); // hanya settings.json
    expect(downloads.ids.slice(afterFirst)).toEqual(["f-set"]);
    const site = await kv.get("site:boy", "json");
    expect(site.pelajaran[0].materi[0].judul).toBe("Genre Musik Dunia");
    expect(site.materiBySlug["seni-opera"].html).toContain("Seni panggung megah."); // md tetap dari KV
  });

  it("file yang dihapus dari Drive hilang dari materiBySlug", async () => {
    const kv = createMemoryKV({ "config:boy": JSON.stringify({ driveFolderId: "folder-123" }) });
    const cache = createMemoryCache();
    let files = [
      ROOT_FILES[0],
      ROOT_FILES[1],
      { id: "f-md2", name: "2_seni-vokal.md", mimeType: "text/markdown", modifiedTime: "2026-11-28T00:00:00Z" },
    ];
    const { env } = createDriveEnv(kv, cache, {
      list: () => files,
      file: (id) => (id === "f-set" ? JSON.stringify(SETTINGS) : id === "f-md1" ? "# Opera" : "# Vokal"),
    });

    await sync(env);
    expect((await kv.get("site:boy", "json")).materiBySlug["seni-vokal"]).toBeTruthy();

    files = files.filter((f) => f.id !== "f-md2");
    const second = await sync(env);
    expect(second.changed).toBe(true);
    expect((await kv.get("site:boy", "json")).materiBySlug["seni-vokal"]).toBeUndefined();
  });

  it("subfolder materi/ didukung selain md/", async () => {
    const kv = createMemoryKV({ "config:boy": JSON.stringify({ driveFolderId: "folder-123" }) });
    const cache = createMemoryCache();
    const { env } = createDriveEnv(kv, cache, {
      list: (u) => {
        if (u.includes("folder-123")) {
          return [
            { id: "f-dir", name: "materi", mimeType: "application/vnd.google-apps.folder", modifiedTime: "2026-11-28T00:00:00Z" },
            ROOT_FILES[0],
          ];
        }
        return [ROOT_FILES[1]];
      },
      file: (id) => (id === "f-set" ? JSON.stringify({ namaGuru: "Boy", pelajaran: [] }) : "# Opera di subfolder materi\nIsi dari subfolder materi"),
    });

    const result = await sync(env);
    expect(result.fileCount).toBe(1);
    const site = await kv.get("site:boy", "json");
    expect(site.materiBySlug["seni-opera"].html).toContain("Isi dari subfolder materi");
  });

  it("sync: img src tautan share Gemini diganti URL og:image; gagal fetch tetap sync sukses", async () => {
    const kv = createMemoryKV({ "config:boy": JSON.stringify({ driveFolderId: "folder-123" }) });
    const fetchMock = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes("files?q=")) return new Response(JSON.stringify({ files: ROOT_FILES }), { status: 200 });
      if (u.includes("/f-set?")) return new Response(JSON.stringify(SETTINGS), { status: 200 });
      if (u.includes("/f-md1?")) {
        return new Response("!https://gemini.google.com/share/abc123", { status: 200 });
      }
      if (u.includes("gemini.google.com")) {
        return new Response('<meta property="og:image" content="https://lh3.googleusercontent.com/gambar-xyz" />', { status: 200 });
      }
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const env = { SYNC_TOKEN: "rahasia", GOOGLE_DRIVE_API_KEY: "api-key", MATERI_KV: kv, __mockCache: createMemoryCache() };
    const res = await worker.fetch(new Request("https://boy.manurhidma.my.id/sync?token=rahasia", { method: "POST" }), env);
    expect(res.status).toBe(200);
    const site = await kv.get("site:boy", "json");
    expect(site.materiBySlug["seni-opera"].html).toContain('src="https://lh3.googleusercontent.com/gambar-xyz"');

    // gagal fetch: src asli dipertahankan, sync tetap 200 (modifiedTime f-md1 diubah agar file diunduh ulang)
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      const u = String(url);
      if (u.includes("files?q=")) {
        return new Response(JSON.stringify({
          files: ROOT_FILES.map((f) => (f.id === "f-md1" ? { ...f, modifiedTime: "2026-11-28T09:00:00Z" } : f)),
        }), { status: 200 });
      }
      if (u.includes("/f-set?")) return new Response(JSON.stringify(SETTINGS), { status: 200 });
      if (u.includes("/f-md1?")) return new Response("!https://gemini.google.com/share/matixxx", { status: 200 });
      return new Response("boom", { status: 500 });
    }));
    const env2 = { SYNC_TOKEN: "rahasia", GOOGLE_DRIVE_API_KEY: "api-key", MATERI_KV: kv, __mockCache: createMemoryCache() };
    const res2 = await worker.fetch(new Request("https://boy.manurhidma.my.id/sync?token=rahasia", { method: "POST" }), env2);
    expect(res2.status).toBe(200);
    const site2 = await kv.get("site:boy", "json");
    expect(site2.materiBySlug["seni-opera"].html).toContain("gemini.google.com/share/matixxx");
  });

  it("sync: manifest lama tanpa rendererVersion memicu unduh & render ulang penuh", async () => {
    const kv = createMemoryKV({
      "config:boy": JSON.stringify({ driveFolderId: "folder-123" }),
      "synced:boy": JSON.stringify({
        settings: { id: "f-set", modifiedTime: "2026-11-28T00:00:00Z", parsed: SETTINGS },
        files: { "1_seni-opera.md": { id: "f-md1", modifiedTime: "2026-11-28T00:00:00Z" } },
        gambar: {},
      }),
      "site:boy": JSON.stringify({
        syncedAt: "lama",
        settings: {},
        pelajaran: [],
        materiBySlug: { "seni-opera": { slug: "seni-opera", judul: "Opera", html: "<p>HTML LAMA</p>" } },
      }),
    });
    let unduhMd = 0;
    const { env } = createDriveEnv(kv, createMemoryCache(), {
      list: () => ROOT_FILES,
      file: (id) => {
        if (id === "f-md1") unduhMd += 1;
        return id === "f-set" ? JSON.stringify(SETTINGS) : "# Opera\n\nIsi baru hasil render ulang";
      },
    });
    const hasil = await sync(env);
    expect(hasil.changed).toBe(true);
    expect(unduhMd).toBe(1);
    const site = await kv.get("site:boy", "json");
    expect(site.materiBySlug["seni-opera"].html).toContain("Isi baru hasil render ulang");
  });
});

describe("port tampilan boy: render neubrutalism, youtube, proxy gambar", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const SITE = {
    syncedAt: "2026-11-28T00:00:00Z",
    settings: {
      namaGuru: "Boy",
      judulSitus: "Materi Pak Boy",
      deskripsi: "Portal pelajaran. Kunjungi https://contoh.id ya",
      pemberitahuan: "Ujian mulai minggu depan",
      fotoProfil: "profile.jpg",
    },
    pelajaran: [
      { judul: "Seni XII", slug: "seni-xii", kelas: "XII", materi: [{ slug: "seni-opera", judul: "Opera", tanggal: "2026-11-01" }] },
    ],
    materiBySlug: {
      "seni-opera": {
        slug: "seni-opera",
        judul: "Opera",
        tanggal: "2026-11-01",
        pelajaranJudul: "Seni XII",
        pelajaranSlug: "seni-xii",
        html: '<h2 id="13-opera"><strong>13. Opera</strong></h2><div data-youtube="abc123XYZ_-"></div><p>:::youtube staleYouTube1</p><p>!https://cdn.contoh.com/lama.jpg ket lama</p>',
      },
    },
  };

  it("markdownToHtml: :::youtube & URL YouTube berdiri sendiri jadi placeholder div", () => {
    const html = markdownToHtml("## Video\n\n:::youtube dQw4w9WgXcQ\n\nhttps://youtu.be/abc123XYZ_-");
    expect(html).toContain('<div data-youtube="dQw4w9WgXcQ"></div>');
    expect(html).toContain('<div data-youtube="abc123XYZ_-"></div>');
    expect(html).not.toContain(":::youtube");
    expect(html).not.toContain("<p>https://youtu.be");
  });

  it("markdownToHtml: URL telanjang di paragraf jadi autolink (paritas marked GFM)", () => {
    const html = markdownToHtml("https://contoh.id/halaman");
    expect(html).toBe('<p><a href="https://contoh.id/halaman" target="_blank" rel="noopener noreferrer">https://contoh.id/halaman</a></p>');
  });

  it("markdownToHtml: H1 pertama dibuang (judul halaman, bukan toggle dobel)", () => {
    const html = markdownToHtml("# Sejarah Teknologi\n\n## **13. Opera**\nIsi");
    expect(html).not.toContain("sejarah-teknologi");
    expect(html).toContain('<h2 id="13-opera">');
  });

  it("markdownToHtml: tab-indent Obsidian jadi span materi-tab-indent", () => {
    const html = markdownToHtml("- poin satu\n\tisi menjorok\n- poin dua");
    expect(html).toContain('<span class="materi-tab-indent lvl-1">isi menjorok</span>');
  });

  it("markdownToHtml: blockquote bertetangga jadi satu blockquote; baris > kosong memecah paragraf", () => {
    const satu = markdownToHtml("> baris satu\n> baris dua");
    expect(satu.match(/<blockquote>/g).length).toBe(1);
    expect(satu).toContain("<p>baris satu\nbaris dua</p>");
    const dua = markdownToHtml("> paragraf satu\n>\n> paragraf dua");
    expect(dua).toContain("<p>paragraf satu</p>");
    expect(dua).toContain("<p>paragraf dua</p>");
  });

  it("markdownToHtml: strikethrough dan autolink URL telanjang (GFM)", () => {
    const html = markdownToHtml("Hapus ~~ini~~ ya. Buka https://contoh.id/xa sekarang.");
    expect(html).toContain("<del>ini</del>");
    expect(html).toContain('<a href="https://contoh.id/xa" target="_blank" rel="noopener noreferrer">https://contoh.id/xa</a>');
    // URL di dalam sintaks link tidak dobel
    const linked = markdownToHtml("[teks](https://contoh.id/x)");
    expect((linked.match(/<a /g) || []).length).toBe(1);
  });

  it("markdownToHtml: HTML mentah lolos seperti marked (inline dibungkus p, blok langsung)", () => {
    const inline = markdownToHtml("teks <b>tebal</b> lain");
    expect(inline).toBe("<p>teks <b>tebal</b> lain</p>");
    const span = markdownToHtml('<span class="materi-tab-indent lvl-1">isi</span>');
    expect(span).toBe('<p><span class="materi-tab-indent lvl-1">isi</span></p>');
    const blok = markdownToHtml('<div class="catatan">halo</div>');
    expect(blok).toBe('<div class="catatan">halo</div>');
  });

  it("markdownToHtml: list bersarang 2 spasi jadi ul di dalam li induk", () => {
    const html = markdownToHtml("- induk\n  - anak\n- induk dua");
    expect(html.replace(/\n/g, "")).toBe(
      "<ul><li>induk<ul><li>anak</li></ul></li><li>induk dua</li></ul>"
    );
  });

  it("markdownToHtml: campuran ol dalam ul dan penutupan level benar", () => {
    const html = markdownToHtml("- a\n  1. satu\n  2. dua\n- b");
    expect(html.replace(/\n/g, "")).toContain("<li>a<ol><li>satu</li><li>dua</li></ol></li>");
    expect((html.match(/<ul>/g) || []).length).toBe(1);
  });

  it("parseFrontmatter: BOM dan spasi awal tidak merusak ekstraksi (paritas gray-matter)", () => {
    const md = '---\njudul: "A"\ntanggal: "2026-01-01"\n---\n\nIsi';
    const bom = String.fromCharCode(0xfeff);
    expect(parseFrontmatter(md).data.judul).toBe("A");
    expect(parseFrontmatter(bom + md).data.judul).toBe("A");
    expect(parseFrontmatter(" \n" + md).data.judul).toBe("A");
    expect(parseFrontmatter(bom + " \r\n" + md).content).toBe("\nIsi");
  });

  it("markdownToHtml: tab-indent Obsidian = lanjutan malas di dalam <li> terbuka (paritas marked)", () => {
    const html = markdownToHtml("- a\n\tisi tab\n  - anak\n- b").replace(/\n/g, "");
    expect(html).toBe(
      '<ul><li>a<span class="materi-tab-indent lvl-1">isi tab</span><ul><li>anak</li></ul></li><li>b</li></ul>'
    );
    const datar = markdownToHtml("- poin satu\n\tisi menjorok\n- poin dua").replace(/\n/g, "");
    expect(datar).toBe(
      '<ul><li>poin satu<span class="materi-tab-indent lvl-1">isi menjorok</span></li><li>poin dua</li></ul>'
    );
  });

  it("markdownToHtml: !nama.ext lokal jadi /gambar/..., fallback ekstensi, tidak ketemu = teks", () => {
    const gambar = ["abacus.jpg", "chords.webp", "doremi.PNG"];
    const html = markdownToHtml("!abacus.jpg\n\n!chords.webp\n\n!doremi.png\n\n!tidak-ada.png\n\n- !abacus.jpg", { gambar });
    expect(html).toContain('<img src="/gambar/abacus.jpg" alt="abacus"');
    expect(html).toContain('<img src="/gambar/chords.webp" alt="chords"');
    expect(html).toContain('<img src="/gambar/doremi.PNG" alt="doremi"');
    expect(html).toContain("<p>!tidak-ada.png</p>");
    expect(html).toContain("<li><img src=\"/gambar/abacus.jpg\"");
    const urlLuar = markdownToHtml("!https://cdn.contoh.com/a.png", { gambar });
    expect(urlLuar).toContain('src="https://cdn.contoh.com/a.png"');
  });

  it("meta per halaman: desc pelajaran & materi dari data masing-masing; home deskripsi polos", () => {
    const hp = renderHomePage(SITE);
    expect(hp).toMatch(/<meta name="description" content="Portal pelajaran\. Kunjungi https:\/\/contoh\.id ya" \/>/);
    const pl = renderPelajaranPage(SITE, SITE.pelajaran[0]);
    expect(pl).toContain('content="Daftar materi untuk Seni XII"');
    expect(pl).toContain("<title>Seni XII — Materi Pelajaran</title>");
    const mat = renderMateriPage(SITE, { ...SITE.materiBySlug["seni-opera"], ringkasan: "Ringkasan opera." });
    expect(mat).toContain('content="Ringkasan opera."');
  });

  it("sync: ringkasan tanpa frontmatter diisi paragraf pertama (potong 160)", async () => {
    const kv = createMemoryKV({ "config:boy": JSON.stringify({ driveFolderId: "folder-123" }) });
    const { env } = createDriveEnv(kv, createMemoryCache(), {
      list: () => ROOT_FILES,
      file: (id) => (id === "f-set" ? JSON.stringify(SETTINGS) : "# Opera\n\nParagraf pembuka materi ini menjelaskan sesuatu yang cukup panjang untuk diuji."),
    });
    await sync(env);
    const site = await kv.get("site:boy", "json");
    expect(site.materiBySlug["seni-opera"].ringkasan).toBe("Paragraf pembuka materi ini menjelaskan sesuatu yang cukup panjang untuk diuji.");
    expect(ringkasanDariDokumen("a".repeat(200))).toBe("a".repeat(157) + "...");
  });

  it("render mikro-parity: counter kotak mono, stagger kartu, tanpa card-foot kosong, justify, empty home", () => {
    const hp = renderHomePage({ ...SITE, pelajaran: SITE.pelajaran });
    expect(hp).toMatch(/class="count-box"[^>]*>1 Pelajaran</);
    expect(hp).toMatch(/class="neu-card pel-card[^"]*anim-fadein/);
    expect(hp).toContain("home-pad");
    expect(hp).toMatch(/<style>[\s\S]*text-align: justify[\s\S]*<\/style>/);
    const kosong = renderHomePage({ ...SITE, pelajaran: [] });
    expect(kosong).toContain("Belum ada pelajaran");
    expect(kosong).toContain("folder Drive");
    // dua materi: kartu kedua ber-delay 0.04s seperti Stagger (motion.tsx:27)
    const pelDua = {
      ...SITE.pelajaran[0],
      materi: [
        ...SITE.pelajaran[0].materi,
        { slug: "seni-vokal", judul: "Vokal", tanggal: "2026-11-02" },
      ],
    };
    const pl = renderPelajaranPage(SITE, pelDua);
    expect(pl).toMatch(/class="neu-card mat-card[^"]*anim-fadein[^"]*"/);
    expect(pl).not.toMatch(/<div class="card-foot"><\/div>/);
    expect(pl).toContain("animation-delay:0.04s");
    const mat = renderMateriPage(SITE, SITE.materiBySlug["seni-opera"]);
    expect(mat).toMatch(/<article class="prose anim-fadein">/);
    expect(SITE_CSS).toContain(".materi-tab-indent {");
    expect(SITE_CSS).toContain(".badge-kelas-x");
  });

  it("markdownToHtml: & dalam caption figure di dalam li tidak di-escape ganda", () => {
    const html = markdownToHtml("- !https://x/a.png Ket & Soal").replace(/\n/g, "");
    const satuEscape = "<figcaption>Ket &" + "amp; Soal</figcaption>";
    expect(html).toContain(satuEscape);
    expect(html).not.toContain("&" + "amp;amp;");
  });

  it("markdownToHtml: autolink backpedal tanda baca akhir & kurung tak seimbang", () => {
    expect(markdownToHtml("Buka https://contoh.id/xa.")).toContain(
      '<a href="https://contoh.id/xa" target="_blank" rel="noopener noreferrer">https://contoh.id/xa</a>.'
    );
    expect(markdownToHtml("Lihat https://id.wikipedia.org/wiki/Batu_(mineral) ya.")).toContain(
      'href="https://id.wikipedia.org/wiki/Batu_(mineral)"'
    );
    expect(markdownToHtml("Kirim ke https://contoh.id/x).")).toContain(
      '<a href="https://contoh.id/x" target="_blank" rel="noopener noreferrer">https://contoh.id/x</a>).'
    );
  });

  it("markdownToHtml: <ol start> dari nomor item pertama, juga di sublist (paritas marked)", () => {
    expect(markdownToHtml("teks\n\n4. empat\n5. lima")).toContain('<ol start="4">');
    expect(markdownToHtml("1. satu\n2. dua")).toContain("<ol>");
    expect(markdownToHtml("- a\n  3. x\n- b")).toContain('<ol start="3">');
  });

  it("markdownToHtml: semua link [teks](url) target _blank (paritas content.ts:9-11)", () => {
    expect(markdownToHtml("Lihat [beranda](/pelajaran/x/) ya")).toContain(
      '<a href="/pelajaran/x/" target="_blank" rel="noopener noreferrer">beranda</a>'
    );
  });

  it("SITE_CSS: varian dark tiap tema menyertakan --primary-foreground (paritas globals.css)", () => {
    expect(SITE_CSS).toContain('.dark[data-tema="hijau"] { --primary: #10b981; --primary-foreground: #121212; --ring: #10b981; }');
    expect(SITE_CSS).toContain('.dark[data-tema="kuning"] { --primary: #fbbf24; --primary-foreground: #121212; --ring: #fbbf24; }');
    expect(SITE_CSS).toContain('.dark[data-tema="biru"] { --primary: #3b82f6; --primary-foreground: #ffffff; --ring: #3b82f6; }');
  });

  it("renderHomePage memakai desain neubrutalism: tema biru, toggle gelap, kartu kelas, foto profil", () => {
    const html = renderHomePage(SITE);
    expect(html).toContain('data-tema="biru"');
    expect(html).toContain('id="theme-toggle"');
    expect(html).toContain("neu-card pel-card");
    expect(html).toContain("card-kelas-xii");
    expect(html).toContain('src="/gambar/profile.jpg"');
    expect(html).toContain("Kelas XII");
    // teks bertaut pada deskripsi
    expect(html).toContain('href="https://contoh.id/"');
  });

  it("renderMateriPage menyertakan konten, tombol kembali, dan placeholder youtube", () => {
    const html = renderMateriPage(SITE, SITE.materiBySlug["seni-opera"]);
    expect(html).toContain('<article class="prose anim-fadein">');
    expect(html).toContain('id="13-opera"');
    expect(html).toContain('<div data-youtube="abc123XYZ_-"></div>');
    expect(html).toContain('<div data-youtube="staleYouTube1"></div>');
    expect(html).toContain('<figure class="materi-gambar"><img src="https://cdn.contoh.com/lama.jpg"');
    expect(html).toContain('href="/pelajaran/seni-xii/"');
    expect(html).toContain("Kembali ke Seni XII");
  });

  it("GET /gambar/<nama> mem-proxy file Drive dari manifest synced, lalu HIT cache", async () => {
    const kv = createMemoryKV({
      "site:boy": JSON.stringify(SITE),
      "synced:boy": JSON.stringify({
        files: {},
        gambar: { "tes.png": { id: "img-9", modifiedTime: "2026-11-01T00:00:00Z" } },
      }),
    });
    const cache = createMemoryCache();
    const fetchMock = vi.fn(async (url) => {
      const u = String(url && url.url ? url.url : url);
      if (u.includes("/files/img-9?")) {
        return new Response("PNGDATA", { status: 200, headers: { "Content-Type": "image/png" } });
      }
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const env = { MATERI_KV: kv, GOOGLE_DRIVE_API_KEY: "api-key", __mockCache: cache };

    const res = await worker.fetch(new Request("https://boy.manurhidma.my.id/gambar/tes.png"), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/png");
    expect(res.headers.get("X-Served-By")).toBe("subdomain-materi-router-gambar");
    expect(await res.text()).toBe("PNGDATA");
    expect(String(fetchMock.mock.calls[0][0])).toContain("alt=media");

    const res2 = await worker.fetch(new Request("https://boy.manurhidma.my.id/gambar/tes.png"), env);
    expect(res2.headers.get("X-Cache")).toBe("HIT");

    const res404 = await worker.fetch(new Request("https://boy.manurhidma.my.id/gambar/tidak-ada.png"), env);
    expect(res404.status).toBe(404);
  });

  it("GET /gambar tanpa manifest/API key balas 404, bukan fallback Pages", async () => {
    const kv = createMemoryKV({ "site:boy": JSON.stringify(SITE) });
    const res = await worker.fetch(new Request("https://boy.manurhidma.my.id/gambar/tes.png"), {
      MATERI_KV: kv,
    });
    expect(res.status).toBe(404);
  });

  it("markdownToHtml: !URL jadi gambar (dengan/tanpa caption), termasuk lanjutan list", () => {
    const html = markdownToHtml(
      "!https://cdn.contoh.com/a.jpg?v=1 ini ketnya\n\n!https://cdn.contoh.com/b.png\n\n- poin satu\n- !https://cdn.contoh.com/c.png ket list"
    );
    expect(html).toContain(
      '<figure class="materi-gambar"><img src="https://cdn.contoh.com/a.jpg?v=1" alt="ini ketnya" loading="lazy" /><figcaption>ini ketnya</figcaption></figure>'
    );
    expect(html).toContain('<img src="https://cdn.contoh.com/b.png" alt="Gambar"');
    expect(html).toContain('<li><figure class="materi-gambar">');
    expect(html).toContain("<figcaption>ket list</figcaption>");
    // !YouTube URL tidak diubah jadi gambar
    const yt = markdownToHtml("!https://youtu.be/abc123XYZ_-");
    expect(yt).not.toContain("<img");
  });

  it("postProcessMateriHtml: memperbaiki HTML lama di KV (:::youtube & !URL mentah)", () => {
    const stale =
      "<p>Tonton dulu ya.</p>\n<p>:::youtube fWWOq52bDng</p>\n<p>!https://cdn.shopify.com/f/a.jpg?v=1736838102 begitupula gambar dari eksternal</p>\n<p>https://youtu.be/abc123XYZ_-</p>";
    const fixed = postProcessMateriHtml(stale);
    expect(fixed).toContain('<div data-youtube="fWWOq52bDng"></div>');
    expect(fixed).not.toContain(":::youtube");
    expect(fixed).toContain(
      '<figure class="materi-gambar"><img src="https://cdn.shopify.com/f/a.jpg?v=1736838102"'
    );
    expect(fixed).toContain("<figcaption>begitupula gambar dari eksternal</figcaption>");
    expect(fixed).toContain('<div data-youtube="abc123XYZ_-"></div>');
    expect(fixed).not.toContain("<p>!");
  });

  it("postProcessMateriHtml idempoten pada HTML yang sudah benar", () => {
    const good =
      '<div data-youtube="fWWOq52bDng"></div><p>teks biasa</p><figure class="materi-gambar"><img src="https://x/y.png" alt="k" loading="lazy" /><figcaption>k</figcaption></figure>';
    expect(postProcessMateriHtml(good)).toBe(good);
  });

  it("temaWarna guru ikut ke KV saat sync dan jadi data-tema; tak valid fallback biru", async () => {
    const kv = createMemoryKV({ "config:boy": JSON.stringify({ driveFolderId: "folder-123" }) });
    const { env } = createDriveEnv(kv, createMemoryCache(), {
      list: () => ROOT_FILES,
      file: (id) => (id === "f-set" ? JSON.stringify({ ...SETTINGS, temaWarna: "hijau" }) : "# Opera"),
    });
    await sync(env);
    const site = await kv.get("site:boy", "json");
    expect(site.settings.temaWarna).toBe("hijau");

    const html = renderHomePage({ ...SITE, settings: { ...SITE.settings, temaWarna: "hijau" } });
    expect(html).toContain('data-tema="hijau"');
    const aneh = renderHomePage({ ...SITE, settings: { ...SITE.settings, temaWarna: "pink" } });
    expect(aneh).toContain('data-tema="biru"');
    const kosong = renderHomePage({ ...SITE, settings: { ...SITE.settings, temaWarna: "" } });
    expect(kosong).toContain('data-tema="biru"');
  });
});
