---
judul: "Aliran Suara"
tanggal: "2026-11-26"
ringkasan: "Suara mengalir seperti air dalam pipa: dari mikrofon ke mixer, lalu ke speaker. Kenali kabelnya, pahami balanced dan unbalanced, dan lacak sumbatannya."
---

Logika dasar paling penting dalam dunia audio adalah **Signal Flow**, alur perjalanan sinyal suara. Bayangkan sinyal suara seperti aliran air di dalam pipa. Jika air tidak keluar di ujung kran, kita harus melacak sumbatan itu dari hulu ke hilir, bukan menebak-nebak.

> **Bayangkan ini:** Mikrofon adalah sumber mata air, mixer adalah bak penampung yang mengatur aliran, dan speaker adalah kran di ujung pipa. Kalau kran tidak mengeluarkan air, masalahnya bisa di sumbernya, di baknya, atau di pipanya. Satu-satunya cara menemukannya adalah memeriksa dari hulu ke hilir.

# 1. Input, Proses, Output

Alur wajib audio selalu sama, dari yang paling sederhana sampai sound system panggung besar:

- **Input (sumber air / suara)**
	Alat yang menangkap atau menghasilkan getaran suara asli, lalu mengubahnya menjadi sinyal listrik. Contoh: mikrofon (menangkap suara vokal), gitar akustik-elektrik, atau smartphone dan laptop yang memutar lagu.
- **Proses (bak penampung dan pengatur)**
	Alat yang menampung, mencampur, mengubah warna suara (EQ), dan memperkuat sinyal listrik dari input. Contoh: mixer audio, equalizer eksternal, dan amplifier (penguat daya).
- **Output (ujung kran / semburan)**
	Alat yang mengubah kembali sinyal listrik yang telah diproses menjadi getaran suara udara yang bisa didengar telinga. Contoh: speaker aktif, speaker pasif, atau headphone.

<img src="https://www1.wellesley.edu/sites/default/files/assets/departments/art/images/audiorecording-mixer.jpg" alt="Mixer audio profesional dengan deretan fader dan tombol" />

Tonton cara mengatur mixer dari nol, dari colokan input sampai speaker, ini:

:::youtube 3nhk0CD_NKg

## Sound System Mati Total

Gunakan hukum pipa air ini. Periksa satu per satu, dari Input ke Output:

1. Apakah inputnya sudah berbunyi?
2. Apakah mixernya menyala dan indikator lampunya naik?
3. Apakah kabel ke speaker sudah tersambung?

Selesaikan urutan pemeriksaan satu per satu. Jangan melompat ke speaker dulu sebelum memastikan mikrofon dan mixernya hidup.

> **Coba pikirkan:** Acara sekolah dimulai lima menit lagi dan speaker tidak bersuara. Apa hal pertama yang kamu periksa, dan kenapa harus itu dulu?

# 2. Mengenal Kabel dan Colokan

Siswa harus mengenali fungsi dan nama asli konektor audio agar tidak salah pasang dan bisa berkomunikasi dengan baik saat setup.

## Kabel XLR

!kabel-xlr.png

Memiliki tiga pin silinder di dalamnya (konektor laki-laki atau male) atau tiga lubang bulat (konektor perempuan atau female). Ini adalah kabel standar wajib untuk mikrofon vokal. Keunggulannya sangat kuat dan mampu mengunci rapat pada lubang colokan sehingga tidak mudah terlepas.

## Jack 6,5 mm

!kabel.png

Konektor berukuran besar diameter 6,5 mm yang biasa digunakan untuk instrumen musik seperti gitar listrik, bass, keyboard, atau output mixer.

- **Jack TS (Mono):** Hanya memiliki 1 garis hitam di ujungnya, digunakan untuk gitar atau bass.
- **Jack TRS (Stereo / Balanced):** Memiliki 2 garis hitam di ujungnya, digunakan untuk headphone atau jalur sinyal antar-alat.

## Jack 3,5 mm

!kabel-ax.png

