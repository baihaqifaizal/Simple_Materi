---
judul: "Struktur Data Array dan Prosedur/Fungsi"
tanggal: "2026-11-26"
ringkasan: "Simpan banyak data rapi dalam satu array, lalu pecah kode panjang jadi prosedur dan fungsi yang bisa dipanggil berkali-kali."
---

Saat program makin besar, dua masalah muncul: datanya makin banyak, dan kodenya makin panjang. Dua solusinya adalah **Array** untuk merapikan data, dan **Prosedur/Fungsi** untuk merapikan kode.

> **Bayangkan ini:** Variabel biasa itu satu toples untuk satu nilai. Kalau kamu harus menyimpan nilai 30 siswa, kamu butuh 30 toples. Array adalah rak laci panjang dengan satu nama besar, dan tiap lacinya bernomor.

# 1. Array (Satu Nama, Banyak Nilai)

**Array** adalah kumpulan banyak nilai sejenis yang disimpan dalam satu nama, dengan tiap nilai punya nomor urut yang disebut **Indeks**. Penomoran indeks hampir selalu **dimulai dari 0**, bukan dari 1.

<img src="https://thehoarde.blob.core.windows.net/product-images/merchant-found-1671b-main-638011144002461032.jpg" alt="Lemari laci kayu bernomor, tiap laci punya nomor urut" />

## Contoh 1: array nilai siswa

Array `Nilai_Siswa` berisi nilai ujian 5 anak:

| Indeks | [0] | [1] | [2] | [3] | [4] |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **Nilai** | 85 | 90 | 78 | 88 | 95 |

- `Nilai_Siswa[0]` menghasilkan **85**, dan `Nilai_Siswa[4]` menghasilkan **95**.

## Contoh 2: array nama buah

Array `buah` berisi 5 nama buah:

| Indeks | [0] | [1] | [2] | [3] | [4] |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **Buah** | apel | jeruk | mangga | anggur | pisang |

- `buah[0]` menghasilkan **apel**, dan `buah[4]` menghasilkan **pisang**.

- **Jebakan paling umum**
	Indeks terakhir selalu **jumlah data dikurangi 1**. Array 5 buah punya indeks 0 sampai 4, tidak ada `buah[5]`. Inilah kesalahan pemula yang paling sering terjadi.

Lihat penjelasan array dan indeks ini dengan contoh buah yang sama:

:::youtube LkqP8qiUe44

> **Coba pikirkan:** Kalau array `Nilai_Siswa` di atas ditambah satu siswa baru dengan nilai 100, indeks berapa yang dipakai? Dan kenapa indeksnya bukan 5 dari awal?

# 2. Prosedur dan Fungsi (Pecah Kode Jadi Blok)

Kode yang panjang sampai ribuan baris akan berantakan kalau ditulis menumpuk di satu tempat. Solusinya adalah **Modularisasi**: memecah kode menjadi sub-program mandiri dengan tugas spesifik, lalu memanggilnya kapan pun dibutuhkan.

## A. Prosedur: kerja, selesai, tanpa membawa hasil

**Prosedur** adalah kumpulan instruksi dalam satu nama untuk melakukan tugas tertentu, tetapi **tidak mengembalikan nilai apa pun** ke program utama.

> **Analogi prosedur:** Petunjuk menyapu lantai. Tugasnya dijalankan, lantai menjadi bersih, selesai, tanpa harus membawa benda baru kembali.

## B. Fungsi: kerja, lalu mengembalikan hasil

**Fungsi** mirip prosedur, tetapi setelah selesai, fungsi **wajib mengembalikan (*return*) satu nilai hasil** ke pemanggilnya.

<img src="https://i.pinimg.com/originals/dd/a6/80/dda6803bfdd6cb62a01cdaa9644697e7.jpg" alt="Blender berisi jus jeruk segar dengan buah-buahan di sampingnya" />

> **Analogi fungsi:** Mesin blender buah. Kita masukkan bahan (*input*: mangga, gula, es batu), mesin memprosesnya, lalu mengembalikan hasil (*output/return*) berupa segelas jus mangga yang siap diminum.

## Prosedur atau fungsi?

| Ciri | Prosedur | Fungsi |
| :--- | :--- | :--- |
| Tujuannya | Melakukan satu tugas | Menghitung dan memberi hasil |
| Mengembalikan nilai? | Tidak | Ya, wajib satu nilai |
| Contoh | `Tampilkan_Selamat_Datang()` | `Hitung_Rata_Rata(nilai)` |

- **Cara mengingatnya**
	**F**ungsi **F**eedback: selalu memberi nilai kembali. **P**rosedur **P**erform: hanya melakukan aksi. Keduanya ditulis sekali, lalu bisa dipanggil berkali-kali dari mana saja.

Lihat penjelasan prosedur dan perbedaannya dengan fungsi ini:

:::youtube FKA794QD2fI

**Tantangan Cepat: Kode Mini yang Belum Selesai**

Lengkapi pseudocode di bawah ini, lalu jawab satu pertanyaan di akhir:

```text
Nilai_Siswa = [85, 90, 78, 88, 95]

FUNGSI Hitung_Rata_Rata(daftar_nilai):
    total = jumlah semua nilai di daftar_nilai
    RETURN total / jumlah data di daftar_nilai

PROSEDUR Tampilkan_Hasil():
    rata = Hitung_Rata_Rata(Nilai_Siswa)
    TAMPILKAN "Rata-rata kelas adalah ", rata
```

1. Isi titik-titiknya: berapa hasil `Hitung_Rata_Rata(Nilai_Siswa)`? Tulis langkah hitungnya.
2. Kenapa `Hitung_Rata_Rata` harus jadi fungsi, bukan prosedur? Dan kenapa `Tampilkan_Hasil` cocok jadi prosedur?
3. Tambahkan satu buah baru ke array `buah` di bab 1, lalu tulis kode untuk menampilkan buah terakhir dengan indeks yang benar.
