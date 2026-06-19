# PROMPT DEVELOPMENT: SvelteKit Admin & Cashier Dashboard for Bingke Al-Fajar

Gunakan instruksi di bawah ini untuk membangun aplikasi Web Dashboard Management untuk **Kue Bingke Al-Fajar** menggunakan SvelteKit, Tailwind CSS, dan shadcn-svelte.

---

## 1. Stack Teknologi & Konfigurasi Utama
*   **Framework**: SvelteKit (Svelte 4/5, menggunakan Router berbasis direktori `/src/routes`).
*   **Styling**: Tailwind CSS (Desain modern, bersih, premium dengan tema gelap/terang atau palet warna harmonis seperti Amber/Slate).
*   **UI Components**: `shadcn-svelte` (Gunakan primitif Svelte/HTML dasar dengan Tailwind untuk styling jika tidak ingin menginstall pustaka komponen kompleks pihak ketiga).
*   **State Management**: Svelte Stores (`writable`) untuk menyimpan token JWT, profil user aktif, dan data keranjang/transaksi sementara.
*   **HTTP Client**: `fetch` API bawaan browser (gunakan helper/wrapper custom untuk menyisipkan header `Authorization: Bearer <token>`).

---

## 2. Struktur Database & Model Pengguna (Backend Reference)
Aplikasi terhubung ke REST API backend Node.js + MySQL dengan spesifikasi pengguna berikut:
*   **Tabel Pengguna (`users`)**:
    *   `id` (INT, Auto Increment)
    *   `name` (VARCHAR)
    *   `email` (VARCHAR, Unique)
    *   `password` (VARCHAR, hashed bcrypt)
    *   `phone` (VARCHAR)
    *   `role` (ENUM: `'admin'`, `'kasir'`, `'member'`)
*   **Endpoint API Utama**:
    *   `POST /api/v1/auth/login` -> Mengembalikan `token` dan data `user` (id, name, role).
    *   `GET /api/v1/products` & CRUD untuk produk.
    *   `GET /api/v1/orders/admin/list` -> Mengambil daftar seluruh transaksi.
    *   `PUT /api/v1/orders/:id/status` -> Memperbarui status pesanan (`pending`, `processing`, `completed`, `cancelled`).

---

## 3. Struktur Routing SvelteKit
Desain rute aplikasi web dashboard ini sebagai berikut:
```text
src/routes/
├── (auth)/
│   └── login/                 # Halaman login
├── (dashboard)/
│   ├── +layout.svelte         # Layout Dashboard (Sidebar Navigasi & Proteksi Rute)
│   ├── admin/
│   │   ├── +page.svelte       # Dashboard Utama Admin (Statistik & Ringkasan)
│   │   ├── products/
│   │   │   └── +page.svelte   # CRUD Produk & Kategori
│   │   └── transactions/
│   │       └── +page.svelte   # List transaksi lengkap & filter
│   └── kasir/
│       ├── +page.svelte       # Dashboard Utama Kasir (Antrean Pesanan Real-time)
│       └── orders/
│           └── +page.svelte   # Update status transaksi kasir & POS
└── +layout.svelte             # Setup global CSS & Auth state check
```

---

## 4. Spesifikasi Halaman & Fitur Detail

### A. Halaman Login (`/login`)
*   **Desain**: Tampilan minimalis berkelas menggunakan kartu dengan efek *glassmorphism* di tengah layar, latar belakang gradien hangat (terinspirasi dari warna kue Bingke panggang).
*   **Logika**:
    *   Form input email dan password dengan validasi sederhana.
    *   Kirim request `POST` ke `/api/v1/auth/login`.
    *   Jika sukses, simpan token JWT di `localStorage` atau `cookie`, simpan data user ke auth store, lalu lakukan pengalihan halaman (*redirect*) berdasarkan role:
        *   Role `'admin'` -> Alihkan ke `/admin`
        *   Role `'kasir'` -> Alihkan ke `/kasir`
    *   Tampilkan pesan kesalahan (alert merah) jika login gagal.

