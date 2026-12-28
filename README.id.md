# Status HD

[English](README.md) | Bahasa Indonesia · [Aplikasi Live](https://getstatushd.vercel.app)

---

**Status HD** (`status-hd`) adalah pengoptimal foto dan video berbasis browser yang dirancang untuk WhatsApp Status dan berbagi konten mobile berketajaman tinggi. Foto diproses secara lokal melalui sRGB Canvas (`ImageBitmap`) dengan pratinjau Before/After interaktif, dan video di-encode secara lokal melalui WebAssembly (`ffmpeg.wasm`) dengan profil H.264 terkalibrasi WhatsApp agar hasil tetap tajam, halus, dan natural.

## Ringkasan Sistem

- **Browser Photo Engine:** Berjalan lokal dalam `<150 ms` memakai `ImageBitmap` dan sRGB Canvas dengan downscaling progresif, penajaman adaptif khusus luminans, kejernihan midtone, suhu warna Kelvin simetris (`3500K–9500K`, netral `6500K`), Putar 90° / Balik Horizontal, **Posisi crop** live untuk `9:16` / `16:9`, Undo/Redo (`Ctrl+Z`), pratinjau interaktif **Banding / Hasil / Asli** dengan pinch-to-zoom 2 jari, scroll otomatis saat pan mentok, paste clipboard `Ctrl+V`, buffer memori agar tahan saat tab idle, serta ekspor target ukuran (`JPEG` / `WebP` untuk `600 KB`, `1,5 MB`, atau `3 MB`).
- **Browser Video Engine:** Berjalan lokal melalui `@ffmpeg/ffmpeg` dengan deteksi otomatis WASM multi-thread / single-thread, cache biner per sesi, dan daur ulang memori worker berkala untuk video panjang. Dilengkapi **Timeline Filmstrip** per frame dengan penggaris durasi adaptif, penanda batas potong otomatis, kontrol `Mulai` (`I`) / `Akhir` (`O`) / `Loop` / lompat frame, pratinjau live crop `9:16` / `16:9` & filter, mode `30d` / `60d` / `Penuh`, opsi bisukan audio, serta target ukuran hingga `30 MB`.
- **Layar Penuh Media (`F`):** Penampil top-layer native untuk foto dan video tanpa memotong rasio aspek, berlatar buram kaca adaptif mode terang/gelap, dock mengambang auto-hide (`3 detik`), serta kunci orientasi lanskap otomatis di HP untuk media lanskap.
- **Kontrol Gambar Bipolar Simetris:** Seluruh pengaturan visual pada Foto (`Ketajaman`, `Kejernihan`, `Suhu`, `Saturasi`, `Kontras`, `Kecerahan`) maupun Video (`Ketajaman`, `Saturasi`, `Kontras`, `Kecerahan`) memakai skala seragam `-100` sampai `+100` dengan titik netral di tengah (`6500K` untuk suhu). Klik angka atau klik ganda slider untuk reset.
- **Backend Pengiriman WhatsApp (Opsional):** Serverless Next.js API routes di Vercel menggunakan direct client upload ke Vercel Blob serta webhook resmi Meta WhatsApp Cloud API agar foto (`<= 5 MB`) dan klip video (`<= 16 MB`) dapat dikirim ke chat lalu diteruskan ke **Status Saya** tanpa re-encode ulang di HP.
- **Privasi & Pembersihan Otomatis:** Mode Download dan Bagikan langsung tidak pernah mengunggah file ke server. Manifest kode pengiriman sekali pakai langsung dihapus begitu diklaim, dan file sementara yang diunggah untuk pengiriman chat WA dibersihkan setiap jam melalui private Vercel Schedule (retensi maksimum: 1 jam).

## Preset Kualitas

Seluruh preset mendukung orientasi **Asli**, **Potret 9:16**, dan **Lanskap 16:9**. Output video memakai pipeline murni YUV H.264 High (`L4.2`, B-frames, `aq-mode=2`, `yuv420p`, BT.709, AAC stereo `48 kHz`, `+faststart`) dan mempertahankan kehalusan frame rate asli secara default (dengan opsi **50 fps** dan **30 fps** di **Pengaturan lanjutan**). Output foto memakai downscaling progresif dan penajaman luminans yang aman di bawah batas ukuran target.

| Preset | Profil Foto | Profil Video | Rekomendasi Penggunaan |
| :--- | :--- | :--- | :--- |
| **HD** | Downscale cepat `1280 px` dengan seluruh filter netral `0` (`JPEG`, target `1,5 MB`). | Encoding cepat `720p` sesuai frame rate asli tanpa filter warna maupun ketajaman. | Proses tercepat, klip `60d`, atau perangkat spesifikasi rendah; menjaga warna dan tekstur asli tetap murni. |
| **FHD** *(Default)* | Output seimbang `1920 px` dengan penajaman luminans halus, clarity, dan tone natural (target `1,5 MB`). | Encoding `1080p` seimbang dengan Contrast Adaptive Sharpening (`CAS`) serta penyesuaian tone natural. | Foto dan video status harian, downscale `4K → 1080p`, dan video `60 fps` yang mulus tanpa pecah. |
| **FHD+** | Output detail tinggi `2048 px` dengan penajaman lebih tegas dan batas ukuran `3 MB`. | Encoding `1080p` **2 Pass** (dengan fallback otomatis ke 1 Pass), ketajaman lebih tegas, dan burst bitrate hingga `15,5 Mbps`. | Gerakan kamera cepat, tekstur padat, teks tajam, atau rekaman yang butuh detail maksimal. |

## Cara Menggunakan

1. **Pilih Foto atau Video:** Buka aplikasi web dari HP atau desktop, lalu pilih foto (`JPG`, `PNG`, `WebP`, maks `50 MB` — atau tempel dengan `Ctrl+V`) atau video (`MP4`, `MOV`, `WebM`, maks `500 MB`).
2. **Atur Preset & Bingkai:** Pilih **HD**, **FHD**, atau **FHD+**, atur orientasi **Asli**, **Potret 9:16**, atau **Lanskap 16:9**, opsional potong awal/akhir (Trim) atau durasi klip video (`30d`, `60d`, atau `Penuh`), dan sesuaikan kontrol **Pengaturan lanjutan** pada skala `-100` sampai `+100`.
3. **Pratinjau & Ekspor Lokal:** Foto langsung menampilkan perbandingan **Before / After** dan siap diunduh instan; untuk video, lihat pratinjau filter lalu tekan **Optimasi video** untuk memproses lokal.
4. **Unggah ke Status:**
   - **Kirim ke Chat WhatsApp (Disarankan jika aktif):** Tekan **Kirim ke WhatsApp** untuk mengirim kode sekali pakai ke bot, terima foto atau klip HD di chat, lalu pilih **Teruskan (Forward) → Status Saya**.
   - **Download / Bagikan Langsung:** Simpan foto atau klip MP4 langsung ke perangkat kamu (100% lokal dan gratis).

<details>
<summary>Self-Hosting & Pengembangan Lokal (Opsional)</summary>

**Prasyarat:** Node.js 22+ dan npm. Optimasi foto/video lokal di browser serta download langsung dapat berjalan tanpa konfigurasi environment variables apa pun.

```bash
git clone https://github.com/fiadpratama/status-hd.git
cd status-hd
npm install
cp .env.example .env.local
npm run dev
```

Untuk mengaktifkan mode **Kirim ke Chat WhatsApp** di Vercel:

1. Hubungkan **Vercel Blob** store ke proyek kamu (`BLOB_READ_WRITE_TOKEN`).
2. Daftarkan nomor khusus di **Meta Developer Dashboard → WhatsApp → API Setup**, lalu isi variabel berikut:

| Variabel | Deskripsi |
| :--- | :--- |
| `NEXT_PUBLIC_WHATSAPP_BOT_NUMBER` | Nomor bot dalam format internasional tanpa `+` (contoh: `6281234567890`). |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone Number ID dari Meta WhatsApp API Setup. |
| `WHATSAPP_ACCESS_TOKEN` | Token permanen System User dengan izin `whatsapp_business_messaging`. |
| `WHATSAPP_VERIFY_TOKEN` | String acak untuk verifikasi awal webhook Meta. |
| `WHATSAPP_APP_SECRET` | App Secret Meta untuk memverifikasi `X-Hub-Signature-256` di setiap event webhook. |
| `BLOB_READ_WRITE_TOKEN` | Token Vercel Blob untuk penyimpanan media sementara (terpasang otomatis di Vercel). |

3. Deploy ke Vercel (`vercel deploy --prod`) dan arahkan Callback URL webhook Meta ke `https://<domain-kamu>/api/whatsapp/webhook` dengan langganan field `messages`. Pembersihan otomatis tiap jam (`/api/cleanup`) sudah dikonfigurasi di `vercel.json` melalui Vercel Schedules.

</details>

## Privasi & Keamanan

- **Pemrosesan Lokal sebagai Default:** Memilih **Download** atau **Bagikan** menjaga foto dan video sepenuhnya di memori browser perangkat kamu tanpa mengunggah apa pun ke server.
- **Retensi Media Sangat Singkat:** Manifest kode pengiriman langsung dihapus saat diklaim untuk mencegah pemakaian ulang, dan file sementara dibersihkan setiap jam oleh private Vercel Schedule (retensi maksimum: 1 jam).
- **Webhook Terverifikasi & Header Ketat:** Setiap permintaan webhook diverifikasi memakai HMAC-SHA256 (`X-Hub-Signature-256`) dengan perbandingan *constant-time*, endpoint upload dan job menerapkan validasi *same-origin*, penguncian ekstensi MIME/ukuran, serta *rate limiting*, disertai header CSP, COOP/COEP, HSTS, Referrer-Policy, dan Permissions-Policy yang ketat.
- **Data Minimal & Tanpa Akun:** Tidak perlu login, tidak memakai cookie pelacakan (hanya cookie fungsional `statushd_lang` untuk menyimpan pilihan bahasa), tidak menyimpan riwayat pesan, dan nomor pengirim selalu di-mask pada log server.

## Lisensi

Dirilis di bawah [Lisensi MIT](LICENSE). Untuk jaminan privasi, batasan keamanan, dan pelaporan kerentanan, lihat [SECURITY.md](SECURITY.md).
