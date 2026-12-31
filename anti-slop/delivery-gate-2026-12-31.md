# Delivery Gate, 31 Des 2026

## Pemeriksaan ulang: gerak dan tampilan menu (commit 33be076)

Bagian ini menggantikan baris animasi di pemeriksaan awal. Pemeriksaan awal dibuat **sebelum desain ulang**, jadi baris lainnya (warna, kontras, ikon, bayangan, ukuran sentuh, klik per elemen) belum diulang untuk versi sekarang.

| Hal | Status | Bukti |
|---|---|---|
| R-19 tujuan setiap gerak | PASS | Tabel Gerak di DESIGN.md |
| Sesuai dial MOTION 2 | PASS | Hanya transisi dan umpan balik; tanpa parallax atau gerak berulang |
| Gerak dikurangi | PASS sebagian | Di browser: lencana terbang tidak muncul. Dialog dan animasi CSS hanya diperiksa di kode |
| Tampilan daftar dan grid | PASS | Berganti, diingat setelah muat ulang |
| Alur jual | PASS | Tambah menu, pilihan, pesanan, bayar QRIS, nota; tanpa error konsol |
| Luapan layar | PASS | Grid di lebar 360px dan 800px |
| R-35 tes dan build | PASS | 16 tes lolos, build lolos |

Belum diuji: perangkat Android atau iOS asli, termasuk kelancaran animasinya.

Temuan yang belum diperbaiki: DESIGN.md menetapkan sasaran sentuh minimal 48px, tetapi tombol kategori tingginya 32px dan tombol daftar/grid lebarnya 36px (dibaca dari kelas di kode, tidak diukur di browser).

## Pemeriksaan awal (sebelum desain ulang)

Diuji di Chromium (Playwright) dengan database tes lokal dan printer Bluetooth tiruan. Belum diuji di perangkat Android atau printer asli.

## Klik di browser

| Elemen | Hasil |
|---|---|
| Masuk: PIN benar, PIN salah | Masuk; muncul "PIN salah" |
| Hubungkan printer | Label menjadi "Printer: FakePrinter" |
| Keluar: Tidak, Ya | Pesanan tetap ada; kembali ke layar PIN |
| Muat ulang menu | Muncul saat menu gagal dimuat, lalu menu tampil |
| Tab Kasir, Laporan, Menu (klik dan keyboard) | Halaman berganti; kasir tidak melihat tab |
| Baris menu | Masuk pesanan, atau membuka dialog pilihan |
| Varian, isi, saus, topping, tambahan, jumlah porsi | Harga dan pesanan mengikuti pilihan |
| Lihat pesanan, tambah, kurang, hapus | Jumlah berubah; hapus meminta konfirmasi |
| Kosongkan pesanan | Konfirmasi, lalu "Belum ada pesanan" |
| Tunai, QRIS, nominal, isi manual | Uang kurang menonaktifkan tombol simpan |
| Jenis pesanan, nama, diskon | Tercetak di nota dan tiket dapur |
| Cetak nota, Cetak dapur | Data terkirim ke printer tiruan |
| Kirim sekarang | Transaksi terkirim, tombol hilang |
| Offline: muat ulang, jual, sambung lagi | Aplikasi terbuka; transaksi terkirim otomatis |
| Rentang laporan, tanggal Dari dan Sampai, tampilkan lagi | Daftar mengikuti rentang |
| Unduh Excel | File .xlsx terunduh |
| Riwayat, batalkan transaksi | Alasan wajib diisi; status menjadi batal |
| Tambah menu, ubah, simpan, buang perubahan | Menu tersimpan; validasi muncul; buang meminta konfirmasi |
| Escape pada dialog | Dialog tertutup; pada konfirmasi hanya konfirmasinya |

Error konsol hanya berasal dari simulasi offline, permintaan yang sengaja diputus, dan PIN salah atau sesi habis (401).

## Hard Gate

| Aturan | Status | Bukti |
|---|---|---|
| R-02 em dash | PASS | Pencarian di app, components, lib, scripts, DESIGN.md: nihil |
| R-03 layout HP | PASS | Lebar 360px: PIN, kasir, pilihan, pesanan, bayar, nota, laporan, menu, form, konfirmasi tanpa luapan; 800px juga |
| R-17 statistik | PASS | Semua angka laporan dihitung dari transaksi |
| R-18 testimoni | PASS | Tidak ada |
| R-23 aset | PASS | Logo dan menu dari price list pemilik |
| R-24 tautan | PASS | Tidak ada tautan; tiga tab membuka halaman nyata |
| R-25 kontras | PASS | Teks 5,24:1 sampai 18,56:1; garis fokus di tombol merah berwarna putih 5,9:1 |
| R-26 kontrol mati | PASS | Lihat tabel klik; "Bluetooth tidak didukung" nonaktif dan berlabel (hanya diperiksa di kode) |
| R-27 status | PASS | Kosong, memuat, dan gagal ada untuk menu, pesanan, laporan, login, cetak |
| R-28 FAQ | PASS | Tidak ada FAQ |
| R-32 keyboard | PASS | Tab, Enter, Spasi, Escape diuji; garis fokus 2px di tombol dan kolom isian |
| R-33 tambalan skrip | PASS | Fitur ditulis langsung di sumber |
| R-34 tema | PASS | Hanya mode terang, tanpa tombol tema |
| R-35 verifikasi | PASS | 11 tes lolos, build lolos, tabel klik di atas |
| R-36, R-38 klaim dan konten | PASS | Tidak ada klaim atau konten karangan |
| R-37 arah desain | PASS | DESIGN.md dari price list |

## Purpose-Gate

| Aturan | Status | Bukti |
|---|---|---|
| R-01, R-07, R-10, R-12, R-13 gradasi, latar, kaca, bayangan, glow | PASS | Tidak dipakai |
| R-04 ikon | PASS | Hanya hapus, centang, panah pilihan; alasan di DESIGN.md |
| R-06 huruf | PASS | Alasan di DESIGN.md; monospace hanya pratinjau nota |
| R-08, R-09, R-14, R-22 panah, badge, kartu, ilustrasi | PASS | Tidak dipakai |
| R-19 animasi | Digantikan | Lihat pemeriksaan ulang di atas |

## Liveliness

| Pertanyaan | Status | Bukti |
|---|---|---|
| Dial dan Design Read | PASS | ENERGY 2 / RHYTHM 1 / MOTION 1 di DESIGN.md |
| Konsisten dengan dial | PASS | Daftar seragam, tanpa gerak |
| Satu fokus per layar | PASS | Total saat bayar, nomor panggilan setelah simpan, omzet di laporan |
| Ruang kosong terstruktur | PASS | Jarak memisahkan kategori dan bagian |
| Satu aksen | PASS | Merah saja |
| Motif identitas | PASS | Judul tulisan tangan dan garis hitam dari price list |

## Craftsmanship

| Aturan | Status | Bukti |
|---|---|---|
| C-1 sampai C-5 | PASS | Alasan tertulis, kontrol berfungsi, tanpa bagian pengisi, status dan breakpoint teruji, tanpa klaim |
| R-05, R-30 bukan template atau tiruan | PASS | Susunan mengikuti price list gerai |
| R-11 radius | PASS | Baris persegi, tombol 8px, dialog lebih besar |
| R-15, R-16 CTA dan buzzword | PASS | Label menyebut aksinya |
| R-20, R-29 identitas dan warna | PASS | Merah, hitam, putih, abu netral |
| R-21 tema | PASS | Terang karena dipakai di meja kasir |
| R-31 alasan keputusan | PASS | Tabel di DESIGN.md |