### B. Proteksi Rute & Layout Dashboard (`(dashboard)/+layout.svelte`)
*   **Logika Proteksi**:
    *   Gunakan SvelteKit `hooks.client.js` atau logika check di `+layout.svelte` dashboard.
    *   Jika tidak ada token di penyimpanan, arahkan kembali ke `/login`.
    *   Jika pengguna dengan role `'kasir'` mencoba mengakses rute `/admin/*`, tampilkan halaman "Akses Ditolak" atau alihkan otomatis ke `/kasir`.
*   **Komponen Layout**:
    *   **Sidebar**: Navigasi responsive. Menu untuk admin: *Dashboard*, *Kelola Produk*, *Semua Transaksi*, *Logout*. Menu untuk kasir: *Antrean Pesanan*, *Update Status*, *Logout*.
    *   **Header**: Nama user aktif, badge role (`Admin` / `Kasir`), dan tombol ganti tema / profile singkat.

### C. Dashboard Admin (`/admin`)
*   **Statistik Cards**:
    *   Total Pendapatan (Penjumlahan total transaksi sukses).
    *   Total Pesanan Baru (Status: `pending`).
    *   Jumlah Varian Produk Bingke.
    *   Jumlah Pelanggan Terdaftar.
*   **Chart/Tabel Ringkasan**:
    *   Menampilkan grafik sederhana atau list transaksi terbaru dengan badge status berwarna (Hijau untuk `completed`, Kuning untuk `processing`/`pending`, Merah untuk `cancelled`).

### D. Manajemen Produk Admin (`/admin/products`)
*   **Tabel Produk**: Menampilkan daftar produk (Nama, Deskripsi, Kategori, Harga, Stok, Gambar).
*   **Form Tambah/Edit Produk (Modal/Dialog)**:
    *   Input: Nama, Deskripsi, Kategori (Dropdown), Harga, Stok, dan URL gambar.
    *   Gunakan request `POST` untuk produk baru, `PUT` untuk update produk, dan `DELETE` untuk hapus produk.
    *   Integrasikan dengan umpan balik visual (toast notification) setelah operasi sukses.

### E. Dashboard & Antrean Kasir (`/kasir`)
*   **Antrean Pesanan Aktif (Status: `pending` & `processing`)**:
    *   Tampilkan pesanan masuk dalam bentuk kartu-kartu antrean yang informatif (menampilkan Nama Pelanggan, Nomor Pesanan, Item Kue yang dibeli, Total Bayar, Alamat Kirim).
*   **Aksi Cepat Kasir**:
    *   Tombol **"Proses Pesanan"** (mengubah status ke `processing`).
    *   Tombol **"Selesai & Kirim"** (mengubah status ke `completed`).
    *   Tombol **"Batalkan Pesanan"** (mengubah status ke `cancelled`).
    *   Setiap tombol memicu request `PUT /api/v1/orders/:id/status` ke backend.
*   **Filter Pencarian**: Kolom pencarian pesanan berdasarkan nama pelanggan atau nomor pesanan.

---

## 5. Panduan Desain Antarmuka (Aesthetics Guidelines)
*   **Palet Warna**: Gunakan basis warna modern seperti Slate (`bg-slate-50` hingga `bg-slate-900`) dipadukan dengan aksen warna Amber/Orange hangat (`amber-500` / `orange-600`) untuk mencerminkan nuansa produk kue tradisional Bingke Pontianak.
*   **Tipografi**: Gunakan font modern tanpa-serif seperti *Inter* atau *Outfit*.
*   **Komponen Interaktif**: Tambahkan efek transisi Svelte (`transition:fade` atau `fly`) saat modal terbuka atau saat item transaksi baru masuk agar antarmuka terasa hidup dan interaktif.
