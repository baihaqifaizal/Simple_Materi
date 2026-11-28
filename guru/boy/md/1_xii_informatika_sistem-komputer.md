---
judul: "Sistem Komputer"
tanggal: "2026-11-26"
ringkasan: "Komputer bukan cuma mesin: hardware, software, dan brainware bekerja sebagai satu sistem. Kenali CPU, hierarki memori, perangkat masukan dan keluaran, piramida software, peran manusia, dan tiga hukum yang mengikat semuanya."
---

**Sistem komputer** adalah gabungan elemen fisik, logis, dan manusia yang bekerja sama menerima data, memprosesnya, menyimpan hasilnya, dan menghasilkan informasi. Kata "sistem" berarti: kalau satu komponen tidak ada atau rusak, seluruh perangkat tidak bisa berfungsi sebagaimana mestinya.

Sepanjang materi ini kamu akan menjawab empat pertanyaan besar:

- **Bagaimana komputer bekerja?**
	Semua perangkat menjalankan siklus yang sama: IPOS (Input - Process - Output - Storage).
- **Apa saja bagian fisiknya?**
	Hardware: CPU, memori, perangkat masukan-keluaran, dan bus penghubungnya.
- **Siapa yang memberi perintah pada bagian fisik?**
	Software: dari firmware paling dasar sampai aplikasi yang kamu buka setiap hari.
- **Di mana posisi manusia?**
	Brainware: orang-orang yang merancang, membangun, mengoperasikan, dan memakai sistem itu.

Sebelum masuk ke bab pertama, tonton dulu gambaran besarnya dalam satu video yang dibuat khusus untuk Informatika SMA:

:::youtube tQcb-o9pW5I

# 1. Cara Kerja Komputer

Semua perangkat komputasi di dunia, dari superkomputer sampai pembuat kopi otomatis, mengikuti siklus dasar yang sama: **IPOS (Input - Process - Output - Storage)**.

- **Input:** data masuk lewat perangkat masukan, misalnya keyboard, sensor, atau tombol.
- **Process:** CPU mengolah data itu secara matematis dan logis.
- **Output:** hasilnya keluar lewat perangkat keluaran, misalnya layar atau lampu yang menyala.
- **Storage:** data dan hasil disimpan di memori untuk dipakai lagi.

!sistem-komputer.png

> **Bayangkan ini:** Kamu menekan tombol lampu. Tekanan jarimu adalah *input*, mikrokontroler memproses sinyalnya, dan lampu yang menyala adalah *output*. Satu siklus IPOS yang sama terjadi miliaran kali per detik di dalam laptopmu.

# 2. Hardware

Hardware adalah seluruh bagian fisik komputer yang bisa disentuh, dilihat, dan diukur. Semua hardware terbagi dalam empat blok dasar: **CPU** (pengolah), **memori** (penyimpan), **perangkat masukan**, dan **perangkat keluaran** — dihubungkan oleh **bus**.

## CPU

**CPU (Central Processing Unit)** adalah otak utama pengendali eksekusi instruksi. Kalau komputer diibaratkan kota, CPU-nya adalah kantor pusat tempat semua keputusan diambil.

!cpu-die.jpg

- **ALU (Arithmetic Logic Unit)**
	Melakukan perhitungan matematika (+, -, ×, ÷) dan logika (AND, OR, NOT).
- **CU (Control Unit)**
	Mengatur lalu lintas data dan memberi perintah ke komponen lain.
- **Register**
	Memori super cepat berkapasitas sangat kecil di dalam CPU untuk menyimpan variabel sementara saat komputasi berlangsung.

Pada mikrokontroler, CPU dikemas bersama komponen lain dalam satu chip tunggal yang disebut **SoC (System on Chip)** atau **MCU (Microcontroller Unit)**.

Tonton cara kerja CPU dari dalam:

:::youtube sAFcOviV01I

## Memori

Sistem penyimpanan data terbagi menjadi memori kerja (volatile) dan memori permanen (non-volatile).

!ram-modules.jpg

- **Volatile (hilang saat listrik mati)**
	- **RAM (Random Access Memory):** tempat menyimpan program dan data yang sedang aktif dijalankan.
	- **SRAM (Static RAM):** dipakai sebagai cache pada PC atau sebagai RAM utama pada mikrokontroler karena kecepatannya sangat tinggi, namun mahal.
