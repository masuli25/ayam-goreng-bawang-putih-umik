# Rencana Integrasi POS UMIK dengan GrabFood & ShopeeFood

Status: tahap perencanaan teknis — belum terhubung ke akun produksi agregator.

## Prinsip yang tidak boleh berubah

- POS UMIK tetap menjadi sistem utama dan tetap memakai Google Apps Script + Google Sheets.
- Fitur website, kasir manual, pesanan, laporan, kategori, pengaturan, pendapatan platform manual, dan alur cetak yang sudah ada harus tetap berfungsi.
- File `admin-printlet.html` tidak boleh diubah tanpa permintaan eksplisit.
- Tidak menghapus atau mengganti riwayat di tab `PESANAN`.
- Integrasi eksternal harus menjadi modul/adaptor terpisah dan dapat dinonaktifkan tanpa mengganggu website atau kasir.
- Jangan menyimpan API key, token, webhook secret, atau PIN di HTML publik, repository, atau Google Sheets.

## Audit kondisi saat ini

Repository: `masuli25/ayam-goreng-bawang-putih-umik`

- Backend: `Code.gs` (Google Apps Script).
- Panel admin dan kasir: `Admin.html`.
- Database operasional: Google Sheets.
- Tab utama: `PRODUK`, `PENGATURAN`, `KATEGORI`, `PILIHAN`, `PESANAN`.
- Fungsi order website: `saveCustomerOrder(data)`.
- Fungsi order kasir: `adminSaveManualOrder(pin, data)`.
- Fungsi daftar pesanan: `adminGetOrdersForPage(pin)`.
- Fungsi status: `adminUpdateOrderStatus(pin, orderId, status)`.
- Cetak struk berjalan melalui mekanisme yang sudah ada dan Printlet.
- Laporan pendapatan GrabFood/ShopeeFood manual tetap dipertahankan sebagai rekonsiliasi/backup.

## Arsitektur yang dituju

GrabFood + ShopeeFood
  -> agregator resmi / API partner
  -> endpoint penerima UMIK (Google Apps Script atau relay aman)
  -> validasi autentikasi dan normalisasi payload
  -> pemeriksaan duplikasi berdasarkan platform + external_order_id
  -> tab PESANAN
  -> dashboard Pesanan UMIK
  -> tiket dapur / Printlet

Website UMIK dan Kasir tetap membuat order melalui fungsi yang sekarang. Semua sumber ditandai secara eksplisit.

## Standar data pesanan

Kolom baru ditambahkan hanya di sebelah kanan header tab PESANAN; jangan memindahkan kolom lama:

- `source_channel`: WEBSITE, KASIR, GRABFOOD, SHOPEEFOOD.
- `external_order_id`: ID asli order dari platform/agregator.
- `external_order_status`: status mentah dari platform.
- `integration_provider`: nama agregator.
- `integration_event_id`: ID event/webhook bila tersedia.
- `integration_received_at`: waktu webhook diterima.
- `integration_sync_status`: RECEIVED, NORMALIZED, SAVED, ERROR.
- `platform_gross`: nilai order sebelum potongan platform, bila disediakan.
- `platform_discount`: diskon yang ditanggung merchant, bila disediakan.
- `platform_fee`: biaya jasa/program/komisi yang tersedia dari sumber.
- `platform_net`: nilai bersih/pencairan, bila disediakan.
- `platform_finance_status`: PENDING, RECONCILED, atau UNKNOWN.

Untuk order lama, website, dan kasir, kolom sumber baru boleh kosong pada data historis; pada order baru sumber ditulis WEBSITE atau KASIR. Jangan mengarang biaya atau nilai pencairan jika API tidak memberikannya.

## Aturan normalisasi dan keamanan data

1. Validasi tanda tangan webhook atau mekanisme autentikasi resmi yang ditentukan agregator. Jangan menganggap token sederhana cukup bila penyedia mensyaratkan signature.
2. Tolak payload tanpa platform, ID order eksternal, waktu, dan item yang valid.
3. Gunakan kunci unik logis `source_channel + external_order_id` untuk mencegah order ganda.
4. Simpan payload asli secara terbatas hanya bila dibutuhkan untuk audit; jangan simpan data sensitif yang tidak diperlukan.
5. Harga, kuantitas, diskon, dan total dihitung/divalidasi di server, bukan dipercaya mentah dari browser.
6. Catat kegagalan integrasi dan sediakan mekanisme retry yang idempoten.
7. Perubahan status di POS hanya dikirim balik ke platform jika API partner mendukungnya dan aturan transisinya telah diverifikasi.
8. Rahasia integrasi disimpan di Script Properties atau relay server yang memiliki penyimpanan rahasia; tidak di kode frontend atau spreadsheet.

