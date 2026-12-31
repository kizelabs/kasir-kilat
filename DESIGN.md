# Arah desain: Kasir Jiu Dimsum

Sumber: price list JIU DIM SUM dari pemilik.

Dibaca sebagai: aplikasi kasir untuk penjaga gerai dimsum di HP/tablet Android, bergaya price list gerai. Dial: ENERGY 2 / RHYTHM 1 / MOTION 2.

| Keputusan | Alasan |
|---|---|
| Aturan warna 60 / 30 / 10 ketat: 60% Warm Parchment `#F6F1EA` (kanvas), 30% Charcoal Slate `#1E242B` + `#EEF1F5` + kartu putih `#FFFFFF` + garis & ikon struktural, 10% Merah Lacquer `#C4141C` (khusus CTA utama, lencana pesanan, nomor panggilan, indikator tab/centang/PIN aktif) + warna status semantik terbatas | Menjaga fokus kasir pada aksi utama tanpa kebocoran aksen di elemen dekoratif dan mencegah kelelahan mata di shift panjang, sementara status kembalian/kurang, koneksi offline, dan aksi berbahaya tetap terbaca sekilas |
| Pemisahan latar 3 tingkat: Header Charcoal Slate `#1E242B` -> Sub-header Cool Slate `#EEF1F5` -> Kanvas Warm Parchment `#F6F1EA` dengan kartu putih `#FFFFFF` (tanpa mode gelap) | Memisahkan bilah navigasi, bilah filter/kategori lengket, dan kartu konten secara jelas di meja kasir yang terang |
| Skala jarak ketat 4/8pt (`4 / 8 / 12 / 16 / 24 / 32 / 48`) | Menghilangkan nilai acak pada jarak, padding, radius, dan tinggi elemen agar perataan konsisten di semua layar |
| Dua tingkat garis batas (`1px` pemisah halus, `2px` jangkar struktural) + bayangan halus bertinta hangat | Memisahkan bidang dialog dan bilah bawah secara jelas tanpa membuat seluruh antarmuka terasa melayang |
| Poppins (`400 / 500 / 600 / 700`) untuk teks + `tabular-nums` untuk semua nominal | Sama dengan huruf daftar harga; bobot medium (`500`) memperhalus hierarki label dan tombol sekunder, angka sejajar vertikal saat dihitung |
| Permanent Marker hanya untuk judul kategori | Meniru judul tulisan tangan di price list agar kasir langsung mengenali kelompok menu |
| Judul kategori Charcoal Slate bergaris bawah struktural `2px` (`--border-strong`), baris nama kiri dan harga kanan + lencana jumlah merah di pesanan | Motif price list tetap khas sekaligus memindahkan garis kategori, bintang favorit, dan angka total ke tier 30% agar aksen 10% merah murni menandai aksi klik & isi pesanan |
| Papan angka di layar untuk PIN, nominal bayar, diskon, dan harga menu (`readOnly` + `inputMode="none"`) | Mencegah papan ketik HP muncul menutupi layar atau tombol bayar; tombol `000` mempercepat input nominal Rupiah, sementara papan ketik fisik tetap berfungsi di desktop |
| Gerak MOTION 2: transisi `180–380ms`, pegas dialog `500–620ms`; dikurangi atau dimatikan saat `prefers-reduced-motion` | Setiap gerak menunjukkan sebab dan akibat ketukan (rincian di bagian Gerak) |
| Pilihan tampilan menu: daftar atau grid, tersimpan di perangkat | Daftar memuat rincian satu baris; grid memberi kotak ketuk lebih besar. Kasir memilih sesuai perangkatnya |
| Komponen shadcn/ui di atas Base UI dengan hierarki varian tombol lengkap | Dipakai ulang di semua layar; perilaku dialog, fokus, dan keyboard tertangani, dengan pemisahan tegas antara aksi utama, sekunder, dan destruktif |
| Sasaran sentuh minimal `48px` (`min-h-12` atau area sentuh perluasan `48px`) | Nyaman diketuk jari di HP/tablet Android saat melayani pembeli dengan cepat |
| Satu tombol per menu, varian dipilih di dialog, plus bilah lompat kategori | Daftar tetap pendek dan mudah dijangkau tanpa kolom pencarian |
| Ikon Lucide konsisten (`16px`, `strokeWidth 2`) hanya untuk fungsi operasional | Hapus, tambah/kurang, bintang favorit, printer, keluar, metode bayar, panah rincian, dan tutup; tanpa ikon hiasan |
| Pengungkapan bertahap untuk nama pelanggan & diskon di dialog pembayaran | Alur tunai/QRIS utama (90% transaksi) tampil utuh tanpa gulir; detail opsional tetap terjangkau dalam satu ketukan |
| Dialog konfirmasi untuk aksi destruktif, "Tidak" difokuskan dulu, tombol konfirmasi berwarna bahaya | Mencegah salah ketuk saat ramai |
| Fokus keyboard berupa garis `2px` di dalam elemen, tanpa cincin luar | Posisi fokus tetap jelas bagi pengguna keyboard tanpa merusak batas bidang |
| Pratinjau nota 32 kolom di atas permukaan kertas termal, nomor panggilan paling besar | Sama persis dengan hasil cetak printer 58mm; nomor panggilan mudah dibaca dan ditunjukkan ke pembeli dari jauh |
| Tiket dapur tanpa harga, nama menu setinggi dua baris | Dapur hanya perlu tahu apa dan berapa yang dibuat |

## Gerak

Gerak dibuat di `lib/client/motion.ts` dan `app/globals.css`. Gerak baru harus punya tujuan yang bisa ditulis di tabel ini.

| Gerak | Tujuan |
|---|---|
| Lencana `+jumlah` terbang ke pesanan, lalu tujuannya berdenyut | Memastikan ketukan masuk dan menunjukkan letak pesanan |
| Lembar bawah naik dan turun dengan pegas (HP) | Menunjukkan dialog datang dari bawah dan ditutup ke arah yang sama |
| Dialog mengembang dari tombol yang diketuk, lalu menyusut kembali (layar lebar dan konfirmasi) | Menghubungkan dialog dengan tombol asalnya |
| Pergantian dialog bergeser ke samping | Menandai langkah berikutnya: pesanan, bayar, nota |
| Tinggi dialog dan panel menyesuaikan dengan pegas | Isi yang muncul tidak membuat tombol meloncat |
| Angka total, kembalian, jumlah, dan lencana berdenyut | Menarik mata ke nilai yang baru berubah |
| Kotak PIN bergetar | PIN salah terbaca tanpa membaca pesan |
| Bilah pesanan naik, toast, isi halaman memudar masuk, garis tab bergeser, tombol mengecil saat ditekan | Menandai apa yang baru muncul, aktif, atau tersentuh |
