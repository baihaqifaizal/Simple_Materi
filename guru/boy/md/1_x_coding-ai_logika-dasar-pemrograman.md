# Logika Dasar Pemrograman

Meskipun kita tidak mengetik kode langsung di komputer, memahami bagaimana struktur logika komputer berpikir adalah hal yang sangat krusial. Struktur logika ini universal dan berlaku di hampir semua bahasa pemrograman di dunia.

---

## 1. Variabel dan Tipe Data (Wadah Informasi)

Di dalam pemrograman, komputer membutuhkan tempat untuk menyimpan informasi sementara. Tempat penampungan ini disebut **Variabel**. Bayangkan variabel seperti sebuah toples kosong di dapur yang kita beri label nama.

Setiap toples hanya boleh diisi oleh jenis barang tertentu. Jenis barang inilah yang disebut **Tipe Data**.

### Jenis Tipe Data Dasar:

- **Integer (Bilangan Bulat):** Digunakan untuk menyimpan angka bulat tanpa desimal/koma.
  - *Contoh:* Jumlah siswa dalam kelas (`32`), Umur seseorang (`17`), Tahun lahir (`2009`).
- **Float / Double (Bilangan Pecahan):** Digunakan untuk menyimpan angka pecahan atau desimal.
  - *Contoh:* Tinggi badan (`165.5`), Nilai rata-rata rapor (`88.75`).
- **Char (Karakter Tunggal):** Hanya menyimpan satu huruf, angka, atau simbol saja.
  - *Contoh:* Nilai mutu ujian (`'A'`, `'B'`), Jenis kelamin (`'L'`, `'P'`).
- **String (Teks):** Menyimpan kumpulan karakter, kata, atau kalimat utuh.
  - *Contoh:* Nama lengkap (`"Budi Setiawan"`), Alamat rumah (`"Jl. Merdeka No. 12"`).
- **Boolean (Logika Benar / Salah):** Tipe data paling sederhana yang hanya memiliki dua kemungkinan nilai: **BENAR (True/1)** atau **SALAH (False/0)**.
  - *Contoh:* Status lampu (`Menyala / Mati`), Status kelulusan (`Lulus / Tidak Lulus`).

---

## 2. Percabangan (Logika Pengambilan Keputusan)

Komputer tidak memiliki perasaan, tetapi mereka bisa mengambil keputusan berdasarkan syarat atau kondisi tertentu yang kita berikan. Logika ini menggunakan pernyataan **IF (Jika)** dan **ELSE (Kalau Tidak)**.

### Contoh Logika Sehari-hari:

```text
JIKA (Hari Hujan) MAKA:
    Bawa payung saat keluar rumah.
KALAU TIDAK (Hari Cerah) MAKA:
    Pakai topi atau kacamata hitam.
```

### Contoh Logika Program (Kelulusan Nilai):

```text
JIKA (Nilai_Ujian >= 75) MAKA:
    Tampilkan "Selamat, Anda Lulus!"
KALAU TIDAK MAKA:
    Tampilkan "Maaf, Anda Harus Remedial."
```

---

## 3. Perulangan (Looping)

Salah satu kelebihan utama komputer dibandingkan manusia adalah komputer tidak pernah merasa lelah atau bosan ketika disuruh melakukan hal yang sama jutaan kali secara berulang-ulang dengan kecepatan yang konstan. Logika perulangan digunakan agar kita tidak perlu menulis baris perintah yang sama berulang kali.

### A. Perulangan Berdasarkan Hitungan Pasti (For Loop)
Digunakan ketika kita sudah tahu persis berapa kali sebuah tindakan harus diulangi sejak awal.

*Contoh Kasus:* Siswa berlari mengelilingi lapangan tepat 5 kali.

**Pseudocode:**
```text
UNTUK i DARI 1 SAMPAI 5:
    TAMPILKAN "Lari putaran ke-", i
```

**Kode Python:**
```python
for i in range(1, 6):
    print(f"Lari putaran ke-{i}")
```
*(Catatan: `range(1, 6)` berarti mulai dari 1 sampai 5, karena angka batas akhir 6 tidak diikutkan).*

---

### B. Perulangan Berdasarkan Kondisi Syarat (While Loop)
Digunakan ketika kita tidak tahu pasti berapa kali tindakan akan diulang, karena perulangan hanya akan terus berjalan selama syarat kondisinya masih terpenuhi.

*Contoh Kasus:* Mengisi ember kosong dengan gayung air sampai penuh.

**Pseudocode:**
```text
volume_ember = 0
kapasitas_ember = 10
volume_gayung = 2

SELAMA volume_ember < kapasitas_ember:
    volume_ember = volume_ember + volume_gayung
    TAMPILKAN "Ember berisi ", volume_ember, " liter"
```

**Kode Python:**
```python
volume_ember = 0
kapasitas_ember = 10
volume_gayung = 2

while volume_ember < kapasitas_ember:
    volume_ember += volume_gayung
    print(f"Ember berisi {volume_ember} liter")

print("Ember sudah penuh.")
```
> Komputer tidak tahu pasti sejak awal berapa kali air dituang. Ia terus mengulang selama `volume_ember < kapasitas_ember` masih bernilai BENAR. Setelah ember mencapai 10 liter, kondisi menjadi SALAH, dan perulangan pun berhenti.
