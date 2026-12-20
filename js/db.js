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
  const OFFLINE_BENDAHARA_FALLBACK = { user: 'bendahara', pass: '1234' };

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
    gwPrograms: ['id', 'semester', 'periode', 'kegiatan', 'tupoksi', 'jadwal', 'status', 'buktiFisik'],
    kasPrograms: ['id', 'semester', 'nama', 'tipe', 'frekuensi', 'nominal', 'periodeMulai', 'batasPersetujuan', 'bebasIds', 'status', 'catatan', 'updatedAt'],
    kasDues: ['id', 'tanggal', 'programId', 'studentId', 'periodeKey', 'labelPeriode', 'nominal', 'status', 'metode', 'dicatatOleh', 'catatan', 'updatedAt'],
    kasLedger: ['id', 'tanggal', 'jenis', 'kategori', 'uraian', 'nominal', 'metode', 'statusPersetujuan', 'buktiRef', 'dicatatOleh', 'disetujuiOleh', 'catatan', 'updatedAt'],
    kasClosings: ['id', 'bulan', 'saldoAwal', 'totalMasuk', 'totalKeluar', 'saldoAkhir', 'status', 'diajukanOleh', 'disahkanOleh', 'tanggalSah', 'catatan', 'updatedAt'],
  };
  const TABLES = Object.keys(SCHEMA);
  const KAS_TABLES = ['kasPrograms', 'kasDues', 'kasLedger', 'kasClosings'];
  const BENDAHARA_WRITABLE = ['kasDues', 'kasLedger', 'kasClosings'];

  const PUBLIC_META_KEYS = [
    'instansi', 'sekolah', 'npsn', 'alamatSekolah', 'kelas', 'tahunAjaran',
    'tahunPelajaran', 'semester',
    'namaWali', 'nipWali', 'mapelWali', 'fotoWali', 'namaKepsek', 'nipKepsek',
    'logoInstansi', 'logoSekolah', 'theme', 'sidebarMode',
    'nomorSkGuruWali', 'tanggalSkGuruWali',
    'namaBendahara', 'bendaharaEnabled',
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
      semester: ['Ganjil', 'Genap'],
      tupoksi: ['Pemetaan Murid', 'Pendampingan Akademik', 'Kompetensi & Karakter', 'Koordinasi & Mediasi', 'Evaluasi & Pelaporan'],
      status: ['Terencana', 'Berjalan', 'Terlaksana'],
    },
    kasPrograms: {
      semester: ['Ganjil', 'Genap', 'Tahunan'],
      tipe: ['Rutin', 'Insidental'],
      frekuensi: ['Mingguan', 'Bulanan', 'Sekali'],
      status: ['Aktif', 'Selesai'],
    },
    kasDues: {
      status: ['Lunas', 'Cicil', 'Bebas'],
      metode: ['Tunai', 'Transfer'],
    },
    kasLedger: {
      jenis: ['Masuk', 'Keluar'],
      kategori: ['Perlengkapan Kelas', 'Sosial & Kemanusiaan', 'Kegiatan Kelas', 'Fotokopi & Administrasi', 'Sumbangan / Donasi', 'Koreksi Saldo', 'Lainnya'],
      statusPersetujuan: ['Disetujui', 'Menunggu', 'Ditolak'],
      metode: ['Tunai', 'Transfer'],
    },
    kasClosings: {
      status: ['Terbuka', 'Menunggu Verifikasi', 'Terkunci'],
    },
  };

  const DEFAULT_SETTINGS = {
    username: OFFLINE_FALLBACK.user,
    pin: OFFLINE_FALLBACK.pass,
    bendaharaUser: OFFLINE_BENDAHARA_FALLBACK.user,
    bendaharaPin: OFFLINE_BENDAHARA_FALLBACK.pass,
    namaBendahara: C.NAMA_BENDAHARA || 'Bendahara Kelas',
    bendaharaEnabled: C.BENDAHARA_ENABLED !== undefined ? !!C.BENDAHARA_ENABLED : true,
    instansi: C.INSTANSI || 'Pemerintah Daerah / Dinas Pendidikan',
    sekolah: C.SEKOLAH || 'SMP Negeri 1 Nusantara',
    npsn: C.NPSN || '',
    alamatSekolah: C.ALAMAT_SEKOLAH || '',
    kelas: C.KELAS || 'VII-A',
    tahunPelajaran: C.TAHUN_PELAJARAN || '2026/2027',
    semester: C.SEMESTER === 'Genap' ? 'Genap' : 'Ganjil',
    tahunAjaran: C.TAHUN_AJARAN || '2026/2027 · Semester Ganjil',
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
  let viewSemesterOverride = null;

  function normalizeAcademicSettings(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    const [y1, y2] = U.parseTahunPelajaran(obj.tahunPelajaran || obj.tahunAjaran || C.TAHUN_PELAJARAN || '2026/2027');
    const tp = `${y1}/${y2}`;
    let sem = 'Ganjil';
    if (obj.semester === 'Genap' || obj.semester === 'Ganjil') {
      sem = obj.semester;
    } else if (/genap/i.test(String(obj.tahunAjaran || ''))) {
      sem = 'Genap';
    }
    obj.tahunPelajaran = tp;
    obj.semester = sem;
    obj.tahunAjaran = U.semesterInfo(sem, tp).formalLabel;
    return obj;
  }

  /* ------------------------------ DATA AWAL ------------------------------ */
  function buildDefaultPrograms(onlySem = null) {
    const ganjil = [
      { id: 'gwp1', semester: 'Ganjil', periode: 'Awal Semester Ganjil', kegiatan: 'Identifikasi dan pemetaan profil belajar, minat-bakat, serta kerentanan peserta didik binaan', tupoksi: 'Pemetaan Murid', jadwal: 'Juli – Agustus', status: 'Terlaksana', buktiFisik: 'Dokumen Profil Peserta Didik Binaan' },
      { id: 'gwp2', semester: 'Ganjil', periode: 'Bulanan (Ganjil)', kegiatan: 'Konsultasi akademik berkala dan pemantauan ketuntasan belajar mata pelajaran', tupoksi: 'Pendampingan Akademik', jadwal: 'Minggu ke-2 (Jul–Des)', status: 'Berjalan', buktiFisik: 'Jurnal Pendampingan Akademik' },
      { id: 'gwp3', semester: 'Ganjil', periode: 'Bulanan (Ganjil)', kegiatan: 'Pembinaan karakter disiplin positif, pembiasaan baik, serta pengembangan minat dan bakat', tupoksi: 'Kompetensi & Karakter', jadwal: 'Minggu ke-4 (Jul–Des)', status: 'Berjalan', buktiFisik: 'Catatan Perkembangan Karakter & Minat' },
      { id: 'gwp4', semester: 'Ganjil', periode: 'Tengah Semester Ganjil', kegiatan: 'Konferensi kasus dan koordinasi bersama Guru Mata Pelajaran, Guru BK, Wali Kelas, serta Orang Tua', tupoksi: 'Koordinasi & Mediasi', jadwal: 'September – Oktober', status: 'Berjalan', buktiFisik: 'Notula & Log Koordinasi Kolaboratif' },
      { id: 'gwp5', semester: 'Ganjil', periode: 'Akhir Semester Ganjil', kegiatan: 'Penyusunan laporan capaian pendampingan peserta didik Semester Ganjil kepada Kepala Satuan Pendidikan (Ekuivalensi 2 JP)', tupoksi: 'Evaluasi & Pelaporan', jadwal: 'Desember', status: 'Terencana', buktiFisik: 'Laporan Kinerja Guru Wali Semester Ganjil' },
    ];
    const genap = [
      { id: 'gwp6', semester: 'Genap', periode: 'Awal Semester Genap', kegiatan: 'Evaluasi hasil rapor Semester Ganjil dan penyegaran target belajar peserta didik binaan di Semester Genap', tupoksi: 'Pemetaan Murid', jadwal: 'Januari – Februari', status: 'Terencana', buktiFisik: 'Lembar Evaluasi & Target Semester Genap' },
      { id: 'gwp7', semester: 'Genap', periode: 'Bulanan (Genap)', kegiatan: 'Pendampingan ketuntasan akademik, pengayaan, dan persiapan asesmen sumatif akhir tahun', tupoksi: 'Pendampingan Akademik', jadwal: 'Minggu ke-2 (Jan–Jun)', status: 'Terencana', buktiFisik: 'Jurnal Pendampingan Akademik Genap' },
      { id: 'gwp8', semester: 'Genap', periode: 'Bulanan (Genap)', kegiatan: 'Penguatan karakter kemandirian, kepemimpinan siswa, serta pemetaan karier/studi lanjut', tupoksi: 'Kompetensi & Karakter', jadwal: 'Minggu ke-4 (Jan–Jun)', status: 'Terencana', buktiFisik: 'Portofolio Karakter & Minat Bakat' },
      { id: 'gwp9', semester: 'Genap', periode: 'Tengah Semester Genap', kegiatan: 'Koordinasi lintas pihak bersama Guru Mapel, Guru BK, dan Orang Tua terkait kesiapan kenaikan kelas/kelulusan', tupoksi: 'Koordinasi & Mediasi', jadwal: 'Maret – April', status: 'Terencana', buktiFisik: 'Notula Koordinasi Semester Genap' },
      { id: 'gwp10', semester: 'Genap', periode: 'Akhir Semester Genap', kegiatan: 'Penyusunan laporan akhir tahun capaian pendampingan peserta didik kepada Kepala Satuan Pendidikan (Ekuivalensi 2 JP)', tupoksi: 'Evaluasi & Pelaporan', jadwal: 'Juni', status: 'Terencana', buktiFisik: 'Laporan Kinerja Guru Wali Semester Genap' },
    ];
    if (onlySem === 'Ganjil') return ganjil;
    if (onlySem === 'Genap') return genap;
    return [...ganjil, ...genap];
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

    const ymNow = U.thisMonth();
    const tdy = U.today();
    const kasPrograms = [
      {
        id: 'kp1',
        semester: 'Ganjil',
        nama: 'Kas Rutin Mingguan',
        tipe: 'Rutin',
        frekuensi: 'Mingguan',
        nominal: 5000,
        periodeMulai: ymNow,
        batasPersetujuan: 100000,
        bebasIds: '',
        status: 'Aktif',
        catatan: 'Iuran kas mingguan kelas Semester Ganjil untuk perlengkapan, kebersihan, dan dana sosial siswa.',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'kp2',
        semester: 'Ganjil',
        nama: 'Dana Kegiatan Semester Ganjil',
        tipe: 'Insidental',
        frekuensi: 'Sekali',
        nominal: 15000,
        periodeMulai: ymNow,
        batasPersetujuan: 100000,
        bebasIds: '',
        status: 'Aktif',
        catatan: 'Dana iuran kegiatan kelas & class meeting akhir Semester Ganjil.',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'kp3',
        semester: 'Genap',
        nama: 'Kas Rutin Mingguan',
        tipe: 'Rutin',
        frekuensi: 'Mingguan',
        nominal: 5000,
        periodeMulai: '2027-01',
        batasPersetujuan: 100000,
        bebasIds: '',
        status: 'Aktif',
        catatan: 'Iuran kas mingguan kelas Semester Genap TA 2026/2027.',
        updatedAt: new Date().toISOString(),
      },
    ];

    const kasDues = [
      ...['s1', 's2', 's3', 's4', 's5', 's6'].map((sid, idx) => ({
        id: `kd_w1_${sid}`,
        tanggal: days[Math.min(idx, 4)] || tdy,
        programId: 'kp1',
        studentId: sid,
        periodeKey: `${ymNow}-W1`,
        labelPeriode: `${U.fmtMonth(ymNow)} · M1`,
        nominal: 5000,
        status: 'Lunas',
        metode: 'Tunai',
        dicatatOleh: 'Bendahara Kelas',
        catatan: '',
        updatedAt: new Date().toISOString(),
      })),
      ...['s1', 's2', 's3', 's4'].map((sid, idx) => ({
        id: `kd_w2_${sid}`,
        tanggal: days[Math.min(idx + 5, 9)] || tdy,
        programId: 'kp1',
        studentId: sid,
        periodeKey: `${ymNow}-W2`,
        labelPeriode: `${U.fmtMonth(ymNow)} · M2`,
        nominal: 5000,
        status: 'Lunas',
        metode: 'Tunai',
        dicatatOleh: 'Bendahara Kelas',
        catatan: '',
        updatedAt: new Date().toISOString(),
      })),
      {
        id: 'kd_w2_s5',
        tanggal: days[8] || tdy,
        programId: 'kp1',
        studentId: 's5',
        periodeKey: `${ymNow}-W2`,
        labelPeriode: `${U.fmtMonth(ymNow)} · M2`,
        nominal: 3000,
        status: 'Cicil',
        metode: 'Tunai',
        dicatatOleh: 'Bendahara Kelas',
        catatan: 'Sisa Rp 2.000 akan dilunasi pekan depan.',
        updatedAt: new Date().toISOString(),
      },
    ];

    const kasLedger = [
      {
        id: 'kl1',
        tanggal: days[0] || tdy,
        jenis: 'Masuk',
        kategori: 'Sumbangan / Donasi',
        uraian: 'Saldo awal kas kelas dari sisa kas semester sebelumnya',
        nominal: 85000,
        metode: 'Tunai',
        statusPersetujuan: 'Disetujui',
        buktiRef: '',
        dicatatOleh: 'Wali Kelas',
        disetujuiOleh: 'Wali Kelas',
        catatan: 'Diserahterimakan kepada Bendahara Kelas.',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'kl2',
        tanggal: days[6] || tdy,
        jenis: 'Keluar',
        kategori: 'Perlengkapan Kelas',
        uraian: 'Pembelian 2 spidol whiteboard, tinta isi ulang, dan penghapus papan',
        nominal: 28000,
        metode: 'Tunai',
        statusPersetujuan: 'Disetujui',
        buktiRef: 'Nota Toko Mitra #041',
        dicatatOleh: 'Bendahara Kelas',
        disetujuiOleh: 'Otomatis (≤ Batas)',
        catatan: '',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'kl3',
        tanggal: days[9] || tdy,
        jenis: 'Keluar',
        kategori: 'Kegiatan Kelas',
        uraian: 'Pengajuan pembelian perlengkapan mading & dekorasi sudut baca kelas',
        nominal: 125000,
        metode: 'Tunai',
        statusPersetujuan: 'Menunggu',
        buktiRef: 'RAB Sudut Baca',
        dicatatOleh: 'Bendahara Kelas',
        disetujuiOleh: '',
        catatan: 'Melebihi batas otomatis; menunggu persetujuan Wali Kelas.',
        updatedAt: new Date().toISOString(),
      },
    ];

    const kasClosings = [];

    return {
      students, attendance, restorativeLogs, characterJournals, curhatInbox, parentComms,
      gwProfiles, gwAcademic, gwCompetency, gwCollab, gwPrograms: buildDefaultPrograms(),
      kasPrograms, kasDues, kasLedger, kasClosings,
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

    if (!Array.isArray(raw?.gwPrograms)) {
      out.gwPrograms = buildDefaultPrograms();
    } else {
      const hadSemAttr = out.gwPrograms.some((p) => p.semester === 'Ganjil' || p.semester === 'Genap');
      out.gwPrograms = out.gwPrograms.map((p) => ({
        ...p,
        semester: p.semester === 'Genap' ? 'Genap' : 'Ganjil',
      }));
      if (!hadSemAttr && out.gwPrograms.length > 0) {
        out.gwPrograms.push(...buildDefaultPrograms('Genap'));
      }
    }

    const toNum = (v) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
    };
    const parseIds = (v) => {
      if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
      return String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
    };

    out.kasPrograms = out.kasPrograms.map((p) => {
      const pm = /^\d{4}-\d{2}$/.test(String(p.periodeMulai || '')) ? String(p.periodeMulai) : U.thisMonth();
      const sem = ENUMS.kasPrograms.semester.includes(p.semester) ? p.semester : U.semesterFromDate(pm);
      return {
        ...p,
        semester: sem,
        nama: String(p.nama || 'Iuran Kas').trim(),
        tipe: ENUMS.kasPrograms.tipe.includes(p.tipe) ? p.tipe : 'Rutin',
        frekuensi: ENUMS.kasPrograms.frekuensi.includes(p.frekuensi) ? p.frekuensi : 'Mingguan',
        nominal: toNum(p.nominal),
        periodeMulai: pm,
        batasPersetujuan: toNum(p.batasPersetujuan),
        bebasIds: [...new Set(parseIds(p.bebasIds))].join(','),
        status: p.status === 'Selesai' ? 'Selesai' : 'Aktif',
        catatan: String(p.catatan || ''),
        updatedAt: String(p.updatedAt || ''),
      };
    });

    out.kasDues = out.kasDues.map((d) => ({
      ...d,
      tanggal: /^\d{4}-\d{2}-\d{2}$/.test(String(d.tanggal || '')) ? String(d.tanggal) : U.today(),
      programId: String(d.programId || ''),
      studentId: String(d.studentId || ''),
      periodeKey: String(d.periodeKey || ''),
      labelPeriode: String(d.labelPeriode || d.periodeKey || ''),
      nominal: toNum(d.nominal),
      status: ENUMS.kasDues.status.includes(d.status) ? d.status : 'Lunas',
      metode: ENUMS.kasDues.metode.includes(d.metode) ? d.metode : 'Tunai',
      dicatatOleh: String(d.dicatatOleh || ''),
      catatan: String(d.catatan || ''),
      updatedAt: String(d.updatedAt || ''),
    })).filter((d) => d.programId && d.studentId && d.periodeKey);

    out.kasLedger = out.kasLedger.map((l) => ({
      ...l,
      tanggal: /^\d{4}-\d{2}-\d{2}$/.test(String(l.tanggal || '')) ? String(l.tanggal) : U.today(),
      jenis: ENUMS.kasLedger.jenis.includes(l.jenis) ? l.jenis : 'Keluar',
      kategori: ENUMS.kasLedger.kategori.includes(l.kategori) ? l.kategori : 'Lainnya',
      uraian: String(l.uraian || '').trim(),
      nominal: toNum(l.nominal),
      metode: ENUMS.kasLedger.metode.includes(l.metode) ? l.metode : 'Tunai',
      statusPersetujuan: ENUMS.kasLedger.statusPersetujuan.includes(l.statusPersetujuan) ? l.statusPersetujuan : 'Disetujui',
      buktiRef: String(l.buktiRef || ''),
      dicatatOleh: String(l.dicatatOleh || ''),
      disetujuiOleh: String(l.disetujuiOleh || ''),
      catatan: String(l.catatan || ''),
      updatedAt: String(l.updatedAt || ''),
    }));

    const closingByMonth = new Map();
    out.kasClosings.forEach((c) => {
      if (!/^\d{4}-\d{2}$/.test(String(c.bulan || ''))) return;
      closingByMonth.set(c.bulan, {
        ...c,
        bulan: String(c.bulan),
        saldoAwal: Number(c.saldoAwal) || 0,
        totalMasuk: toNum(c.totalMasuk),
        totalKeluar: toNum(c.totalKeluar),
        saldoAkhir: Number(c.saldoAkhir) || 0,
        status: ENUMS.kasClosings.status.includes(c.status) ? c.status : 'Terbuka',
        diajukanOleh: String(c.diajukanOleh || ''),
        disahkanOleh: String(c.disahkanOleh || ''),
        tanggalSah: String(c.tanggalSah || ''),
        catatan: String(c.catatan || ''),
        updatedAt: String(c.updatedAt || ''),
      });
    });
    out.kasClosings = [...closingByMonth.values()];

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
      normalizeAcademicSettings(settings);
    } catch (_) {
      settings = normalizeAcademicSettings({ ...DEFAULT_SETTINGS });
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
    settings = normalizeAcademicSettings({ ...settings, ...patch });
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_) {
      throw new Error('Kapasitas penyimpanan peramban penuh. Gunakan ukuran foto atau logo yang lebih ringkas.');
    }
    const touchedPublicMeta = Object.keys(patch || {}).some((k) => PUBLIC_META_KEYS.includes(k));
    if (sync && touchedPublicMeta) scheduleAutoSync();
    return getSettings();
  }

  function getActiveSemester() {
    const tp = settings?.tahunPelajaran || C.TAHUN_PELAJARAN || '2026/2027';
    const sem = (isBendaharaRole() && viewSemesterOverride) ? viewSemesterOverride : (settings?.semester || 'Ganjil');
    return U.semesterInfo(sem, tp);
  }

  function getBothSemesters() {
    const tp = settings?.tahunPelajaran || C.TAHUN_PELAJARAN || '2026/2027';
    return [U.semesterInfo('Ganjil', tp), U.semesterInfo('Genap', tp)];
  }

  function switchActiveSemester(semId) {
    const nextSem = semId === 'Genap' ? 'Genap' : 'Ganjil';
    if (isBendaharaRole()) {
      viewSemesterOverride = nextSem;
      return getActiveSemester();
    }
    viewSemesterOverride = null;
    saveSettings({ semester: nextSem });
    return getActiveSemester();
  }

  /* ----------------------------- AUTENTIKASI ----------------------------- */
  function getStaffSession() {
    const s = TW.Auth?.getSession?.();
    if (!s || (s.role !== 'admin' && s.role !== 'bendahara')) return null;
    return s;
  }

  function getStaffRole() {
    return getStaffSession()?.role || null;
  }

  function getAdminSessionToken() {
    const s = getStaffSession();
    return String(s?.adminToken || s?.bendaharaToken || s?.authToken || '').trim();
  }

  function getActorLabel() {
    const s = getStaffSession();
    if (s?.role === 'bendahara') {
      return `Bendahara (${settings?.namaBendahara || s.displayName || s.username || 'Bendahara'})`;
    }
    return `Wali Kelas (${settings?.namaWali || s?.username || 'Wali Kelas'})`;
  }

  function isBendaharaRole() {
    return getStaffRole() === 'bendahara';
  }

  function verifyLocalAdminLogin(username, secret) {
    const cleanUser = String(username || '').trim().toLowerCase();
    const expectedUser = String(settings?.username || OFFLINE_FALLBACK.user).trim().toLowerCase();
    const expectedPin = String(settings?.pin || OFFLINE_FALLBACK.pass);
    return cleanUser.length > 0 && cleanUser === expectedUser && String(secret || '') === expectedPin;
  }

  function verifyLocalBendaharaLogin(username, secret) {
    if (settings?.bendaharaEnabled === false || String(settings?.bendaharaEnabled).toLowerCase() === 'false') {
      return false;
    }
    const cleanUser = String(username || '').trim().toLowerCase();
    const expectedUser = String(settings?.bendaharaUser || OFFLINE_BENDAHARA_FALLBACK.user).trim().toLowerCase();
    const expectedPin = String(settings?.bendaharaPin || OFFLINE_BENDAHARA_FALLBACK.pass);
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
        role: 'admin',
        mode: 'remote',
        username: json.username || username,
        adminToken: json.sessionToken,
        isDefaultPassword: !!json.isDefaultPassword,
      };
    }
    if (!verifyLocalAdminLogin(username, password)) {
      throw new Error('Nama pengguna atau kata sandi tidak sesuai.');
    }
    return { ok: true, role: 'admin', mode: 'local', username: settings.username, adminToken: '', isDefaultPassword: false };
  }

  async function authenticateBendahara(username, password) {
    const url = settings?.apiUrl || C.GAS_WEB_APP_URL;
    if (url) {
      const json = await postGAS(url, {
        app: C.APP_NAME || 'TerasWali',
        action: 'bendaharaAuth',
        username,
        password,
      });
      const patch = {};
      if (json.username) patch.bendaharaUser = json.username;
      if (json.namaBendahara !== undefined) patch.namaBendahara = json.namaBendahara;
      if (Object.keys(patch).length) saveSettings(patch, { sync: false });
      return {
        ok: true,
        role: 'bendahara',
        mode: 'remote',
        username: json.username || username,
        displayName: json.namaBendahara || settings?.namaBendahara || 'Bendahara Kelas',
        bendaharaToken: json.sessionToken,
        isDefaultPassword: !!json.isDefaultPassword,
      };
    }
    if (settings?.bendaharaEnabled === false || String(settings?.bendaharaEnabled).toLowerCase() === 'false') {
      throw new Error('Akses Bendahara Kelas sedang dinonaktifkan oleh Wali Kelas.');
    }
    if (!verifyLocalBendaharaLogin(username, password)) {
      throw new Error('Nama pengguna atau kata sandi Bendahara tidak sesuai.');
    }
    return {
      ok: true,
      role: 'bendahara',
      mode: 'local',
      username: settings.bendaharaUser || OFFLINE_BENDAHARA_FALLBACK.user,
      displayName: settings.namaBendahara || 'Bendahara Kelas',
      bendaharaToken: '',
      isDefaultPassword: false,
    };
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

  async function updateBendaharaCredentials({ currentAdminPassword, newUsername, newPassword, namaBendahara, enabled = true }) {
    const url = settings?.apiUrl || C.GAS_WEB_APP_URL;
    const cleanUser = String(newUsername || settings?.bendaharaUser || OFFLINE_BENDAHARA_FALLBACK.user).trim();
    const cleanName = String(namaBendahara || 'Bendahara Kelas').trim();
    const isEnabled = enabled !== false && String(enabled).toLowerCase() !== 'false';
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(cleanUser)) {
      throw new Error('Nama pengguna Bendahara harus terdiri atas 3–32 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).');
    }
    if (newPassword && (newPassword.length < 4 || newPassword.length > 32)) {
      throw new Error('Kata sandi baru Bendahara harus terdiri atas 4–32 karakter.');
    }

    if (url) {
      const sessionToken = getAdminSessionToken();
      const json = await postGAS(url, {
        app: C.APP_NAME || 'TerasWali',
        action: 'bendaharaUpdateAuth',
        sessionToken,
        token: getSyncToken(),
        currentPassword: currentAdminPassword,
        newUsername: cleanUser,
        newPassword: newPassword || '',
        namaBendahara: cleanName,
        enabled: isEnabled,
      });
      saveSettings({
        bendaharaUser: json.username || cleanUser,
        namaBendahara: cleanName,
        bendaharaEnabled: isEnabled,
      }, { sync: true });
      return { ok: true, mode: 'remote', username: json.username || cleanUser, namaBendahara: cleanName, enabled: isEnabled };
    }

    if (currentAdminPassword !== (settings?.pin || OFFLINE_FALLBACK.pass)) {
      throw new Error('Kata sandi Wali Kelas tidak sesuai.');
    }
    const patch = {
      bendaharaUser: cleanUser,
      namaBendahara: cleanName,
      bendaharaEnabled: isEnabled,
    };
    if (newPassword) patch.bendaharaPin = newPassword;
    saveSettings(patch, { sync: false });
    return { ok: true, mode: 'local', username: cleanUser, namaBendahara: cleanName, enabled: isEnabled };
  }

  function logoutAdminSession() {
    const url = settings?.apiUrl || C.GAS_WEB_APP_URL;
    const sessionToken = getAdminSessionToken();
    const role = getStaffRole();
    if (url && sessionToken && typeof fetch === 'function') {
      postGAS(url, {
        app: C.APP_NAME || 'TerasWali',
        action: role === 'bendahara' ? 'staffLogout' : 'adminLogout',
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

  function assertRoleWritable(table) {
    if (isBendaharaRole() && !BENDAHARA_WRITABLE.includes(table)) {
      throw new Error('Hak akses Bendahara hanya diizinkan mengelola catatan iuran, buku kas, dan pengajuan tutup buku.');
    }
  }

  function isMonthLocked(ym) {
    if (!ym || !/^\d{4}-\d{2}$/.test(String(ym))) return false;
    return (db?.kasClosings || []).some((c) => c.bulan === ym && c.status === 'Terkunci');
  }

  function assertKasPeriodMutable(ym) {
    if (isMonthLocked(ym)) {
      if (isBendaharaRole()) {
        throw new Error(`Pembukuan bulan ${U.fmtMonth(ym)} telah disahkan dan dikunci oleh Wali Kelas sehingga tidak dapat diubah.`);
      }
      throw new Error(`Pembukuan bulan ${U.fmtMonth(ym)} berstatus Terkunci. Buka kunci terlebih dahulu di tab Verifikasi & Tutup Buku apabila ingin mengubah data.`);
    }
  }

  function insert(table, data) {
    if (table === 'students') throw new Error('Gunakan addStudent().');
    if (table === 'gwProfiles') throw new Error('Gunakan addMentee().');
    assertRoleWritable(table);
    const rec = { ...pick(table, data), id: U.uid(table.slice(0, 3)) };
    if (SCHEMA[table].includes('updatedAt') && !rec.updatedAt) rec.updatedAt = new Date().toISOString();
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
    assertRoleWritable(table);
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
    if (SCHEMA[table].includes('updatedAt')) next.updatedAt = new Date().toISOString();
    validate(table, next);
    Object.assign(rec, next);
    save();
    return rec;
  }

  function remove(table, id) {
    if (table === 'students' || table === 'gwProfiles') {
      throw new Error('Tabel induk menggunakan perubahan status, bukan penghapusan permanen.');
    }
    assertRoleWritable(table);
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

  /* ---- Pengelolaan Kas Kelas & Audit ---- */
  function parseIdList(val) {
    if (Array.isArray(val)) return [...new Set(val.map((x) => String(x).trim()).filter(Boolean))];
    return [...new Set(String(val || '').split(',').map((x) => x.trim()).filter(Boolean))];
  }

  function getKasApprovalLimit() {
    const semId = getActiveSemester().id;
    const routine = db.kasPrograms.find((p) => p.status === 'Aktif' && p.tipe === 'Rutin' && (p.semester === semId || p.semester === 'Tahunan'))
      || db.kasPrograms.find((p) => p.status === 'Aktif' && p.tipe === 'Rutin')
      || db.kasPrograms[0];
    return routine ? Math.max(0, Number(routine.batasPersetujuan) || 0) : 100000;
  }

  function saveKasProgram(id, data) {
    if (isBendaharaRole()) {
      throw new Error('Pengaturan program & nominal iuran kas hanya dapat diubah oleh Wali Kelas.');
    }
    const nama = String(data.nama || '').trim();
    if (nama.length < 3) throw new Error('Nama program kas minimal 3 karakter.');
    const nominal = Math.max(0, Math.round(Number(data.nominal) || 0));
    if (nominal <= 0) throw new Error('Nominal iuran harus lebih besar dari Rp 0.');
    const tipe = ENUMS.kasPrograms.tipe.includes(data.tipe) ? data.tipe : 'Rutin';
    const frekuensi = tipe === 'Insidental'
      ? 'Sekali'
      : (ENUMS.kasPrograms.frekuensi.includes(data.frekuensi) ? data.frekuensi : 'Mingguan');
    const periodeMulai = /^\d{4}-\d{2}$/.test(String(data.periodeMulai || '')) ? String(data.periodeMulai) : getActiveSemester().startMonth;
    const semester = ENUMS.kasPrograms.semester.includes(data.semester) ? data.semester : getActiveSemester().id;
    const batasPersetujuan = Math.max(0, Math.round(Number(data.batasPersetujuan) || 0));
    const bebasIds = parseIdList(data.bebasIds).join(',');
    const status = data.status === 'Selesai' ? 'Selesai' : 'Aktif';
    const catatan = String(data.catatan || '').trim();
    const payload = { semester, nama, tipe, frekuensi, nominal, periodeMulai, batasPersetujuan, bebasIds, status, catatan, updatedAt: new Date().toISOString() };

    if (id) {
      const existing = byId('kasPrograms', id);
      if (!existing) throw new Error('Program kas tidak ditemukan.');
      Object.assign(existing, payload);
      save();
      return existing;
    }
    const rec = { id: U.uid('kp'), ...payload };
    db.kasPrograms.push(rec);
    save();
    return rec;
  }

  function upsertKasDue(data, { sync = true } = {}) {
    const program = byId('kasPrograms', data.programId);
    if (!program) throw new Error('Program iuran kas tidak ditemukan.');
    assertStudentRef(data.studentId, { allowInactive: true });
    const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(String(data.tanggal || '')) ? String(data.tanggal) : U.today();
    const periodeKey = String(data.periodeKey || '').trim();
    if (!periodeKey) throw new Error('Periode iuran wajib ditentukan.');

    const ymTx = tanggal.slice(0, 7);
    assertKasPeriodMutable(ymTx);
    if (/^\d{4}-\d{2}/.test(periodeKey)) {
      assertKasPeriodMutable(periodeKey.slice(0, 7));
    }

    const status = ENUMS.kasDues.status.includes(data.status) ? data.status : 'Lunas';
    const metode = ENUMS.kasDues.metode.includes(data.metode) ? data.metode : 'Tunai';
    const nominal = status === 'Bebas' ? 0 : Math.max(0, Math.round(Number(data.nominal) || 0));
    if (status !== 'Bebas' && nominal <= 0) throw new Error('Nominal pembayaran harus lebih dari Rp 0.');

    const existing = db.kasDues.find(
      (d) => d.programId === program.id && d.studentId === data.studentId && d.periodeKey === periodeKey
    );
    const nowIso = new Date().toISOString();
    const actor = getActorLabel();
    if (existing) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(existing.tanggal)) assertKasPeriodMutable(existing.tanggal.slice(0, 7));
      Object.assign(existing, {
        tanggal,
        labelPeriode: String(data.labelPeriode || existing.labelPeriode || periodeKey),
        nominal,
        status,
        metode,
        dicatatOleh: actor,
        catatan: String(data.catatan ?? existing.catatan ?? '').trim(),
        updatedAt: nowIso,
      });
      if (sync) save();
      return { action: 'updated', record: existing };
    }

    const rec = {
      id: U.uid('kd'),
      tanggal,
      programId: program.id,
      studentId: data.studentId,
      periodeKey,
      labelPeriode: String(data.labelPeriode || periodeKey),
      nominal,
      status,
      metode,
      dicatatOleh: actor,
      catatan: String(data.catatan || '').trim(),
      updatedAt: nowIso,
    };
    db.kasDues.push(rec);
    if (sync) save();
    return { action: 'inserted', record: rec };
  }

  function saveKasDuesBatch(entries) {
    if (!Array.isArray(entries) || !entries.length) return { inserted: 0, updated: 0 };
    const stats = { inserted: 0, updated: 0 };
    entries.forEach((item) => {
      const res = upsertKasDue(item, { sync: false });
      stats[res.action]++;
    });
    save();
    return stats;
  }

  function removeKasDue(id) {
    const rec = byId('kasDues', id);
    if (!rec) return false;
    if (/^\d{4}-\d{2}-\d{2}$/.test(rec.tanggal)) assertKasPeriodMutable(rec.tanggal.slice(0, 7));
    if (/^\d{4}-\d{2}/.test(rec.periodeKey || '')) assertKasPeriodMutable(rec.periodeKey.slice(0, 7));
    return remove('kasDues', id);
  }

  function saveKasLedger(id, data) {
    const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(String(data.tanggal || '')) ? String(data.tanggal) : U.today();
    assertKasPeriodMutable(tanggal.slice(0, 7));
    const jenis = ENUMS.kasLedger.jenis.includes(data.jenis) ? data.jenis : 'Keluar';
    const kategori = ENUMS.kasLedger.kategori.includes(data.kategori) ? data.kategori : 'Lainnya';
    const uraian = String(data.uraian || '').trim();
    if (uraian.length < 3) throw new Error('Uraian transaksi minimal 3 karakter.');
    const nominal = Math.max(0, Math.round(Number(data.nominal) || 0));
    if (nominal <= 0) throw new Error('Nominal transaksi harus lebih dari Rp 0.');
    const metode = ENUMS.kasLedger.metode.includes(data.metode) ? data.metode : 'Tunai';
    const buktiRef = String(data.buktiRef || '').trim();
    const catatan = String(data.catatan || '').trim();

    const limit = getKasApprovalLimit();
    const actor = getActorLabel();
    const bendahara = isBendaharaRole();
    const needsApproval = jenis === 'Keluar' && limit > 0 && nominal > limit;

    let statusPersetujuan = 'Disetujui';
    let disetujuiOleh = bendahara ? 'Otomatis (≤ Batas)' : actor;
    if (bendahara && needsApproval) {
      statusPersetujuan = 'Menunggu';
      disetujuiOleh = '';
    }

    const nowIso = new Date().toISOString();
    if (id) {
      const existing = byId('kasLedger', id);
      if (!existing) throw new Error('Transaksi kas tidak ditemukan.');
      assertKasPeriodMutable(existing.tanggal.slice(0, 7));
      if (bendahara && existing.statusPersetujuan === 'Disetujui' && existing.disetujuiOleh && !existing.disetujuiOleh.startsWith('Otomatis')) {
        throw new Error('Transaksi yang telah disahkan langsung oleh Wali Kelas tidak dapat diubah oleh Bendahara.');
      }
      Object.assign(existing, {
        tanggal,
        jenis,
        kategori,
        uraian,
        nominal,
        metode,
        buktiRef,
        catatan,
        statusPersetujuan: bendahara && needsApproval ? 'Menunggu' : (bendahara ? 'Disetujui' : (data.statusPersetujuan || existing.statusPersetujuan)),
        disetujuiOleh: bendahara && needsApproval ? '' : (bendahara ? 'Otomatis (≤ Batas)' : (existing.disetujuiOleh || actor)),
        dicatatOleh: existing.dicatatOleh || actor,
        updatedAt: nowIso,
      });
      save();
      return existing;
    }

    const rec = {
      id: U.uid('kl'),
      tanggal,
      jenis,
      kategori,
      uraian,
      nominal,
      metode,
      statusPersetujuan,
      buktiRef,
      dicatatOleh: actor,
      disetujuiOleh,
      catatan,
      updatedAt: nowIso,
    };
    db.kasLedger.push(rec);
    save();
    return rec;
  }

  function approveKasLedger(id, decision, note = '') {
    if (isBendaharaRole()) {
      throw new Error('Persetujuan atau penolakan transaksi hanya dapat dilakukan oleh Wali Kelas.');
    }
    const rec = byId('kasLedger', id);
    if (!rec) throw new Error('Transaksi kas tidak ditemukan.');
    assertKasPeriodMutable(rec.tanggal.slice(0, 7));
    if (!['Disetujui', 'Ditolak'].includes(decision)) throw new Error('Keputusan persetujuan tidak valid.');
    rec.statusPersetujuan = decision;
    rec.disetujuiOleh = getActorLabel();
    if (note) rec.catatan = String(note).trim();
    rec.updatedAt = new Date().toISOString();
    save();
    return rec;
  }

  function removeKasLedger(id) {
    const rec = byId('kasLedger', id);
    if (!rec) return false;
    assertKasPeriodMutable(rec.tanggal.slice(0, 7));
    if (isBendaharaRole() && rec.statusPersetujuan === 'Disetujui' && rec.disetujuiOleh && !rec.disetujuiOleh.startsWith('Otomatis')) {
      throw new Error('Transaksi yang telah disahkan langsung oleh Wali Kelas tidak dapat dihapus oleh Bendahara.');
    }
    return remove('kasLedger', id);
  }

  function submitKasClosing(bulan, summary, catatan = '') {
    if (!/^\d{4}-\d{2}$/.test(String(bulan || ''))) throw new Error('Bulan tutup buku tidak valid.');
    if (isMonthLocked(bulan)) throw new Error(`Bulan ${U.fmtMonth(bulan)} sudah dikunci.`);
    const existing = db.kasClosings.find((c) => c.bulan === bulan);
    const nowIso = new Date().toISOString();
    const payload = {
      bulan,
      saldoAwal: Number(summary.saldoAwal) || 0,
      totalMasuk: Math.round(Number(summary.totalMasuk) || 0),
      totalKeluar: Math.round(Number(summary.totalKeluar) || 0),
      saldoAkhir: Number(summary.saldoAkhir) || 0,
      status: 'Menunggu Verifikasi',
      diajukanOleh: getActorLabel(),
      disahkanOleh: '',
      tanggalSah: '',
      catatan: String(catatan || '').trim(),
      updatedAt: nowIso,
    };
    if (existing) {
      Object.assign(existing, payload);
      save();
      return existing;
    }
    const rec = { id: U.uid('kc'), ...payload };
    db.kasClosings.push(rec);
    save();
    return rec;
  }

  function settleKasClosing(bulan, action, summary, catatan = '') {
    if (isBendaharaRole()) {
      throw new Error('Pengesahan dan penguncian tutup buku hanya dapat dilakukan oleh Wali Kelas.');
    }
    if (!/^\d{4}-\d{2}$/.test(String(bulan || ''))) throw new Error('Bulan tutup buku tidak valid.');
    const existing = db.kasClosings.find((c) => c.bulan === bulan);
    const nowIso = new Date().toISOString();
    if (action === 'unlock') {
      if (!existing) throw new Error('Data tutup buku bulan tersebut tidak ditemukan.');
      existing.status = 'Terbuka';
      existing.disahkanOleh = '';
      existing.tanggalSah = '';
      if (catatan !== undefined) existing.catatan = String(catatan || '').trim();
      existing.updatedAt = nowIso;
      save();
      return existing;
    }
    const payload = {
      bulan,
      saldoAwal: Number(summary.saldoAwal) || 0,
      totalMasuk: Math.round(Number(summary.totalMasuk) || 0),
      totalKeluar: Math.round(Number(summary.totalKeluar) || 0),
      saldoAkhir: Number(summary.saldoAkhir) || 0,
      status: 'Terkunci',
      diajukanOleh: existing?.diajukanOleh || getActorLabel(),
      disahkanOleh: getActorLabel(),
      tanggalSah: U.today(),
      catatan: String(catatan || existing?.catatan || '').trim(),
      updatedAt: nowIso,
    };
    if (existing) {
      Object.assign(existing, payload);
      save();
      return existing;
    }
    const rec = { id: U.uid('kc'), ...payload };
    db.kasClosings.push(rec);
    save();
    return rec;
  }

  function buildLocalStudentKasBundle(studentId) {
    const programs = all('kasPrograms');
    const myDues = all('kasDues').filter((d) => d.studentId === studentId);
    const allDuesMasuk = all('kasDues').reduce((acc, d) => acc + (Number(d.nominal) || 0), 0);
    const approvedLedger = all('kasLedger').filter((l) => l.statusPersetujuan === 'Disetujui');
    const ledgerMasuk = approvedLedger.filter((l) => l.jenis === 'Masuk').reduce((acc, l) => acc + (Number(l.nominal) || 0), 0);
    const ledgerKeluar = approvedLedger.filter((l) => l.jenis === 'Keluar').reduce((acc, l) => acc + (Number(l.nominal) || 0), 0);
    const totalMasuk = allDuesMasuk + ledgerMasuk;
    const recentExpenses = U.sortDesc(approvedLedger.filter((l) => l.jenis === 'Keluar')).slice(0, 12).map((l) => ({
      id: l.id,
      tanggal: l.tanggal,
      kategori: l.kategori,
      uraian: l.uraian,
      nominal: l.nominal,
    }));
    return {
      programs,
      myDues,
      summary: {
        totalMasuk,
        totalKeluar: ledgerKeluar,
        saldo: totalMasuk - ledgerKeluar,
      },
      recentExpenses,
    };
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
      if (!Object.prototype.hasOwnProperty.call(meta, k)) return;
      let val = meta[k];
      if (k === 'bendaharaEnabled') {
        val = val === true || String(val).toLowerCase() === 'true';
      }
      if (val !== settings?.[k]) {
        patch[k] = val;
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
    const role = getStaffRole();
    const targetTables = role === 'bendahara' ? BENDAHARA_WRITABLE : TABLES;
    const sheets = {};
    targetTables.forEach((t) => {
      const cols = SCHEMA[t];
      sheets[t] = {
        headers: cols,
        rows: (db[t] || []).map((r) => cols.map((c) => (r[c] === null || r[c] === undefined ? '' : r[c]))),
      };
    });
    const payload = {
      app: C.APP_NAME || 'TerasWali',
      action: 'syncUp',
      exportedAt: new Date().toISOString(),
      deletedIds: deletedIds.slice(),
      sheets,
    };
    if (role !== 'bendahara') {
      payload.meta = extractPublicMeta();
    }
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
        const shortUrl = String(url || '').replace(/^https:\/\/script\.google\.com\/macros\/s\//, '').replace(/\/exec.*$/, '');
        const tail = shortUrl.length > 14 ? `…${shortUrl.slice(-12)}/exec` : url;
        let verInfo = 'versi lama';
        try {
          const cap = await checkServerCapabilities(url);
          if (cap.ok && cap.version) verInfo = `v${cap.version}`;
        } catch (_) {}
        throw new Error(
          `Server Apps Script (${tail}) masih menjalankan kode ${verInfo} (belum v2.4.0). Pastikan di editor Apps Script: (1) hanya ada 1 berkas .gs (hapus berkas lama jika ganda), (2) tekan Ctrl+S (Simpan Proyek) hingga titik oranye hilang SEBELUM klik Deploy, lalu (3) pilih Deploy → Manage deployments → Edit → Version: "New version" → Deploy.`
        );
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
      supportsBendahara: !!(postJson.supportsBendahara || getJson.supportsBendahara),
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
        supportsBendahara: !!json.supportsBendahara,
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
    let changed = false;
    if (json.mergedCurhat && Array.isArray(json.mergedCurhat.rows)) {
      db.curhatInbox = convertTabRows('curhatInbox', json.mergedCurhat);
      changed = true;
    }
    if (json.mergedKas && typeof json.mergedKas === 'object') {
      BENDAHARA_WRITABLE.forEach((t) => {
        if (json.mergedKas[t] && Array.isArray(json.mergedKas[t].rows)) {
          db[t] = convertTabRows(t, json.mergedKas[t]);
          changed = true;
        }
      });
    }
    if (changed) {
      db = sanitize(db);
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
        kas: json.kas || null,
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
      kas: buildLocalStudentKasBundle(s.id),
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
      kas: json.kas || null,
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
    SCHEMA, TABLES, KAS_TABLES, BENDAHARA_WRITABLE, ENUMS, load, save, getSettings, saveSettings,
    getActiveSemester, getBothSemesters, switchActiveSemester,
    getStaffRole, getActorLabel, isBendaharaRole,
    authenticateAdmin, authenticateBendahara, updateAdminCredentials, updateBendaharaCredentials,
    logoutAdminSession, verifyLocalAdminLogin, verifyLocalBendaharaLogin,
    verifyLocalStudentLogin, authenticateStudent, refreshStudentPortal, submitStudentCurhat, probeStudentPortal,
    syncPublicMeta, testConnection, checkServerCapabilities,
    all, byId, student, activeStudents, byStudent,
    mentee, activeMentees, byMentee, addMentee, updateMentee, setMenteeStatus,
    insert, update, remove, removeProgram, upsertAttendance, saveAttendanceBatch,
    parseIdList, isMonthLocked, getKasApprovalLimit, saveKasProgram, upsertKasDue, saveKasDuesBatch, removeKasDue,
    saveKasLedger, approveKasLedger, removeKasLedger, submitKasClosing, settleKasClosing, buildLocalStudentKasBundle,
    addStudent, updateStudent, updateStudentPortalCredsBatch, importStudentsBatch, setStudentStatus,
    exportJSON, importJSON, reset, toSheetsPayload, syncToGoogleSheets, syncFromGoogleSheets,
  };
})();

window.syncToGoogleSheets = (url) => TW.DB.syncToGoogleSheets(url);
window.syncFromGoogleSheets = (url) => TW.DB.syncFromGoogleSheets(url);
