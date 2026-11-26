import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer, getDashboardHtml } from "./server.mjs";

let guruDir;
let server;
let base;
let dns;
let deploy;

beforeEach(async () => {
  guruDir = fs.mkdtempSync(path.join(os.tmpdir(), "guru-"));
  dns = {
    ensureSubdomain: vi.fn(async (id) => ({
      ok: true,
      url: `https://${id}.manurhidma.my.id`,
      created: true,
    })),
    removeSubdomain: vi.fn(async () => ({ ok: true, removed: 1 })),
  };
  deploy = vi.fn(async () => ({ ok: true }));
  server = createServer({
    guruDir,
    deploy,
    dns,
    dnsConfig: {
      token: "t",
      zoneName: "manurhidma.my.id",
      zoneId: "z1",
      target: "simple-materi.pages.dev",
      enabled: true,
    },
  });
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(guruDir, { recursive: true, force: true });
});

describe("POST /api/guru", () => {
  it("membuat folder + DNS lalu deploy di latar belakang", async () => {
    let release;
    deploy.mockImplementation(
      () => new Promise((resolve) => {
        release = resolve;
      }),
    );

    const res = await fetch(`${base}/api/guru`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subdomain: "agus", namaGuru: "Agus Aminudin" }),
    });
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(fs.existsSync(path.join(guruDir, "agus", "settings.json"))).toBe(true);
    expect(dns.ensureSubdomain).toHaveBeenCalledWith("agus");
    expect(deploy).toHaveBeenCalledTimes(1);
    expect(body.dns.ok).toBe(true);
    expect(body.deploy.pending).toBe(true);

    const running = await (await fetch(`${base}/api/deploy/status`)).json();
    expect(running.status).toBe("running");

    release({ ok: true });
    await vi.waitFor(async () => {
      const status = await (await fetch(`${base}/api/deploy/status`)).json();
      expect(status.status).toBe("done");
    });
  });

  it("deploy gagal tidak membatalkan guru", async () => {
    deploy.mockResolvedValue({ ok: false, error: "build error" });

    const res = await fetch(`${base}/api/guru`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subdomain: "agus", namaGuru: "Agus" }),
    });
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.deploy.pending).toBe(true);
    await vi.waitFor(async () => {
      const status = await (await fetch(`${base}/api/deploy/status`)).json();
      expect(status.status).toBe("failed");
      expect(status.result.ok).toBe(false);
    });
    expect(fs.existsSync(path.join(guruDir, "agus"))).toBe(true);
  });

  it("DNS gagal tetap membuat folder", async () => {
    dns.ensureSubdomain.mockResolvedValue({
      ok: false,
      url: "https://agus.manurhidma.my.id",
      created: false,
      error: "bad token",
    });

    const res = await fetch(`${base}/api/guru`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subdomain: "agus" }),
    });
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.dns.ok).toBe(false);
    expect(body.dns.error).toBe("bad token");
    expect(fs.existsSync(path.join(guruDir, "agus"))).toBe(true);
  });

  it("id duplikat ditolak tanpa DNS/deploy", async () => {
    fs.mkdirSync(path.join(guruDir, "agus"), { recursive: true });

    const res = await fetch(`${base}/api/guru`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subdomain: "agus" }),
    });

    expect(res.status).toBe(400);
    expect(dns.ensureSubdomain).not.toHaveBeenCalled();
    expect(deploy).not.toHaveBeenCalled();
  });

  it("menolak karakter aneh tanpa membuat folder", async () => {
    const res = await fetch(`${base}/api/guru`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subdomain: "budi.santoso" }),
    });

    expect(res.status).toBe(400);
    expect(fs.existsSync(path.join(guruDir, "budisantoso"))).toBe(false);
    expect(dns.ensureSubdomain).not.toHaveBeenCalled();
  });

  it("menolak nama yang dipakai router", async () => {
    const res = await fetch(`${base}/api/guru`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subdomain: "api" }),
    });

    expect(res.status).toBe(400);
    expect(dns.ensureSubdomain).not.toHaveBeenCalled();
  });

  it("menolak POST dari origin asing", async () => {
    const res = await fetch(`${base}/api/guru`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
      body: JSON.stringify({ subdomain: "jahat" }),
    });

    expect(res.status).toBe(403);
    expect(fs.existsSync(path.join(guruDir, "jahat"))).toBe(false);
    expect(dns.ensureSubdomain).not.toHaveBeenCalled();
  });
});