- **Non-Volatile (tetap ada saat listrik mati)**
	- **ROM / Flash Memory:** tempat menyimpan kode program utama (firmware atau Sistem Operasi).
	- **Storage Secondary:** SSD/HDD pada PC, eMMC/UFS pada smartphone, atau EEPROM/Flash internal pada mikrokontroler.

!sistem-penyimpanan.png

> **Coba pikirkan:** RAM itu seperti meja kerja: cepat, tapi isinya hilang begitu listrik mati. Storage itu seperti gudang: kapasitasnya besar, tapi lebih lambat. Kenapa komputer butuh keduanya, bukan salah satu saja?

## Perangkat Masukan

Alat untuk memasukkan data dari luar ke dalam sistem.

- **Komputer/HP:** keyboard, mouse, touchscreen, mikrofon, kamera.
- **Mikrokontroler:** tombol push-button, sensor suhu, sensor jarak, sensor potensio (analog).

## Perangkat Keluaran

Alat untuk menampilkan atau menyampaikan hasil olahan sistem ke dunia luar.

- **Komputer/HP:** monitor display, speaker, printer.
- **Mikrokontroler:** LED, layar OLED/LCD I2C, buzzer suara, motor DC/servo, relay.

!input-output.png

## Bus dan Protokol

Hardware tidak bekerja sendiri-sendiri; mereka dihubungkan oleh jalur komunikasi data yang disebut **bus**. *Parallel Bus* mengirim banyak bit sekaligus dan sangat cepat (PCIe, DDR), sedangkan *Serial Bus* mengirim bit demi bit secara berurutan dan lebih efisien (USB, Thunderbolt).

- **Analogi sederhana**
	Parallel bus itu seperti jalan tol banyak lajur: banyak mobil (bit) bergerak bersamaan. Serial bus seperti jalan satu lajur tapi mobilnya super kencang: bit berjalan bergantian, namun kecepatan tinggi membuat totalnya tetap efisien.

!sistem-bus.png

## Von Neumann vs Harvard

Dua cara mengatur memori di dalam komputer:

| Arsitektur | Cara Kerja | Dipakai Di |
| :--- | :--- | :--- |
| **Von Neumann** | Program dan data disimpan dalam satu memori yang sama | PC, laptop, smartphone |
| **Harvard** | Memori program dan memori data terpisah, sehingga CPU bisa mengambil keduanya sekaligus | Mikrokontroler (Arduino, ESP32) |

!arsitektur-komputer.png

> **Coba pikirkan:** Kenapa mikrokontroler memakai arsitektur Harvard, sedangkan laptop memakai Von Neumann? Petunjuknya: mikrokontroler hanya menjalankan satu program yang sama berulang-ulang.

# 3. Software

Software adalah sekumpulan instruksi, data, atau program terstruktur yang memberi tahu hardware apa yang harus dilakukan. Hardware tanpa software ibarat tubuh tanpa jiwa.

## Hirarki Software

Lapisan software tersusun seperti piramida: makin ke atas makin dekat dengan manusia, makin ke bawah makin dekat dengan mesin.

| Lapisan | Isi | Contoh |
| :--- | :--- | :--- |
| **Level 4: Aplikasi** | Program yang dipakai pengguna | Browser, game, WhatsApp |
| **Level 3: Sistem Operasi** | Pengelola sumber daya | Windows, Linux, Android, FreeRTOS |
| **Level 2: Driver / HAL** | Jembatan hardware dan software | Driver USB, `digitalWrite(13, HIGH)` |
| **Level 1: Firmware** | Perangkat lunak paling dasar | BIOS / UEFI, bootloader Arduino |
| **Level 0: Hardware** | Komponen fisik | Transistor, silikon |

!hierarki-software.png

## Firmware dan Bootloader

Software paling dasar di memori non-volatile. Tugasnya menghidupkan dan menginisialisasi hardware. Di PC namanya BIOS/UEFI, di mikrokontroler namanya bootloader.

## Driver dan HAL

Driver adalah penerjemah antara OS dan hardware. HAL (*Hardware Abstraction Layer*) menyembunyikan kerumitan kode mesin agar ramah manusia: tanpa HAL kamu harus menulis alamat register, dengan HAL cukup `digitalWrite(13, HIGH)` dan lampu LED menyala.

!lapisan-software.png

## Sistem Operasi

OS bertindak sebagai pengelola sumber daya (*Resource Manager*) seluruh sistem komputer.

