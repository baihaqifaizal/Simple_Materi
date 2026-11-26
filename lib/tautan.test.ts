import { describe, expect, it } from "vitest";
import { pecahTautan } from "./tautan";

describe("pecahTautan", () => {
  it("mengubah alamat tanpa protokol menjadi tautan https", () => {
    const hasil = pecahTautan(
      "KISI-KISI Mapel Pak Boy bisa dilihat disini: boy.manurhidma.my.id/kisi-kisi"
    );

    expect(hasil).toEqual([
      {
        jenis: "teks",
        teks: "KISI-KISI Mapel Pak Boy bisa dilihat disini: ",
      },
      {
        jenis: "tautan",
        teks: "boy.manurhidma.my.id/kisi-kisi",
        href: "https://boy.manurhidma.my.id/kisi-kisi",
      },
    ]);
  });

  it("mendukung format markdown dengan label sendiri", () => {
    const hasil = pecahTautan(
      "Lihat [KISI-KISI](https://boy.manurhidma.my.id/kisi) di sini."
    );

    expect(hasil).toContainEqual({
      jenis: "tautan",
      teks: "KISI-KISI",
      href: "https://boy.manurhidma.my.id/kisi",
    });
    expect(hasil.at(-1)).toEqual({ jenis: "teks", teks: " di sini." });
  });

  it("tidak menautkan nama file atau skema berbahaya", () => {
    const hasil = pecahTautan("Buka materi.md lalu [klik](javascript:alert(1)).");

    expect(hasil.every((potongan) => potongan.jenis === "teks")).toBe(true);
  });

  it("membuang tanda baca di akhir alamat", () => {
    const hasil = pecahTautan("Kunjungi https://contoh.id/halaman.");

    expect(hasil[1]).toEqual({
      jenis: "tautan",
      teks: "https://contoh.id/halaman",
      href: "https://contoh.id/halaman",
    });
  });
});
