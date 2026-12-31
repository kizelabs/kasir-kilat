# Arah desain: Kasir Jiu Dimsum

Sumber: price list JIU DIM SUM dari pemilik.

Dibaca sebagai: aplikasi kasir untuk penjaga gerai dimsum di HP/tablet Android, bergaya price list gerai. Dial: ENERGY 2 / RHYTHM 1 / MOTION 2.

| Keputusan | Alasan |
|---|---|
| Merah `#C8121A` aksen utama + warna status semantik terbatas (hijau sukses, kuning peringatan, merah hapus) | Merah logo tetap menjadi fokus utama (judul kategori, total, tombol bayar), sementara status kembalian/kurang, koneksi offline, dan aksi berbahaya langsung terbaca tanpa harus membaca kalimat panjang |
| Latar putih + permukaan netral hangat (`#FAF8F8`, `#F4F0F0`), tanpa mode gelap | Sama dengan price list; dipakai di meja kasir yang terang dengan pembedaan bidang yang jelas antara daftar menu, kartu ringkasan, dan pratinjau nota |
| Skala jarak ketat 4/8pt (`4 / 8 / 12 / 16 / 24 / 32 / 48`) | Menghilangkan nilai acak pada jarak, padding, radius, dan tinggi elemen agar perataan konsisten di semua layar |
| Dua tingkat garis batas (`1px` pemisah halus, `2px` jangkar struktural) + bayangan halus bertinta hangat | Memisahkan bidang dialog dan bilah bawah secara jelas tanpa membuat seluruh antarmuka terasa melayang |
| Poppins (`400 / 500 / 600 / 700`) untuk teks + `tabular-nums` untuk semua nominal | Sama dengan huruf daftar harga; bobot medium (`500`) memperhalus hierarki label dan tombol sekunder, angka sejajar vertikal saat dihitung |
| Permanent Marker hanya untuk judul kategori | Meniru judul tulisan tangan di price list agar kasir langsung mengenali kelompok menu |
| Judul merah bergaris bawah hitam `2px`, baris nama kiri dan harga kanan + lencana jumlah di pesanan | Motif price list sekaligus umpan balik langsung berapa porsi sudah masuk pesanan tanpa membuka keranjang |
| Papan angka di layar untuk PIN, nominal bayar, diskon, dan harga menu (`readOnly` + `inputMode="none"`) | Mencegah papan ketik HP muncul menutupi layar atau tombol bayar; tombol `000` mempercepat input nominal Rupiah, sementara papan ketik fisik tetap berfungsi di desktop |
| Transisi gerak cepat dan terukur (`120–220ms`, GPU `transform`/`opacity`, patuh `prefers-reduced-motion`) | Memberi umpan balik sentuh pada tombol, pergeseran garis tab aktif, buka-tutup dialog/panel, dan indikator PIN tanpa memperlambat ritme kasir |
| Komponen shadcn/ui di atas Base UI dengan hierarki varian tombol lengkap | Dipakai ulang di semua layar; perilaku dialog, fokus, dan keyboard tertangani, dengan pemisahan tegas antara aksi utama, sekunder, dan destruktif |
| Sasaran sentuh minimal `48px` (`min-h-12` atau area sentuh perluasan `48px`) | Nyaman diketuk jari di HP/tablet Android saat melayani pembeli dengan cepat |
| Satu tombol per menu, varian dipilih di dialog, plus bilah lompat kategori | Daftar tetap pendek dan mudah dijangkau tanpa kolom pencarian |
| Ikon Lucide konsisten (`16px`, `strokeWidth 2`) hanya untuk fungsi operasional | Hapus, tambah/kurang, bintang favorit, printer, keluar, metode bayar, panah rincian, dan tutup; tanpa ikon hiasan |
| Pengungkapan bertahap untuk nama pelanggan & diskon di dialog pembayaran | Alur tunai/QRIS utama (90% transaksi) tampil utuh tanpa gulir; detail opsional tetap terjangkau dalam satu ketukan |
| Dialog konfirmasi untuk aksi destruktif, "Tidak" difokuskan dulu, tombol konfirmasi berwarna bahaya | Mencegah salah ketuk saat ramai |
| Fokus keyboard berupa garis `2px` di dalam elemen, tanpa cincin luar | Posisi fokus tetap jelas bagi pengguna keyboard tanpa merusak batas bidang |
| Pratinjau nota 32 kolom di atas permukaan kertas termal, nomor panggilan paling besar | Sama persis dengan hasil cetak printer 58mm; nomor panggilan mudah dibaca dan ditunjukkan ke pembeli dari jauh |
| Tiket dapur tanpa harga, nama menu setinggi dua baris | Dapur hanya perlu tahu apa dan berapa yang dibuat |
