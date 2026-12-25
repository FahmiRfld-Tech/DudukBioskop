# Metodologi DudukBioskop

## Pertanyaan penelitian
Bagaimana sistem inferensi Fuzzy Mamdani dapat memberi peringkat kursi berdasarkan geometri layar dan preferensi penonton, sekaligus memvisualisasikan estimasi perspektif berdasarkan koordinat yang sama?

## Objek dan data
Tiga auditorium **virtual**: 8×10, 10×16, dan 15×20 kursi. Parameter meter (lebar/tinggi layar, jarak awal, pitch, lebar kursi, aisle, riser, eye height) ditetapkan pada HALLS di fuzzy.py. Dataset Kaggle Cinema Tickets digunakan sebagai acuan tingkat okupansi melalui kolom capacity dan occu_perc; dataset ini tidak memuat koordinat kursi maupun label kenyamanan. Status kursi terisi dalam auditorium virtual ditempatkan secara pseudo-random deterministik menggunakan tingkat okupansi dari skenario dataset. Geometri auditorium dan skor kenyamanan tetap merupakan simulasi, bukan pengukuran bioskop nyata.

## Geometri
Misalkan pusat horizontal layar x=0, bidang layar z=0, lebar W, tinggi pusat Hc. Mata penonton berada di (x,y,z). Jarak planar d=sqrt(x²+z²). Bentang horizontal layar θ=atan2(W/2−x,z)−atan2(−W/2−x,z). Deviasi horizontal φ=atan2(|x|,z); deviasi vertikal ψ=atan2(|Hc−y|,d). Sudut dikonversi ke derajat. Renderer WebGL 2 dan Canvas2D fallback menggunakan transformasi kamera dan proyeksi perspektif dari koordinat mata yang sama; FOV horizontal default 76° tetap untuk POV dan perbandingan. Visualisasi V3 menambahkan tema Regular (regular, 160 kursi), Satin-inspired (intimate, 80 kursi), serta Starium-inspired (grand, 300 kursi) sebagai inspirasi interior, bukan geometri CGV yang diukur. Perubahan material, tekstur layar, dan arah kamera tidak memengaruhi skor atau hasil eksperimen.

## Fuzzifikasi
T(a,b,c,d) adalah trapesium: 0 di luar [a,d]; naik linier dari 0 ke 1 pada [a,b]; 1 pada [b,c]; turun linier pada [c,d]. a=b atau c=d adalah shoulder; b=c menghasilkan segitiga. Variabel span: 0–180°, horizontal/vertikal: 0–90°. Target span t=40°,52°,31° untuk seimbang, imersif, santai. Angka adalah rancangan heuristik, bukan standar klinis atau sinema.

| Input | Himpunan | Parameter (a,b,c,d) |
|---|---|---|
| Bentang layar | Kecil | 0,0,t−16,t−4 |
| Bentang layar | Ideal | t−16,t−3,t+3,t+16 |
| Bentang layar | Besar | t+4,t+16,180,180 |
| Horizontal | Tengah | 0,0,9,22 |
| Horizontal | Miring | 10,23,30,44 |
| Horizontal | Ekstrem | 30,46,90,90 |
| Vertikal | Rendah | 0,0,9,20 |
| Vertikal | Sedang | 10,21,26,39 |
| Vertikal | Tinggi | 27,40,90,90 |

Keanggotaan keluaran 0–100: rendah (0,0,18,40); cukup (24,45,45,65); baik (50,70,70,87); sangat baik (73,91,100,100).

## Basis aturan dan inferensi
27 aturan (3×3×3). Penalty rule: layar ideal=0, kecil/besar=1; horizontal tengah=0, miring=1, ekstrem=2; vertikal rendah=0, sedang=1, tinggi=2. Jumlah penalti 0 → sangat baik; 1 → baik; 2 → cukup; ≥3 → rendah. Ini menentukan konsekuen aturan individual, bukan skor akhir.

Untuk aturan i, α_i=min(μ_layar, μ_horizontal, μ_vertikal). Implikasi Mamdani min(α_i, μ_konsekuen(z)); agregasi max seluruh aturan. Centroid diskrit: Σ z μ_agregat(z) / Σ μ_agregat(z) untuk z=0,1,...,100. Contoh input ideal (40°,0°,0°), profil Seimbang, menghasilkan 90,52 berdasarkan centroid himpunan sangat baik. Bukan 100 karena sebaran fungsi keanggotaan.

Kursi tersedia diurutkan menurun menurut skor, lalu deviasi horizontal dan ID sebagai tie-break. Kursi terisi tidak direkomendasikan namun boleh diperiksa POV.

