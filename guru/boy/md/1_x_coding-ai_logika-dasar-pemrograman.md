---
judul: "Logika Dasar Pemrograman"
tanggal: "2026-11-26"
ringkasan: "Cara komputer berpikir: simpan data di variabel, ambil keputusan dengan IF ELSE, dan ulangi pekerjaan dengan loop."
---

Meskipun kita tidak mengetik kode langsung di komputer, memahami bagaimana struktur logika komputer berpikir adalah hal yang sangat krusial.

Struktur logika ini **universal** dan berlaku di hampir semua bahasa pemrograman di dunia. Sekali paham logikanya, pindah bahasa hanya tinggal belajar penulisannya saja.

<img src="https://images.pexels.com/photos/7172094/pexels-photo-7172094.jpeg?auto=compress&cs=tinysrgb&h=650&w=940" alt="Seseorang sedang belajar menulis kode program di laptop" />

- **Tiga hal yang akan kamu kuasai**
	**Variabel** untuk menyimpan informasi, **Percabangan** untuk mengambil keputusan, dan **Perulangan** untuk mengulang pekerjaan tanpa menulisnya berkali-kali.

> **Bayangkan ini:** Komputer itu seperti asisten yang sangat patuh, tapi tidak bisa menebak maksudmu. Kamu harus memberi perintah yang jelas, langkah demi langkah, dan memberi tahu apa yang harus dilakukan kalau kondisinya berubah.


# 1. Variabel dan Tipe Data (Wadah Informasi)

**Variabel** adalah tempat komputer menyimpan informasi sementara. Bayangkan variabel seperti sebuah toples kosong di dapur yang kita beri label nama.

Setiap toples hanya boleh diisi oleh jenis barang tertentu. Jenis barang inilah yang disebut **Tipe Data**.

<img src="https://assets.benable.com/rec_object_photos/32940209/full_size/21363708cc2125efc593.webp" alt="Toples kaca berlabel di dapur berisi berbagai bahan makanan" />

## Jenis tipe data dasar

| Tipe Data | Isinya | Contoh |
| :--- | :--- | :--- |
| **Integer** | Bilangan bulat, tanpa koma | Jumlah siswa `32`, umur `17`, tahun lahir `2009` |
| **Float / Double** | Bilangan pecahan atau desimal | Tinggi badan `165.5`, nilai rata-rata `88.75` |
| **Char** | Satu huruf, angka, atau simbol saja | Nilai mutu `'A'`, jenis kelamin `'L'` atau `'P'` |
| **String** | Kumpulan karakter, kata, atau kalimat | Nama `"Budi Setiawan"`, alamat `"Jl. Merdeka No. 12"` |
| **Boolean** | Hanya **BENAR (True)** atau **SALAH (False)** | Lampu menyala atau mati, lulus atau tidak lulus |

- **Cara mengingatnya**
	Toples **Integer** hanya untuk angka bulat, toples **String** hanya untuk teks, dan toples **Boolean** hanya untuk jawaban ya atau tidak. Salah isi toples, program bisa salah jalan.

> **Coba pikirkan:** Kalau kamu menyimpan nama temanmu, tipe data apa yang cocok? Kalau menyimpan nilai ujian 88.75, kenapa tidak bisa pakai Integer?


# 2. Percabangan (Logika Pengambilan Keputusan)

Komputer tidak memiliki perasaan, tetapi mereka bisa mengambil keputusan berdasarkan syarat atau kondisi tertentu yang kita berikan. Logika ini menggunakan pernyataan **IF (Jika)** dan **ELSE (Kalau Tidak)**.

## Contoh logika sehari-hari

```text
JIKA (Hari Hujan) MAKA:
    Bawa payung saat keluar rumah.
KALAU TIDAK (Hari Cerah) MAKA:
    Pakai topi atau kacamata hitam.
```

## Contoh logika program: kelulusan nilai

```text
JIKA (Nilai_Ujian >= 75) MAKA:
    Tampilkan "Selamat, Anda Lulus!"
KALAU TIDAK MAKA:
    Tampilkan "Maaf, Anda Harus Remedial."
```