describe("GET /api/guru", () => {
  it("menyertakan subdomainUrl", async () => {
    fs.mkdirSync(path.join(guruDir, "agus"), { recursive: true });

    const body = await (await fetch(`${base}/api/guru`)).json();

    expect(body.gurus[0].subdomainUrl).toBe("https://agus.manurhidma.my.id");
  });
});

describe("DELETE /api/guru/:id", () => {
  it("menghapus folder, record DNS, lalu deploy", async () => {
    fs.mkdirSync(path.join(guruDir, "agus"), { recursive: true });

    const res = await fetch(`${base}/api/guru/agus`, { method: "DELETE" });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(fs.existsSync(path.join(guruDir, "agus"))).toBe(false);
    expect(dns.removeSubdomain).toHaveBeenCalledWith("agus");
    expect(deploy).toHaveBeenCalledTimes(1);
    expect(body.deploy.ok).toBe(true);
  });

  it("DNS gagal dihapus tetap melaporkan error", async () => {
    dns.removeSubdomain.mockResolvedValue({
      ok: false,
      url: "https://agus.manurhidma.my.id",
      removed: 0,
      error: "bad token",
    });
    fs.mkdirSync(path.join(guruDir, "agus"), { recursive: true });

    const res = await fetch(`${base}/api/guru/agus`, { method: "DELETE" });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.dns.ok).toBe(false);
    expect(body.dns.error).toBe("bad token");
  });

  it("guru tidak ada tidak memanggil DNS/deploy", async () => {
    const res = await fetch(`${base}/api/guru/tidakada`, { method: "DELETE" });

    expect(res.status).toBe(404);
    expect(dns.removeSubdomain).not.toHaveBeenCalled();
    expect(deploy).not.toHaveBeenCalled();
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

describe("keamanan origin", () => {
  it("menolak preflight dari origin asing", async () => {
    const res = await fetch(`${base}/api/guru`, {
      method: "OPTIONS",
      headers: { Origin: "https://evil.example" },
    });

    expect(res.status).toBe(403);
  });

  it("mengizinkan origin lokal yang sama", async () => {
    const res = await fetch(`${base}/api/guru`, {
      method: "GET",
      headers: { Origin: base },
    });

    expect(res.status).toBe(200);
  });
});

describe("dashboard", () => {
  it("punya tombol sinkron subdomain", () => {
    const html = getDashboardHtml();

    expect(html).toContain("Sinkron Subdomain");
    expect(html).toContain("/api/subdomain/sync");
    expect(html).toContain("manurhidma.my.id");
  });
});

describe("PUT /api/guru/:id/settings", () => {
  it("menimpa settings.json sehingga pelajaran yang dihapus hilang dari file", async () => {
    const dir = path.join(guruDir, "boy");
    fs.mkdirSync(path.join(dir, "md"), { recursive: true });
    fs.writeFileSync(
      path.join(dir, "settings.json"),
      JSON.stringify(
        {
          namaGuru: "Boy",
          pelajaran: [
            { judul: "Pelajaran A", kelas: "X", visible: "active", materi: [] },
            { judul: "Pelajaran B", kelas: "XI", visible: "active", materi: [] },
          ],
        },
        null,
        2,
      ),
    );

    const res = await fetch(`${base}/api/guru/boy/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        namaGuru: "Boy",
        pelajaran: [{ judul: "Pelajaran A", kelas: "X", visible: "active", materi: [] }],
      }),
    });

    expect(res.status).toBe(200);
    const diDisk = JSON.parse(fs.readFileSync(path.join(dir, "settings.json"), "utf8"));
    expect(diDisk.pelajaran.map((p) => p.judul)).toEqual(["Pelajaran A"]);
    expect(JSON.stringify(diDisk)).not.toContain("Pelajaran B");
  });
});
