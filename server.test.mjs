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
  it("membuat folder, DNS, lalu deploy", async () => {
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
    expect(body.deploy.ok).toBe(true);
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
    expect(body.deploy.ok).toBe(false);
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
});

describe("GET /api/guru", () => {
  it("menyertakan subdomainUrl", async () => {
    fs.mkdirSync(path.join(guruDir, "agus"), { recursive: true });

    const body = await (await fetch(`${base}/api/guru`)).json();

    expect(body.gurus[0].subdomainUrl).toBe("https://agus.manurhidma.my.id");
  });
});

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

describe("dashboard", () => {
  it("punya tombol sinkron subdomain", () => {
    const html = getDashboardHtml();

    expect(html).toContain("Sinkron Subdomain");
    expect(html).toContain("/api/subdomain/sync");
    expect(html).toContain("manurhidma.my.id");
  });
});
