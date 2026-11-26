# Panduan Aturan Penulisan Markdown (aturan_md.md)

Dokumen ini berisi daftar aturan, sintaks, serta fitur Markdown standar maupun fitur khusus yang didukung secara penuh oleh aplikasi materi ini.

---

## 1. Heading & Judul Halaman

### `H1 (# Judul)` — Judul Halaman & Collapsible Accordion
- **Baris `#` paling awal (pertama)** di dalam file diperlakukan sebagai **Judul Utama Halaman**. Sistem otomatis memangkasnya dari isi agar judul tidak muncul dobel di web.
- **Setiap `# Baris Berikutnya`** otomatis diubah menjadi komponen **Collapsible Toggle (Accordion/Dropdown)** `<details><summary>` dengan ID tautan dinamis (`#slug-judul`).
- Penjelasan singkat: Gunakan `#` untuk bab-bab materi utama agar siswa bisa membuka-tutup (accordion) isi materi dengan rapi.

```markdown
# Bab 1: Pengenalan Suara
Konten ini berada di dalam accordion Bab 1...

# Bab 2: Jenis-Jenis Gelombang
Konten ini berada di dalam accordion Bab 2...
```

### `H2 (##)` sampai `H6 (######)` — Sub-Judul Biasa
- Digunakan untuk penulisan sub-topik reguler di dalam bab materi.
- Heading `##` sampai `######` tidak akan menjadi collapsible toggle, melainkan tampil statis sesuai hirarki ukuran font.

```markdown
## 1.1 Frekuensi Rendah (Bass)
### Contoh Instrumen
#### Karakteristik Suara
```

---

## 2. Format Teks (Tipografi)

Terapkan variasi format teks untuk memberikan penekanan konsep:

| Format | Sintaks Markdown | Contoh Hasil | Keterangan |
| :--- | :--- | :--- | :--- |
| **Tebal (Bold)** | `**Teks Tebal**` atau `__Teks__` | **Penting** | Menekankan kata kunci/istilah |
| *Miring (Italic)* | `*Teks Miring*` atau `_Teks_` | *Frekuensi* | Istilah asing atau kutipan |
| ***Tebal & Miring*** | `***Teks Kombinasi***` | ***Sangat Penting*** | Penegasan tingkat tinggi |
| ~~Coret (Strikethrough)~~ | `~~Teks Dicoret~~` | ~~Salah~~ | Menandai revisi atau konsep keliru |
| `Inline Code` | `` `kode_perintah` `` | `variable_name` | Istilah koding, formula, atau rumus |

---

## 3. Daftar (Lists) & Indentasi Sub-Penjelasan (Obsidian Style)

### A. Bullet List (Daftar Tanpa Nomor)
Gunakan tanda minus `-`, tanda tambah `+`, atau bintang `*`:
```markdown
- Elemen Pertama
- Elemen Kedua
  - Sub-elemen anak level 1
  - Sub-elemen anak level 2
```

### B. Numbered List (Daftar Bernomor)
Gunakan angka diikuti titik:
```markdown
1. Langkah Persiapan
2. Langkah Eksekusi
3. Langkah Evaluasi
```

### C. Indentasi Penjelasan Bersarang (Obsidian Style Indent)
Aplikasi mendukung perataan indentasi bertingkat di bawah list item (satu baris list diikuti baris berindentasi Tab atau Spasi):
```markdown
- **Frekuensi (Pitch)**
	Diukur dalam satuan Hertz (Hz). Berfungsi menentukan tinggi rendahnya nada.
- **Amplitudo (Volume)**
	Kekuatan gelombang suara yang menentukan tingkat kenyaringan (desibel).
```
*Sistem otomatis mengubah baris berindentasi tab ini menjadi kotak teks dengan gaya visual `materi-tab-indent`.*

### D. Task List (Daftar Tugas / Checklist)
```markdown
- [x] Materi sudah dipelajari
- [ ] Latihan soal mandiri
```

---

## 4. Tabel (Table GFM)

Gunakan garis vertikal (`|`) dan tanda hubung (`-`) untuk memisahkan kolom dan baris.

```markdown
| No | Parameter | Deskripsi | Status |
| :--- | :--- | :--- | :---: |
| 1 | Low | 20 Hz - 250 Hz | Aktif |
| 2 | Mid | 250 Hz - 4.000 Hz | Aktif |
| 3 | High | 4.000 Hz - 20.000 Hz | Aktif |
```
- `:---` rata kiri
- `:---:` rata tengah
- `---:` rata kanan

---

## 5. Gambar (Images)

Aplikasi menyediakan 2 metode pemanggilan gambar:

### A. Format Gambar Ringkas (Disarankan)
Cukup ketik tanda seru `!` langsung diikuti nama file gambar yang ada di folder `guru/<guru>/gambar/`:
```markdown
!akustik-ruangan.png
```
*Sistem otomatis mendeteksi file, memasang URL `src="/gambar/akustik-ruangan.png"`, dan memberi atribut `alt` sesuai nama file.*

