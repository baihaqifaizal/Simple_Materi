# Struktur Data Array Dan Prosedur/Fungsi

Ketika program komputer semakin berkembang, kita membutuhkan cara yang rapi untuk mengelola banyak data sekaligus dan memecah kode menjadi blok-blok yang mudah dikelola.

---

## 1. Array (Daftar Baris Data Sejenis)

Jika **Variabel** biasa digambarkan seperti satu toples tunggal yang hanya bisa menyimpan satu nilai, maka **Array** adalah sebuah rak laci panjang berpintu banyak yang memiliki satu nama besar, dengan sekat-sekat kotak bernomor untuk menyimpan banyak nilai sejenis sekaligus.

Setiap kotak di dalam laci tersebut memiliki nomor urutan pengenal yang disebut **Indeks**. Di dalam dunia ilmu komputer, penomoran indeks hampir selalu **dimulai dari angka 0**, bukan angka 1.

### Contoh 1: Array Nilai Siswa
Misalkan kita memiliki sebuah Array bernama `Nilai_Siswa` yang berisi nilai ujian dari 5 orang anak:

| Indeks Laci | Indeks [0] | Indeks [1] | Indeks [2] | Indeks [3] | Indeks [4] |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Nilai Data** | 85 | 90 | 78 | 88 | 95 |

- Jika program memanggil perintah `Nilai_Siswa[0]`, data yang keluar adalah **85**.
- Jika program memanggil laci nomor `Nilai_Siswa[4]`, data yang keluar adalah **95**.

### Contoh 2: Array Nama Buah
Array bernama `buah` yang menyimpan 5 nama buah:

| Indeks Buah | Indeks [0] | Indeks [1] | Indeks [2] | Indeks [3] | Indeks [4] |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Nilai Data** | apel | jeruk | mangga | anggur | pisang |

- `buah[0]` menghasilkan: **apel**
- `buah[4]` menghasilkan: **pisang**

---

## 2. Prosedur dan Fungsi (Modularisasi Blok Kode)

Ketika menulis kode program yang sangat panjang hingga ribuan baris, kode tersebut akan menjadi berantakan dan sulit dibaca jika ditulis menumpuk di satu tempat. Solusinya adalah menggunakan teknik **Modularisasi**, yaitu memecah-mecah blok kode menjadi sub-program mandiri dengan tugas spesifik.

### A. Prosedur
Kumpulan instruksi kerja yang dikelompokkan dalam satu nama unik untuk melakukan tugas tertentu, tetapi **tidak mengembalikan nilai hasil perhitungan apa pun** ke program utama setelah tugasnya selesai.

> **🧹 Analogi Prosedur:**
> Prosedur seperti instruksi *"Petunjuk Menyapu Lantai"*. Tugasnya dijalankan, lantai menjadi bersih, selesai tanpa harus membawa benda baru kembali.

### B. Fungsi
Mirip dengan prosedur, tetapi setelah selesai melakukan tugas atau perhitungan, fungsi **wajib memberikan atau mengembalikan (*return*) suatu nilai hasil akhir** kembali kepada pemanggilnya di program utama.

> **🍹 Analogi Fungsi:**
> Fungsi seperti *"Mesin Blender Buah"*. Kita memasukkan bahan baku (*input*: potongan mangga, gula, es batu), mesin memprosesnya, lalu mesin mengembalikan hasil akhir (*output/return*) berupa segelas jus mangga yang siap diminum.