Konektor berukuran kecil diameter 3,5 mm, persis seperti colokan earphone pada handphone lama atau laptop. Digunakan untuk memasukkan musik latar dari HP atau laptop ke dalam mixer.

## Kabel RCA

!rca.png

Kabel berpasangan yang ujung konektornya berbentuk bulat silinder kecil dengan pin menonjol di tengah, biasanya berwarna **merah (jalur kanan / Right)** dan **putih (jalur kiri / Left)**. Sering ditemukan di bagian belakang DVD player, TV, atau input aux mixer audio rumahan.

- **Cara mengingatnya**
	Hitung garis hitamnya: 1 garis berarti TS mono, 2 garis berarti TRS. Dan ingat, XLR itu yang mengunci dengan bunyi "klik", jadi kalau colokanmu tidak berbunyi klik, kemungkinan itu bukan XLR.

> **Coba pikirkan:** Kamu memegang satu kabel jack dan melihat ada 2 garis hitam di ujungnya. Apakah kabel itu untuk gitar atau untuk headphone? Kenapa?

# 3. Balanced vs Unbalanced

Pernahkah kamu mendengar suara dengung konstan (hum atau buzz) yang mengganggu dari speaker saat kabel gitar ditarik sangat panjang? Itu masalah jenis transmisi sinyal.

- **Sinyal Unbalanced**
	Menggunakan kabel berinti tunggal, seperti kabel jack TS gitar. Kabel ini bertindak seperti antena: jika panjangnya melebihi 5 meter, kabel mulai menangkap radiasi listrik di sekitarnya, dari kabel listrik lampu, kipas angin, atau AC. Akibatnya speaker mengeluarkan suara dengung parasit (hum).
- **Sinyal Balanced**
	Menggunakan kabel berinti ganda ditambah pelindung khusus, seperti kabel XLR mikrofon. Sistem balanced punya teknologi pembatalan dengung alami: sinyal dengung yang masuk di sepanjang perjalanan kabel otomatis dihancurkan di ujung konektor. Hasilnya suara tetap bersih walaupun kabel ditarik sepanjang 20 hingga 50 meter.

| | Unbalanced | Balanced |
| :--- | :--- | :--- |
| **Isi kabel** | 1 inti sinyal + ground | 2 inti sinyal + ground pelindung |
| **Panjang aman** | Maksimal 3–5 meter | 20–50 meter tetap bersih |
| **Contoh kabel** | Jack TS gitar, RCA | XLR mikrofon, TRS balanced |
| **Musuhnya** | Dengung (hum) dari listrik sekitar | Hampir tidak ada |

Tonton penjelasan balanced dan unbalanced ini, kenapa yang satu berdengung dan yang lain tidak:

:::youtube g7Pd6NdgX80

> **Golden rule kabel:** Gunakan kabel XLR (Balanced) untuk semua jalur mikrofon atau kabel panjang antar-perangkat. Batasi penggunaan kabel jack TS gitar (Unbalanced) maksimal sepanjang 3–5 meter saja, dari sumber instrumen ke colokan terdekat.

**Tantangan Cepat: Simulasi Darurat, Lacak Sumbatannya**

Bayangkan ini: pentas seni sekolah dimulai 5 menit lagi. Vokalis sudah memegang mikrofon, tapi speaker tidak mengeluarkan suara sama sekali. Kamu adalah teknisi hari itu. Tulis langkah pemeriksaanmu dari hulu ke hilir, dalam urutan yang benar, dengan 5 langkah ini:

1. **Input:** Apa yang kamu periksa di mikrofon dan kabelnya?
2. **Mixer:** Lampu indikator apa yang harus kamu lihat, dan apa artinya kalau lampunya tidak menyala?
3. **Kabel:** Kabel mana yang paling mungkin lepas, dan bagaimana kamu memeriksanya tanpa mencabut semuanya?
4. **Output:** Apa yang kamu periksa di speaker dan amplifiernya?
5. **Diagnosis:** Setelah kelima langkah itu, tulis satu kalimat: menurutmu sumbatannya ada di mana, dan apa satu hal yang kamu lakukan untuk memperbaikinya?