- **Kuncinya**
	Komputer hanya mengecek satu hal: kondisinya **BENAR** atau **SALAH**. Kalau benar, jalankan jalur pertama. Kalau salah, jalankan jalur lainnya.

> **Coba pikirkan:** Buat satu percabangan untuk dirimu sendiri. JIKA uang jajanmu masih ada, MAKA apa yang kamu lakukan? KALAU TIDAK, apa yang kamu lakukan?


# 3. Perulangan (Looping)

Salah satu kelebihan utama komputer dibandingkan manusia adalah komputer tidak pernah merasa lelah atau bosan ketika disuruh melakukan hal yang sama jutaan kali secara berulang-ulang dengan kecepatan yang konstan.

Logika perulangan dipakai agar kita tidak perlu menulis baris perintah yang sama berulang kali.

<img src="https://www.snackinginsneakers.com/wp-content/uploads/2023/05/track-pace-1.jpg" alt="Seorang pelari berlari di lintasan atletik" />

## A. For Loop: sudah tahu berapa kali

Dipakai ketika kita sudah tahu persis berapa kali sebuah tindakan harus diulangi sejak awal.

*Contoh:* Siswa berlari mengelilingi lapangan tepat 5 kali.

```text
UNTUK i DARI 1 SAMPAI 5:
    TAMPILKAN "Lari putaran ke-", i
```

```python
for i in range(1, 6):
    print(f"Lari putaran ke-{i}")
```

- **Catatan penting**
	`range(1, 6)` berarti mulai dari 1 sampai 5, karena angka batas akhir 6 tidak diikutkan.

## B. While Loop: ulangi selama syarat masih benar

Dipakai ketika kita tidak tahu pasti berapa kali tindakan akan diulang, karena perulangan hanya terus berjalan selama syarat kondisinya masih terpenuhi.

*Contoh:* Mengisi ember kosong dengan gayung air sampai penuh.

```text
volume_ember = 0
kapasitas_ember = 10
volume_gayung = 2

SELAMA volume_ember < kapasitas_ember:
    volume_ember = volume_ember + volume_gayung
    TAMPILKAN "Ember berisi ", volume_ember, " liter"
```

```python
volume_ember = 0
kapasitas_ember = 10
volume_gayung = 2

while volume_ember < kapasitas_ember:
    volume_ember += volume_gayung
    print(f"Ember berisi {volume_ember} liter")

print("Ember sudah penuh.")
```

> **Penting:** Komputer tidak tahu pasti sejak awal berapa kali air dituang. Ia terus mengulang selama `volume_ember < kapasitas_ember` masih bernilai BENAR. Setelah ember mencapai 10 liter, kondisi menjadi SALAH, dan perulangan pun berhenti.

## For atau While?

| Pertanyaan | Pakai yang mana? |
| :--- | :--- |
| Sudah tahu jumlah ulangannya? | **For Loop**, contohnya lari 5 putaran |
| Hanya tahu kapan harus berhenti? | **While Loop**, contohnya isi ember sampai penuh |


# Tantangan Cepat

Coba tiga hal ini, dan centang kalau sudah selesai:

- [ ] **Variabel:** Tulis 3 variabel tentang dirimu, satu Integer, satu String, dan satu Boolean
- [ ] **Percabangan:** Tulis logika IF ELSE untuk menentukan lulus atau remedial dengan batas nilai 75
- [ ] **Perulangan:** Tulis kode `for` yang menampilkan angka 1 sampai 5, lalu ubah jadi `while` dengan hasil yang sama


# Tonton Videonya

## Video Bahasa Indonesia: Variabel dan Tipe Data

:::youtube muxGVCDZ5-c

## Video Bahasa Inggris: CS50P, Functions, Variables, Conditionals, dan Loops

Video ini panjang, tapi tonton bagian awalnya saja dulu: Lecture 0 tentang variabel, Lecture 1 tentang percabangan, dan Lecture 2 tentang perulangan.

:::youtube nLRL_NcnK-4

> **Setelah menonton:** Tanpa melihat catatan, jelaskan bedanya For Loop dan While Loop dengan contohmu sendiri. Kalau bisa, berarti kamu sudah paham.
