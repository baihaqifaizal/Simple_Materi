import { describe, expect, it, vi } from "vitest";
import { ensureSubdomain, readCloudflareConfig, removeSubdomain, subdomainUrl } from "./cloudflare-dns.mjs";

const cfg = {
  token: "t",
  zoneName: "manurhidma.my.id",
  zoneId: "z1",
  target: "simple-materi.pages.dev",
  enabled: true,
};

function jsonResponse(result) {
  return { ok: true, status: 200, json: async () => ({ success: true, result }) };
}

describe("ensureSubdomain", () => {
  it("membuat CNAME saat record belum ada", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ id: "r1" }));

    const res = await ensureSubdomain("agus", cfg, fetchImpl);

    expect(res).toEqual({ ok: true, url: "https://agus.manurhidma.my.id", created: true });
    const [, post] = fetchImpl.mock.calls;
    expect(JSON.parse(post[1].body)).toMatchObject({
      type: "CNAME",
      name: "agus.manurhidma.my.id",
      content: "simple-materi.pages.dev",
      proxied: true,
    });
  });

  it("tidak membuat record dobel bila sudah ada A record", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([{ id: "r1", type: "A" }]));

    const res = await ensureSubdomain("boy", cfg, fetchImpl);

    expect(res.created).toBe(false);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][0]).not.toContain("type=CNAME");
  });

  it("memakai AbortSignal pada setiap panggilan", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ id: "r1" }));

    await ensureSubdomain("agus", cfg, fetchImpl);

    expect(fetchImpl.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    expect(fetchImpl.mock.calls[1][1].signal).toBeInstanceOf(AbortSignal);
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
      ok: false,
      status: 403,
      json: async () => ({ success: false, errors: [{ message: "Authentication error" }] }),
    });

    const res = await ensureSubdomain("agus", cfg, fetchImpl);

    expect(res.ok).toBe(false);
    expect(res.error).toContain("Authentication error");
  });
});

describe("removeSubdomain", () => {
  it("menghapus semua record yang cocok", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([{ id: "r1" }, { id: "r2" }]))
      .mockResolvedValueOnce(jsonResponse({}))
      .mockResolvedValueOnce(jsonResponse({}));

    const res = await removeSubdomain("agus", cfg, fetchImpl);

    expect(res).toEqual({ ok: true, url: "https://agus.manurhidma.my.id", removed: 2 });
    expect(fetchImpl.mock.calls[0][0]).toContain("type=CNAME");
  });

  it("melaporkan jumlah terhapus bila DELETE sebagian gagal", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([{ id: "r1" }, { id: "r2" }]))
      .mockResolvedValueOnce(jsonResponse({}))
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ success: false, errors: [{ message: "boom" }] }),
      });

    const res = await removeSubdomain("agus", cfg, fetchImpl);

    expect(res.ok).toBe(false);
    expect(res.removed).toBe(1);
    expect(res.error).toContain("boom");
  });

  it("record tidak ada berarti sukses tanpa hapus", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse([]));

    const res = await removeSubdomain("agus", cfg, fetchImpl);

    expect(res.removed).toBe(0);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe("konfigurasi", () => {
  it("mencari zone dari nama bila zoneId kosong", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([{ id: "z9" }]))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ id: "r1" }));

    const res = await ensureSubdomain("agus", { ...cfg, zoneId: "" }, fetchImpl);

    expect(res.created).toBe(true);
    expect(fetchImpl.mock.calls[0][0]).toContain("/zones?name=manurhidma.my.id");
    expect(fetchImpl.mock.calls[1][0]).toContain("/zones/z9/dns_records");
  });

  it("memakai default domain dan pages host", () => {
    expect(readCloudflareConfig({})).toEqual({
      token: "",
      zoneName: "manurhidma.my.id",
      zoneId: "",
      target: "simple-materi.pages.dev",
      enabled: false,
    });
    expect(subdomainUrl("agus", cfg)).toBe("https://agus.manurhidma.my.id");
  });
});
