import { describe, expect, it, vi } from "vitest";
import {
  extractGeminiImageFromHtml,
  isGeminiShareUrl,
  resolveGeminiImagesInHtml,
  resolveGeminiShareUrl,
} from "./gemini-image";

const SAMPLE_HTML = `<!DOCTYPE html><html><head>
<meta property="og:logo" content="https://www.gstatic.com/lamda/images/gemini_sparkle_aurora.svg"/>
<meta property="og:image" itemprop="image" content="https://lh3.googleusercontent.com/gg/EXAMPLE_HASH=s1024-rj"/>
<meta name="twitter:image" content="https://lh3.googleusercontent.com/gg/EXAMPLE_HASH=s1024-rj"/>
</head><body></body></html>`;

describe("isGeminiShareUrl", () => {
  it("mengenali share.gemini.google, gemini.google.com/share, dan g.co/gemini/share", () => {
    expect(isGeminiShareUrl("https://share.gemini.google/udfaOJnVr28T")).toBe(true);
    expect(isGeminiShareUrl("https://gemini.google.com/share/ea013e58f811c98335810be80586a1db")).toBe(true);
    expect(isGeminiShareUrl("https://g.co/gemini/share/abc123")).toBe(true);
  });

  it("menolak URL biasa atau root domain tanpa ID share", () => {
    expect(isGeminiShareUrl("https://share.gemini.google/")).toBe(false);
    expect(isGeminiShareUrl("https://gemini.google.com/app")).toBe(false);
    expect(isGeminiShareUrl("https://example.com/gambar.png")).toBe(false);
    expect(isGeminiShareUrl("bukan-url")).toBe(false);
  });
});

describe("extractGeminiImageFromHtml", () => {
  it("mengekstrak og:image dari HTML Gemini share", () => {
    expect(extractGeminiImageFromHtml(SAMPLE_HTML)).toBe(
      "https://lh3.googleusercontent.com/gg/EXAMPLE_HASH=s1024-rj"
    );
  });

  it("mengabaikan logo gemini_sparkle dan tetap mengambil gambar asli", () => {
    const html = `<meta property="og:image" content="https://www.gstatic.com/lamda/images/gemini_sparkle.svg"/>
    <meta name="twitter:image" content="https://lh3.googleusercontent.com/gg/REAL=s1024"/>`;
    expect(extractGeminiImageFromHtml(html)).toBe(
      "https://lh3.googleusercontent.com/gg/REAL=s1024"
    );
  });

  it("mendekode &amp; pada atribut content", () => {
    const html = `<meta content="https://lh3.googleusercontent.com/gg/A?x=1&amp;y=2" property="og:image">`;
    expect(extractGeminiImageFromHtml(html)).toBe(
      "https://lh3.googleusercontent.com/gg/A?x=1&y=2"
    );
  });
});

describe("resolveGeminiShareUrl & resolveGeminiImagesInHtml", () => {
  it("mengganti src Gemini share pada <img> dengan URL gambar langsung", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(SAMPLE_HTML, {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      })
    ) as unknown as typeof fetch;

    const html = `<p><img src="https://share.gemini.google/udfaOJnVr28T" alt="Zaman Batu"></p><p><img src="/gambar/lokal.png" alt="Lokal"></p>`;
    const hasil = await resolveGeminiImagesInHtml(html, mockFetch);

    expect(hasil).toContain(
      '<img src="https://lh3.googleusercontent.com/gg/EXAMPLE_HASH=s1024-rj" alt="Zaman Batu">'
    );
    expect(hasil).toContain('<img src="/gambar/lokal.png" alt="Lokal">');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("mempertahankan src asli jika fetch gagal (graceful fallback)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const mockFetch = vi.fn().mockResolvedValue(
      new Response("Not Found", { status: 404 })
    ) as unknown as typeof fetch;

    const resolved = await resolveGeminiShareUrl("https://share.gemini.google/gagal", mockFetch);
    expect(resolved).toBeNull();

    const html = `<img src="https://share.gemini.google/gagal" alt="Gagal">`;
    expect(await resolveGeminiImagesInHtml(html, mockFetch)).toBe(html);
    warn.mockRestore();
  });
});
