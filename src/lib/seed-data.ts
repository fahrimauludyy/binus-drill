import type { CPTestCase } from "./types";

export interface SeedQuestionInput {
  id: string;
  course:
    | "Algorithm & Programming"
    | "Program Design Method"
    | "Matematika Diskrit"
    | "Basic Statistics"
    | "Linear Algebra";
  type: "Quiz" | "UTS" | "UAS";
  difficulty: "Easy" | "Medium" | "Hard";
  question: string;
  code: string | null;
  options: [string, string, string, string];
  answer: number;
  explanation: string;
}

export interface SeedCPProblemInput {
  id: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topic: string;
  desc: string;
  inputFmt: string;
  outputFmt: string;
  testCases: CPTestCase[];
  starter: string;
  solution: string;
  hint: string;
}

export const SEED_QUESTIONS: SeedQuestionInput[] = [
  // ===================== 1. ALGORITHM & PROGRAMMING (4 soal) =====================
  {
    id: "q-algopro-1",
    course: "Algorithm & Programming",
    type: "Quiz",
    difficulty: "Medium",
    question:
      "Apa keluaran (output) dari potongan program bahasa C berikut yang menggunakan pointer dan aritmetika array?",
    code: `#include <stdio.h>

int main() {
    int arr[] = {10, 20, 30, 40, 50};
    int *p = arr + 1;
    printf("%d %d", *(p + 2), p[-1]);
    return 0;
}`,
    options: ["30 10", "40 10", "40 20", "30 20"],
    answer: 1,
    explanation:
      "Pointer p diarahkan ke arr + 1 (yaitu elemen indeks 1 bernilai 20). Maka *(p + 2) mengakses arr[1 + 2] = arr[3] = 40, dan p[-1] mengakses *(p - 1) = arr[0] = 10.",
  },
  {
    id: "q-algopro-2",
    course: "Algorithm & Programming",
    type: "UTS",
    difficulty: "Medium",
    question:
      "Berapakah hasil yang dicetak oleh fungsi rekursif berikut ketika dipanggil dari main()?",
    code: `#include <stdio.h>

int hitung(int n) {
    if (n <= 1) return 1;
    if (n % 2 == 0) return n + hitung(n - 2);
    return hitung(n - 1);
}

int main() {
    printf("%d", hitung(7));
    return 0;
}`,
    options: ["12", "13", "15", "19"],
    answer: 1,
    explanation:
      "hitung(7) -> hitung(6) -> 6 + hitung(4) -> 6 + 4 + hitung(2) -> 6 + 4 + 2 + hitung(0). Karena 0 <= 1 maka hitung(0) = 1. Total = 6 + 4 + 2 + 1 = 13.",
  },
  {
    id: "q-algopro-3",
    course: "Algorithm & Programming",
    type: "UAS",
    difficulty: "Hard",
    question:
      "Manakah pernyataan yang paling tepat mengenai kompleksitas waktu kasus terburuk (worst-case) dan stabilitas antara Merge Sort dan Quick Sort standar?",
    code: null,
    options: [
      "Merge Sort memiliki worst-case O(n log n) dan stabil; Quick Sort standar memiliki worst-case O(n²) dan tidak stabil.",
      "Merge Sort memiliki worst-case O(n²) dan tidak stabil; Quick Sort memiliki worst-case O(n log n) dan stabil.",
      "Keduanya memiliki worst-case O(n log n) dan sama-sama in-place dengan ruang tambahan O(1).",
      "Merge Sort tidak stabil tetapi selalu O(n log n); Quick Sort stabil dengan worst-case O(n²).",
    ],
    answer: 0,
    explanation:
      "Merge Sort selalu membagi array menjadi dua bagian seimbang sehingga worst-case tetap O(n log n) dan menjaga urutan elemen bernilai sama (stabil). Quick Sort standar dapat terdegradasi menjadi O(n²) jika pivot selalu minimum/maksimum dan bersifat tidak stabil.",
  },
  {
    id: "q-algopro-4",
    course: "Algorithm & Programming",
    type: "Quiz",
    difficulty: "Easy",
    question:
      "Mengapa penggunaan format scanf(\" %[^\\n]\", str) sering digunakan setelah membaca angka dengan scanf(\"%d\", &n) di soal praktikum C?",
    code: `int n;
char str[100];
scanf("%d", &n);
scanf(" %[^\\n]", str);`,
    options: [
      "Spasi di awal format mengonsumsi karakter whitespace/newline sisa dari input sebelumnya agar str tidak langsung terbaca kosong.",
      "Format %[^\\n] hanya bisa menerima angka sehingga memerlukan spasi di depannya.",
      "Spasi di depan wajib dipakai agar compiler GCC tidak menghasilkan Compile Error.",
      "Format tersebut otomatis mengalokasikan memori dinamis sesuai panjang string.",
    ],
    answer: 0,
    explanation:
      "scanf(\"%d\", &n) meninggalkan karakter '\\n' di input buffer. Jika langsung memanggil scanf(\"%[^\\n]\", str) tanpa spasi (atau getchar()), pembacaan langsung berhenti pada '\\n'. Spasi di awal format string membuang semua whitespace termasuk '\\n' yang tersisa.",
  },

  // ===================== 2. PROGRAM DESIGN METHOD (4 soal) =====================
  {
    id: "q-pdm-1",
    course: "Program Design Method",
    type: "Quiz",
    difficulty: "Easy",
    question:
      "Dalam struktur kontrol perancangan algoritma (Structured Programming), apa perbedaan mendasar antara perulangan DOWHILE (pre-test) dan REPEAT...UNTIL (post-test)?",
    code: null,
    options: [
      "DOWHILE menguji kondisi di awal sebelum badan loop dijalankan; REPEAT...UNTIL menjalankan badan loop minimal satu kali lalu menguji kondisi berhenti di akhir.",
      "DOWHILE selalu berjalan minimal satu kali; REPEAT...UNTIL boleh tidak berjalan sama sekali.",
      "DOWHILE hanya boleh digunakan untuk counter pasti, sedangkan REPEAT...UNTIL khusus untuk array.",
      "Tidak ada perbedaan perilaku eksekusi, hanya berbeda penulisan pseudocode.",
    ],
    answer: 0,
    explanation:
      "Pada perancangan terstruktur (PDM), DOWHILE adalah leading-decision loop (diuji di awal, bisa 0 kali eksekusi) sedangkan REPEAT...UNTIL adalah trailing-decision loop (dieksekusi minimal 1 kali dan berhenti ketika kondisi bernilai TRUE).",
  },
  {
    id: "q-pdm-2",
    course: "Program Design Method",
    type: "UTS",
    difficulty: "Easy",
    question:
      "Dalam perancangan modular (Modularization), kombinasi kualitas desain modul yang paling ideal dan mudah dipelihara adalah...",
    code: null,
    options: [
      "High Coupling dan Low Cohesion",
      "Low Coupling dan High Cohesion",
      "High Coupling dan High Cohesion",
      "Low Coupling dan Low Cohesion",
    ],
    answer: 1,
    explanation:
      "Desain modul yang baik memiliki Low Coupling (ketergantungan antar modul rendah, komunikasi jelas lewat parameter) dan High Cohesion (setiap modul fokus mengerjakan satu tugas spesifik secara utuh).",
  },
  {
    id: "q-pdm-3",
    course: "Program Design Method",
    type: "UTS",
    difficulty: "Medium",
    question:
      "Perhatikan pseudocode berikut. Berapakah nilai akhir variabel total setelah eksekusi selesai?",
    code: `SET total = 0
SET i = 1
DOWHILE i <= 5
    IF i MOD 2 <> 0 THEN
        total = total + (i * 2)
    ENDIF
    i = i + 1
ENDDO
PRINT total`,
    options: ["12", "15", "18", "30"],
    answer: 2,
    explanation:
      "Iterasi i berjalan dari 1 sampai 5. Kondisi i MOD 2 <> 0 terpenuhi saat i = 1, 3, dan 5. Maka total = (1*2) + (3*2) + (5*2) = 2 + 6 + 10 = 18.",
  },
  {
    id: "q-pdm-4",
    course: "Program Design Method",
    type: "UAS",
    difficulty: "Hard",
    question:
      "Pada tabel keputusan (Decision Table) untuk suatu aturan bisnis yang memiliki 3 kondisi biner (Ya/Tidak) independen, berapakah jumlah kombinasi aturan (rules) maksimal yang perlu diperiksa sebelum penyederhanaan?",
    code: null,
    options: ["6 rules", "8 rules", "9 rules", "12 rules"],
    answer: 1,
    explanation:
      "Jika terdapat k kondisi biner yang saling bebas, jumlah kombinasi aturan lengkap pada Decision Table adalah 2^k. Untuk k = 3, terdapat 2^3 = 8 kombinasi aturan.",
  },

  // ===================== 3. MATEMATIKA DISKRIT (4 soal) =====================
  {
    id: "q-matdis-1",
    course: "Matematika Diskrit",
    type: "Quiz",
    difficulty: "Easy",
    question:
      "Manakah pernyataan logika proposisional yang secara logis ekuivalen dengan implikasi (p → q)?",
    code: null,
    options: ["¬p ∧ q", "¬p ∨ q", "p ∨ ¬q", "q → p"],
    answer: 1,
    explanation:
      "Implikasi p → q hanya bernilai salah ketika p benar dan q salah. Oleh karena itu, p → q ≡ ¬p ∨ q (dan juga ekuivalen dengan kontraposisinya ¬q → ¬p).",
  },
  {
    id: "q-matdis-2",
    course: "Matematika Diskrit",
    type: "UTS",
    difficulty: "Medium",
    question:
      "Sebuah graf sederhana tak berarah memiliki 7 simpul (vertex) dengan derajat masing-masing 2, 2, 3, 3, 4, 4, dan 4. Berapakah jumlah sisi (edge) pada graf tersebut?",
    code: null,
    options: ["10 sisi", "11 sisi", "12 sisi", "22 sisi"],
    answer: 1,
    explanation:
      "Berdasarkan Handshaking Lemma, jumlah derajat seluruh simpul sama dengan 2|E|. Jumlah derajat = 2 + 2 + 3 + 3 + 4 + 4 + 4 = 22. Maka |E| = 22 / 2 = 11 sisi.",
  },
  {
    id: "q-matdis-3",
    course: "Matematika Diskrit",
    type: "UTS",
    difficulty: "Medium",
    question:
      "Dari 60 mahasiswa, 35 mengambil mata kuliah Algopro, 28 mengambil Matematika Diskrit, dan 12 mengambil keduanya. Berapa banyak mahasiswa yang tidak mengambil satu pun dari kedua mata kuliah tersebut?",
    code: null,
    options: ["7 mahasiswa", "9 mahasiswa", "11 mahasiswa", "15 mahasiswa"],
    answer: 1,
    explanation:
      "Dengan Prinsip Inklusi-Eksklusi: |A ∪ B| = |A| + |B| - |A ∩ B| = 35 + 28 - 12 = 51. Maka yang tidak mengambil keduanya adalah 60 - 51 = 9 mahasiswa.",
  },
  {
    id: "q-matdis-4",
    course: "Matematika Diskrit",
    type: "UAS",
    difficulty: "Hard",
    question:
      "Sebuah pohon rentang (Spanning Tree) dibentuk dari graf terhubung yang memiliki 15 simpul dan 28 sisi. Berapa banyak sisi yang harus dibuang agar terbentuk tepat sebuah Spanning Tree?",
    code: null,
    options: ["13 sisi", "14 sisi", "15 sisi", "16 sisi"],
    answer: 1,
    explanation:
      "Sebuah tree dengan n simpul selalu memiliki tepat n - 1 sisi. Untuk n = 15 simpul, Spanning Tree membutuhkan 14 sisi. Karena graf awal punya 28 sisi, maka jumlah sisi yang harus dibuang adalah 28 - 14 = 14 sisi.",
  },

  // ===================== 4. BASIC STATISTICS (4 soal) =====================
  {
    id: "q-stat-1",
    course: "Basic Statistics",
    type: "Quiz",
    difficulty: "Easy",
    question:
      "Diketahui himpunan data nilai kuis: 70, 75, 80, 80, 85, 90, 95. Manakah pasangan (Mean, Median, Modus) yang benar?",
    code: null,
    options: [
      "Mean = 82.14, Median = 80, Modus = 80",
      "Mean = 80.00, Median = 80, Modus = 80",
      "Mean = 82.14, Median = 85, Modus = 80",
      "Mean = 81.50, Median = 80, Modus = 85",
    ],
    answer: 0,
    explanation:
      "Jumlah data = 70 + 75 + 80 + 80 + 85 + 90 + 95 = 575. Mean = 575 / 7 = 82.14. Karena data sudah terurut dengan n = 7, nilai tengah (data ke-4) adalah 80. Nilai yang paling sering muncul (modus) adalah 80.",
  },
  {
    id: "q-stat-2",
    course: "Basic Statistics",
    type: "UTS",
    difficulty: "Medium",
    question:
      "Dua kejadian A dan B saling bebas (independent) dengan P(A) = 0.4 dan P(B) = 0.5. Berapakah nilai P(A ∪ B)?",
    code: null,
    options: ["0.20", "0.70", "0.80", "0.90"],
    answer: 1,
    explanation:
      "Karena A dan B independen, P(A ∩ B) = P(A) × P(B) = 0.4 × 0.5 = 0.20. Maka P(A ∪ B) = P(A) + P(B) - P(A ∩ B) = 0.4 + 0.5 - 0.2 = 0.70.",
  },
  {
    id: "q-stat-3",
    course: "Basic Statistics",
    type: "UAS",
    difficulty: "Hard",
    question:
      "Dalam uji hipotesis statistik dengan taraf signifikansi α = 0.05, diperoleh p-value = 0.018. Keputusan statistik yang tepat adalah...",
    code: null,
    options: [
      "Gagal menolak H0 karena p-value < α.",
      "Tolak H0 karena p-value < α, artinya terdapat bukti statistik yang cukup signifikan.",
      "Terima H0 secara mutlak karena p-value mendekati nol.",
      "Ubah taraf signifikansi α menjadi 0.01 agar H0 tidak ditolak.",
    ],
    answer: 1,
    explanation:
      "Aturan keputusan uji hipotesis: jika p-value ≤ α, kita menolak H0. Karena 0.018 < 0.05, H0 ditolak pada taraf signifikansi 5%.",
  },
  {
    id: "q-stat-4",
    course: "Basic Statistics",
    type: "UAS",
    difficulty: "Medium",
    question:
      "Nilai ujian berdistribusi normal dengan rata-rata μ = 75 dan simpangan baku σ = 10. Berapakah skor-Z (Z-score) untuk mahasiswa yang memperoleh nilai 90?",
    code: null,
    options: ["0.75", "1.25", "1.50", "2.00"],
    answer: 2,
    explanation:
      "Rumus standardisasi Z-score adalah Z = (X - μ) / σ = (90 - 75) / 10 = 15 / 10 = 1.50.",
  },

  // ===================== 5. LINEAR ALGEBRA (4 soal) =====================
  {
    id: "q-linalg-1",
    course: "Linear Algebra",
    type: "Quiz",
    difficulty: "Easy",
    question:
      "Diketahui matriks A berukuran 2×2 berikut. Berapakah nilai determinan det(A)?",
    code: `A = [ 4   3 ]
    [ 2   5 ]`,
    options: ["14", "20", "26", "-14"],
    answer: 0,
    explanation:
      "Untuk matriks 2×2 [[a, b], [c, d]], determinannya adalah ad - bc. Maka det(A) = (4)(5) - (3)(2) = 20 - 6 = 14.",
  },
  {
    id: "q-linalg-2",
    course: "Linear Algebra",
    type: "UTS",
    difficulty: "Medium",
    question:
      "Diketahui dua vektor di R³ yaitu u = (2, -1, 3) dan v = (1, 4, k). Agar vektor u dan v saling ortogonal (tegak lurus), berapakah nilai k?",
    code: null,
    options: ["k = 2/3", "k = -2/3", "k = 2", "k = -2"],
    answer: 0,
    explanation:
      "Dua vektor ortogonal jika hasil kali titiknya (dot product) sama dengan nol: u · v = (2)(1) + (-1)(4) + (3)(k) = 2 - 4 + 3k = 0 -> 3k = 2 -> k = 2/3.",
  },
  {
    id: "q-linalg-3",
    course: "Linear Algebra",
    type: "UTS",
    difficulty: "Hard",
    question:
      "Jika sebuah matriks persegi A berukuran 3×3 memiliki determinan det(A) = 0, manakah pernyataan berikut yang PASTI benar?",
    code: null,
    options: [
      "Matriks A memiliki invers tunggal A⁻¹.",
      "Sistem persamaan homogen Ax = 0 hanya memiliki solusi trivial x = 0.",
      "Matriks A bersifat singular (tidak memiliki invers) dan rank(A) < 3.",
      "Semua nilai eigen (eigenvalue) matriks A pasti bernilai positif.",
    ],
    answer: 2,
    explanation:
      "Berdasarkan Teorema Matriks Invertible, det(A) = 0 ekuivalen dengan A singular (tidak invertible), kolom-kolom A bergantung linear, rank(A) < n, dan λ = 0 adalah salah satu nilai eigennya.",
  },
  {
    id: "q-linalg-4",
    course: "Linear Algebra",
    type: "UAS",
    difficulty: "Hard",
    question:
      "Berapakah nilai-nilai eigen (eigenvalues) dari matriks segitiga atas B berikut?",
    code: `B = [ 3   7  -2 ]
    [ 0  -1   5 ]
    [ 0   0   4 ]`,
    options: [
      "λ = 3, -1, 4",
      "λ = 7, 5, -2",
      "λ = 0, 3, 4",
      "λ = 1, -1, 4",
    ],
    answer: 0,
    explanation:
      "Untuk matriks segitiga atas, segitiga bawah, atau diagonal, persamaan karakteristik det(B - λI) = 0 langsung menghasilkan perkalian entri diagonal utama: (3 - λ)(-1 - λ)(4 - λ) = 0, sehingga nilai eigennya adalah 3, -1, dan 4.",
  },
];

