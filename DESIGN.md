# Panduan desain phpPgAdmin (Bootstrap 5, anti-slop)

Baca ini sebelum menambah atau mengubah tampilan. Pemakainya DBA dan developer
yang ingin memindai objek, menjalankan query, dan mengubah data tanpa salah
pencet. Padat dan jelas lebih penting daripada dekoratif.

## Fondasi

- Satu tema: `themes/bootstrap5/`. Bootstrap 5.3.9 (`bootstrap.min.css`,
  `bootstrap.bundle.min.js`) dan `global.css`. Tanpa CDN, webfont, atau build step.
- Pakai komponen dan utility Bootstrap di markup. Jangan meniru komponen lewat
  CSS. `global.css` hanya untuk token dan hal yang tidak dimiliki Bootstrap.
- Jangan mengedit `bootstrap.min.css`.

## Token

| Token | Nilai | Pemakaian |
|---|---|---|
| `--ppa-blue` | `#336791` | primary, header grid, blok judul Intro/Login/Servers |
| `--ppa-blue-dark` | `#28527a` | hover primary |
| `--ppa-ink` | `#14263a` | heading, garis tegas |
| `--ppa-surface` | `#f5f7fa` | header/footer kartu, toolbar, label form |
| `--bs-border-color` | `#dde3ea` | semua garis |
| `--bs-danger` | bawaan | hanya aksi yang menghancurkan data |

Font sistem. Monospace hanya untuk SQL, isi data, host, dan port. Ukuran dasar
`.875rem`.

## Komponen

| Kebutuhan | Gunakan |
|---|---|
| Daftar objek | `$misc->printTable()` (`table table-hover table-sm ppa-list`) |
| Tab | `$misc->printTabs()` (`nav nav-tabs`) |
| Breadcrumb | `$misc->printTrail()` |
| Aksi halaman | `$misc->printNavLinks()` |
| Aksi per baris | `btn btn-sm ppa-action`, tambah `ppa-danger` bila menghancurkan |
| Pesan | `$misc->printMsg()` (`alert alert-info`), error `alert alert-danger` |
| Input | `form-control form-control-sm`, `form-select form-select-sm`, `form-check-input` |
| Halaman | `$misc->printPages()` (`pagination`) |
| Hasil query | dua `card`: editor, lalu toolbar + grid + pagination |

Jangan menulis HTML sendiri bila helper di atas sudah ada.

## Salin inline, empty state, scrollbar

- Nilai yang lazim disalin (nama objek, sel data, definisi) pakai
  `$misc->copyable($html, $nilaiMentah)`. Beri `false` sebagai argumen ketiga
  bila jumlahnya terlalu banyak untuk dilewati dengan Tab. Blok `pre.data`
  diberi tombol otomatis oleh `js/ui.js`.
- Keadaan kosong pakai `$misc->printEmpty($judul, $opsi)`: ikon, judul,
  deskripsi, `command` (SQL yang bisa disalin), dan `actions`. Jangan menulis
  `<p>` "tidak ada data" sendiri.
- `js/scrollbar.js` (`PPAScrollbar(elemen)`) dipakai sidebar dan offcanvas.
  Scroll tetap native; perangkat sentuh memakai scrollbar bawaan. Jangan
  menambah library.

## Pola halaman

- Aksi yang cuma "yakin?" (vacuum, analyze, reindex, cluster) dibuka di modal:
  form cukup diberi `data-ppa-confirm="Judul"`.
- Daftar tugas pakai `.ppa-tasks`: nama, satu kalimat akibatnya, satu tombol.
- Form export selalu lewat `Misc::printExportForm()`. Jangan menyalin markup-nya.
- Statistik: angka penting sebagai `.ppa-stat`, perbandingan sebagai tabel
  `.ppa-stat-table`. "Belum ada data" ditulis, jangan ditampilkan sebagai 0%.
- Matriks hak akses memakai `.ppa-matrix`; entri tanpa nama adalah `PUBLIC`.

## Dialog tanpa kedip

- Frame dialog tersembunyi di balik spinner sampai `js/sqlmodal.js` memberi
  `.is-ready`. Jangan menampilkan frame lewat cara lain.
- Export dan Import memakai dialog `transfer`; SQL, Find, History memakai modal
  besar; isinya selebar modal, tanpa scroll horizontal.

## Tanggal

- Kolom `date` dan `timestamp` mendapat kalender otomatis lewat `printField()`.
  Input buatan sendiri cukup diberi `data-date="date"` atau `"datetime"`.
- Input tetap teks bebas (`now()`, `infinity` sah). Jangan ganti dengan
  `type="date"`, dan jangan menambah library kalender.

## Tombol

- Satu `btn-primary` per tampilan: aksi utama halaman atau form.
- Aksi kedua `btn-outline-secondary`. Pengatur tampilan (Expand, Refresh) tidak
  pernah primary.
- Konfirmasi drop, empty, delete: `btn-danger`.
- `printNavLinks()` otomatis menjadikan link pertama primary. Kalau bukan itu
  aksi utamanya, isi `$link['attr']['class']` sendiri.

## Dialog (`js/sqlmodal.js`)

| Kasus | Wadah | Dipilih lewat |
|---|---|---|
| Konfirmasi (drop, empty, vacuum) | modal | `action` cocok `CONFIRM` |
| Form (create, alter, edit, insert) | offcanvas | `action` cocok `FORM` |
| Detail kecil (sequence, function, role, kolom, privileges) | offcanvas | URL cocok `DETAIL`, link di dalam `.ppa-list` |
| SQL, Find, History | modal besar | id link di top bar |
| Table, view, schema, browse | halaman penuh | bukan dialog |

Aturan untuk halaman baru yang tampil di dialog:

- Server tetap merender halaman biasa. Harus tetap jalan tanpa JavaScript.
- Form wajib punya tombol `name="cancel"` (atau `name="no"`). Dialog memakai
  itu untuk tahu form belum selesai.
- Halaman hasil memakai `printMsg()` (menjadi toast) dan `printTabs()`
  (menentukan tujuan bila objek terhapus atau berganti nama).
- Jangan membuat dialog di dalam dialog.
- Di offcanvas, baris tombol (`<p>` berisi submit, atau `ul.navlink`) otomatis
  menjadi footer di dasar panel. Letakkan tombol di baris itu, bukan di tengah
  form. Isi yang lebar di-scroll ke samping, jangan dipadatkan.

## Daftar anti-slop

Jangan:

- membungkus semua hal dalam kartu, atau kartu di dalam kartu;
- menambah gradien, bayangan, glassmorphism, atau animasi masuk;
- menulis eyebrow HURUF KAPITAL di atas judul, atau menyelipkan emoji;
- menambah ikon yang tidak membedakan apa pun;
- memberi warna pada angka atau badge yang tidak menyatakan status;
- menampilkan empty state tanpa langkah berikutnya;
- menampilkan tombol yang sama dua kali dalam satu tampilan;
- menulis warna hex baru di luar tabel token;
- menambal markup lama dengan selektor panjang. Ubah markup-nya.

Lakukan:

- sentence case, kata kerja yang sama dari tombol sampai pesan hasil
  ("Insert" lalu "Row inserted.");
- semua teks lewat `$lang`;
- pastikan fokus keyboard terlihat, lebar 360px tetap bisa dipakai, dan
  `prefers-reduced-motion` dihormati;
- cek hasilnya di browser, termasuk keadaan kosong, data banyak, dan error.

Warna biru pekat adalah satu-satunya elemen yang mencolok. Selebihnya tenang.
