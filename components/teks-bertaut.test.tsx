import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TeksBertaut from "./teks-bertaut";

describe("TeksBertaut", () => {
  it("menampilkan tautan yang bisa diklik tanpa mengubah teks lain", () => {
    const html = renderToStaticMarkup(
      <TeksBertaut teks="KISI-KISI bisa dilihat di boy.manurhidma.my.id/kisi-kisi" />
    );

    expect(html).toContain('href="https://boy.manurhidma.my.id/kisi-kisi"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("KISI-KISI bisa dilihat di ");
  });
});
