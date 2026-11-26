export type PotonganTeks =
  | { jenis: "teks"; teks: string }
  | { jenis: "tautan"; teks: string; href: string };

// Hanya ekstensi domain umum supaya nama file seperti "materi.md" tidak ikut jadi tautan.
const TLD =
  "com|net|org|id|io|dev|app|co|edu|gov|sch|ac|my|web|site|online|tech|info|biz|xyz|me|tv|us|uk|sg|au|jp|kr|cn|in|de|fr|nl|ru|br|ca|ly|to|gg|so|sh|ai|cloud|page|blog|store|shop";

const POLA_TAUTAN = new RegExp(
  String.raw`\[([^\]]+)\]\(((?:https?:\/\/|www\.)[^\s)]+|(?:[a-z0-9-]+\.)+(?:${TLD})(?:\/[^\s)]*)?)\)` +
    "|" +
    String.raw`(?:https?:\/\/|www\.)[^\s<>"']+|(?:[a-z0-9-]+\.)+(?:${TLD})(?:\/[^\s<>"']*)?`,
  "gi"
);

function rapikanHref(url: string): string | null {
  const bersih = url.trim();
  if (!bersih) return null;

  if (/^https?:\/\//i.test(bersih)) {
    try {
      const parsed = new URL(bersih);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
      return parsed.toString();
    } catch {
      return null;
    }
  }

  if (/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/|$)/i.test(bersih)) {
    return `https://${bersih}`;
  }

  return null;
}

/** Buang tanda baca penutup yang biasanya bukan bagian dari alamat. */
function potongBuntut(url: string): string {
  let hasil = url;

  while (/[.,;:!?]$/.test(hasil)) hasil = hasil.slice(0, -1);

  while (hasil.endsWith(")")) {
    const buka = (hasil.match(/\(/g) ?? []).length;
    const tutup = (hasil.match(/\)/g) ?? []).length;
    if (buka >= tutup) break;
    hasil = hasil.slice(0, -1);
  }

  return hasil;
}

/**
 * Memecah teks biasa menjadi teks dan tautan.
 * Mendukung `https://contoh.id`, `contoh.id/halaman`, `www.contoh.id`,
 * serta format markdown `[label](https://contoh.id)`.
 */
export function pecahTautan(teks: string): PotonganTeks[] {
  const hasil: PotonganTeks[] = [];
  let posisi = 0;

  for (const cocok of teks.matchAll(POLA_TAUTAN)) {
    const mulai = cocok.index ?? 0;
    const mentah = cocok[0];
    const label = cocok[1];
    const alamat = potongBuntut(cocok[2] ?? mentah);
    const href = rapikanHref(alamat);

    if (!href) continue;

    if (mulai > posisi) {
      hasil.push({ jenis: "teks", teks: teks.slice(posisi, mulai) });
    }

    hasil.push({
      jenis: "tautan",
      teks: label ?? alamat,
      href,
    });

    posisi = label ? mulai + mentah.length : mulai + alamat.length;
  }

  if (posisi < teks.length) {
    hasil.push({ jenis: "teks", teks: teks.slice(posisi) });
  }

  return hasil.length > 0 ? hasil : [{ jenis: "teks", teks }];
}