## Skenario dan hasil
Jalankan python experiments/run.py; hasil tabel ada di experiments/results.json dan CSV. Evaluasi 3 studio × 3 profil = 9 skenario dan 1.620 pasangan kursi–profil. Pemeriksaan simetri, preferensi, rentang skor, ranking, okupansi, perbandingan input ideal dengan kondisi ekstrem, serta 1.176 kombinasi grid. **28/28 pemeriksaan komputasional lulus**. Uji unit/API: 9 lulus. Tidak ada klaim akurasi terhadap opini manusia; survei terpisah diperlukan untuk mengevaluasi validitas subjektif.

## Referensi
[1] L. A. Zadeh, “Fuzzy sets,” Information and Control, 8(3), 338–353, 1965. https://doi.org/10.1016/S0019-9958(65)90241-X.
[2] E. H. Mamdani dan S. Assilian, “An experiment in linguistic synthesis with a fuzzy logic controller,” International Journal of Man-Machine Studies, 7(1), 1–13, 1975. https://doi.org/10.1016/S0020-7373(75)80002-2.
[3] M. Ilic, “Cinema Seat Preview Experiment,” Codrops, 12 Jan. 2016. https://tympanus.net/codrops/2016/01/12/cinema-seat-preview-experiment/. Referensi konsep visual, bukan sumber implementasi kode.

## Validasi lanjutan yang disarankan
Dengan izin pembimbing, lakukan penilaian pengalaman pengguna terhadap beberapa kursi simulasi, bandingkan urutan preferensi dengan skor Fuzzy, analisis perbedaan, dan sesuaikan aturan berdasarkan hasil. Simpan data anonim. Tidak dilakukan dalam pengujian komputasional saat ini.

## Acuan dataset Kaggle dan skenario okupansi

Dataset sekunder yang digunakan sebagai acuan adalah [Cinema Tickets](https://www.kaggle.com/datasets/arashnic/cinema-ticket), khususnya kolom `capacity` dan `occu_perc`. Dataset menggambarkan aktivitas tingkat pertunjukan/bioskop; tidak menyediakan nomor kursi, koordinat tiap kursi, maupun label kenyamanan. Dengan demikian, dataset tidak menjadi data latih atau label target untuk Fuzzy Mamdani.

Letakkan file `cinemaTicket_Ref.csv` yang diunduh dari Kaggle pada folder `data/`. Jalankan:

```bash
python scripts/build_occupancy_reference.py
```

Skrip memeriksa kolom `capacity` dan `occu_perc`, mengeluarkan baris yang memiliki nilai kosong, kapasitas tidak positif, atau okupansi di luar 0–100%, lalu menghitung kuartil dengan interpolasi linear:
- Q1 (persentil 25) sebagai skenario okupansi rendah.
- Median (persentil 50) sebagai skenario okupansi sedang.
- Q3 (persentil 75) sebagai skenario okupansi tinggi.

Ringkasan tersimpan di `data/occupancy_reference.json`. File CSV mentah tidak perlu dimasukkan ke Git; file JSON ringkasan perlu di-commit agar dapat dibaca oleh deployment.

Pada API, skenario dipilih melalui parameter `occupancy_scenario`:
- `/api/recommend?hall=regular&profile=balanced&occupancy_scenario=low`
- `/api/recommend?hall=regular&profile=immersive&occupancy_scenario=medium`
- `/api/recommend?hall=grand&profile=relaxed&occupancy_scenario=high`

Endpoint `/api/occupancy-reference` menampilkan nilai ringkasan dataset yang digunakan. Tanpa parameter `occupancy_scenario`, sistem mempertahankan nilai okupansi simulasi lama agar kompatibel dengan aplikasi yang sudah ada.

Persentase dari Kaggle hanya mengatur simulasi kursi yang dianggap terisi. Pola lokasi kursi terisi dibuat secara pseudo-random deterministik agar pengujian dapat diulang; bukan posisi tempat duduk dari transaksi asli. Nilai okupansi tidak mengubah geometri ataupun skor Fuzzy suatu kursi. Setelah kursi terisi dikeluarkan, kursi tersedia diurutkan berdasarkan skor Fuzzy menurun, deviasi horizontal, lalu ID kursi. Sistem menampilkan maksimal lima kursi; jumlahnya dapat kurang dari lima apabila kursi tersedia kurang dari lima.

Nilai okupansi simulasi aktual dapat sedikit berbeda dari persentase target karena jumlah kursi bersifat diskret dan penempatan status terisi memakai pola deterministik. Kolom `capacity` diringkas sebagai median kapasitas dataset untuk konteks pembanding, tetapi jumlah kursi auditorium virtual (80, 160, 300) tetap merupakan parameter geometri yang dirancang pada program dan tidak diubah otomatis oleh data Kaggle.

