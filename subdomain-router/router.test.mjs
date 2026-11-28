import { describe, it, expect, vi, beforeEach } from "vitest";
import worker from "./index.js";
import { markdownToHtml, slugify } from "./markdown.js";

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

describe("subdomain-router markdown & sync", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("markdownToHtml generates H1 details id and H2/H3 heading ids", () => {
    const html = markdownToHtml("# 1. Ritme\nIsi ritme\n\n## **13. Opera**\nIsi opera");
    expect(html).toContain('<details class="materi-toggle" id="1-ritme">');
    expect(html).toContain('<h2 id="13-opera"><strong>13. Opera</strong></h2>');
    expect(slugify("13. Opera")).toBe("13-opera");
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

  it("POST /sync fetches Drive files, saves to KV, purges Edge Cache, and serves cached HTML", async () => {
    const kv = createMemoryKV({
      "config:boy": JSON.stringify({ driveFolderId: "folder-123" }),
    });
    const cache = createMemoryCache();

    // Seed stale cache entry
    await cache.put("https://boy.manurhidma.my.id/materi/seni-opera/", new Response("stale"));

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
    expect(cache._map.has("https://boy.manurhidma.my.id/materi/seni-opera/")).toBe(false);

    // First visit: MISS from Edge Cache, rendered from KV and cached
    const page1 = await worker.fetch(new Request("https://boy.manurhidma.my.id/materi/seni-opera/"), env);
    expect(page1.status).toBe(200);
    expect(page1.headers.get("X-Cache")).toBe("MISS");
    const html = await page1.text();
    expect(html).toContain('id="13-opera"');

    // Second visit: HIT from Edge Cache
    const page2 = await worker.fetch(new Request("https://boy.manurhidma.my.id/materi/seni-opera/"), env);
    expect(page2.status).toBe(200);
    expect(page2.headers.get("X-Cache")).toBe("HIT");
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
});

describe("subdomain-router incremental sync", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // handler: { list(url) -> files[], file(id) -> body string (undefined = 404) }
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
    await cache.put("https://boy.manurhidma.my.id/materi/seni-opera/", new Response("stale"));

    const second = await sync(env);
    expect(second.changed).toBe(true);
    expect(second.changedCount).toBe(1);
    expect(downloads.ids.slice(downloadsAfterFirst)).toEqual(["f-md1"]);
    const site = await kv.get("site:boy", "json");
    expect(site.materiBySlug["seni-opera"].html).toContain("Isi baru hasil edit guru.");
    expect(cache._map.has("https://boy.manurhidma.my.id/materi/seni-opera/")).toBe(false);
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
      file: (id) => (id === "f-set" ? JSON.stringify({ namaGuru: "Boy", pelajaran: [] }) : "# Opera di subfolder materi"),
    });

    const result = await sync(env);
    expect(result.fileCount).toBe(1);
    const site = await kv.get("site:boy", "json");
    expect(site.materiBySlug["seni-opera"].html).toContain("subfolder materi");
  });
});