- **General Purpose OS (GPOS - Windows, Linux, Android, macOS)**
	Dirancang untuk multitasking berat, efisiensi ruang, dan antarmuka kaya visual. Memakai *Non-Deterministic Scheduling* (waktu respon tidak dijamin presisi hingga milidetik).
- **Real-Time Operating System (RTOS - FreeRTOS, VxWorks)**
	Dipakai pada sistem tertanam atau mikrokontroler mahir (rem ABS mobil, drone, alat medis). Bersifat *Deterministic*: menjamin tugas selesai tepat waktu hingga skala mikrodetik.
- **Bare-Metal Programming (Tanpa OS)**
	Pemrograman langsung pada mikrokontroler sederhana (misal Arduino dasar). Program berjalan dalam loop tak berujung (*Infinite Loop*) berupa `void setup()` dan `void loop()`.

!sistem-software.png

> **Coba pikirkan:** Kenapa rem ABS mobil memakai RTOS, bukan Windows? Apa yang terjadi kalau pengereman terlambat sepersekian detik karena OS sedang sibuk membuka aplikasi lain?

# 4. Brainware

Brainware adalah manusia yang terlibat dalam merancang, membangun, mengoperasikan, memelihara, dan memanfaatkan sistem komputer.

## Peran Brainware

1. **System Architect dan Hardware Engineer**
	Merancang arsitektur papan sirkuit (PCB), memilih chip CPU/MCU yang sesuai, dan merancang topologi komunikasi data.
2. **Firmware dan Embedded Software Engineer**
	Menulis kode tingkat rendah (C/C++, Assembly) untuk mengendalikan register, sensor, dan komunikasi perangkat tertanam.