export const SEED_CP_PROBLEMS: SeedCPProblemInput[] = [
  {
    id: "cp-1-sandi-l33t",
    title: "Pesan Sandi L33t",
    difficulty: "Easy",
    topic: "String & Mapping",
    desc: `Tim keamanan siber laboratorium Algopro BINUS mencegat sebuah pesan rahasia yang disandikan menggunakan gaya L33t (leet speak) dan huruf campuran.

Tugasmu adalah mendekode satu baris teks masukan menjadi kalimat huruf kecil yang mudah dibaca dengan aturan konversi angka berikut:
- 1 → i
- 2 → r
- 3 → e
- 4 → a
- 5 → s
- 6 → g
- 7 → t
- 8 → b
- 9 → p
- 0 → o

Semua huruf kapital (A–Z) wajib diubah menjadi huruf kecil (a–z), sedangkan spasi dan tanda baca lainnya dibiarkan tetap sama.`,
    inputFmt:
      "Satu baris string S (panjang 1 hingga 1000 karakter) yang dapat memuat huruf kapital, huruf kecil, angka, spasi, dan tanda baca. Gunakan scanf(\"%[^\\n]\", s).",
    outputFmt:
      "Satu baris string hasil dekode sesuai tabel pemetaan dalam huruf kecil seluruhnya.",
    testCases: [
      {
        input: "81NU5 4L60920",
        expectedOutput: "binus algopro",
        isSample: true,
      },
      {
        input: "H3LL0 W02LD!",
        expectedOutput: "hello world!",
        isSample: false,
      },
      {
        input: "735 924K71KUM 53M35732 1",
        expectedOutput: "tes praktikum semester i",
        isSample: false,
      },
      {
        input: "0123456789",
        expectedOutput: "oireasgtbp",
        isSample: false,
      },
      {
        input: "K0D1N6 84H454 C 17U 532U",
        expectedOutput: "koding bahasa c itu seru",
        isSample: false,
      },
    ],
    starter: `#include <stdio.h>
#include <ctype.h>
#include <string.h>

int main() {
    char s[1005];
    if (scanf("%[^\\n]", s) != 1) return 0;

    // Tulis logika dekode L33t di sini

    printf("%s\\n", s);
    return 0;
}
`,
    solution: `#include <stdio.h>
#include <ctype.h>
#include <string.h>

int main() {
    char s[1005];
    if (scanf("%[^\\n]", s) != 1) return 0;

    const char map[10] = {'o', 'i', 'r', 'e', 'a', 's', 'g', 't', 'b', 'p'};
    int len = (int)strlen(s);

    for (int i = 0; i < len; i++) {
        if (s[i] >= '0' && s[i] <= '9') {
            s[i] = map[s[i] - '0'];
        } else {
            s[i] = (char)tolower((unsigned char)s[i]);
        }
    }

    printf("%s\\n", s);
    return 0;
}
`,
    hint: "Simpan tabel pemetaan angka 0–9 dalam array char map[10] = {'o','i','r','e','a','s','g','t','b','p'}. Iterasi setiap karakter string: jika digit '0'..'9', ganti dengan map[s[i] - '0']; selain itu ubah dengan tolower().",
  },
  {
    id: "cp-2-deret-ganjil-rekursif",
    title: "Deret Ganjil Rekursif",
    difficulty: "Easy",
    topic: "Recursion",
    desc: `Dalam latihan fungsi rekursif Lab Algopro, didefinisikan sebuah fungsi matematis f(n) untuk bilangan bulat non-negatif n sebagai berikut:

- f(0) = 0
- Jika n ganjil (n % 2 != 0), maka f(n) = 1
- Jika n genap (n > 0 dan n % 2 == 0), maka f(n) = f(n - 1) + f(n - 2)

Buatlah program bahasa C dengan fungsi rekursif untuk menghitung dan mencetak nilai f(N).`,
    inputFmt: "Satu bilangan bulat non-negatif N (0 ≤ N ≤ 40).",
    outputFmt: "Satu bilangan bulat yang menyatakan nilai f(N).",
    testCases: [
      {
        input: "6",
        expectedOutput: "3",
        isSample: true,
      },
      {
        input: "0",
        expectedOutput: "0",
        isSample: false,
      },
      {
        input: "7",
        expectedOutput: "1",
        isSample: false,
      },
      {
        input: "10",
        expectedOutput: "5",
        isSample: false,
      },
      {
        input: "24",
        expectedOutput: "12",
        isSample: false,
      },
    ],
    starter: `#include <stdio.h>

int f(int n) {
    // Tulis base case dan rekurensi di sini
    return 0;
}

int main() {
    int n;
    if (scanf("%d", &n) != 1) return 0;
    printf("%d\\n", f(n));
    return 0;
}
`,
    solution: `#include <stdio.h>

int f(int n) {
    if (n == 0) return 0;
    if (n % 2 != 0) return 1;
    return f(n - 1) + f(n - 2);
}

int main() {
    int n;
    if (scanf("%d", &n) != 1) return 0;
    printf("%d\\n", f(n));
    return 0;
}
`,
    hint: "Pastikan urutan kondisi base case tepat: cek n == 0 terlebih dahulu (kembalikan 0), lalu cek n % 2 != 0 (kembalikan 1), baru lakukan pemanggilan rekursif f(n - 1) + f(n - 2).",
  },
  {
    id: "cp-3-iuran-bertingkat-modulo",
    title: "Iuran Bertingkat Modulo",
    difficulty: "Medium",
    topic: "Recursion & Modulo",
    desc: `Sebuah organisasi kemahasiswaan merancang skema tabungan kas bertingkat selama N minggu. Nilai kas pada 3 minggu pertama sudah ditentukan yaitu A, B, dan C:

- f(1) = A
- f(2) = B
- f(3) = C
- Untuk N ≥ 4: f(N) = (f(N - 1) + 2 × f(N - 2) + 3 × f(N - 3)) mod 1000007

Karena angkanya dapat membesar dengan cepat, hasil akhir selalu dimodulo 1000007 (termasuk bila N ≤ 3). Hitunglah nilai f(N).`,
    inputFmt:
      "Satu baris berisi empat bilangan bulat A, B, C, dan N dipisahkan spasi (0 ≤ A, B, C ≤ 10⁶, 1 ≤ N ≤ 40).",
    outputFmt: "Satu bilangan bulat hasil f(N) mod 1000007.",
    testCases: [
      {
        input: "1 2 3 5",
        expectedOutput: "22",
        isSample: true,
      },
      {
        input: "1 2 3 4",
        expectedOutput: "10",
        isSample: false,
      },
      {
        input: "5 10 15 2",
        expectedOutput: "10",
        isSample: false,
      },
      {
        input: "1 1 1 6",
        expectedOutput: "26",
        isSample: false,
      },
      {
        input: "100 200 300 13",
        expectedOutput: "215686",
        isSample: false,
      },
    ],
    starter: `#include <stdio.h>

#define MOD 1000007LL

long long solve(long long a, long long b, long long c, int n) {
    // Gunakan rekursi dengan memoization atau DP agar tidak TLE
    return 0;
}

int main() {
    long long a, b, c;
    int n;
    if (scanf("%lld %lld %lld %d", &a, &b, &c, &n) != 4) return 0;
    printf("%lld\\n", solve(a, b, c, n));
    return 0;
}
`,
    solution: `#include <stdio.h>

#define MOD 1000007LL

long long memo[105];
int visited[105];
long long gA, gB, gC;

long long f(int n) {
    if (n == 1) return gA % MOD;
    if (n == 2) return gB % MOD;
    if (n == 3) return gC % MOD;
    if (visited[n]) return memo[n];

    visited[n] = 1;
    memo[n] = (f(n - 1) + 2LL * f(n - 2) + 3LL * f(n - 3)) % MOD;
    return memo[n];
}

int main() {
    int n;
    if (scanf("%lld %lld %lld %d", &gA, &gB, &gC, &n) != 4) return 0;
    printf("%lld\\n", f(n));
    return 0;
}
`,
    hint: "Gunakan tipe data long long untuk mencegah overflow saat mengalikan dengan 2 dan 3, lalu tambahkan array memoization agar kompleksitasnya turun dari O(3^N) menjadi O(N).",
  },
  {
    id: "cp-4-jarak-gerai-terdekat",
    title: "Jarak Gerai Terdekat",
    difficulty: "Easy",
    topic: "Absolute Difference & Sorting",
    desc: `Kampus BINUS berada pada koordinat satu dimensi REF. Di sepanjang jalan yang sama terdapat N gerai makanan yang masing-masing terletak pada koordinat pos₁, pos₂, ..., posₙ.

Mahasiswa ingin mengetahui daftar jarak absolut setiap gerai dari kampus, yaitu |posᵢ - REF|, lalu mengurutkan daftar jarak tersebut dari yang paling dekat hingga paling jauh (menaik).`,
    inputFmt:
      "Baris pertama berisi dua bilangan bulat N dan REF (1 ≤ N ≤ 1000, -10⁶ ≤ REF ≤ 10⁶). Baris kedua berisi N bilangan bulat koordinat gerai dipisahkan spasi.",
    outputFmt:
      "Satu baris berisi N bilangan bulat jarak |posᵢ - REF| yang telah diurutkan menaik, dipisahkan oleh satu spasi.",
    testCases: [
      {
        input: "5 10\n2 15 10 25 8",
        expectedOutput: "0 2 5 8 15",
        isSample: true,
      },
      {
        input: "4 0\n-5 3 -1 4",
        expectedOutput: "1 3 4 5",
        isSample: false,
      },
      {
        input: "3 -10\n-10 -12 -5",
        expectedOutput: "0 2 5",
        isSample: false,
      },
      {
        input: "6 100\n150 50 100 99 101 200",
        expectedOutput: "0 1 1 50 50 100",
        isSample: false,
      },
      {
        input: "1 42\n17",
        expectedOutput: "25",
        isSample: false,
      },
    ],
    starter: `#include <stdio.h>
#include <stdlib.h>

int main() {
    int n;
    long long ref;
    if (scanf("%d %lld", &n, &ref) != 2) return 0;

    long long dist[1005];
    for (int i = 0; i < n; i++) {
        long long pos;
        scanf("%lld", &pos);
        // Hitung jarak absolut |pos - ref|
        dist[i] = pos - ref;
    }

    // Urutkan array dist secara menaik lalu cetak

    return 0;
}
`,
    solution: `#include <stdio.h>
#include <stdlib.h>

int cmp(const void *a, const void *b) {
    long long va = *(const long long *)a;
    long long vb = *(const long long *)b;
    if (va < vb) return -1;
    if (va > vb) return 1;
    return 0;
}

int main() {
    int n;
    long long ref;
    if (scanf("%d %lld", &n, &ref) != 2) return 0;

    long long dist[1005];
    for (int i = 0; i < n; i++) {
        long long pos;
        scanf("%lld", &pos);
        long long d = pos - ref;
        dist[i] = d < 0 ? -d : d;
    }

    qsort(dist, (size_t)n, sizeof(long long), cmp);

    for (int i = 0; i < n; i++) {
        if (i > 0) printf(" ");
        printf("%lld", dist[i]);
    }
    printf("\\n");
    return 0;
}
`,
    hint: "Hitung d = pos - ref; jika d < 0 ubah menjadi -d (atau gunakan llabs). Setelah semua jarak disimpan dalam array, urutkan dengan qsort() atau Bubble/Merge Sort lalu cetak tanpa spasi berlebih di akhir baris.",
  },
  {
    id: "cp-5-pisah-genap-ganjil",
    title: "Pisah Genap lalu Ganjil",
    difficulty: "Medium",
    topic: "Filtering & Sorting",
    desc: `Diberikan sebuah larik berisi N bilangan bulat (dapat bernilai negatif, nol, maupun positif). Pisahkan bilangan-bilangan tersebut ke dalam dua kelompok:

1. Kelompok bilangan genap, diurutkan menaik (ascending).
2. Kelompok bilangan ganjil, diurutkan menaik (ascending).

Apabila salah satu kelompok tidak memiliki anggota sama sekali, cetak tanda hubung tunggal "-" pada baris kelompok tersebut.`,
    inputFmt:
      "Baris pertama berisi bilangan bulat N (1 ≤ N ≤ 1000). Baris kedua berisi N bilangan bulat dipisahkan spasi.",
    outputFmt:
      "Baris pertama: seluruh bilangan genap terurut menaik dipisahkan satu spasi (atau '-' jika kosong). Baris kedua: seluruh bilangan ganjil terurut menaik dipisahkan satu spasi (atau '-' jika kosong).",
    testCases: [
      {
        input: "7\n9 4 2 7 1 8 3",
        expectedOutput: "2 4 8\n1 3 7 9",
        isSample: true,
      },
      {
        input: "5\n10 2 6 8 4",
        expectedOutput: "2 4 6 8 10\n-",
        isSample: false,
      },
      {
        input: "4\n11 3 7 1",
        expectedOutput: "-\n1 3 7 11",
        isSample: false,
      },
      {
        input: "6\n-4 5 0 -3 2 -1",
        expectedOutput: "-4 0 2\n-3 -1 5",
        isSample: false,
      },
      {
        input: "6\n12 15 12 7 4 7",
        expectedOutput: "4 12 12\n7 7 15",
        isSample: false,
      },
    ],
    starter: `#include <stdio.h>
#include <stdlib.h>

int main() {
    int n;
    if (scanf("%d", &n) != 1) return 0;

    int even[1005], odd[1005];
    int ec = 0, oc = 0;

    for (int i = 0; i < n; i++) {
        int x;
        scanf("%d", &x);
        // Pisahkan x ke array even atau odd
    }

    // Urutkan masing-masing array dan cetak sesuai format

    return 0;
}
`,
    solution: `#include <stdio.h>
#include <stdlib.h>

int cmp(const void *a, const void *b) {
    int va = *(const int *)a;
    int vb = *(const int *)b;
    return (va > vb) - (va < vb);
}

void printArr(int arr[], int count) {
    if (count == 0) {
        printf("-\\n");
        return;
    }
    for (int i = 0; i < count; i++) {
        if (i > 0) printf(" ");
        printf("%d", arr[i]);
    }
    printf("\\n");
}

int main() {
    int n;
    if (scanf("%d", &n) != 1) return 0;

    int even[1005], odd[1005];
    int ec = 0, oc = 0;

    for (int i = 0; i < n; i++) {
        int x;
        scanf("%d", &x);
        if (x % 2 == 0) {
            even[ec++] = x;
        } else {
            odd[oc++] = x;
        }
    }

    qsort(even, (size_t)ec, sizeof(int), cmp);
    qsort(odd, (size_t)oc, sizeof(int), cmp);

    printArr(even, ec);
    printArr(odd, oc);
    return 0;
}
`,
    hint: "Gunakan kondisi (x % 2 == 0) untuk mendeteksi bilangan genap agar bilangan ganjil negatif (seperti -3 yang menghasilkan -3 % 2 == -1 di bahasa C) tetap masuk ke kelompok ganjil. Jangan lupa cetak '-' jika jumlah elemen kelompok = 0.",
  },
];
