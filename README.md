# BINUS Exam & Quiz Practice

Platform latihan ujian mandiri (**Quiz, UTS, UAS**) dan latihan **Competitive Programming bahasa C** untuk mahasiswa Computer Science BINUS.

## Fitur Utama

1. **Mulai Latihan**
   - 4 kartu statistik ringkas (Total Bank Soal, 5 Mata Kuliah, Soal Perlu Diulang, Skor Terakhir).
   - Pengaturan sesi latihan berdasarkan mata kuliah, fokus evaluasi (`Quiz`/`UTS`/`UAS`), 3 mode latihan (**Mode Santai**, **Simulasi Ujian** dengan timer 1 menit/soal, dan **Review Salah**), jumlah soal (`5`, `10`, `Semua`), dan acak urutan.
   - Pintasan paket soal 1-klik untuk 5 mata kuliah inti: *Algorithm & Programming*, *Program Design Method*, *Matematika Diskrit*, *Basic Statistics*, dan *Linear Algebra*.
2. **Ruang Ujian**
   - Navigasi nomor soal berindikator warna status (belum dijawab, aktif, terjawab, ragu, benar/salah).
   - Syntax highlighting untuk potongan kode, tombol **Tandai Ragu**, pintasan keyboard (`A`–`D` pilih jawaban, `←`/`→` pindah soal), pembahasan instan (Mode Santai), serta layar Hasil & Review lengkap.
3. **Bank Soal**
   - Pencarian teks dan filter berdasarkan mata kuliah serta tipe evaluasi.
   - Modal **Tambah Soal Manual** dan **Import JSON** (divalidasi dengan `Zod`) lengkap dengan tombol *Muat Contoh Format*.
4. **Arena CP (C)**
   - 5 soal CP bahasa C bergaya Lab Algopro BINUS (*Pesan Sandi L33t*, *Deret Ganjil Rekursif*, *Iuran Bertingkat Modulo*, *Jarak Gerai Terdekat*, *Pisah Genap lalu Ganjil*) + fitur tambah soal CP kustom.
   - Editor `@monaco-editor/react` (bahasa C, tema gelap kustom Obsidian), *Custom Input*, *Run Sample / Custom*, *Submit & Judge*, dan panel verdict (`Accepted (AC)`, `Wrong Answer (WA)` dengan diff output vs expected, `Time Limit Exceeded`, `Compile/Runtime Error`).

## Setup & Menjalankan Proyek

### 1. Instalasi Dependensi

```bash
npm install
```

### 2. Konfigurasi Environment

Salin `.env.example` menjadi `.env` dan sesuaikan nilainya:

```bash
cp .env.example .env
```

- `DATABASE_URL`: Connection string PostgreSQL Anda.
- `JUDGE0_API_URL` & `JUDGE0_API_KEY`: Kredensial Judge0 CE API (RapidAPI atau self-hosted). Jika belum diisi saat development, aplikasi otomatis menggunakan fallback lokal (GCC terisolasi bila tersedia, atau Dev Fallback evaluator).

### 3. Migrasi & Seed Database (PostgreSQL + Prisma)

```bash
npx prisma generate
npx prisma db push
npx prisma db seed
```

### 4. Jalankan Server Development

```bash
npm run dev
```

Buka `http://localhost:3000`.
