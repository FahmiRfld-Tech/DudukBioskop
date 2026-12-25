# DudukBioskop 🎬

**Implementasi Metode Fuzzy Mamdani untuk Rekomendasi Pemilihan Kursi Bioskop Berbasis Visualisasi Tiga Dimensi**

Tugas Besar Kecerdasan Buatan · Teknik Komputer · Telkom University · Tahun Akademik 2026–2027

DudukBioskop adalah prototipe akademik independen untuk memperkirakan sudut pandang dan merekomendasikan kursi bioskop secara personal. Tidak menjual tiket, tidak mengambil data jaringan bioskop, dan tidak terhubung dengan penyedia AI eksternal.

**Live demo:** https://duduk-bioskop.vercel.app/

## Fitur

- Tiga auditorium virtual (80, 160, 300 kursi), dengan denah interaktif dan status ketersediaan simulasi.
- Render WebGL 2 instanced dengan kursi bulat, material kain/kulit, panel akustik, lorong bertingkat, layar film orisinal; POV, overview, layar penuh, arah kamera, dan perbandingan memakai koordinat mata penonton dari Python. Renderer Canvas2D berbasis mesh dan proyeksi film yang sama untuk perangkat tanpa WebGL 2 (frame film statis).
- Sistem Fuzzy Mamdani buatan sendiri: tiga masukan, 27 aturan, operator MIN–MAX, agregasi dan centroid diskrit.
- Tiga profil preferensi: Seimbang, Imersif dan Santai.
- Top 5 kursi tersedia, penjelasan derajat keanggotaan dan aturan aktif, grafik agregasi, ekspor evaluasi CSV.
- Dokumentasi metode dan hasil eksperimen yang reproducible di aplikasi dan API.

