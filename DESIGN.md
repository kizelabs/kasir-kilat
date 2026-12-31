# Arah desain: Kasir JIU DIM SUM

Sumber: price list JIU DIM SUM dari pemilik.

Dibaca sebagai: aplikasi kasir untuk penjaga gerai dimsum di HP/tablet Android, bergaya price list gerai. Dial: ENERGY 2 / RHYTHM 1 / MOTION 1.

| Keputusan | Alasan |
|---|---|
| Merah `#C8121A` satu-satunya aksen | Merah logo yang sedikit digelapkan agar teks mudah dibaca; untuk judul kategori, total, dan tombol utama |
| Latar putih, tanpa mode gelap | Sama dengan price list; dipakai di meja kasir yang terang |
| Poppins untuk teks | Sama dengan huruf daftar harga |
| Permanent Marker hanya untuk judul kategori | Meniru judul tulisan tangan di price list |
| Judul merah bergaris bawah hitam, baris nama kiri dan harga kanan | Motif price list, sehingga kasir langsung mengenali menu |
| Bintang merah | Penanda menu favorit seperti di price list |
| Pratinjau nota 32 kolom | Sama persis dengan hasil cetak printer 58mm |
| Tanpa animasi | Aksi diulang ratusan kali sehari |
| Komponen shadcn/ui di atas Base UI | Dipakai ulang di semua layar; perilaku dialog dan keyboard sudah tertangani |
| Sasaran sentuh minimal 44px | Dipakai dengan jari di HP sambil melayani pembeli |
| Satu tombol per menu, varian dipilih di dialog | Daftar tetap pendek sehingga menu ditemukan tanpa pencarian |
| Ikon tempat sampah saat jumlah 1 | Menunjukkan bahwa tombolnya menghapus, bukan mengurangi |
| Ikon hanya untuk hapus, centang, dan panah pilihan (Lucide) | Masing-masing menandai fungsi; tidak ada ikon hiasan |
| Dialog konfirmasi untuk aksi yang menghilangkan data, "Tidak" difokuskan dulu | Mencegah salah ketuk saat ramai |
| Fokus keyboard berupa garis di dalam elemen, tanpa cincin luar | Permintaan pemilik; posisi fokus tetap terlihat |
| Nomor panggilan paling besar di layar dan nota | Pembeli dikenali dari jauh saat pesanan siap |
| Tiket dapur tanpa harga, nama menu setinggi dua baris | Dapur hanya perlu tahu apa dan berapa yang dibuat |
