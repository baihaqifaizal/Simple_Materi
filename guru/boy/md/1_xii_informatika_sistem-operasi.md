---
judul: "Sistem Operasi"
tanggal: "2026-11-26"
ringkasan: "Sistem Operasi adalah manajer lalu lintas antara aplikasi dan hardware: kenali OS di PC, HP, dan mikrokontroler, cara kode diterjemahkan menjadi program, dan peta bahasa pemrogramannya."
---

Hardware (CPU, RAM, Storage) hanyalah tumpukan komponen elektronik yang tidak punya arti tanpa software. Software adalah instruksi logis yang memberi tahu hardware apa yang harus dilakukan. Di tengah-tengahnya berdiri **Sistem Operasi (OS)**, seperti manajer lalu lintas yang mengatur semua kendaraan di jalan.

Di materi ini kamu akan menjawab empat pertanyaan:

- **Apa yang dikerjakan OS di tiap perangkat?**
	OS di laptop, HP, dan mikrokontroler ternyata tidak sama — kebutuhannya berbeda.
- **Bagaimana kode berubah menjadi program?**
	Melalui penerjemah: compiler, interpreter, atau kombinasi keduanya.
- **Bahasa apa yang cocok untuk tugas apa?**
	Pemetaan bahasa pemrograman utama dan ranah penggunaannya.
- **Apa isi ekosistem tiap perangkat?**
	Ringkasan OS, RAM, bahasa, dan penerjemah kode per perangkat.

Dalam hirarki komputer, software terbagi menjadi dua lapisan utama:

| Lapisan | Isi | Contoh |
| :--- | :--- | :--- |
| **Aplikasi** | Program yang dipakai pengguna | Game, browser, aplikasi |
| **Sistem Operasi** | Manajemen memori, driver, scheduler, kernel | Windows, Android, FreeRTOS |
| **Hardware** | Komponen fisik | CPU, RAM, storage, pin I/O |

!software-anatomi.png

# 1. OS di Setiap Perangkat

OS bertindak sebagai manajer lalu lintas atau jembatan penerjemah antara aplikasi pengguna dan hardware fisik. Setiap perangkat punya OS yang berbeda, karena kebutuhannya berbeda.

## Komputer dan Laptop

- **Karakteristik:** fokus pada daya komputasi tinggi, multitasking berat, dan fleksibilitas akses sistem file.
- **Contoh OS:** Windows, macOS, Linux (Ubuntu, Debian, Arch).
- **Peran OS:** mengatur alokasi RAM belasan Gigabyte, mengelola thread CPU untuk banyak aplikasi sekaligus, serta menyediakan antarmuka grafis (GUI) dan command line (CLI).

## Smartphone dan Tablet

- **Karakteristik:** fokus pada efisiensi daya baterai, keamanan tinggi (*sandboxing* aplikasi), sentuhan layar, dan sensor terintegrasi (GPS, gyroscope, kamera).
- **Contoh OS:** Android (berbasis kernel Linux), iOS.
- **Peran OS:** mengelola mode sleep/standby chip SoC secara agresif agar baterai hemat, serta mengontrol hak akses aplikasi terhadap hardware (misalnya izin kamera atau lokasi).

## Mikrokontroler dan IoT

- **Karakteristik:** memakai memori sangat terbatas (RAM mulai dari hitungan Kilobyte hingga Megabyte) dan tidak membutuhkan antarmuka layar yang rumit.
- **Tanpa OS (Bare-Metal):** pada mikrokontroler dasar seperti Arduino (ATmega328P), tidak ada Sistem Operasi sama sekali. Program langsung diunggah ke memori flash dan dijalankan secara berurutan dalam loop tanpa henti.
- **RTOS (Real-Time Operating System):** pada chip yang lebih canggih seperti ESP32 atau STM32, dipakai OS khusus yang sangat ringan seperti FreeRTOS atau Zephyr. RTOS mengelola *task scheduling* (tugas yang harus selesai tepat dalam hitungan mikrodetik) tanpa beban (*overhead*) antarmuka visual.

> **Coba pikirkan:** Kenapa HP-mu butuh izin khusus sebelum aplikasi boleh memakai kamera, sedangkan di laptop aplikasi bisa langsung mengakses webcam? Apa yang dijaga OS di sini?

# 2. Compiler vs Interpreter

CPU sejatinya hanya mengerti **kode mesin**, deretan angka biner 0 dan 1 yang mewakili sinyal listrik (High/Low). Manusia tidak menulis program memakai kode biner, melainkan memakai bahasa pemrograman yang lebih mudah dibaca. Untuk mengubah kode buatan manusia (*source code*) menjadi instruksi yang dipahami hardware, dibutuhkan penerjemah: **Compiler** atau **Interpreter**.

Kode Sumber → Penerjemah (Compiler / Interpreter) → Kode Mesin → Program Berjalan

!interpreter-compiler.png

## Compiler

- **Cara kerja:** mengubah seluruh baris kode sumber menjadi satu file biner (misalnya `.exe` di Windows, `.apk` di Android, atau `.hex` pada mikrokontroler) sebelum program dijalankan.
- **Keunggulan:** eksekusi sangat cepat dan efisien karena CPU langsung membaca instruksi mesin tanpa perlu menerjemahkan ulang saat program berjalan.
- **Kelemahan:** proses kompilasi memakan waktu, dan hasil kompilasi bersifat *platform-specific* (file `.exe` Windows tidak bisa dijalankan di Android atau mikrokontroler).
- **Contoh bahasa:** C, C++, Rust, Go, Swift.