3. **Software dan Application Developer**
	Menulis aplikasi tingkat atas (Python, Java, C#, JS) yang berinteraksi dengan manusia atau sistem cloud.
4. **System Administrator dan DevOps**
	Menjaga keandalan sistem, server, keamanan jaringan, dan manajemen pembaruan software.
5. **End User (Pengguna Akhir)**
	Menggunakan hasil akhir sistem komputer untuk mendukung pekerjaan sehari-hari.

!sistem-brainware.png

## Antarmuka dengan Komputer

Brainware berinteraksi dengan hardware dan software lewat antarmuka:

- **GUI (Graphical User Interface):** jendela visual, ikon, tombol pada monitor PC/HP.
- **CLI (Command Line Interface):** teks perintah berbasis terminal.
- **Physical HMI (Human-Machine Interface):** layar sentuh industri, tombol panel, indikator LED pada mesin cuci/mobil.
- **Serial Telemetry Interface:** layar monitor serial (misal Arduino Serial Monitor) untuk inspeksi logika perangkat mikrokontroler.

!sistem-hci.png

# 5. Satu Tugas, Tiga Perangkat

Mari kita lihat bagaimana keempat pilar bekerja dalam 3 perangkat yang berbeda untuk menyelesaikan tugas yang serupa: **menyalakan lampu ketika tombol ditekan**.

## PC Windows

1. **Brainware:** pengguna mengklik ikon "Lampu ON" di aplikasi Smart Home menggunakan mouse.
2. **Hardware Input:** mouse mengirim sinyal pergerakan dan klik melalui bus USB ke CPU.
3. **Software:** driver USB menangani interupsi hardware, OS Windows meneruskan pesan klik ke aplikasi Smart Home, lalu aplikasi mengirim perintah data melalui kartu Wi-Fi.
4. **Hardware Output:** kartu Wi-Fi memancarkan gelombang radio ke jaringan.
5. **Sistem:** seluruh proses melibatkan ribuan lapisan abstraksi software dan miliaran transistor.

!sistem-dekstop.png

## Arduino

!arduino-uno.jpg

1. **Brainware:** teknisi menekan sakelar push button fisik yang terhubung ke pin D2.
2. **Hardware Input:** perubahan tegangan listrik dari 5V ke 0V (Low) terjadi pada pin GPIO D2.
3. **Software:** kode C++ membaca kondisi register dan mengubah register output:

```cpp
if (digitalRead(2) == LOW) {
  digitalWrite(13, HIGH);
}
```

4. **Hardware Output:** pin D13 mengeluarkan tegangan 5V yang menyalakan lampu LED.
5. **Sistem:** sangat cepat (hitungan mikrodetik), efisien, tanpa OS, langsung mengeksekusi hardware.

!sistem-baremetal.png

## ESP32

!esp32-board.jpg

1. **Brainware:** pengguna menekan tombol via aplikasi HP atau sakelar fisik.
2. **Software (Dual Layer):** RTOS pada ESP32 membagi tugas: Core 0 mengurus komunikasi Wi-Fi/MQTT, Core 1 mengurus pemrosesan logika tombol.
3. **Hardware:** SoC ESP32 memproses data dari Wi-Fi sekaligus pin input.
4. **Output:** pin GPIO mengaktifkan komponen relay untuk menyalakan lampu daya tinggi 220V.

!sistem iot.png

> **Coba pikirkan:** PC melewati ribuan lapisan abstraksi untuk tugas yang sama, Arduino menyelesaikannya dalam tiga langkah. Keduanya benar, tinggal pilih yang sesuai dengan kebutuhan. Kapan kamu butuh PC, dan kapan cukup Arduino?

# 6. Perbandingan

> **Bayangkan ini:** Restoran adalah analogi sistem komputer. Hardware adalah dapur dan kompornya, software adalah buku resep dan SOP-nya, brainware adalah koki, pelayan, dan pelanggannya, dan sistem adalah operasional restoran itu sendiri yang membuat pesanan menjadi makanan siap makan.

| Komponen Sistem | Analogi Restoran | Fungsi dalam Sistem |
| :--- | :--- | :--- |
| **Hardware** | Dapur, kompor, bahan makanan, piring | Elemen fisik tempat proses terjadi. |
| **Software** | Buku resep dan Standar Operasional (SOP) | Aturan logis tentang cara mengolah input menjadi output. |
| **Brainware** | Koki, pelayan, dan pelanggan | Pengendali, pembuat, dan penikmat hasil proses. |
| **Sistem** | Operasional keseluruhan restoran | Alur kerja yang membuat pesanan pelanggan bisa menjadi makanan siap makan. |

!konsep-sistem.png

| Kriteria Sistem | Komputer Desktop / Server | Smartphone Modern | Mikrokontroler (ESP32/Arduino) |
| :--- | :--- | :--- | :--- |
| **Arsitektur CPU** | x86-64 (Intel/AMD) / ARM64 | ARM64 / RISC-V | AVR (8-bit) / Xtensa 32-bit / ARM Cortex-M |
| **Frekuensi Clock** | 2,5–5,5 GHz | 1,8–3,4 GHz | 16–240 MHz |
| **Kapasitas RAM** | 8–128 GB (DDR4/DDR5) | 4–16 GB (LPDDR5) | 2 KB (Arduino)–520 KB (ESP32) |
| **Penyimpanan Kode** | SSD NVMe / HDD (SATA) | Flash Memory (UFS/eMMC) | Internal Flash (32KB–16MB) |
| **Sistem Operasi** | Windows, Linux, macOS | Android, iOS | Bare-Metal / FreeRTOS |
| **Interaksi I/O Utama** | Monitor, keyboard, PCIe | Touchscreen, sensor motion | GPIO pin, sensor serial, relay |
| **Sumber Daya** | Listrik AC 220V (100W–1000W) | Baterai Li-ion (5W–15W) | Baterai/USB (0,05W–1W) |

Tiga hukum utama sistem komputer:

1. **Prinsip Abstraksi:** semakin tinggi tingkatan software (aplikasi visual), semakin mudah dipahami manusia, tetapi semakin jauh dari kontrol langsung hardware.
2. **Prinsip Keterbatasan Hardware:** software sejago apa pun tidak dapat melampaui batasan fisik hardware (kapasitas memori, batas frekuensi clock, dan jumlah arus listrik).
3. **Prinsip Human Centric:** seanggih apa pun hardware dan software dirancang, kinerjanya dinilai dari sejauh mana sistem tersebut menyelesaikan masalah atau membantu Brainware (manusia).

**Tantangan Cepat: Lacak Satu Ketukan**

Pilih satu tindakan sederhana, misalnya mengetik satu huruf di keyboard atau mengetuk ikon aplikasi di HP. Lacak perjalanannya lewat tabel ini:

| Tahap | Apa yang terjadi? | Komponen apa? |
| :--- | :--- | :--- |
| Input | | |
| Process | | |
| Output | | |
| Storage | | |

Lalu jawab: di tahap mana brainware berperan, di tahap mana software berperan, dan apa yang terjadi kalau salah satu komponennya rusak?
