# Kasir Jiu Dimsum

Aplikasi kasir PWA untuk HP dan tablet Android, dengan cetak nota lewat printer thermal Bluetooth 58mm.

## Fitur

- Pesanan dengan varian, isi, saus, topping, dan tambahan
- Pembayaran tunai (tombol nominal atau isi manual, kembalian otomatis) dan QRIS
- Diskon, makan di tempat atau bawa pulang, nama pelanggan
- Nomor panggilan harian, nota pelanggan, dan tiket dapur
- Riwayat transaksi untuk kasir (crosscheck pesanan, filter belum dicetak, dan cetak ulang nota atau tiket dapur)
- Tetap bisa berjualan saat offline; transaksi dikirim ketika online lagi
- Khusus pemilik: laporan penjualan, unduh Excel, pembatalan transaksi, kelola menu

## Menyiapkan

Butuh Node.js 24 dan database Neon.

1. `npm install`
2. Isi `.env.local` dengan `DATABASE_URL` dan `DATABASE_URL_UNPOOLED` dari Neon.
3. `npm run db:migrate` membuat tabel dan mengisi menu awal. Menu yang sudah diubah tidak ditimpa.
4. `npm run db:pin` menyimpan PIN pemilik dan PIN kasir (6 angka, harus berbeda). Menjalankannya lagi mengganti PIN dan mengeluarkan semua sesi.
5. `npm run dev`, lalu buka http://localhost:3000.

Langkah 3 dan 4 menulis ke database yang ada di `.env.local`.

## Memasang di Vercel

Tambahkan `DATABASE_URL` (alamat pooled) di pengaturan Environment Variables, lalu deploy. Region sudah diatur ke Singapura di `vercel.json`.

## Di perangkat kasir

1. Buka alamat aplikasi di Chrome Android atau Safari iOS, masuk dengan PIN, lalu pilih "Tambahkan ke layar utama".
2. Di Android: nyalakan Bluetooth dan printer, ketuk ikon printer untuk menghubungkan (butuh Bluetooth Low Energy / BLE).
3. Di iPhone/iPad (iOS): pasang aplikasi **Bluetooth Thermal Printer App (Thermer)** dari App Store (`id1599863946`) lalu hubungkan printer di aplikasi tersebut. Ketuk cetak nota/dapur untuk mengirim ke Thermer lewat skema `thermer://?data=...` (bisa dipakai juga saat offline).

## Hal yang perlu diketahui

- Nomor panggilan mulai dari 1 setiap hari dan dihitung di perangkat. Aplikasi dirancang untuk satu perangkat penerima pesanan. Menghapus data Chrome membuat nomor mulai dari 1 lagi.
- Masuk pertama kali, keluar, dan mengubah menu butuh internet.
- Saat offline, laporan hanya memuat transaksi di perangkat itu (14 hari terakhir).
- Jangan menghapus data Chrome selagi masih ada transaksi yang belum terkirim.
- QRIS hanya dicatat. Aplikasi tidak menampilkan kode QR dan tidak memeriksa pembayaran.

## Tes

`npm test`
