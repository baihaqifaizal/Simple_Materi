---
judul: "Sistem Komputer"
tanggal: "2026-11-26"
ringkasan: "Komputer bukan cuma mesin: hardware, software, dan brainware bekerja sebagai satu sistem. Kenali CPU dan bus, piramida software, peran manusia, dan tiga hukum yang mengikat semuanya."
---

**Sistem komputer** adalah gabungan elemen fisik, logis, dan manusia yang bekerja sama menerima data, memprosesnya, menyimpan hasilnya, dan menghasilkan informasi. Kata "sistem" berarti: kalau satu komponen tidak ada atau rusak, seluruh perangkat tidak bisa berfungsi sebagaimana mestinya.

# 1. Cara Kerja Komputer

Semua perangkat komputasi di dunia, dari superkomputer sampai pembuat kopi otomatis, mengikuti siklus dasar yang sama: **IPOS (Input - Process - Output - Storage)**.

- **Input:** data masuk lewat perangkat masukan, misalnya keyboard, sensor, atau tombol.
- **Process:** CPU mengolah data itu secara matematis dan logis.
- **Output:** hasilnya keluar lewat perangkat keluaran, misalnya layar atau lampu yang menyala.
- **Storage:** data dan hasil disimpan di memori untuk dipakai lagi.

> **Bayangkan ini:** Kamu menekan tombol lampu. Tekanan jarimu adalah *input*, mikrokontroler memproses sinyalnya, dan lampu yang menyala adalah *output*. Satu siklus IPOS yang sama terjadi miliaran kali per detik di dalam laptopmu.

# 2. Hardware

Hardware adalah seluruh bagian fisik komputer yang bisa disentuh, dilihat, dan diukur. Semua hardware terbagi dalam empat blok dasar, dan otaknya adalah **CPU (Central Processing Unit)**:

<img src="https://pic.rmb.bdstatic.com/bjh/down/35d468f15b36e3dcd8d6c0875cc278e4.png" alt="Prosesor CPU diangkat dari soketnya di atas motherboard hijau" />

- **ALU (Arithmetic Logic Unit)**
	Melakukan perhitungan matematika (+, -, ×, ÷) dan logika (AND, OR, NOT).
- **CU (Control Unit)**
	Mengatur lalu lintas data dan memberi perintah ke komponen lain.
- **Register**
	Memori super cepat berkapasitas sangat kecil di dalam CPU untuk menyimpan variabel sementara saat komputasi berlangsung.

Pada mikrokontroler, CPU dikemas bersama komponen lain dalam satu chip tunggal yang disebut **SoC (System on Chip)** atau **MCU (Microcontroller Unit)**.

Komponen berkomunikasi lewat **bus**: *Parallel Bus* mengirim banyak bit sekaligus dan sangat cepat (PCIe, DDR), sedangkan *Serial Bus* mengirim bit demi bit secara berurutan dan lebih efisien (USB, Thunderbolt).

Tonton cara kerja CPU dari dalam, dari Crash Course:

:::youtube FZGugFqdr60

| Kriteria | PC / Server | Smartphone | Mikrokontroler |
| :--- | :--- | :--- | :--- |
| **Arsitektur CPU** | x86-64 / ARM64 | ARM64 | AVR / ARM Cortex-M |
| **Frekuensi Clock** | 2,5–5,5 GHz | 1,8–3,4 GHz | 16–240 MHz |
| **RAM** | 8–128 GB | 4–16 GB | 2 KB–520 KB |
| **Sistem Operasi** | Windows, Linux | Android, iOS | Bare-Metal / FreeRTOS |

## Memori dan Penyimpanan

CPU butuh tempat menyimpan data yang sedang dikerjakan dan data yang disimpan lama. Tiga jenis memori ini punya peran yang berbeda:

<img src="https://img.myloview.com/murals/electronic-collection-computer-random-access-memory-ram-modu-700-70835938.jpg" alt="Kepingan memori RAM hijau dengan chip hitam dan kontak emas di tepinya" />

- **RAM (Random Access Memory)**
	Meja kerja CPU: cepat, tapi isinya hilang begitu listrik mati. Semakin besar RAM, semakin banyak aplikasi bisa dibuka bersamaan.
- **ROM / Flash**
	Buku resep yang tersimpan: isinya tidak hilang saat listrik mati. Di sinilah firmware dan sistem operasi disimpan.
- **Storage (SSD / HDD)**
	Gudang penyimpanan: kapasitasnya paling besar, tapi lebih lambat dari RAM. SSD jauh lebih cepat dari HDD karena tidak punya bagian yang bergerak.

> **Coba pikirkan:** HP-mu punya RAM 8 GB, sedangkan Arduino hanya 2 KB. Kenapa Arduino tetap bisa bekerja dengan baik untuk menyalakan lampu dan membaca sensor?

# 3. Software

Software adalah sekumpulan instruksi yang memberi tahu hardware apa yang harus dilakukan. Hardware tanpa software ibarat tubuh tanpa jiwa. Lapisan software tersusun seperti piramida:

