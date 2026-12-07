/* TerasWali — Konfigurasi Terpusat Aplikasi (js/config.js)
 *
 * Ubah nilai awal di bawah ini sebelum aplikasi di-deploy / di-hosting
 * agar seluruh perangkat langsung menggunakan identitas instansi & koneksi backend yang sama.
 * Kredensial awal TIDAK pernah ditampilkan di layar login publik.
 */
window.TW = window.TW || {};

TW.Config = {
  /* 1. IDENTITAS INSTANSI, SEKOLAH & GURU WALI KELAS */
  APP_NAME: 'TerasWali',
  APP_VERSION: '2.2.0',
  INSTANSI: 'Pemerintah Daerah / Dinas Pendidikan',
  SEKOLAH: 'SMP Negeri 1 Nusantara',
  NPSN: '20219401',
  ALAMAT_SEKOLAH: 'Jl. Pendidikan Raya No. 12 · Telp. (022) 420-1189',
  KELAS: 'VII-A',
  TAHUN_AJARAN: '2026/2027 · Ganjil',
  NAMA_WALI: 'Wali Kelas, S.Pd.',
  NIP_WALI: '199004152019031004',
  MAPEL_WALI: 'Guru Matematika & Wali Kelas',
  FOTO_WALI: '',
  NAMA_KEPSEK: 'Kepala Sekolah, M.Pd.',
  NIP_KEPSEK: '197608122003121002',

  /* Tema visual awal ('emerald' | 'royal' | 'teal' | 'amber' | 'violet') & Sidebar ('dark' | 'light') */
  DEFAULT_THEME: 'emerald',
  DEFAULT_SIDEBAR: 'dark',

  /* Logo default (opsional: URL gambar atau data URI; dapat diunggah langsung di menu Pengaturan) */
  LOGO_INSTANSI: '',
  LOGO_SEKOLAH: '',

  /* Penugasan Guru Wali (Permendikdasmen No. 11 Tahun 2025 — Ekuivalensi 2 JP/Minggu) */
  NOMOR_SK_GURUWALI: '800/042/SMPN1/VII/2026',
  TANGGAL_SK_GURUWALI: '2026-07-15',

  /* 2. KEAMANAN & AKUN AKSES (Tidak ditampilkan di halaman login publik) */
  DEFAULT_USERNAME: 'walikelas', // Username awal Wali Kelas (ubah di menu Pengaturan → Akun & Koneksi)
  DEFAULT_PIN: '1234',           // Kata sandi / PIN awal Wali Kelas (4–32 karakter, ubah di Pengaturan)
  MAX_LOGIN_TRIES: 5,            // Batas percobaan gagal sebelum dikunci sementara (persisten di browser)
  LOCKOUT_MS: 30000,             // Durasi kunci sementara dalam milidetik (30.000 = 30 detik)

  /* 3. BACKEND GOOGLE SHEETS (Google Apps Script Web App) */
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbwoIsCRiU7CbC5NAnQrrMIryfR9GeYceiS0yldLI_JJ8s-FpYqa7Zen_YcyCyy3DVBLtA/exec', // Tempel URL "/exec" Web App Anda di sini
  SYNC_TOKEN: '',                // Opsional: samakan dengan SECRET_TOKEN di apps-script/Code.gs
  AUTO_SYNC: true,               // Otomatis kirim perubahan ke Google Sheets saat simpan data (jika URL terisi)
  SYNC_ON_LOAD: true,            // Otomatis tarik pembaruan dari Google Sheets (metadata publik / data admin)

  /* 4. KUNCI PENYIMPANAN BROWSER */
  STORAGE_KEYS: {
    DB: 'teraswali_db',
    SETTINGS: 'teraswali_settings',
    SESSION: 'teraswali_session',
    LOCKOUT: 'teraswali_auth_lock',
    DELETED: 'teraswali_deleted_ids',
  },

  /* 5. ATURAN MESIN LAMPU LALU LINTAS KEHADIRAN */
  TRAFFIC_LIGHT: {
    YELLOW_ALPA: 2,              // Akumulasi Alpa == 2 pada periode terpilih → Kuning ("Perlu Ngobrol Santai")
    RED_ALPA: 3,                 // Akumulasi Alpa >= 3 pada periode terpilih → Merah ("Wajib Hubungi Ortu")
  },

  /* 6. DAFTAR TOPIK BILIK CURHAT (Mode Siswa) */
  CURHAT_TOPICS: [
    'Belajar / Akademik',
    'Pertemanan',
    'Perundungan',
    'Keluarga',
    'Kesehatan & Emosi',
    'Lainnya',
  ],
};