## Pemetaan status awal

Status internal UMIK yang dipakai sekarang tetap dipertahankan. Pemetaan final harus mengikuti kontrak API agregator:

- Pesanan baru dari platform -> BARU.
- Diterima/dikonfirmasi untuk dibuat -> DIPROSES (hanya jika alur platform mengizinkan).
- Selesai -> SELESAI.
- Dibatalkan -> status BATAL terpisah; jangan mengubahnya menjadi SELESAI.

Status dan tindakan yang benar-benar didukung harus diuji di sandbox sebelum diaktifkan.

## Cetak tiket

- Pesanan baru yang sudah berhasil disimpan dan lolos pemeriksaan duplikasi dapat masuk antrean cetak.
- Kegagalan cetak tidak boleh menghapus order.
- Simpan status cetak terpisah: NOT_QUEUED, QUEUED, PRINTED, FAILED.
- Uji mekanisme auto-print bersama perangkat Printlet yang dipakai. Jangan menganggap webhook dapat langsung mencetak ke printer Bluetooth dari browser.
- Jangan mengubah `admin-printlet.html` pada tahap ini.

## Kandidat agregator dan gerbang keputusan

klikit Partner API adalah kandidat untuk diuji karena dokumentasinya menyebut webhook/API untuk pesanan GrabFood, ShopeeFood, dan GoFood ke POS sendiri. Namun akses Partner API bersifat ditinjau/berdasarkan undangan dan struktur biaya harus dikonfirmasi tertulis sebelum dipilih.

Sebelum produksi, minta konfirmasi tertulis mengenai:
- apakah merchant satu outlet dapat menggunakan jalur integrasi ini untuk POS milik sendiri;
- apakah akses yang ditawarkan benar-benar Partner API (bukan hanya dashboard klikit);
- GrabFood dan ShopeeFood tersedia untuk outlet UMIK di Pati;
- biaya aktivasi, top-up minimum, biaya bulanan, pajak, dan masa berlaku saldo;
- format webhook, signature, retry, rate limit, dan sandbox;
- dukungan sinkronisasi status, pembatalan, variasi/modifier, promo, ongkir, dan pajak;
- dukungan pencetakan otomatis atau integrasi ke bridge printer milik UMIK.

Jangan membangun konektor produksi berdasarkan asumsi atau dokumentasi publik yang belum cocok dengan akun merchant.

## Tahapan implementasi

### Tahap 0 — persetujuan integrator
Dapatkan jawaban dan penawaran tertulis dari agregator; jangan mengubah sistem produksi dahulu.

### Tahap 1 — fondasi internal UMIK
Tambahkan kolom metadata sumber, ID eksternal, status integrasi, dan status cetak secara aditif. Tambahkan label kanal pada daftar/detail pesanan. Pastikan WEBSITE dan KASIR tetap berjalan.

### Tahap 2 — adapter sandbox
Implementasikan validasi webhook sesuai signature resmi, normalisasi order, idempotensi, pencatatan error, dan pengambilan detail order melalui API.

### Tahap 3 — uji operasional
Uji order baru, variasi, item habis, perubahan, pembatalan, webhook berulang, gangguan internet, retry, dan cetak gagal. Cocokkan nilai order terhadap aplikasi merchant.

### Tahap 4 — produksi terbatas
Aktifkan satu kanal terlebih dahulu, pantau beberapa hari operasional, lalu aktifkan kanal kedua setelah stabil.

### Tahap 5 — rekonsiliasi keuangan
Pisahkan omzet kotor, diskon merchant, biaya platform, dan pencairan bersih. Fitur input pendapatan platform manual tetap tersedia sebagai cadangan sampai rekonsiliasi API terbukti konsisten.

## Kriteria selesai

- Tidak ada order ganda dari webhook berulang.
- Order eksternal tampil di dashboard Pesanan UMIK dengan label kanal.
- Order website dan kasir tidak berubah perilakunya.
- Cetak gagal tidak menyebabkan order hilang.
- Status pesanan dan pembatalan tidak salah dipetakan.
- Angka gross, fee, dan net dapat ditelusuri ke sumber platform.
- `admin-printlet.html` dan alur cetak lama tetap utuh.