| Lapisan | Isi | Contoh |
| :--- | :--- | :--- |
| **Level 4: Aplikasi** | Program yang dipakai pengguna | Browser, game, WhatsApp |
| **Level 3: Sistem Operasi** | Pengelola sumber daya | Windows, Linux, Android, FreeRTOS |
| **Level 2: Driver / HAL** | Jembatan hardware dan software | Driver USB, `digitalWrite(13, HIGH)` |
| **Level 1: Firmware** | Perangkat lunak paling dasar | BIOS / UEFI, bootloader Arduino |
| **Level 0: Hardware** | Komponen fisik | Transistor, silikon |

- **Firmware dan Bootloader**
	Software paling dasar di memori non-volatile. Tugasnya menghidupkan dan menginisialisasi hardware. Di PC namanya BIOS/UEFI, di mikrokontroler namanya bootloader.
- **Driver dan HAL (Hardware Abstraction Layer)**
	Driver adalah penerjemah antara OS dan hardware. HAL menyembunyikan kerumitan kode mesin agar ramah manusia: tanpa HAL kamu harus menulis alamat register, dengan HAL cukup `digitalWrite(13, HIGH)` dan lampu LED menyala.
- **Sistem Operasi**
	OS bertindak sebagai pengelola sumber daya. **GPOS** (Windows, Linux, Android) dirancang untuk multitasking berat dan tampilan kaya visual. **RTOS** (FreeRTOS, VxWorks) dipakai di sistem tertanam seperti rem ABS mobil dan alat medis karena menjamin tugas selesai tepat waktu sampai skala mikrodetik. **Bare-Metal** berarti tanpa OS sama sekali, program berjalan dalam loop tak berujung `void setup()` dan `void loop()`.

> **Coba pikirkan:** Kenapa rem ABS mobil memakai RTOS, bukan Windows? Apa yang terjadi kalau pengereman terlambat sepersekian detik karena OS sedang sibuk membuka aplikasi lain?

# 4. Brainware

Brainware adalah manusia di balik sistem, dengan lima peran utama:

- **System Architect dan Hardware Engineer:** merancang arsitektur PCB dan memilih chip yang sesuai.
- **Firmware dan Embedded Engineer:** menulis kode tingkat rendah (C/C++, Assembly) untuk sensor dan perangkat tertanam.
- **Software dan Application Developer:** menulis aplikasi tingkat atas (Python, Java, JavaScript) yang berinteraksi dengan manusia atau cloud.
- **System Administrator dan DevOps:** menjaga keandalan sistem, server, keamanan jaringan, dan pembaruan.
- **End User:** memakai hasil akhir sistem untuk mendukung pekerjaan sehari-hari.

Manusia berinteraksi dengan komputer lewat empat cara: **GUI** (jendela visual, ikon, tombol), **CLI** (teks perintah di terminal), **Physical HMI** (layar sentuh industri, tombol panel, LED), dan **Serial Telemetry** (monitor serial, misalnya Arduino Serial Monitor).

## Satu Tugas, Tiga Perangkat

Tugas yang sama, menyalakan lampu saat tombol ditekan, dikerjakan tiga perangkat dengan cara yang sangat berbeda:

| Perangkat | Brainware | Hardware | Software |
| :--- | :--- | :--- | :--- |
| **PC Windows** | Klik ikon "Lampu ON" dengan mouse | Sinyal lewat USB, perintah dikirim lewat Wi-Fi | Driver USB, Windows, aplikasi Smart Home |
| **Arduino** | Tekan push button fisik di pin D2 | Tegangan berubah 5V ke 0V | Kode C++ langsung, LED menyala |
| **ESP32 (IoT)** | Tekan tombol di HP atau saklar fisik | SoC memproses Wi-Fi dan pin sekaligus | RTOS: Core 0 urus Wi-Fi, Core 1 urus logika, lalu relay menyalakan lampu 220V |

PC melewati ribuan lapisan abstraksi dan miliaran transistor untuk tugas yang sama. Arduino menyelesaikannya dengan tiga langkah. Keduanya benar, tinggal pilih yang sesuai dengan kebutuhan.

> **Bayangkan ini:** Restoran adalah analogi sistem komputer. Hardware adalah dapur dan kompornya, software adalah buku resep dan SOP-nya, brainware adalah koki, pelayan, dan pelanggannya, dan sistem adalah operasional restoran itu sendiri yang membuat pesanan menjadi makanan siap makan.

Tiga hukum yang mengikat semuanya:

1. **Prinsip Abstraksi:** semakin tinggi tingkatan software, semakin mudah dipahami manusia, tetapi semakin jauh dari kontrol langsung hardware.
2. **Prinsip Keterbatasan Hardware:** software sejago apa pun tidak bisa melampaui batasan fisik hardware, seperti kapasitas memori dan frekuensi clock.
3. **Prinsip Human Centric:** seanggih apa pun sistem dirancang, kinerjanya dinilai dari sejauh mana ia menyelesaikan masalah manusia.

**Tantangan Cepat: Kartu Spesifikasi**

Ambil HP-mu sendiri dan isi kartu ini (cek di Pengaturan > Tentang Ponsel):

| Komponen | Spesifikasimu | Lapisan apa? |
| :--- | :--- | :--- |
| CPU | | Hardware |
| RAM | | Hardware |
| Penyimpanan | | Hardware |
| Sistem Operasi | | Software |
| 3 aplikasi favorit | | Software |

Terakhir, jawab: kalau RAM HP-mu penuh, komponen apa yang pertama kali terasa lambat, dan kenapa?
