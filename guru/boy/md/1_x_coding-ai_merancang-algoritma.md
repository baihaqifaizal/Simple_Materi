---
judul: "Merancang Algoritma"
tanggal: "2026-11-26"
ringkasan: "Sebelum menulis kode, rancang dulu langkahnya: tulis dengan kalimat deskriptif atau gambar dengan flowchart."
---

Sebelum kode ditulis ke komputer, seorang programmer merancang algoritmanya dulu secara tertulis. Tanpa rancangan, kode jadi seperti memasak tanpa resep: bahannya ada, tapi langkahnya berantakan.

Ada dua cara kreatif yang paling populer untuk menuliskan algoritma tanpa komputer, yaitu **Kalimat Deskriptif** dan **Flowchart (Diagram Alir)**.

> **Bayangkan ini:** Kamu mau menjelaskan jalan ke rumahmu ke teman yang belum pernah ke sana. Kamu bisa menceritakannya kalimat demi kalimat, atau menggambarkannya sebagai peta dengan panah. Keduanya benar, tinggal pilih yang paling mudah dipahami.

# 1. Kalimat Deskriptif

**Kalimat deskriptif** adalah menuliskan langkah penyelesaian masalah dengan bahasa sehari-hari, berurutan dari awal sampai akhir. Cara ini paling cocok untuk menjelaskan alur kerja kepada orang awam.

## Contoh: mengirim surat lewat pos

1. Tulis surat pada selembar kertas.
2. Masukkan surat ke dalam amplop yang bersih.
3. Tulis alamat tujuan dengan lengkap di bagian depan amplop.
4. Tempelkan perangko yang cukup di sudut kanan atas amplop.
5. Pergi ke kantor pos atau masukkan surat ke dalam kotak pos terdekat.

- **Kuncinya**
	Langkahnya harus runtut dan tidak boleh ada yang loncat. Kalau langkah 4 dilakukan sebelum langkah 2, suratnya tidak akan pernah sampai.

> **Coba pikirkan:** Tulis algoritma "berangkat ke sekolah" dalam 5 langkah. Apakah ada langkah yang kalau dibalik, hasilnya jadi aneh?

# 2. Flowchart (Diagram Alir)

**Flowchart** adalah representasi visual dari sebuah algoritma: langkah-langkahnya digambar dengan simbol-simbol khusus yang dihubungkan tanda panah. Mata kita langsung bisa melihat logika bercabang atau berulang, tanpa membaca kalimat panjang.

<img src="https://ferret-one.akamaized.net/images/686f2ca80d40fb048b9307a3/original.jpeg" alt="Tangan sedang menggambar flowchart di atas kertas" />

## Simbol-simbol dasar

| Simbol | Bentuk | Fungsinya |
| :--- | :--- | :--- |
| **Terminal** | Kapsul / Oval | Awal (**START**) atau akhir (**END**) diagram |
| **Process** | Persegi Panjang | Satu tindakan atau perhitungan |
| **Input / Output** | Jajar Genjang | Menerima data dari luar atau menampilkan hasil |
| **Decision** | Belah Ketupat | Percabangan kondisi **Ya / Tidak** |
| **Flowlines** | Garis Panah | Menghubungkan simbol dan menunjukkan arah alur |

- **Cara mengingatnya**
	Oval itu pintu masuk dan pintu keluar, kotak itu kerja, jajar genjang itu data masuk-keluar, dan belah ketupat itu persimpangan jalan. Setiap flowchart selalu mulai dari satu **START** dan berakhir di satu **END**, dengan panah yang jelas dan tidak berputar tanpa ujung.

Lihat penjelasan kalimat deskriptif dan flowchart ini, lengkap dengan contohnya:

:::youtube zrz6_ifc6b0

## Contoh mini: flowchart "Apakah hujan?"

```text
START
  |
  v
[Input: Lihat langit]
  |
  v
<Apakah hujan?> -- Ya --> [Bawa payung] --> END
  |
  Tidak
  |
  v
[Pakai topi] --> END
```

> **Penting:** Belah ketupat adalah satu-satunya simbol yang punya dua jalan keluar. Kalau flowchartmu tidak punya belah ketupat, berarti belum ada keputusan di dalamnya.

**Tantangan Cepat: Gambar dan Ceritakan**

Ambil selembar kertas dan gambar flowchart "Cara Membuat Mi Instan" dengan simbol yang benar: satu oval START, satu jajar genjang untuk input air, dua kotak untuk proses merebus dan memasukkan mi, satu belah ketupat untuk pertanyaan "Air sudah mendidih?", dan satu oval END. Kalau sudah, ceritakan flowchart itu ke temanmu hanya dengan melihat gambar, tanpa membaca catatan lain.
