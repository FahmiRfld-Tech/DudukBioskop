# Data Kaggle untuk DudukBioskop

Dataset acuan: [Cinema Tickets - Kaggle](https://www.kaggle.com/datasets/arashnic/cinema-ticket).

## Cara menyiapkan file

1. Unduh dataset dari halaman Kaggle tersebut.
2. Ekstrak file CSV yang bernama `cinemaTicket_Ref.csv`.
3. Letakkan file tersebut di folder `data/` pada repository ini.
4. Dari direktori utama repository, jalankan:

   ```bash
   python scripts/build_occupancy_reference.py
   ```

5. Program akan membuat `data/occupancy_reference.json`. File JSON tersebut berisi jumlah data valid dan nilai Q1, median, serta Q3 dari kolom `occu_perc`.
6. Commit file JSON hasil olahan ke repository agar endpoint API pada deployment dapat menggunakannya. File CSV asli tidak perlu di-commit.

## Cara kerja

- Kolom yang digunakan: `capacity` dan `occu_perc`.
- Baris dengan nilai kosong, kapasitas tidak positif, atau okupansi di luar 0–100% dikeluarkan.
- Q1 menjadi skenario okupansi rendah.
- Median menjadi skenario okupansi sedang.
- Q3 menjadi skenario okupansi tinggi.
- Persentil ini menjadi persentase kursi yang disimulasikan terisi pada auditorium virtual.

Dataset ini merupakan data tingkat pertunjukan/bioskop. Dataset tidak menyediakan nomor kursi, koordinat kursi, maupun penilaian kenyamanan. Karena itu, dataset hanya digunakan sebagai acuan okupansi; geometri dan penilaian kursi tetap dihitung oleh sistem Fuzzy Mamdani.

Periksa ketentuan lisensi dan atribusi pada halaman Kaggle sebelum mendistribusikan ulang data.