### B. Format Gambar Standar Markdown (Lokal & Eksternal)
Untuk gambar dari internet/URL eksternal, gunakan sintaks standar Markdown:
```markdown
![Keterangan Gambar](https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4)
```
atau dengan tag HTML `<img>` langsung:
```html
<img src="https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4" alt="Deskripsi Foto" width="600" />
```
> [!NOTE]
> Format ringkas `!nama-file.png` **khusus** untuk file lokal di folder `guru/<guru>/gambar/`. Untuk gambar eksternal (link dari internet), gunakan format standar `![alt](https://...)` atau tag `<img src="https://...">`.
>
> **Khusus Gambar dari Gemini (`share.gemini.google`):**
> Anda bisa langsung menempelkan link share gambar dari chat Gemini (misalnya `https://share.gemini.google/udfaOJnVr28T`), baik dengan format `![Keterangan](https://share.gemini.google/...)`, `<img src="https://share.gemini.google/...">`, maupun langsung di satu baris sendiri (`https://share.gemini.google/...`). Sistem otomatis mengambil gambar aslinya saat build/render.



---

## 6. Video YouTube Interaktif

Tersedia 2 cara mudah menyematkan pemutar video YouTube di tengah materi:

### A. Direktif `:::youtube` (Paling Stabil)
Ketik `:::youtube` diikuti dengan ID video atau URL YouTube:
```markdown
:::youtube dQw4w9WgXcQ
```
atau
```markdown
:::youtube https://www.youtube.com/watch?v=dQw4w9WgXcQ
```

### B. URL YouTube Berdiri Sendiri
Letakkan link URL YouTube secara terisolasi pada satu baris tersendiri (tanpa teks lain):
```markdown
https://youtu.be/dQw4w9WgXcQ
```
*Aplikasi akan otomatis mengubah baris tersebut menjadi pemutar video responsif.*

---

## 7. Tautan (Links) & Anchor Bookmark

### A. Tautan Halaman Luar (Eksternal)
Semua tautan otomatis dibuka pada tab baru (`target="_blank" rel="noopener noreferrer"`):
```markdown
[Kunjungi Situs Dokumentasi](https://developer.mozilla.org)
```

### B. Tautan Internal / Kisi-kisi ke Materi Tertentu
Untuk menghubungkan kisi-kisi atau ringkasan ke materi pelajaran:
```markdown
[Baca Materi Berpikir Komputasional](/materi/x_coding-ai_berpikir-komputasional)
```

### C. Tautan Langsung ke Bagian Tertentu (Deep Anchor Link)
Karena heading `# Bab` otomatis diberi ID slug, Anda bisa menautkan langsung ke bab accordion tertentu:
```markdown
[Buka Bab 4 Pilar Komputasional](/materi/x_coding-ai_berpikir-komputasional#4-pilar-utama-berpikir-komputasional)
```

### D. Tautan dengan Kustomisasi Styling HTML
Markdown mengizinkan inline HTML untuk pewarnaan link:
```markdown
[<span style="color:#0284c7; text-decoration:underline;">Materi Algoritma</span>](/materi/x_coding-ai_merancang-algoritma)
```

---

## 8. Kutipan (Blockquotes) & Catatan Penting

Gunakan simbol tanda lebih besar `>`:

```markdown
> **Penting:** Selalu periksa kabel konektor XLR sebelum menyalakan daya sound system untuk mencegah letupan speaker.
```

Bisa dibuat bersarang (nested):
```markdown
> Hukum Fisika Bunyi:
>> Bunyi merambat lebih cepat pada media padat dibandingkan media gas/udara.
```

---

## 9. Blok Kode Program (Code Blocks)

Gunakan tiga backtick (```` ``` ````) disertai identifier bahasa pemrogramannya untuk dokumentasi coding:

````markdown
```python
def hitung_desibel(amplitudo):
    if amplitudo > 85:
        return "Bahaya bagi pendengaran"
    return "Tingkat aman"

print(hitung_desibel(90))
```
````

Contoh JavaScript / TypeScript:
````markdown
```javascript
const rentangFrekuensi = {
  low: [20, 250],
  mid: [250, 4000],
  high: [4000, 20000]
};
```
````

---

## 10. Garis Pemisah Horizontal (Divider)

Gunakan tiga tanda minus `---` atau tiga bintang `***` pada baris baru yang dikosongkan:

```markdown
Paragraf penutup bagian atas.

---

Paragraf pembuka bagian berikutnya.
```

---

## 11. Frontmatter Dokumen (Metadata Opsional)

Di bagian paling atas dokumen, Anda dapat menyematkan konfigurasi metadata menggunakan YAML frontmatter:

```yaml
---
judul: "Fisika Akustik dan Rekayasa Suara"
tanggal: "2026-11-26"
ringkasan: "Panduan lengkap memahami karakteristik getaran suara, frekuensi, amplitudo, serta solusi akustik ruangan."
---
```

- `judul`: Mengesampingkan judul bawaan heading pertama.
- `tanggal`: Menentukan tanggal rilis materi yang ditampilkan pada kartu materi.
- `ringkasan`: Menentukan teks deskripsi cuplikan yang tampil pada daftar materi.

---

## 12. Ringkasan Praktis & Tips Penyusunan Materi

1. **Gunakan `#` untuk bab-bab besar** agar materi berhalaman panjang tersusun rapi dalam bentuk accordion yang interaktif.
2. **Gunakan `!nama-gambar.png`** untuk menyisipkan diagram atau ilustrasi tanpa repot mengetik path folder panjang.
3. **Gunakan `:::youtube <id>`** jika ingin melengkapi penjelasan teori dengan video tutorial langsung.
4. **Gunakan tabel `|`** untuk merangkum perbandingan, rumus, tabel kebenaran, kisi-kisi soal, atau parameter frekuensi.
5. **Gunakan tab indentasi** di bawah poin daftar `-` untuk membuat kotak catatan pendukung konsep secara elegan.
