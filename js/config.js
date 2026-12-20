/* TerasWali — Konfigurasi Terpusat Aplikasi (js/config.js)
 *
 * Sesuaikan identitas awal instansi dan alamat layanan Google Apps Script di bawah ini
 * sebelum aplikasi dipublikasikan agar seluruh perangkat terhubung ke sumber data yang sama.
 * Kredensial administrator dikelola di sisi server (Apps Script PropertiesService).
 */
window.TW = window.TW || {};

TW.Config = {
  /* 1. IDENTITAS INSTANSI, SATUAN PENDIDIKAN & WALI KELAS */
  APP_NAME: 'TerasWali',
  APP_VERSION: '2.5.0',
  INSTANSI: 'Pemerintah Daerah / Dinas Pendidikan',
  SEKOLAH: 'SMP Negeri 1 Nusantara',
  NPSN: '20219401',
  ALAMAT_SEKOLAH: 'Jl. Pendidikan Raya No. 12 · Telp. (022) 420-1189',
  KELAS: 'VII-A',
  TAHUN_PELAJARAN: '2026/2027',
  SEMESTER: 'Ganjil',            // Pilihan: 'Ganjil' (Jul–Des) | 'Genap' (Jan–Jun)
  TAHUN_AJARAN: '2026/2027 · Semester Ganjil',
  NAMA_WALI: 'Wali Kelas, S.Pd.',
  NIP_WALI: '199004152019031004',
  MAPEL_WALI: 'Guru Matematika & Wali Kelas',
  FOTO_WALI: '',
  NAMA_BENDAHARA: 'Bendahara Kelas',
  BENDAHARA_ENABLED: true,
  NAMA_KEPSEK: 'Kepala Sekolah, M.Pd.',
  NIP_KEPSEK: '197608122003121002',

  /* Tema warna awal ('emerald' | 'royal' | 'teal' | 'amber' | 'violet') & Panel Navigasi ('dark' | 'light') */
  DEFAULT_THEME: 'emerald',
  DEFAULT_SIDEBAR: 'dark',

  /* Logo awal (opsional: URL gambar atau Data URI; dapat diunggah melalui menu Pengaturan) */
  LOGO_INSTANSI: '',
  LOGO_SEKOLAH: '',

  /* Penugasan Guru Wali (Permendikdasmen No. 11 Tahun 2025 — Ekuivalensi 2 JP/Minggu) */
  NOMOR_SK_GURUWALI: '800/042/SMPN1/VII/2026',
  TANGGAL_SK_GURUWALI: '2026-07-15',

  /* 2. KEAMANAN AKSES */
  MAX_LOGIN_TRIES: 5,            // Batas percobaan gagal sebelum penguncian sementara
  LOCKOUT_MS: 30000,             // Durasi penguncian sementara dalam milidetik (30.000 = 30 detik)

  /* 3. LAYANAN BACKEND GOOGLE SHEETS (Google Apps Script Web App) */
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbxC6cGOp1rdTme4vaGPI3WJtUCai86U5KTuktZ2Dpfy2tlgk0o7HngI3MFflrTCKY5JBw/exec',
  SYNC_TOKEN: '',                // Opsional: samakan dengan SECRET_TOKEN pada apps-script/Code.gs
  AUTO_SYNC: true,               // Otomatis mengirim pembaruan ke server saat menyimpan data
  SYNC_ON_LOAD: true,            // Otomatis mengambil pembaruan dari server saat aplikasi dibuka

  /* 4. KUNCI PENYIMPANAN PERAMBAN */
  STORAGE_KEYS: {
    DB: 'teraswali_db',
    SETTINGS: 'teraswali_settings',
    SESSION: 'teraswali_session',
    LOCKOUT: 'teraswali_auth_lock',
    DELETED: 'teraswali_deleted_ids',
  },

  /* 5. AMBANG BATAS STATUS KEHADIRAN (Berdasarkan Akumulasi Ketidakhadiran Tanpa Keterangan / Alpa) */
  TRAFFIC_LIGHT: {
    YELLOW_ALPA: 2,              // Alpa = 2 → Status Perhatian (Perlu Pembinaan Awal)
    RED_ALPA: 3,                 // Alpa >= 3 → Status Tindak Lanjut (Perlu Konfirmasi Orang Tua)
  },

  /* 6. DAFTAR TOPIK LAYANAN KONSELING (Portal Siswa) */
  CURHAT_TOPICS: [
    'Pembelajaran / Akademik',
    'Hubungan Pertemanan',
    'Perundungan',
    'Keluarga',
    'Kesehatan & Emosional',
    'Lainnya',
  ],
};