## Tema virtual V3
- Regular (regular, 160), Satin-inspired (intimate, 80), dan Starium-inspired (grand, 300). Nama tema adalah inspirasi visual, bukan layanan resmi atau geometri CGV yang diukur. Semua pengaturan posisi kursi, ukuran layar, aturan, dan eksperimen tetap identik dengan versi akademik.
- Inspirasi visual: [CGV Satin Class](https://www.cgv.id/en/special_audi/detail/SA202208310227215306), [varian auditorium CGV](https://www.cgv.id/en/content/about_us). Proyeksi layar adalah ilustrasi film fiksi orisinal dengan gerakan pan lambat, bukan cuplikan film komersial.
- Default FOV horizontal POV tetap 76° untuk memberi pembandingan konsisten. Jeda animasi, reset pandangan, dan mode layar penuh tidak mengubah skor Fuzzy.

## Instalasi lokal

Python 3.12 disarankan. Tidak perlu Node.js, database atau API key. GPU WebGL 2 hanya untuk visualisasi realistis (fallback Canvas2D bila tidak tersedia).

```bash
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Buka http://127.0.0.1:8000. Dokumentasi API: http://127.0.0.1:8000/docs.

## Pengujian yang dapat diulang

```bash
python -m pip install -r requirements-dev.txt
python experiments/run.py
python -m unittest discover -s tests -v
```

Hasil eksperimen yang diperoleh saat pengembangan: **28/28 pemeriksaan properti lulus**, 9 unit/integration test lulus, 1.620 kombinasi kursi–profil dievaluasi pada 9 skenario, dan 1.176 kombinasi grid masukan diperiksa. Bukan akurasi prediksi kenyamanan manusia; tidak ada data pengguna nyata.

Hasil terukur: [results.json](experiments/results.json). Detail setiap kursi dapat diperoleh kembali dengan menjalankan eksperimen atau tombol ekspor CSV di aplikasi. Dokumen metodologi: [docs/METODOLOGI.md](docs/METODOLOGI.md). Panduan presentasi: [docs/PRESENTASI.md](docs/PRESENTASI.md).

## Arsitektur

```
Browser (denah, preferensi, Canvas 3D)
      | JSON / HTTP
FastAPI (main.py)
      |
Geometri virtual + Fuzzy Mamdani (fuzzy.py)
      |
Ranking tersedia, aturan aktif, agregasi, centroid
```

| Berkas | Fungsi |
|---|---|
| fuzzy.py | geometri, membership, basis aturan, agregasi, defuzzifikasi, rekomendasi |
| main.py | REST API dan frontend |
| public/ | antarmuka, renderer perspektif, grafik dan interaksi |
| experiments/run.py | eksperimen deterministik dan keluaran data |
| tests/test_fuzzy.py | uji model, geometri, rekomendasi, dan API |
| docs/ | metodologi, keterbatasan, kerangka presentasi dan acuan |

## Deployment Vercel

Import repository ini sebagai proyek baru, pilih preset FastAPI, root directory repository, tanpa environment variables. Runtime Python 3.12. Aplikasi melayani frontend dan API dari origin yang sama. Tidak perlu memasukkan secret.

## Kesesuaian dengan juknis

Mengimplementasikan opsi Sistem Fuzzy dalam Python. Bukan Machine Learning dengan data latih; batas 100 sampel dalam panduan berlaku khusus opsi ML. Sistem Fuzzy tidak ditandai poin lebih pada panduan. Program harus disertai laporan dan video presentasi, maksimal 15 slide/10 menit. Judul, identitas anggota, kontribusi individu, link laporan/video, serta persetujuan pengajuan judul harus dilengkapi kelompok berdasarkan keadaan sebenarnya.

## Keterbatasan

- Semua ukuran, jumlah kursi, status ketersediaan, dan target preferensi merupakan asumsi simulasi, bukan data nyata XXI, CGV, atau jaringan lain.
- Skor bukan probabilitas, ukuran kesehatan, atau bukti kenyamanan pengguna nyata; validasi subjektif belum dilakukan.
- Tidak ada transaksi tiket, integrasi akun, audio, atau model halangan kepala penonton.
- Model perspektif menghasilkan ilustrasi 3D dari geometri; tidak menggantikan foto atau pengukuran auditorium.
- Referensi dan kode dipakai secara etis; desain serta renderer proyek ini dibuat sendiri, tidak menyalin aplikasi komersial.

## Acuan okupansi dari Kaggle

Dataset [Cinema Tickets - Kaggle](https://www.kaggle.com/datasets/arashnic/cinema-ticket) digunakan sebagai acuan tingkat keterisian, bukan sebagai dataset training atau label kenyamanan kursi.

1. Unduh dan ekstrak `cinemaTicket_Ref.csv` dari Kaggle.
2. Simpan di `data/cinemaTicket_Ref.csv`.
3. Jalankan:

   ```bash
   python scripts/build_occupancy_reference.py
   ```

4. Periksa nilai Q1, median, dan Q3 pada `data/occupancy_reference.json`.
5. Commit file JSON hasil olahan tersebut agar endpoint skenario okupansi tersedia pada deployment. CSV mentah diabaikan oleh Git.

Endpoint:
- `GET /api/occupancy-reference`: ringkasan dan nilai skenario dari Kaggle.
- `GET /api/recommend?hall=regular&profile=balanced&occupancy_scenario=low`
- `GET /api/recommend?hall=regular&profile=immersive&occupancy_scenario=medium`
- `GET /api/recommend?hall=grand&profile=relaxed&occupancy_scenario=high`

Parameter `occupancy_scenario` menerima `low`, `medium`, atau `high`. Tanpa parameter tersebut, perilaku okupansi default versi sebelumnya tetap digunakan. Dataset hanya mengatur simulasi ketersediaan kursi; posisi kursi terisi dibuat deterministik dan bukan rekaman kursi asli. Algoritma 27 aturan Fuzzy Mamdani, MIN–MAX, centroid, dan ranking Top 5 tetap dihitung dari geometri auditorium virtual dan profil penonton.

**Penting:** karena Kaggle tidak menyediakan seat ID dan posisi kursi, dataset tidak dapat menentukan kursi paling nyaman. Validasi kenyamanan nyata memerlukan data dimensi auditorium atau survei penonton.

