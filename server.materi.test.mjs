import { describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import { getDashboardHtml } from "./server.mjs";

function bukaDashboard() {
  const fetchMock = vi.fn(async (url) => {
    if (url === "/api/guru") {
      return { json: async () => ({ success: true, gurus: [] }) };
    }
    if (String(url).endsWith("/md")) {
      return { json: async () => ({ success: true, files: [] }) };
    }
    return { json: async () => ({ success: true, message: "ok" }) };
  });

  const dom = new JSDOM(getDashboardHtml(), {
    runScripts: "dangerously",
    beforeParse(window) {
      window.fetch = fetchMock;
    },
  });

  dom.window.eval(`
    activeGuruId = 'boy';
    currentSettings = {
      namaGuru: 'Boy',
      judulSitus: 'Materi Pembelajaran Pak Boy',
      fotoProfil: 'profile.jpg',
      deskripsi: '',
      pemberitahuan: '',
      pelajaran: [
        { judul: 'Kisi-Kisi Semester 1', kelas: 'X', visible: 'active', materi: [] }
      ]
    };
    renderPelajaranList();
  `);

  return { window: dom.window, dom, fetchMock };
}

function panggilanPut(fetchMock) {
  return fetchMock.mock.calls.find(([, opts]) => opts && opts.method === "PUT");
}

describe("tambah materi di dashboard", () => {
  it("langsung menyimpan ke settings.json lewat API", async () => {
    const { window, dom, fetchMock } = bukaDashboard();
    window.document.getElementById("targetPelajaranIndex").value = "0";
    window.document.getElementById("inputJudulMateri").value = "Kisi-Kisi Semester 1";
    window.document.getElementById("inputNamaFileMd").value = "kisi_kisi_semester_1.md";

    await window.submitTambahMateri();

    const put = panggilanPut(fetchMock);
    expect(put).toBeTruthy();
    expect(put[0]).toBe("/api/guru/boy/settings");

    const body = JSON.parse(put[1].body);
    expect(body.pelajaran[0].materi).toHaveLength(1);
    expect(body.pelajaran[0].materi[0].judulMateri).toBe("Kisi-Kisi Semester 1");
    expect(body.pelajaran[0].materi[0].file).toBe("kisi_kisi_semester_1.md");

    dom.window.close();
  });

  it("menampilkan materi baru tanpa harus klik expand lagi", async () => {
    const { window, dom } = bukaDashboard();
    window.document.getElementById("targetPelajaranIndex").value = "0";
    window.document.getElementById("inputJudulMateri").value = "Kisi-Kisi Semester 1";
    window.document.getElementById("inputNamaFileMd").value = "kisi_kisi_semester_1.md";

    await window.submitTambahMateri();

    const container = window.document.getElementById("materiContainer_0");
    expect(container.classList.contains("hidden")).toBe(false);
    const inputJudul = container.querySelector('input[type="text"]');
    expect(inputJudul.value).toBe("Kisi-Kisi Semester 1");

    dom.window.close();
  });

  it("menghapus materi juga menyimpan ke settings.json", async () => {
    const { window, dom, fetchMock } = bukaDashboard();
    window.eval(`
      currentSettings.pelajaran[0].materi = [
        { judulMateri: 'Kisi-Kisi Semester 1', file: 'kisi_kisi_semester_1.md' }
      ];
      renderPelajaranList();
    `);

    await window.hapusMateri(0, 0);

    const put = panggilanPut(fetchMock);
    expect(put).toBeTruthy();

    const body = JSON.parse(put[1].body);
    expect(body.pelajaran[0].materi).toHaveLength(0);

    dom.window.close();
  });
});

describe("hapus pelajaran di dashboard", () => {
  it("menghilangkan entry dari payload JSON setelah konfirmasi", async () => {
    const { window, dom, fetchMock } = bukaDashboard();
    window.eval(`
      currentSettings.pelajaran.push({ judul: 'Pelajaran Dihapus', kelas: 'XI', visible: 'active', materi: [] });
      renderPelajaranList();
    `);

    window.konfirmasiHapusPelajaran(1);
    window.document.getElementById("confirmOkBtn").click();

    await vi.waitFor(() => {
      expect(window.document.getElementById("toastMsg").innerText).toContain("Rombel pelajaran dihapus");
    });

    const body = JSON.parse(panggilanPut(fetchMock)[1].body);
    expect(body.pelajaran.map((p) => p.judul)).toEqual(["Kisi-Kisi Semester 1"]);
    expect(JSON.stringify(body)).not.toContain("Pelajaran Dihapus");

    dom.window.close();
  });

  it("tombol Simpan mengirim settings terbaru, bukan salinan lama", async () => {
    const { window, dom, fetchMock } = bukaDashboard();
    window.eval(`
      currentSettings.pelajaran.push({ judul: 'Pelajaran Dihapus', kelas: 'XI', visible: 'active', materi: [] });
      currentSettings.pelajaran.splice(1, 1);
      renderPelajaranList();
    `);

    await window.saveGuiSettings();

    const body = JSON.parse(panggilanPut(fetchMock)[1].body);
    expect(body.pelajaran).toHaveLength(1);
    expect(JSON.stringify(body)).not.toContain("Pelajaran Dihapus");

    dom.window.close();
  });
});
