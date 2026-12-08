/* TerasWali — DB: Basis Data Relasional, Validasi Integritas, Autentikasi Server, & Sinkronisasi
 *
 * Arsitektur Relasional Dua Lingkup Perwalian:
 *  1. Kewalikelasan (Kelas Ampuan): Tabel induk `students`, dirujuk via FK `studentId` oleh
 *     `attendance`, `restorativeLogs`, `characterJournals`, `curhatInbox`, dan `parentComms`.
 *  2. Tugas Guru Wali (Permendikdasmen No. 11/2025): Tabel induk `gwProfiles`, dirujuk via
 *     FK `menteeId` oleh `gwAcademic`, `gwCompetency`, dan `gwCollab`.
 */
window.TW = window.TW || {};

TW.DB = (() => {
  const U = TW.Utils;
  const C = TW.Config || {};
  const KEY = C.STORAGE_KEYS?.DB || 'teraswali_db';
  const SETTINGS_KEY = C.STORAGE_KEYS?.SETTINGS || 'teraswali_settings';
  const DELETED_KEY = C.STORAGE_KEYS?.DELETED || 'teraswali_deleted_ids';
  const OFFLINE_FALLBACK = { user: 'walikelas', pass: '1234' };

  /** 1 kunci tabel = 1 tab Google Sheets. */
  const SCHEMA = {
    students: ['id', 'nisn', 'nama', 'gender', 'tempatLahir', 'tanggalLahir', 'namaOrtu', 'waOrtu', 'status', 'catatanKhusus', 'kodeAkses', 'portalUser'],
    attendance: ['id', 'tanggal', 'studentId', 'status'],
    restorativeLogs: ['id', 'tanggal', 'studentId', 'pemicu', 'kesepakatan', 'status'],
    characterJournals: ['id', 'tanggal', 'studentId', 'kategori', 'catatan'],
    curhatInbox: ['id', 'tanggal', 'studentId', 'isAnonim', 'topik', 'pesan', 'status', 'catatanSolusi'],
    parentComms: ['id', 'tanggal', 'studentId', 'jenis', 'ringkasanHasil', 'via'],
    gwProfiles: ['id', 'nisn', 'nama', 'kelas', 'gender', 'namaOrtu', 'waOrtu', 'gayaBelajar', 'minatBakat', 'tingkatBimbingan', 'targetSemester', 'status'],
    gwAcademic: ['id', 'tanggal', 'menteeId', 'mapel', 'kendala', 'tindakLanjut', 'status'],
    gwCompetency: ['id', 'tanggal', 'menteeId', 'aspek', 'kegiatan', 'capaian'],
    gwCollab: ['id', 'tanggal', 'menteeId', 'mitra', 'pokokBahasan', 'tindakLanjut', 'status'],
    gwPrograms: ['id', 'periode', 'kegiatan', 'tupoksi', 'jadwal', 'status', 'buktiFisik'],
  };
  const TABLES = Object.keys(SCHEMA);

  const PUBLIC_META_KEYS = [
    'instansi', 'sekolah', 'npsn', 'alamatSekolah', 'kelas', 'tahunAjaran',
    'namaWali', 'nipWali', 'mapelWali', 'fotoWali', 'namaKepsek', 'nipKepsek',
    'logoInstansi', 'logoSekolah', 'theme', 'sidebarMode',
    'nomorSkGuruWali', 'tanggalSkGuruWali',
  ];

  const ENUMS = {
    students: { gender: ['L', 'P'], status: ['Aktif', 'Pindah'] },
    attendance: { status: ['H', 'S', 'I', 'A'] },
    restorativeLogs: { status: ['Proses', 'Selesai'] },
    characterJournals: { kategori: ['Positif', 'Pembinaan', 'Prestasi'] },
    curhatInbox: { status: ['Baru', 'Ditindaklanjuti'] },
    parentComms: { jenis: ['Konfirmasi Alpa', 'Apresiasi', 'Undangan', 'Lainnya'], via: ['WhatsApp', 'Telepon', 'Tatap Muka'] },
    gwProfiles: {
      gender: ['L', 'P'],
      status: ['Aktif', 'Selesai'],
      gayaBelajar: ['Visual', 'Auditori', 'Kinestetik', 'Campuran'],
      tingkatBimbingan: ['Mandiri', 'Bimbingan Akademik', 'Bimbingan Sosial-Emosional', 'Prioritas Intensif'],
    },
    gwAcademic: { status: ['Pantau', 'Tuntas'] },
    gwCompetency: { aspek: ['Minat & Bakat', 'Karakter & Disiplin', 'Sosial-Emosional', 'Karier & Studi Lanjut'] },
    gwCollab: {
      mitra: ['Guru Mata Pelajaran', 'Guru BK', 'Wali Kelas', 'Orang Tua / Wali', 'Kepala Sekolah'],
      status: ['Proses', 'Selesai'],
    },
    gwPrograms: {
      tupoksi: ['Pemetaan Murid', 'Pendampingan Akademik', 'Kompetensi & Karakter', 'Koordinasi & Mediasi', 'Evaluasi & Pelaporan'],
      status: ['Terencana', 'Berjalan', 'Terlaksana'],
    },
  };

  const DEFAULT_SETTINGS = {
    username: OFFLINE_FALLBACK.user,
    pin: OFFLINE_FALLBACK.pass,
    instansi: C.INSTANSI || 'Pemerintah Daerah / Dinas Pendidikan',
    sekolah: C.SEKOLAH || 'SMP Negeri 1 Nusantara',
    npsn: C.NPSN || '',
    alamatSekolah: C.ALAMAT_SEKOLAH || '',
    kelas: C.KELAS || 'VII-A',
    tahunAjaran: C.TAHUN_AJARAN || '2026/2027 · Ganjil',
    namaWali: C.NAMA_WALI || 'Wali Kelas, S.Pd.',
    nipWali: C.NIP_WALI || '',
    mapelWali: C.MAPEL_WALI || 'Guru Mata Pelajaran & Wali Kelas',
    fotoWali: C.FOTO_WALI || '',
    namaKepsek: C.NAMA_KEPSEK || 'Kepala Sekolah, M.Pd.',
    nipKepsek: C.NIP_KEPSEK || '',
    logoInstansi: C.LOGO_INSTANSI || '',
    logoSekolah: C.LOGO_SEKOLAH || '',
    theme: C.DEFAULT_THEME || 'emerald',
    sidebarMode: C.DEFAULT_SIDEBAR || 'dark',
    nomorSkGuruWali: C.NOMOR_SK_GURUWALI || '',
    tanggalSkGuruWali: C.TANGGAL_SK_GURUWALI || '',
    apiUrl: C.GAS_WEB_APP_URL || '',
    syncToken: C.SYNC_TOKEN || '',
    autoSync: C.AUTO_SYNC !== undefined ? !!C.AUTO_SYNC : true,
  };

  let db = null;
  let settings = null;
  let deletedIds = [];
  let syncTimer = null;

  /* ------------------------------ DATA AWAL ------------------------------ */
  function buildDefaultPrograms() {
    return [
      { id: 'gwp1', periode: 'Awal Semester', kegiatan: 'Identifikasi dan pemetaan profil belajar, minat-bakat, serta kerentanan peserta didik binaan', tupoksi: 'Pemetaan Murid', jadwal: 'Juli – Agustus', status: 'Terlaksana', buktiFisik: 'Dokumen Profil Peserta Didik Binaan' },
      { id: 'gwp2', periode: 'Bulanan', kegiatan: 'Konsultasi akademik berkala dan pemantauan ketuntasan belajar mata pelajaran', tupoksi: 'Pendampingan Akademik', jadwal: 'Minggu ke-2 setiap bulan', status: 'Berjalan', buktiFisik: 'Jurnal Pendampingan Akademik' },
      { id: 'gwp3', periode: 'Bulanan', kegiatan: 'Pembinaan karakter disiplin positif, pembiasaan baik, serta pengembangan minat dan bakat', tupoksi: 'Kompetensi & Karakter', jadwal: 'Minggu ke-4 setiap bulan', status: 'Berjalan', buktiFisik: 'Catatan Perkembangan Karakter & Minat' },
      { id: 'gwp4', periode: 'Insidental / Berkala', kegiatan: 'Konferensi kasus dan koordinasi bersama Guru Mata Pelajaran, Guru BK, Wali Kelas, serta Orang Tua', tupoksi: 'Koordinasi & Mediasi', jadwal: 'Sesuai kebutuhan & tengah semester', status: 'Berjalan', buktiFisik: 'Notula & Log Koordinasi Kolaboratif' },
      { id: 'gwp5', periode: 'Akhir Semester', kegiatan: 'Penyusunan laporan capaian pendampingan peserta didik kepada Kepala Satuan Pendidikan (Ekuivalensi 2 JP)', tupoksi: 'Evaluasi & Pelaporan', jadwal: 'Desember / Juni', status: 'Terencana', buktiFisik: 'Laporan Kinerja Guru Wali disahkan Kepala Sekolah' },
    ];
  }

  function buildSeed() {
    const wa = U.normalizeWA;
    const students = [
      { id: 's1', nisn: '0081234101', nama: 'Ahmad Fauzi Ramadhan', gender: 'L', tempatLahir: 'Bandung', tanggalLahir: '2013-07-14', namaOrtu: 'Bapak Hendra Ramadhan', waOrtu: wa('0812-3456-7801'), status: 'Aktif', catatanKhusus: '', kodeAkses: '', portalUser: '' },
      { id: 's2', nisn: '0081234202', nama: 'Siti Nurhaliza', gender: 'P', tempatLahir: 'Cimahi', tanggalLahir: '2013-11-03', namaOrtu: 'Ibu Aminah', waOrtu: wa('0852 3456 7802'), status: 'Aktif', catatanKhusus: 'Alergi makanan laut', kodeAkses: '', portalUser: '' },
      { id: 's3', nisn: '0081234303', nama: 'Budi Santoso', gender: 'L', tempatLahir: 'Sumedang', tanggalLahir: '2013-04-21', namaOrtu: 'Bapak Slamet Santoso', waOrtu: wa('0813-3456-7803'), status: 'Aktif', catatanKhusus: '', kodeAkses: '', portalUser: '' },
      { id: 's4', nisn: '0081234404', nama: 'Dewi Lestari', gender: 'P', tempatLahir: 'Garut', tanggalLahir: '2013-09-08', namaOrtu: 'Ibu Sri Wahyuni', waOrtu: wa('0878 3456 7804'), status: 'Aktif', catatanKhusus: 'Riwayat sakit maag berkala; tinggal bersama nenek.', kodeAkses: '', portalUser: '' },
      { id: 's5', nisn: '0081234505', nama: 'Rizky Pratama', gender: 'L', tempatLahir: 'Bandung', tanggalLahir: '2013-02-19', namaOrtu: 'Bapak Agus Pratama', waOrtu: wa('0819-3456-7805'), status: 'Aktif', catatanKhusus: '', kodeAkses: '', portalUser: '' },
      { id: 's6', nisn: '0081234606', nama: 'Anisa Putri Maharani', gender: 'P', tempatLahir: 'Tasikmalaya', tanggalLahir: '2013-12-27', namaOrtu: 'Ibu Ratna Dewi', waOrtu: wa('0821 3456 7806'), status: 'Aktif', catatanKhusus: '', kodeAkses: '', portalUser: '' },
      { id: 's7', nisn: '0081234707', nama: 'Muhammad Daffa Alfarizi', gender: 'L', tempatLahir: 'Jakarta', tanggalLahir: '2013-05-30', namaOrtu: 'Bapak Irfan Alfarizi', waOrtu: wa('0815-3456-7807'), status: 'Aktif', catatanKhusus: 'Memerlukan tempat duduk barisan depan (gangguan penglihatan).', kodeAkses: '', portalUser: '' },
      { id: 's8', nisn: '0081234808', nama: 'Kevin Aditya Nugroho', gender: 'L', tempatLahir: 'Bogor', tanggalLahir: '2013-08-12', namaOrtu: 'Ibu Linda Nugroho', waOrtu: wa('0816-3456-7808'), status: 'Pindah', catatanKhusus: 'Mutasi ke SMPN 3 Bandung.', kodeAkses: '', portalUser: '' },
    ];

    const days = U.lastWeekdays(10);
    const pattern = {
      s1: { 3: 'S' },
      s2: { 2: 'A', 6: 'I' },
      s3: { 1: 'A', 5: 'A', 8: 'S' },
      s4: { 0: 'A', 4: 'A', 7: 'A' },
      s5: { 2: 'A', 3: 'A', 6: 'A', 9: 'A' },
      s6: { 4: 'S', 5: 'S' },
      s7: { 7: 'A', 8: 'A' },
      s8: { 1: 'A', 3: 'S' },
    };
    const attendance = [];
    students.forEach((s) => {
      const lastIdx = s.id === 's8' ? 5 : 9;
      for (let i = 0; i <= lastIdx; i++) {
        attendance.push({ id: `a_${s.id}_${i}`, tanggal: days[i], studentId: s.id, status: pattern[s.id][i] || 'H' });
      }
    });

    const restorativeLogs = [
      { id: 'r1', tanggal: days[7], studentId: 's4', pemicu: 'Tidak hadir tanpa keterangan sebanyak 3 kali dalam dua pekan terakhir.', kesepakatan: 'Peserta didik bersedia menyampaikan pemberitahuan apabila berhalangan hadir; wali kelas berkoordinasi dengan wali murid setiap hari Jumat.', status: 'Proses' },
      { id: 'r2', tanggal: days[2], studentId: 's3', pemicu: 'Mengganggu ketertiban kelas saat pembelajaran dan datang terlambat.', kesepakatan: 'Peserta didik menyampaikan permohonan maaf kepada teman sekelas dan berkomitmen hadir 10 menit sebelum bel masuk.', status: 'Selesai' },
    ];

    const characterJournals = [
      { id: 'j1', tanggal: days[8], studentId: 's6', kategori: 'Prestasi', catatan: 'Meraih Juara 2 Lomba Cerdas Cermat IPA tingkat kecamatan.' },
      { id: 'j2', tanggal: days[6], studentId: 's1', kategori: 'Positif', catatan: 'Memimpin doa pagi dengan tertib serta menjaga kebersihan ruang ibadah.' },
      { id: 'j3', tanggal: days[5], studentId: 's5', kategori: 'Pembinaan', catatan: 'Belum mengumpulkan tugas rumah dua kali berturut-turut. Telah diberikan pembinaan penyusunan jadwal belajar di rumah.' },
    ];

    const curhatInbox = [
      { id: 'c1', tanggal: days[9], studentId: 's2', isAnonim: false, topik: 'Hubungan Pertemanan', pesan: 'Ibu/Bapak Wali Kelas, saya mengalami kendala komunikasi dengan anggota kelompok belajar sejak pekan lalu. Mohon arahan penyelesaiannya.', status: 'Baru', catatanSolusi: '' },
      { id: 'c2', tanggal: days[8], studentId: null, isAnonim: true, topik: 'Perundungan', pesan: 'Terdapat peserta didik yang kerap mendapat ejekan fisik saat jam istirahat di area belakang kelas. Mohon perhatian dan tindak lanjut.', status: 'Baru', catatanSolusi: '' },
    ];

    const parentComms = [
      { id: 'p1', tanggal: days[7], studentId: 's4', jenis: 'Konfirmasi Alpa', ringkasanHasil: 'Wali murid menyampaikan bahwa peserta didik mengalami gangguan maag. Disepakati surat izin disampaikan melalui WhatsApp apabila berhalangan.', via: 'Telepon' },
      { id: 'p2', tanggal: days[8], studentId: 's6', jenis: 'Apresiasi', ringkasanHasil: 'Orang tua menyampaikan apresiasi atas informasi capaian prestasi lomba cerdas cermat peserta didik.', via: 'WhatsApp' },
    ];

    const gwProfiles = [
      { id: 'm1', nisn: '0081234404', nama: 'Dewi Lestari', kelas: 'VII-A', gender: 'P', namaOrtu: 'Ibu Sri Wahyuni', waOrtu: wa('0878 3456 7804'), gayaBelajar: 'Visual', minatBakat: 'Seni menggambar & penulisan cerita pendek', tingkatBimbingan: 'Prioritas Intensif', targetSemester: 'Kehadiran stabil minimal 90% dan ketuntasan tugas Matematika serta IPA.', status: 'Aktif' },
      { id: 'm2', nisn: '0079812301', nama: 'Fajar Nugraha Pratama', kelas: 'VIII-B', gender: 'L', namaOrtu: 'Bapak Dedi Pratama', waOrtu: wa('0812-8877-2101'), gayaBelajar: 'Kinestetik', minatBakat: 'Futsal & rekayasa robotik sederhana', tingkatBimbingan: 'Bimbingan Akademik', targetSemester: 'Ketuntasan seluruh tugas praktik dan kedisiplinan waktu belajar.', status: 'Aktif' },
      { id: 'm3', nisn: '0076511904', nama: 'Nabila Zahra Khairunnisa', kelas: 'IX-A', gender: 'P', namaOrtu: 'Ibu Rina Kusuma', waOrtu: wa('0856-9911-3344'), gayaBelajar: 'Campuran', minatBakat: 'Olimpiade Sains & perencanaan studi lanjut SMA/SMK', tingkatBimbingan: 'Mandiri', targetSemester: 'Pemantapan persiapan asesmen akhir serta pemilihan sekolah lanjutan.', status: 'Aktif' },
      { id: 'm4', nisn: '0081145609', nama: 'Raka Putra Mahendra', kelas: 'VII-C', gender: 'L', namaOrtu: 'Bapak Yudi Mahendra', waOrtu: wa('0813-7744-5522'), gayaBelajar: 'Auditori', minatBakat: 'Seni musik akustik & bahasa Inggris', tingkatBimbingan: 'Bimbingan Sosial-Emosional', targetSemester: 'Penyesuaian lingkungan sekolah dan peningkatan kepercayaan diri saat presentasi.', status: 'Aktif' },
    ];

    const gwAcademic = [
      { id: 'gwa1', tanggal: days[7], menteeId: 'm2', mapel: 'Matematika', kendala: 'Tertinggal materi sistem persamaan linear dan dua tugas belum dikumpulkan.', tindakLanjut: 'Pendampingan latihan terstruktur selama 20 menit setelah jam pelajaran dengan lembar pemantauan mingguan.', status: 'Pantau' },
      { id: 'gwa2', tanggal: days[5], menteeId: 'm3', mapel: 'IPA Terpadu', kendala: 'Memerlukan penyusunan strategi belajar asesmen akhir dan pengayaan soal.', tindakLanjut: 'Penyusunan jadwal belajar mandiri terukur serta pembahasan soal setiap hari Rabu.', status: 'Tuntas' },
    ];

    const gwCompetency = [
      { id: 'gwc1', tanggal: days[6], menteeId: 'm4', aspek: 'Sosial-Emosional', kegiatan: 'Sesi bimbingan reflektif mengenai adaptasi pertemanan baru dan komunikasi asertif di kelas VII-C.', capaian: 'Peserta didik mulai aktif bertanya di kelas dan bergabung pada kegiatan ekstrakurikuler musik.' },
      { id: 'gwc2', tanggal: days[4], menteeId: 'm3', aspek: 'Karier & Studi Lanjut', kegiatan: 'Konsultasi pemetaan minat jurusan SMA/SMK berdasarkan bakat sains dan portofolio prestasi.', capaian: 'Peserta didik menetapkan dua sekolah tujuan beserta target capaian nilai rapor.' },
    ];

    const gwCollab = [
      { id: 'gwkl1', tanggal: days[7], menteeId: 'm1', mitra: 'Guru BK', pokokBahasan: 'Pemetaan kondisi keluarga peserta didik yang tinggal bersama nenek serta riwayat kesehatan maag.', tindakLanjut: 'Pendampingan berkala bersama Wali Kelas dan Guru BK.', status: 'Proses' },
      { id: 'gwkl2', tanggal: days[6], menteeId: 'm2', mitra: 'Guru Mata Pelajaran', pokokBahasan: 'Koordinasi dengan Guru Matematika kelas VIII-B mengenai skema remedial bertahap.', tindakLanjut: 'Guru mata pelajaran memberikan paket latihan pengganti dengan batas waktu Jumat pekan depan.', status: 'Selesai' },
    ];

    return {
      students, attendance, restorativeLogs, characterJournals, curhatInbox, parentComms,
      gwProfiles, gwAcademic, gwCompetency, gwCollab, gwPrograms: buildDefaultPrograms(),
    };
  }

  /* --------------------------- MUAT / SIMPAN --------------------------- */
  function sanitize(raw) {
    const out = {};
    TABLES.forEach((t) => {
      out[t] = Array.isArray(raw?.[t]) ? raw[t].filter((r) => r && typeof r === 'object' && r.id) : [];
    });
    out.students = out.students.map((s) => {
      const digits = String(s.nisn ?? '').replace(/\D/g, '');
      const cleanNisn = digits ? digits.padStart(10, '0') : '';
      return {
        ...s,
        nisn: cleanNisn,
        status: String(s.status || '').trim().toLowerCase() === 'pindah' ? 'Pindah' : 'Aktif',
        tempatLahir: String(s.tempatLahir ?? ''),
        tanggalLahir: String(s.tanggalLahir ?? ''),
        catatanKhusus: String(s.catatanKhusus ?? ''),
        kodeAkses: String(s.kodeAkses ?? '').trim(),
        portalUser: String(s.portalUser ?? '').trim(),
      };
    });
    const seen = new Map();
    out.attendance.forEach((r) => seen.set(`${r.tanggal}|${r.studentId}`, r));
    out.attendance = [...seen.values()];

    const oldStudentToMentee = new Map();
    out.gwProfiles = out.gwProfiles.map((p) => {
      if (!p.nama && p.studentId) {
        const ref = out.students.find((s) => s.id === p.studentId);
        if (!ref) return null;
        oldStudentToMentee.set(p.studentId, p.id);
        return {
          id: p.id,
          nisn: ref.nisn || '',
          nama: ref.nama,
          kelas: settings?.kelas || 'VII-A',
          gender: ref.gender || 'L',
          namaOrtu: ref.namaOrtu || '',
          waOrtu: ref.waOrtu || '',
          gayaBelajar: p.gayaBelajar || 'Campuran',
          minatBakat: p.minatBakat || '',
          tingkatBimbingan: p.tingkatBimbingan || 'Mandiri',
          targetSemester: p.targetSemester || '',
          status: p.isDampingan === false ? 'Selesai' : 'Aktif',
        };
      }
      return {
        ...p,
        nisn: String(p.nisn ?? ''),
        kelas: String(p.kelas || settings?.kelas || 'VII-A'),
        gender: ['L', 'P'].includes(p.gender) ? p.gender : 'L',
        namaOrtu: String(p.namaOrtu ?? ''),
        waOrtu: U.normalizeWA(p.waOrtu),
        gayaBelajar: p.gayaBelajar || 'Campuran',
        minatBakat: String(p.minatBakat ?? ''),
        tingkatBimbingan: p.tingkatBimbingan || 'Mandiri',
        targetSemester: String(p.targetSemester ?? ''),
        status: p.status === 'Selesai' ? 'Selesai' : 'Aktif',
      };
    }).filter(Boolean);

    ['gwAcademic', 'gwCompetency', 'gwCollab'].forEach((t) => {
      out[t] = out[t].map((r) => {
        if (!r.menteeId && r.studentId) {
          const mapped = oldStudentToMentee.get(r.studentId);
          return mapped ? { ...r, menteeId: mapped } : null;
        }
        return r;
      }).filter((r) => r && r.menteeId);
    });

    if (!Array.isArray(raw?.gwPrograms)) out.gwPrograms = buildDefaultPrograms();
    return out;
  }

  function load() {
    try {
      const savedCfg = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
      settings = { ...DEFAULT_SETTINGS, ...savedCfg };
      if (!settings.username) settings.username = DEFAULT_SETTINGS.username;
      if (C.GAS_WEB_APP_URL && savedCfg._configApiUrl !== C.GAS_WEB_APP_URL) {
        settings.apiUrl = C.GAS_WEB_APP_URL;
        settings._configApiUrl = C.GAS_WEB_APP_URL;
        try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) {}
      } else if (!settings.apiUrl && C.GAS_WEB_APP_URL) {
        settings.apiUrl = C.GAS_WEB_APP_URL;
      }
      if (!settings.syncToken && C.SYNC_TOKEN) settings.syncToken = C.SYNC_TOKEN;
      if (!settings.logoInstansi && C.LOGO_INSTANSI) settings.logoInstansi = C.LOGO_INSTANSI;
      if (!settings.logoSekolah && C.LOGO_SEKOLAH) settings.logoSekolah = C.LOGO_SEKOLAH;
      if (!settings.fotoWali && C.FOTO_WALI) settings.fotoWali = C.FOTO_WALI;
    } catch (_) {
      settings = { ...DEFAULT_SETTINGS };
    }
    try {
      deletedIds = JSON.parse(localStorage.getItem(DELETED_KEY)) || [];
      if (!Array.isArray(deletedIds)) deletedIds = [];
    } catch (_) {
      deletedIds = [];
    }
    try {
      const txt = localStorage.getItem(KEY);
      if (txt) {
        db = sanitize(JSON.parse(txt));
      } else {
        db = buildSeed();
        if (!settings.apiUrl) save({ sync: false });
      }
    } catch (err) {
      console.error('Data lokal rusak; memulihkan dengan struktur data awal.', err);
      try { localStorage.setItem(KEY + '_corrupt', localStorage.getItem(KEY) || ''); } catch (_) {}
      db = buildSeed();
      if (!settings.apiUrl) save({ sync: false });
    }
    return db;
  }

  function trackDeleted(id) {
    if (!id) return;
    if (!deletedIds.includes(id)) {
      deletedIds.push(id);
      if (deletedIds.length > 500) deletedIds = deletedIds.slice(-500);
      try { localStorage.setItem(DELETED_KEY, JSON.stringify(deletedIds)); } catch (_) {}
    }
  }

  function clearDeletedQueue() {
    deletedIds = [];
    try { localStorage.removeItem(DELETED_KEY); } catch (_) {}
  }

  let lastAutoSyncWarnAt = 0;
  function scheduleAutoSync() {
    const url = settings?.apiUrl || C.GAS_WEB_APP_URL;
    if (!url || !settings?.autoSync || typeof fetch !== 'function') return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncToGoogleSheets(url).catch((e) => {
        const msg = String(e?.message || '');
        console.warn('[TerasWali] Sinkronisasi otomatis tertunda:', msg);
        const now = Date.now();
        if (now - lastAutoSyncWarnAt > 30000 && /AUTH_REQUIRED|versi lama|\/dev|Anyone/i.test(msg)) {
          lastAutoSyncWarnAt = now;
          TW.UI?.toast?.(`Sinkronisasi ke server belum berhasil: ${msg}`, 'warn');
        }
      });
    }, 650);
  }

  function save({ sync = true } = {}) {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
      if (sync) scheduleAutoSync();
      return true;
    } catch (err) {
      console.error(err);
      TW.UI?.toast?.('Penyimpanan gagal: kapasitas penyimpanan peramban penuh atau dibatasi.', 'error');
      return false;
    }
  }

  const getSettings = () => ({ ...settings });
  function saveSettings(patch, { sync = true } = {}) {
    settings = { ...settings, ...patch };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_) {
      throw new Error('Kapasitas penyimpanan peramban penuh. Gunakan ukuran foto atau logo yang lebih ringkas.');
    }
    const touchedPublicMeta = Object.keys(patch || {}).some((k) => PUBLIC_META_KEYS.includes(k));
    if (sync && touchedPublicMeta) scheduleAutoSync();
    return getSettings();
  }

  /* ----------------------------- AUTENTIKASI ----------------------------- */
  function getAdminSessionToken() {
    return String(TW.Auth?.getSession?.()?.adminToken || '').trim();
  }

  function verifyLocalAdminLogin(username, secret) {
    const cleanUser = String(username || '').trim().toLowerCase();
    const expectedUser = String(settings?.username || OFFLINE_FALLBACK.user).trim().toLowerCase();
    const expectedPin = String(settings?.pin || OFFLINE_FALLBACK.pass);
    return cleanUser.length > 0 && cleanUser === expectedUser && String(secret || '') === expectedPin;
  }

  async function authenticateAdmin(username, password) {
    const url = settings?.apiUrl || C.GAS_WEB_APP_URL;
    if (url) {
      const json = await postGAS(url, {
        app: C.APP_NAME || 'TerasWali',
        action: 'adminAuth',
        username,
        password,
      });
      if (json.username) saveSettings({ username: json.username }, { sync: false });
      return {
        ok: true,
        mode: 'remote',
        username: json.username || username,
        adminToken: json.sessionToken,
        isDefaultPassword: !!json.isDefaultPassword,
      };
    }
    if (!verifyLocalAdminLogin(username, password)) {
      throw new Error('Nama pengguna atau kata sandi tidak sesuai.');
    }
    return { ok: true, mode: 'local', username: settings.username, adminToken: '', isDefaultPassword: false };
  }

  async function updateAdminCredentials({ currentPassword, newUsername, newPassword }) {
    const url = settings?.apiUrl || C.GAS_WEB_APP_URL;
    const cleanUser = String(newUsername || settings?.username || OFFLINE_FALLBACK.user).trim();
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(cleanUser)) {
      throw new Error('Nama pengguna harus terdiri atas 3–32 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).');
    }
    if (newPassword && (newPassword.length < 4 || newPassword.length > 32)) {
      throw new Error('Kata sandi baru harus terdiri atas 4–32 karakter.');
    }

    if (url) {
      const sessionToken = getAdminSessionToken();
      const json = await postGAS(url, {
        app: C.APP_NAME || 'TerasWali',
        action: 'adminUpdateAuth',
        sessionToken,
        token: getSyncToken(),
        currentPassword,
        newUsername: cleanUser,
        newPassword: newPassword || '',
      });
      saveSettings({ username: json.username || cleanUser }, { sync: false });
      return { ok: true, mode: 'remote', username: json.username || cleanUser };
    }

    if (currentPassword !== (settings?.pin || OFFLINE_FALLBACK.pass)) {
      throw new Error('Kata sandi saat ini tidak sesuai.');
    }
    const patch = { username: cleanUser };
    if (newPassword) patch.pin = newPassword;
    saveSettings(patch, { sync: false });
    return { ok: true, mode: 'local', username: cleanUser };
  }

  function logoutAdminSession() {
    const url = settings?.apiUrl || C.GAS_WEB_APP_URL;
    const sessionToken = getAdminSessionToken();
    if (url && sessionToken && typeof fetch === 'function') {
      postGAS(url, {
        app: C.APP_NAME || 'TerasWali',
        action: 'adminLogout',
        sessionToken,
      }).catch(() => {});
    }
  }

  function verifyLocalStudentLogin(identifier, secret) {
    const ident = String(identifier || '').trim();
    const code = String(secret || '').trim();
    if (!ident || !code) return null;
    const identDigits = ident.replace(/\D/g, '');
    const hasLetters = /[a-zA-Z]/.test(ident);
    const identNisn = (!hasLetters && identDigits.length >= 7 && identDigits.length <= 10)
      ? identDigits.padStart(10, '0')
      : '';
    const identLower = ident.toLowerCase().replace(/\s+/g, ' ');
    return activeStudents().find((s) => {
      const sUser = String(s.portalUser || '').trim().toLowerCase();
      const sNisn = String(s.nisn || '').replace(/\D/g, '').padStart(10, '0');
      const byPortalUser = !!sUser && sUser === identLower;
      const byNisn = !!identNisn && sNisn === identNisn;
      const byNama = String(s.nama || '').trim().toLowerCase().replace(/\s+/g, ' ') === identLower;
      if (!byPortalUser && !byNisn && !byNama) return false;
      const expected = String(s.kodeAkses || '').trim() || (sNisn.length >= 4 ? sNisn.slice(-4) : '');
      return expected && code === expected;
    }) || null;
  }

  /* ----------------------------- KUERI DATA ----------------------------- */
  const all = (table) => (db[table] ? db[table].slice() : []);
  const byId = (table, id) => (db[table] || []).find((r) => r.id === id) || null;
  const student = (id) => db.students.find((s) => s.id === id) || null;
  const activeStudents = () => db.students.filter((s) => s.status === 'Aktif').sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const byStudent = (table, studentId) => (db[table] || []).filter((r) => r.studentId === studentId);

  const mentee = (id) => db.gwProfiles.find((m) => m.id === id) || null;
  const activeMentees = () => db.gwProfiles.filter((m) => m.status === 'Aktif').sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const byMentee = (table, menteeId) => (db[table] || []).filter((r) => r.menteeId === menteeId);

  /* ----------------------------- MUTASI DATA --------------------------- */
  function validate(table, rec) {
    const enums = ENUMS[table] || {};
    Object.entries(enums).forEach(([field, allowed]) => {
      if (!allowed.includes(rec[field])) throw new Error(`Nilai "${rec[field]}" tidak valid untuk ${table}.${field}.`);
    });
    if (SCHEMA[table].includes('tanggal') && !/^\d{4}-\d{2}-\d{2}$/.test(rec.tanggal || '')) {
      throw new Error('Format tanggal tidak valid.');
    }
  }

  function assertStudentRef(studentId, { allowNull = false, allowInactive = false } = {}) {
    if (studentId == null) {
      if (allowNull) return;
      throw new Error('Peserta didik wajib dipilih.');
    }
    const s = student(studentId);
    if (!s) throw new Error('Data peserta didik tidak ditemukan.');
    if (!allowInactive && s.status !== 'Aktif') {
      throw new Error(`${s.nama} berstatus Pindah sehingga tidak dapat dipilih untuk pencatatan baru.`);
    }
  }

  function assertMenteeRef(menteeId, { allowInactive = false } = {}) {
    if (!menteeId) throw new Error('Peserta didik binaan wajib dipilih.');
    const m = mentee(menteeId);
    if (!m) throw new Error('Data peserta didik binaan tidak ditemukan.');
    if (!allowInactive && m.status !== 'Aktif') {
      throw new Error(`${m.nama} berstatus Selesai sehingga tidak dapat dipilih untuk pencatatan baru.`);
    }
  }

  function pick(table, data) {
    const rec = {};
    SCHEMA[table].forEach((f) => { if (f in data) rec[f] = data[f]; });
    return rec;
  }

  function insert(table, data) {
    if (table === 'students') throw new Error('Gunakan addStudent().');
    if (table === 'gwProfiles') throw new Error('Gunakan addMentee().');
    const rec = { ...pick(table, data), id: U.uid(table.slice(0, 3)) };
    if (table === 'curhatInbox') {
      rec.isAnonim = !!rec.isAnonim;
      if (rec.isAnonim) rec.studentId = null;
      assertStudentRef(rec.studentId ?? null, { allowNull: rec.isAnonim });
      if (!rec.isAnonim && rec.studentId == null) throw new Error('Peserta didik wajib dipilih.');
      rec.catatanSolusi = rec.catatanSolusi || '';
      rec.status = rec.status || 'Baru';
    } else if (SCHEMA[table].includes('studentId')) {
      assertStudentRef(rec.studentId);
    } else if (SCHEMA[table].includes('menteeId')) {
      assertMenteeRef(rec.menteeId);
    }
    validate(table, rec);
    db[table].push(rec);
    save();
    return rec;
  }

  function update(table, id, patch) {
    if (table === 'students') return updateStudent(id, patch);
    if (table === 'gwProfiles') return updateMentee(id, patch);
    const rec = (db[table] || []).find((r) => r.id === id);
    if (!rec) throw new Error('Data tidak ditemukan.');
    const clean = pick(table, patch);
    delete clean.id;

    if ('studentId' in clean && clean.studentId !== rec.studentId) {
      if (table === 'curhatInbox') delete clean.studentId;
      else assertStudentRef(clean.studentId, { allowInactive: true });
    }
    if ('menteeId' in clean && clean.menteeId !== rec.menteeId) {
      assertMenteeRef(clean.menteeId, { allowInactive: true });
    }

    const next = { ...rec, ...clean };
    validate(table, next);
    Object.assign(rec, next);
    save();
    return rec;
  }

  function remove(table, id) {
    if (table === 'students' || table === 'gwProfiles') {
      throw new Error('Tabel induk menggunakan perubahan status, bukan penghapusan permanen.');
    }
    const list = db[table];
    if (!Array.isArray(list)) return false;
    const idx = list.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    list.splice(idx, 1);
    trackDeleted(id);
    save();
    return true;
  }

  const removeProgram = (id) => remove('gwPrograms', id);

  /* ---- CRUD Peserta Didik Binaan Guru Wali ---- */
  function cleanMentee(data, ignoreId = null) {
    const nisn = String(data.nisn || '').replace(/\D/g, '');
    const nama = String(data.nama || '').trim().replace(/\s+/g, ' ');
    const kelas = String(data.kelas || settings?.kelas || '').trim();
    const waOrtu = U.normalizeWA(data.waOrtu);
    if (nama.length < 3) throw new Error('Nama peserta didik binaan minimal terdiri atas 3 karakter.');
    if (!kelas) throw new Error('Kelas peserta didik binaan wajib diisi.');
    if (nisn && !/^\d{10}$/.test(nisn)) throw new Error('Apabila diisi, NISN wajib berjumlah 10 digit angka.');
    if (nisn && db.gwProfiles.some((m) => m.nisn === nisn && m.id !== ignoreId)) {
      throw new Error('NISN tersebut sudah tercatat pada daftar peserta didik binaan.');
    }
    if (!['L', 'P'].includes(data.gender)) throw new Error('Jenis kelamin wajib dipilih.');
    if (waOrtu && !U.isValidWA(waOrtu)) throw new Error('Format nomor WhatsApp orang tua tidak valid (contoh: 081234567890).');
    return {
      nisn,
      nama,
      kelas,
      gender: data.gender,
      namaOrtu: String(data.namaOrtu || '').trim(),
      waOrtu,
      gayaBelajar: data.gayaBelajar || 'Campuran',
      minatBakat: String(data.minatBakat || '').trim(),
      tingkatBimbingan: data.tingkatBimbingan || 'Mandiri',
      targetSemester: String(data.targetSemester || '').trim(),
    };
  }

  function addMentee(data) {
    const rec = { id: U.uid('gw'), ...cleanMentee(data), status: 'Aktif' };
    validate('gwProfiles', rec);
    db.gwProfiles.push(rec);
    save();
    return rec;
  }

  function updateMentee(id, data) {
    const m = mentee(id);
    if (!m) throw new Error('Data peserta didik binaan tidak ditemukan.');
    const next = { ...m, ...cleanMentee(data, id) };
    validate('gwProfiles', next);
    Object.assign(m, next);
    save();
    return m;
  }

  function setMenteeStatus(id, status) {
    if (!ENUMS.gwProfiles.status.includes(status)) throw new Error('Status tidak valid.');
    const m = mentee(id);
    if (!m) throw new Error('Data peserta didik binaan tidak ditemukan.');
    m.status = status;
    save();
    return m;
  }

  /* ---- Presensi Harian ---- */
  function upsertAttendance(tanggal, studentId, status) {
    assertStudentRef(studentId);
    const rec = { tanggal, studentId, status };
    validate('attendance', rec);
    const existing = db.attendance.find((a) => a.tanggal === tanggal && a.studentId === studentId);
    if (existing) {
      existing.status = status;
      return 'updated';
    }
    db.attendance.push({ id: U.uid('at'), ...rec });
    return 'inserted';
  }

  function saveAttendanceBatch(tanggal, map) {
    const res = { inserted: 0, updated: 0 };
    Object.entries(map).forEach(([sid, status]) => { res[upsertAttendance(tanggal, sid, status)]++; });
    save();
    return res;
  }

  /* ---- Data Induk Peserta Didik ---- */
  function cleanStudent(data, ignoreId = null) {
    const nisn = String(data.nisn || '').replace(/\D/g, '');
    const nama = String(data.nama || '').trim().replace(/\s+/g, ' ');
    const tempatLahir = String(data.tempatLahir || '').trim().replace(/\s+/g, ' ');
    const rawTgl = String(data.tanggalLahir || '').trim();
    const tanggalLahir = rawTgl ? U.normalizeDateStr(rawTgl) : '';
    const waOrtu = U.normalizeWA(data.waOrtu);
    const kodeAkses = String(data.kodeAkses ?? '').trim();
    const portalUser = String(data.portalUser ?? '').trim();
    if (!/^\d{10}$/.test(nisn)) throw new Error('NISN wajib berjumlah tepat 10 digit angka.');
    if (db.students.some((s) => s.nisn === nisn && s.id !== ignoreId)) throw new Error('NISN tersebut telah terdaftar pada peserta didik lain.');
    if (nama.length < 3) throw new Error('Nama peserta didik minimal terdiri atas 3 karakter.');
    if (!['L', 'P'].includes(data.gender)) throw new Error('Jenis kelamin wajib dipilih.');
    if (rawTgl && !tanggalLahir) throw new Error('Format tanggal lahir tidak valid.');
    if (waOrtu && !U.isValidWA(waOrtu)) throw new Error('Format nomor WhatsApp orang tua tidak valid (contoh: 081234567890).');
    if (kodeAkses && (kodeAkses.length < 4 || kodeAkses.length > 16)) {
      throw new Error('Kode akses portal siswa harus terdiri atas 4–16 karakter (kosongkan untuk memakai 4 digit terakhir NISN).');
    }
    if (portalUser) {
      if (!/^[a-zA-Z0-9._-]{3,32}$/.test(portalUser) || !/[a-zA-Z]/.test(portalUser)) {
        throw new Error('Username Portal Siswa harus terdiri atas 3–32 karakter (memuat huruf; boleh memakai huruf, angka, titik, garis bawah, atau tanda hubung).');
      }
      const low = portalUser.toLowerCase();
      if (db.students.some((s) => String(s.portalUser || '').trim().toLowerCase() === low && s.id !== ignoreId)) {
        throw new Error(`Username Portal Siswa "${portalUser}" sudah digunakan oleh peserta didik lain.`);
      }
    }
    return {
      nisn,
      nama,
      gender: data.gender,
      tempatLahir,
      tanggalLahir: tanggalLahir || '',
      namaOrtu: String(data.namaOrtu || '').trim(),
      waOrtu,
      catatanKhusus: String(data.catatanKhusus || '').trim(),
      kodeAkses,
      portalUser,
    };
  }

  function addStudent(data) {
    const rec = { id: U.uid('st'), ...cleanStudent(data), status: 'Aktif' };
    db.students.push(rec);
    save();
    return rec;
  }

  function updateStudent(id, data) {
    const s = student(id);
    if (!s) throw new Error('Data peserta didik tidak ditemukan.');
    Object.assign(s, cleanStudent({ ...s, ...data }, id));
    save();
    return s;
  }

  function updateStudentPortalCredsBatch(entries, { sync = true } = {}) {
    if (!Array.isArray(entries)) throw new Error('Daftar kredensial peserta didik tidak valid.');
    const incomingMap = new Map();
    const usedUsers = new Map();

    for (const row of entries) {
      const s = student(row?.id);
      if (!s) continue;
      const portalUser = String(row.portalUser ?? '').trim();
      const kodeAkses = String(row.kodeAkses ?? '').trim();
      if (portalUser) {
        if (!/^[a-zA-Z0-9._-]{3,32}$/.test(portalUser) || !/[a-zA-Z]/.test(portalUser)) {
          throw new Error(`Username "${portalUser}" untuk ${s.nama} harus terdiri atas 3–32 karakter (memuat huruf; boleh huruf, angka, titik, garis bawah, atau tanda hubung).`);
        }
        const low = portalUser.toLowerCase();
        if (usedUsers.has(low)) {
          throw new Error(`Username "${portalUser}" dipakai ganda (${usedUsers.get(low)} dan ${s.nama}).`);
        }
        usedUsers.set(low, s.nama);
      }
      if (kodeAkses && (kodeAkses.length < 4 || kodeAkses.length > 16)) {
        throw new Error(`Kata sandi / kode akses untuk ${s.nama} harus terdiri atas 4–16 karakter (atau kosongkan untuk memakai 4 digit terakhir NISN).`);
      }
      incomingMap.set(s.id, { portalUser, kodeAkses });
    }

    // Pastikan username baru tidak bertabrakan dengan siswa lain di luar batch (misal yang berstatus Pindah)
    db.students.forEach((s) => {
      if (incomingMap.has(s.id)) return;
      const low = String(s.portalUser || '').trim().toLowerCase();
      if (low && usedUsers.has(low)) {
        throw new Error(`Username "${s.portalUser}" sudah terdaftar pada ${s.nama}.`);
      }
    });

    let updated = 0;
    incomingMap.forEach((vals, id) => {
      const s = student(id);
      if (s && (s.portalUser !== vals.portalUser || s.kodeAkses !== vals.kodeAkses)) {
        s.portalUser = vals.portalUser;
        s.kodeAkses = vals.kodeAkses;
        updated++;
      }
    });
    save({ sync });
    return { updated, total: incomingMap.size };
  }

  function importStudentsBatch(rows, { updateExisting = true } = {}) {
    const stats = { inserted: 0, updated: 0, skipped: 0 };
    rows.forEach((raw) => {
      const digits = String(raw.nisn || '').replace(/\D/g, '');
      const nisn = digits.length >= 7 && digits.length < 10 ? digits.padStart(10, '0') : digits;
      const existing = db.students.find((s) => s.nisn === nisn);
      if (existing) {
        if (!updateExisting) { stats.skipped++; return; }
        const cleaned = cleanStudent({ ...existing, ...raw, nisn }, existing.id);
        Object.assign(existing, cleaned);
        stats.updated++;
      } else {
        const cleaned = cleanStudent({ ...raw, nisn });
        db.students.push({ id: U.uid('st'), ...cleaned, status: 'Aktif' });
        stats.inserted++;
      }
    });
    save();
    return stats;
  }

  function setStudentStatus(id, status) {
    if (!ENUMS.students.status.includes(status)) throw new Error('Status tidak valid.');
    const s = student(id);
    if (!s) throw new Error('Data peserta didik tidak ditemukan.');
    s.status = status;
    save();
    return s;
  }

  /* ----------------------- CADANGAN & PEMULIHAN ------------------ */
  const exportJSON = () => JSON.stringify({
    app: 'TerasWali',
    version: 2.3,
    exportedAt: new Date().toISOString(),
    meta: extractPublicMeta(),
    data: db,
  }, null, 2);

  function importJSON(text) {
    const parsed = JSON.parse(text);
    const data = sanitize(parsed.data || parsed);
    if (!data.students.length) throw new Error('Berkas cadangan tidak memuat data peserta didik.');
    db = data;
    if (parsed.meta && typeof parsed.meta === 'object') applyPublicMeta(parsed.meta);
    clearDeletedQueue();
    save();
  }

  function reset() {
    db = buildSeed();
    clearDeletedQueue();
    save();
  }

  /* -------------------- SINKRONISASI SERVER GOOGLE SHEETS ------------------- */
  function extractPublicMeta() {
    const meta = {};
    PUBLIC_META_KEYS.forEach((k) => { meta[k] = settings?.[k] ?? ''; });
    return meta;
  }

  function applyPublicMeta(meta) {
    if (!meta || typeof meta !== 'object' || !Object.keys(meta).length) return false;
    const patch = {};
    let changed = false;
    PUBLIC_META_KEYS.forEach((k) => {
      if (Object.prototype.hasOwnProperty.call(meta, k) && meta[k] !== settings?.[k]) {
        patch[k] = meta[k];
        changed = true;
      }
    });
    if (changed) saveSettings(patch, { sync: false });
    return changed;
  }

  function getSyncToken() {
    return String(settings?.syncToken || C.SYNC_TOKEN || '').trim();
  }

  function toSheetsPayload() {
    const sheets = {};
    TABLES.forEach((t) => {
      const cols = SCHEMA[t];
      sheets[t] = {
        headers: cols,
        rows: db[t].map((r) => cols.map((c) => (r[c] === null || r[c] === undefined ? '' : r[c]))),
      };
    });
    const payload = {
      app: C.APP_NAME || 'TerasWali',
      action: 'syncUp',
      exportedAt: new Date().toISOString(),
      deletedIds: deletedIds.slice(),
      meta: extractPublicMeta(),
      sheets,
    };
    const tok = getSyncToken();
    const sTok = getAdminSessionToken();
    if (tok) payload.token = tok;
    if (sTok) payload.sessionToken = sTok;
    return payload;
  }

  function convertTabRows(table, tab) {
    if (!tab || !Array.isArray(tab.headers) || !Array.isArray(tab.rows)) return [];
    return tab.rows.map((row) => {
      const rec = {};
      tab.headers.forEach((h, idx) => { rec[h] = row[idx] ?? ''; });
      if (table === 'students' || table === 'gwProfiles') {
        const digits = String(rec.nisn || '').replace(/\D/g, '');
        rec.nisn = digits ? digits.padStart(10, '0') : '';
        rec.waOrtu = U.normalizeWA(rec.waOrtu);
      } else if (table === 'curhatInbox') {
        rec.isAnonim = rec.isAnonim === true || String(rec.isAnonim).toLowerCase() === 'true';
        rec.studentId = rec.isAnonim || !rec.studentId ? null : String(rec.studentId);
      }
      return rec;
    }).filter((r) => r.id);
  }

  function fromSheetsPayload(sheets) {
    const out = {};
    TABLES.forEach((t) => { out[t] = convertTabRows(t, sheets?.[t]); });
    return out;
  }

  function friendlyNetworkError(err, url) {
    const msg = String(err?.message || err || '');
    if (String(url || '').includes('/dev')) {
      return new Error('Alamat URL menggunakan akhiran "/dev". Gunakan alamat deployment resmi berakhiran "/exec".');
    }
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
      return new Error('Koneksi ke Google Apps Script gagal. Pastikan akses deployment Web App ditetapkan ke "Anyone" (Siapa saja), perizinan skrip telah disetujui, dan alamat URL berakhiran "/exec".');
    }
    return err instanceof Error ? err : new Error(msg);
  }

  async function postGAS(url, bodyObj) {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(bodyObj),
      });
    } catch (err) {
      throw friendlyNetworkError(err, url);
    }
    if (!res.ok) throw new Error(`Server mengembalikan kode status HTTP ${res.status}.`);
    let json;
    try {
      json = await res.json();
    } catch (_) {
      throw new Error('Respons server tidak berformat JSON. Pastikan kode apps-script/Code.gs terbaru telah di-deploy dengan akses "Anyone".');
    }
    if (json.ok === false) {
      const errText = String(json.error || 'Permintaan ditolak oleh server.');
      if (/Aksi tidak dikenali|Permintaan tidak dikenali/i.test(errText)) {
        throw new Error('Layanan Apps Script masih menggunakan versi lama. Salin ulang apps-script/Code.gs terbaru dan lakukan Deploy ulang.');
      }
      throw new Error(errText);
    }
    return json;
  }

  async function testConnection(url = settings?.apiUrl || C.GAS_WEB_APP_URL, tokenOverride = null) {
    if (!url) throw new Error('Masukkan alamat Web App Google Apps Script terlebih dahulu.');
    if (url.includes('/dev')) throw new Error('Gunakan alamat Web App berakhiran "/exec", bukan "/dev".');
    const sep = url.includes('?') ? '&' : '?';
    let getRes;
    try {
      getRes = await fetch(`${url}${sep}action=ping`, { method: 'GET', redirect: 'follow', cache: 'no-store' });
    } catch (err) {
      throw friendlyNetworkError(err, url);
    }
    if (!getRes.ok) throw new Error(`Server mengembalikan kode status HTTP ${getRes.status}.`);
    let getJson;
    try {
      getJson = await getRes.json();
    } catch (_) {
      throw new Error('Server mengembalikan halaman login HTML, bukan JSON. Pastikan akses Web App disetel ke "Anyone".');
    }
    if (!getJson || getJson.app !== 'TerasWali') {
      throw new Error('Titik akhir tidak sesuai atau masih memakai skrip versi lama. Lakukan Deploy ulang pada Apps Script.');
    }
    const postJson = await postGAS(url, { app: C.APP_NAME || 'TerasWali', action: 'ping' });
    const tok = tokenOverride !== null ? tokenOverride : getSyncToken();
    const sTok = getAdminSessionToken();
    const qs = `${sep}action=syncDown${sTok ? `&sessionToken=${encodeURIComponent(sTok)}` : ''}${tok ? `&token=${encodeURIComponent(tok)}` : ''}`;
    const syncCheck = await fetch(`${url}${qs}`, { method: 'GET', redirect: 'follow', cache: 'no-store' }).then((r) => r.json());
    if (syncCheck.ok === false) throw new Error(syncCheck.error || 'Otorisasi server gagal.');
    const remoteStudents = Array.isArray(syncCheck?.sheets?.students?.rows) ? syncCheck.sheets.students.rows.length : 0;
    return {
      ok: true,
      version: postJson.version || getJson.version || '2.3',
      hasToken: !!getJson.hasToken,
      supportsPortalUser: !!(postJson.supportsPortalUser || getJson.supportsPortalUser),
      remoteStudents,
    };
  }

  async function checkServerCapabilities(url = settings?.apiUrl || C.GAS_WEB_APP_URL) {
    if (!url || url.includes('/dev')) return { ok: false };
    const sep = url.includes('?') ? '&' : '?';
    try {
      const res = await fetch(`${url}${sep}action=ping`, { method: 'GET', redirect: 'follow', cache: 'no-store' });
      if (!res.ok) return { ok: false, status: res.status };
      const json = await res.json();
      if (!json || json.app !== 'TerasWali') return { ok: false };
      return {
        ok: true,
        version: json.version || '2.2',
        serverAuth: !!json.serverAuth,
        supportsPortalUser: !!json.supportsPortalUser,
      };
    } catch (_) {
      return { ok: false };
    }
  }

  async function syncToGoogleSheets(url = settings?.apiUrl || C.GAS_WEB_APP_URL, tokenOverride = null) {
    const payload = toSheetsPayload();
    if (tokenOverride !== null) {
      if (tokenOverride) payload.token = tokenOverride;
      else delete payload.token;
    }
    if (!url) {
      return { ok: false, reason: 'NO_URL', payload };
    }
    const json = await postGAS(url, payload);
    clearDeletedQueue();
    if (json.mergedCurhat && Array.isArray(json.mergedCurhat.rows)) {
      db.curhatInbox = convertTabRows('curhatInbox', json.mergedCurhat);
      save({ sync: false });
      TW.App?.updateBadges?.();
    }
    return { ok: true, syncedAt: json.syncedAt, payload };
  }

  async function syncFromGoogleSheets(url = settings?.apiUrl || C.GAS_WEB_APP_URL, tokenOverride = null) {
    if (!url) return { ok: false, reason: 'NO_URL' };
    const sep = url.includes('?') ? '&' : '?';
    const tok = tokenOverride !== null ? tokenOverride : getSyncToken();
    const sTok = getAdminSessionToken();
    const target = `${url}${sep}action=syncDown${sTok ? `&sessionToken=${encodeURIComponent(sTok)}` : ''}${tok ? `&token=${encodeURIComponent(tok)}` : ''}`;
    let res;
    try {
      res = await fetch(target, { method: 'GET', redirect: 'follow', cache: 'no-store' });
    } catch (err) {
      throw friendlyNetworkError(err, url);
    }
    if (!res.ok) throw new Error(`Server mengembalikan kode status HTTP ${res.status}.`);
    let json;
    try {
      json = await res.json();
    } catch (_) {
      throw new Error('Respons server bukan JSON. Pastikan akses Web App disetel ke "Anyone" dan URL berakhiran "/exec".');
    }
    if (json.ok === false) throw new Error(json.error || 'Pengambilan data dari server gagal.');
    if (json.meta) applyPublicMeta(json.meta);
    const converted = fromSheetsPayload(json.sheets);
    if (!converted.students.length) {
      return { ok: true, empty: true, updated: false };
    }
    db = sanitize(converted);
    clearDeletedQueue();
    save({ sync: false });
    return { ok: true, updated: true, count: db.students.length };
  }

  async function syncPublicMeta(url = settings?.apiUrl || C.GAS_WEB_APP_URL) {
    if (!url) return { ok: false, reason: 'NO_URL' };
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}action=publicMeta`, { method: 'GET', redirect: 'follow', cache: 'no-store' });
    if (!res.ok) return { ok: false };
    const json = await res.json();
    if (json.ok && json.meta) {
      const changed = applyPublicMeta(json.meta);
      return { ok: true, changed };
    }
    return { ok: false };
  }

  async function authenticateStudent(identifier, secret) {
    const url = settings?.apiUrl || C.GAS_WEB_APP_URL;
    if (url) {
      let json = null;
      try {
        json = await postGAS(url, {
          app: C.APP_NAME || 'TerasWali',
          action: 'studentAuth',
          identifier,
          secret,
        });
      } catch (err) {
        const msg = String(err?.message || '');
        if (/tidak sesuai/i.test(msg)) {
          // Cadangan kompatibilitas: bila server Apps Script belum di-deploy ulang ke v2.3.3 namun perangkat ini mengenal portalUser, coba verifikasi ke server memakai NISN 10 digit siswa tersebut
          const identLow = String(identifier || '').trim().toLowerCase();
          const localByUser = identLow
            ? activeStudents().find((s) => String(s.portalUser || '').trim().toLowerCase() === identLow)
            : null;
          if (localByUser && localByUser.nisn && localByUser.nisn !== String(identifier || '').trim()) {
            try {
              json = await postGAS(url, {
                app: C.APP_NAME || 'TerasWali',
                action: 'studentAuth',
                identifier: localByUser.nisn,
                secret,
              });
            } catch (_) {
              json = null;
            }
          }
          if (!json && verifyLocalStudentLogin(identifier, secret)) {
            throw new Error('Akun cocok pada perangkat ini, namun belum tersinkron atau skrip server masih versi lama. Masuk sebagai Wali Kelas → Pengaturan Sistem → Akun & Koneksi Server → klik "Simpan & Sinkronkan Akun Siswa", serta pastikan Code.gs terbaru telah di-deploy ulang (Manage deployments → New version).');
          }
        }
        if (!json) throw err;
      }
      if (json.meta) applyPublicMeta(json.meta);
      return {
        ok: true,
        mode: 'remote',
        studentToken: json.studentToken || '',
        student: json.student,
        attendance: Array.isArray(json.attendance) ? json.attendance : [],
        curhat: Array.isArray(json.curhat) ? json.curhat : [],
      };
    }
    const s = verifyLocalStudentLogin(identifier, secret);
    if (!s) throw new Error('Identitas peserta didik atau kode akses tidak sesuai.');
    return {
      ok: true,
      mode: 'local',
      studentToken: '',
      student: {
        id: s.id, nisn: s.nisn, portalUser: s.portalUser || '', nama: s.nama, gender: s.gender,
        tempatLahir: s.tempatLahir, tanggalLahir: s.tanggalLahir, status: s.status,
      },
      attendance: byStudent('attendance', s.id),
      curhat: byStudent('curhatInbox', s.id).filter((c) => !c.isAnonim),
    };
  }

  async function probeStudentPortal(identifier, secret) {
    const url = settings?.apiUrl || C.GAS_WEB_APP_URL;
    const localStudent = verifyLocalStudentLogin(identifier, secret);
    if (!url) {
      return {
        hasUrl: false,
        localStudent,
        remoteOk: !!localStudent,
        remoteStudent: localStudent,
        remoteError: localStudent ? '' : 'Identitas peserta didik atau kata sandi lokal tidak sesuai.',
      };
    }
    try {
      const json = await postGAS(url, {
        app: C.APP_NAME || 'TerasWali',
        action: 'studentAuth',
        identifier,
        secret,
      });
      return {
        hasUrl: true,
        localStudent,
        remoteOk: true,
        remoteStudent: json.student,
        remoteError: '',
        supportsPortalUser: true,
      };
    } catch (err) {
      const cap = await checkServerCapabilities(url);
      return {
        hasUrl: true,
        localStudent,
        remoteOk: false,
        remoteStudent: null,
        remoteError: err.message || 'Autentikasi server gagal.',
        supportsPortalUser: cap.ok ? !!cap.supportsPortalUser : null,
        serverVersion: cap.ok ? cap.version : '',
      };
    }
  }

  async function refreshStudentPortal(studentToken) {
    const url = settings?.apiUrl || C.GAS_WEB_APP_URL;
    if (!url) return null;
    const json = await postGAS(url, {
      app: C.APP_NAME || 'TerasWali',
      action: 'studentRefresh',
      studentToken,
    });
    if (json.meta) applyPublicMeta(json.meta);
    return {
      student: json.student,
      attendance: Array.isArray(json.attendance) ? json.attendance : [],
      curhat: Array.isArray(json.curhat) ? json.curhat : [],
    };
  }

  async function submitStudentCurhat({ studentId, studentToken = '', isAnonim, topik, pesan }) {
    const url = settings?.apiUrl || C.GAS_WEB_APP_URL;
    const record = {
      id: U.uid('cur'),
      tanggal: U.today(),
      studentId: isAnonim ? null : studentId,
      isAnonim: !!isAnonim,
      topik,
      pesan,
      status: 'Baru',
      catatanSolusi: '',
    };
    if (url) {
      await postGAS(url, {
        app: C.APP_NAME || 'TerasWali',
        action: 'submitCurhat',
        studentToken: isAnonim ? '' : studentToken,
        record,
      });
      return record;
    }
    return insert('curhatInbox', record);
  }

  return {
    SCHEMA, TABLES, ENUMS, load, save, getSettings, saveSettings,
    authenticateAdmin, updateAdminCredentials, logoutAdminSession, verifyLocalAdminLogin,
    verifyLocalStudentLogin, authenticateStudent, refreshStudentPortal, submitStudentCurhat, probeStudentPortal,
    syncPublicMeta, testConnection, checkServerCapabilities,
    all, byId, student, activeStudents, byStudent,
    mentee, activeMentees, byMentee, addMentee, updateMentee, setMenteeStatus,
    insert, update, remove, removeProgram, upsertAttendance, saveAttendanceBatch,
    addStudent, updateStudent, updateStudentPortalCredsBatch, importStudentsBatch, setStudentStatus,
    exportJSON, importJSON, reset, toSheetsPayload, syncToGoogleSheets, syncFromGoogleSheets,
  };
})();

window.syncToGoogleSheets = (url) => TW.DB.syncToGoogleSheets(url);
window.syncFromGoogleSheets = (url) => TW.DB.syncFromGoogleSheets(url);