## Interpreter

- **Cara kerja:** program penerjemah membaca kode sumber baris demi baris, menerjemahkannya ke kode mesin saat itu juga, lalu langsung mengeksekusinya.
- **Keunggulan:** sangat fleksibel, mudah diuji coba (*debugging* cepat), dan kode yang sama dapat berjalan di berbagai platform selama platform itu memiliki penerjemahnya.
- **Kelemahan:** performa eksekusi lebih lambat dibandingkan hasil kompilasi langsung karena ada beban proses penerjemahan secara *real-time*.
- **Contoh bahasa:** Python, JavaScript, PHP, Ruby.

## Hibrida

Beberapa bahasa modern memakai kombinasi keduanya. Kode sumber diubah dulu menjadi **bytecode** (kode perantara), lalu dijalankan di atas **Virtual Machine** (seperti JVM pada Java/Kotlin) yang memakai teknik **JIT (Just-In-Time)** untuk mengeksekusi kode secara cepat. Contoh bahasa: Java, Kotlin, C# (.NET).

| | Compiler | Interpreter |
| :--- | :--- | :--- |
| **Cara kerja** | Terjemahkan semua dulu, baru jalankan | Terjemahkan baris demi baris sambil jalan |
| **Kecepatan eksekusi** | Cepat | Lebih lambat |
| **Mudah diuji coba** | Harus kompilasi ulang tiap perubahan | Langsung lihat hasilnya |
| **Pindah platform** | Harus dikompilasi ulang | Kode yang sama jalan di mana saja |
| **Contoh bahasa** | C, C++, Rust, Go | Python, JavaScript, PHP |

Tonton penjelasan perbedaan keduanya dengan contoh sederhana:

:::youtube gCBysZKiU3Y

> **Coba pikirkan:** Compiler seperti menerjemahkan seluruh buku sebelum dibaca, interpreter seperti penerjemah lisan yang menerjemahkan kalimat demi kalimat saat pembicara berbicara. Untuk membuat game yang butuh kecepatan tinggi, mana yang lebih cocok, dan kenapa?

# 3. Bahasa Pemrograman

Setiap bahasa punya "kampung halamannya" sendiri: ada yang ahli mengendalikan hardware, ada yang jago mengolah data, ada yang paling nyaman untuk membangun aplikasi HP.

!source-code.png

Berikut pemetaan bahasa pemrograman utama, ranah penggunaannya, serta jenis perangkat target tempat bahasa tersebut beroperasi:

| Bahasa | Dipakai Untuk | Perangkat Target |
| :--- | :--- | :--- |
| **C dan C++** | Kernel OS, device driver, game engine (Unreal Engine), kontrol register hardware | Mikrokontroler, PC, konsol game |
| **Python** | Analisis data, AI/ML, otomatisasi skrip, backend web; MicroPython untuk IoT | PC, server, mikrokontroler |
| **Java dan Kotlin** | Aplikasi Android native (Kotlin), sistem enterprise dan backend perbankan (Java) | Android, PC, server |
| **Swift** | Aplikasi native di seluruh ekosistem Apple | iPhone, iPad, Mac, Apple Watch |
| **JavaScript dan TypeScript** | Situs web interaktif (front-end), server (Node.js), aplikasi multiplatform (React Native, Electron) | Browser, HP, server |
| **C#** | Aplikasi desktop Windows, backend enterprise Microsoft, game Unity | PC Windows, HP, konsol game |
| **Assembly** | Bagian paling krusial OS, bootloader, optimasi tingkat mikro | Semua mikroprosesor |

> **Coba pikirkan:** Satu bahasa bisa dipakai di banyak perangkat, tetapi bahasa yang sama belum tentu cocok untuk semua tugas. Kenapa game engine besar ditulis dengan C++, sementara analisis data lebih sering memakai Python?

# 4. Ekosistem Software

Ringkasan ekosistem software per perangkat:

| Parameter | Komputer / PC | Smartphone | Mikrokontroler dan IoT |
| :--- | :--- | :--- | :--- |
| **Sistem Operasi** | Windows, macOS, Linux | Android, iOS | Bare-Metal, FreeRTOS, Zephyr |
| **RAM** | 8–64+ GB | 4–16 GB | 2 KB–8 MB |
| **Bahasa Utama** | C++, C#, Python, Java, JS | Kotlin, Swift, Java, C++ | C, C++, Assembly, MicroPython |
| **Penerjemah Kode** | Compiler dan Interpreter | Compiler / JIT (bytecode) | Hampir selalu direct compiler (`.hex`/`.bin`) |
| **Fokus Utama** | Multitasking berat, daya komputasi | Efisiensi baterai, izin/keamanan | Real-time, kontrol pin GPIO |

**Tantangan Cepat: Sehari Tanpa OS**

Bayangkan Sistem Operasi tiba-tiba hilang dari HP dan laptopmu selama sehari. Tulis 5 hal yang berhenti berfungsi, dan satu kalimat untuk masing-masing kenapa hal itu tidak bisa jalan tanpa OS:

1. ...
2. ...
3. ...
4. ...
5. ...

Terakhir, jawab: dari kelima hal itu, mana yang paling kamu rasakan hilangnya, dan kenapa?
