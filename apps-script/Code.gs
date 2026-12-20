/**
 * TerasWali v2.4 — Layanan Backend Google Apps Script
 *
 * Prosedur Pemasangan / Pembaruan:
 * 1. Buka Google Sheets → Ekstensi → Apps Script → salin seluruh kode ini.
 * 2. (Opsional) Isi SECRET_TOKEN apabila memerlukan kunci tambahan selain sesi login server.
 * 3. Deploy:
 *    - Pemasangan baru: Deploy → New deployment → Web app
 *    - Pembaruan versi: Deploy → Manage deployments → Edit → Version: New version → Deploy
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Salin URL "/exec" ke menu Pengaturan → Akun & Koneksi atau js/config.js.
 *
 * Fitur Keamanan & Sinkronisasi v2.4:
 * - Autentikasi multi-peran di server: Wali Kelas (`admin`) dan Bendahara Kelas (`bendahara`)
 *   menggunakan PropertiesService + SHA-256 + Lockout terpisah.
 * - Token sesi berbatas waktu (CacheService, 6 jam) melindungi akses baca/tulis spreadsheet.
 * - `publicMeta`: hanya mengirimkan identitas publik satuan pendidikan untuk halaman login.
 * - `studentAuth` & `studentRefresh`: verifikasi peserta didik di server, isolasi data pribadi,
 *   serta ringkasan transparansi & iuran kas pribadi siswa.
 * - `submitCurhat`: penambahan baris aman tanpa menimpa tabel lain, dilengkapi LockService.
 * - `syncUp`: penggabungan pesan konseling masuk serta penghapusan selektif berbasis `deletedIds`.
 * - Isolasi hak akses Bendahara: pada `syncDown`, Bendahara hanya menerima daftar siswa ringkas
 *   (tanpa kodeAkses, portalUser, waOrtu, catatanKhusus) serta tabel kas; pada `syncUp`, Bendahara
 *   hanya dapat menulis tabel kas (`kasDues`, `kasLedger`, `kasClosings`) dengan penggabungan per ID
 *   dan perlindungan bulan berstatus `Terkunci`.
 */

var SECRET_TOKEN = '';
var INITIAL_ADMIN_USER = 'walikelas';
var INITIAL_ADMIN_PASS = '1234';
var INITIAL_BEN_USER = 'bendahara';
var INITIAL_BEN_PASS = '1234';

var META_SHEET = '_meta';
var TEXT_COLUMNS = [
  'nisn', 'waOrtu', 'tanggal', 'tanggalLahir', 'kodeAkses', 'portalUser',
  'periodeMulai', 'periodeKey', 'tanggalSah', 'updatedAt', 'bulan'
];
var SESSION_TTL_SEC = 21600; // 6 jam

var PUBLIC_META_KEYS = [
  'instansi', 'sekolah', 'npsn', 'alamatSekolah', 'kelas', 'tahunAjaran',
  'tahunPelajaran', 'semester',
  'namaWali', 'nipWali', 'mapelWali', 'fotoWali', 'namaKepsek', 'nipKepsek',
  'logoInstansi', 'logoSekolah', 'theme', 'sidebarMode',
  'nomorSkGuruWali', 'tanggalSkGuruWali',
  'namaBendahara', 'bendaharaEnabled'
];

var BENDAHARA_WRITABLE_SHEETS = ['kasDues', 'kasLedger', 'kasClosings'];
var BENDAHARA_READ_SHEETS = ['kasPrograms', 'kasDues', 'kasLedger', 'kasClosings'];
var KAS_MERGE_SHEETS = ['kasDues', 'kasLedger', 'kasClosings'];

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = params.action || 'syncDown';
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      return json({
        ok: true,
        app: 'TerasWali',
        version: '2.5.0',
        method: 'GET',
        hasToken: !!SECRET_TOKEN,
        serverAuth: true,
        supportsPortalUser: true,
        supportsBendahara: true,
        supportsSemesters: true
      });
    }

    if (action === 'publicMeta') {
      return json({ ok: true, app: 'TerasWali', meta: readPublicMeta_(ss) });
    }

    var staff = resolveStaffSession_(params.sessionToken, params.token);
    var out = staff.role === 'bendahara' ? readBendaharaSheets_(ss) : readAllSheets_(ss);
    return json({ ok: true, app: 'TerasWali', role: staff.role, sheets: out.sheets, meta: out.meta });
  } catch (err) {
    return json({ ok: false, error: cleanErr_(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    if (!e || !e.postData || !e.postData.contents) throw new Error('Muatan permintaan kosong.');
    var payload = JSON.parse(e.postData.contents);
    if (payload.app !== 'TerasWali') throw new Error('Identitas aplikasi tidak sesuai.');

    var action = payload.action || 'syncUp';
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      return json({
        ok: true,
        app: 'TerasWali',
        version: '2.5.0',
        method: 'POST',
        hasToken: !!SECRET_TOKEN,
        serverAuth: true,
        supportsPortalUser: true,
        supportsBendahara: true,
        supportsSemesters: true
      });
    }

    if (action === 'publicMeta') {
      return json({ ok: true, app: 'TerasWali', meta: readPublicMeta_(ss) });
    }

    if (action === 'adminAuth') {
      return json(handleAdminAuth_(payload));
    }

    if (action === 'bendaharaAuth') {
      return json(handleBendaharaAuth_(ss, payload));
    }

    if (action === 'adminLogout' || action === 'staffLogout') {
      invalidateStaffSession_(payload.sessionToken);
      return json({ ok: true });
    }

    if (action === 'adminUpdateAuth') {
      assertAdminOnly_(payload.sessionToken, payload.token);
      return json(handleAdminUpdateAuth_(payload));
    }

    if (action === 'bendaharaUpdateAuth') {
      assertAdminOnly_(payload.sessionToken, payload.token);
      return json(handleBendaharaUpdateAuth_(ss, payload));
    }

    if (action === 'studentAuth') {
      return json(handleStudentAuth_(ss, payload));
    }

    if (action === 'studentRefresh') {
      return json(handleStudentRefresh_(ss, payload));
    }

    lock.waitLock(15000);

    if (action === 'submitCurhat') {
      return json(handleSubmitCurhat_(ss, payload));
    }

    if (action === 'syncUp') {
      var staff = resolveStaffSession_(payload.sessionToken, payload.token);
      return json(handleSyncUp_(ss, payload, staff));
    }

    throw new Error('Permintaan tidak dikenali: ' + action);
  } catch (err) {
    return json({ ok: false, error: cleanErr_(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

/* ======================== AUTENTIKASI SERVER ======================== */

function ensureAdminCreds_() {
  var props = PropertiesService.getScriptProperties();
  var user = props.getProperty('TW_ADMIN_USER');
  var salt = props.getProperty('TW_ADMIN_SALT');
  var hash = props.getProperty('TW_ADMIN_HASH');
  if (!user || !salt || !hash) {
    user = INITIAL_ADMIN_USER;
    salt = Utilities.getUuid().replace(/-/g, '');
    hash = sha256Hex_(salt + ':' + INITIAL_ADMIN_PASS);
    props.setProperties({
      TW_ADMIN_USER: user,
      TW_ADMIN_SALT: salt,
      TW_ADMIN_HASH: hash
    });
  }
  return { user: user, salt: salt, hash: hash };
}

function ensureBendaharaCreds_() {
  var props = PropertiesService.getScriptProperties();
  var user = props.getProperty('TW_BEN_USER');
  var salt = props.getProperty('TW_BEN_SALT');
  var hash = props.getProperty('TW_BEN_HASH');
  var enabled = props.getProperty('TW_BEN_ENABLED');
  if (!user || !salt || !hash) {
    user = INITIAL_BEN_USER;
    salt = Utilities.getUuid().replace(/-/g, '');
    hash = sha256Hex_(salt + ':' + INITIAL_BEN_PASS);
    enabled = enabled === null ? 'true' : enabled;
    props.setProperties({
      TW_BEN_USER: user,
      TW_BEN_SALT: salt,
      TW_BEN_HASH: hash,
      TW_BEN_ENABLED: enabled
    });
  }
  return {
    user: user,
    salt: salt,
    hash: hash,
    enabled: enabled !== 'false'
  };
}

function handleAdminAuth_(payload) {
  checkRateLimit_('admin');
  var u = String(payload.username || '').trim().toLowerCase();
  var p = String(payload.password || '');
  if (!u || !p) throw new Error('Nama pengguna dan kata sandi wajib diisi.');

  var creds = ensureAdminCreds_();
  var candidateHash = sha256Hex_(creds.salt + ':' + p);
  if (u !== creds.user.toLowerCase() || candidateHash !== creds.hash) {
    recordRateFail_('admin');
    throw new Error('Nama pengguna atau kata sandi tidak sesuai.');
  }

  resetRateLimit_('admin');
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  CacheService.getScriptCache().put('tw_adm_' + token, creds.user, SESSION_TTL_SEC);

  var isDefaultPass = (p === INITIAL_ADMIN_PASS && creds.user.toLowerCase() === INITIAL_ADMIN_USER.toLowerCase());
  return {
    ok: true,
    role: 'admin',
    sessionToken: token,
    username: creds.user,
    isDefaultPassword: isDefaultPass
  };
}

function handleBendaharaAuth_(ss, payload) {
  checkRateLimit_('bendahara');
  var creds = ensureBendaharaCreds_();
  if (!creds.enabled) {
    throw new Error('Akses Bendahara Kelas sedang dinonaktifkan oleh Wali Kelas.');
  }

  var u = String(payload.username || '').trim().toLowerCase();
  var p = String(payload.password || '');
  if (!u || !p) throw new Error('Nama pengguna dan kata sandi Bendahara wajib diisi.');

  var candidateHash = sha256Hex_(creds.salt + ':' + p);
  if (u !== creds.user.toLowerCase() || candidateHash !== creds.hash) {
    recordRateFail_('bendahara');
    throw new Error('Nama pengguna atau kata sandi Bendahara tidak sesuai.');
  }

  resetRateLimit_('bendahara');
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  CacheService.getScriptCache().put('tw_ben_' + token, JSON.stringify({ role: 'bendahara', user: creds.user }), SESSION_TTL_SEC);

  var meta = readPublicMeta_(ss);
  var isDefaultPass = (p === INITIAL_BEN_PASS && creds.user.toLowerCase() === INITIAL_BEN_USER.toLowerCase());
  return {
    ok: true,
    role: 'bendahara',
    sessionToken: token,
    username: creds.user,
    namaBendahara: meta.namaBendahara || 'Bendahara Kelas',
    isDefaultPassword: isDefaultPass
  };
}

function handleAdminUpdateAuth_(payload) {
  var creds = ensureAdminCreds_();
  var curPass = String(payload.currentPassword || '');
  if (!curPass || sha256Hex_(creds.salt + ':' + curPass) !== creds.hash) {
    throw new Error('Kata sandi saat ini tidak sesuai.');
  }

  var nextUser = String(payload.newUsername || creds.user).trim();
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(nextUser)) {
    throw new Error('Nama pengguna harus terdiri atas 3–32 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).');
  }

  var props = PropertiesService.getScriptProperties();
  var updates = { TW_ADMIN_USER: nextUser };

  if (payload.newPassword !== undefined && payload.newPassword !== '') {
    var nextPass = String(payload.newPassword);
    if (nextPass.length < 4 || nextPass.length > 32) {
      throw new Error('Kata sandi baru harus terdiri atas 4–32 karakter.');
    }
    var newSalt = Utilities.getUuid().replace(/-/g, '');
    updates.TW_ADMIN_SALT = newSalt;
    updates.TW_ADMIN_HASH = sha256Hex_(newSalt + ':' + nextPass);
  }

  props.setProperties(updates);
  return { ok: true, username: nextUser };
}

function handleBendaharaUpdateAuth_(ss, payload) {
  var adminCreds = ensureAdminCreds_();
  var curAdminPass = String(payload.currentPassword || '');
  if (!curAdminPass || sha256Hex_(adminCreds.salt + ':' + curAdminPass) !== adminCreds.hash) {
    throw new Error('Kata sandi Wali Kelas tidak sesuai.');
  }

  var benCreds = ensureBendaharaCreds_();
  var nextUser = String(payload.newUsername || benCreds.user).trim();
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(nextUser)) {
    throw new Error('Nama pengguna Bendahara harus terdiri atas 3–32 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).');
  }

  var nextEnabled = payload.enabled !== false && String(payload.enabled).toLowerCase() !== 'false';
  var props = PropertiesService.getScriptProperties();
  var updates = {
    TW_BEN_USER: nextUser,
    TW_BEN_ENABLED: nextEnabled ? 'true' : 'false'
  };

  if (payload.newPassword !== undefined && payload.newPassword !== '') {
    var nextPass = String(payload.newPassword);
    if (nextPass.length < 4 || nextPass.length > 32) {
      throw new Error('Kata sandi baru Bendahara harus terdiri atas 4–32 karakter.');
    }
    var newSalt = Utilities.getUuid().replace(/-/g, '');
    updates.TW_BEN_SALT = newSalt;
    updates.TW_BEN_HASH = sha256Hex_(newSalt + ':' + nextPass);
  }

  props.setProperties(updates);

  var meta = readPublicMeta_(ss);
  if (payload.namaBendahara !== undefined) {
    meta.namaBendahara = String(payload.namaBendahara || 'Bendahara Kelas').trim();
  }
  meta.bendaharaEnabled = nextEnabled ? 'true' : 'false';
  writePublicMeta_(ss, meta);

  return {
    ok: true,
    username: nextUser,
    namaBendahara: meta.namaBendahara || 'Bendahara Kelas',
    enabled: nextEnabled
  };
}

function resolveStaffSession_(sessionToken, legacyToken) {
  var st = String(sessionToken || '').trim();
  if (st) {
    var cache = CacheService.getScriptCache();
    var activeAdmin = cache.get('tw_adm_' + st);
    if (activeAdmin) {
      cache.put('tw_adm_' + st, activeAdmin, SESSION_TTL_SEC);
      return { role: 'admin', user: activeAdmin };
    }
    var activeBen = cache.get('tw_ben_' + st);
    if (activeBen) {
      var benCreds = ensureBendaharaCreds_();
      if (!benCreds.enabled) {
        cache.remove('tw_ben_' + st);
        throw new Error('AUTH_REQUIRED: Akses Bendahara Kelas telah dinonaktifkan oleh Wali Kelas.');
      }
      cache.put('tw_ben_' + st, activeBen, SESSION_TTL_SEC);
      var parsed = {};
      try { parsed = JSON.parse(activeBen); } catch (_) {}
      return { role: 'bendahara', user: parsed.user || benCreds.user };
    }
  }
  if (SECRET_TOKEN && String(legacyToken || '').trim() === String(SECRET_TOKEN)) {
    return { role: 'admin', user: 'token' };
  }
  throw new Error('AUTH_REQUIRED: Sesi pengguna tidak valid atau telah berakhir. Silakan masuk kembali.');
}

function assertAdminOnly_(sessionToken, legacyToken) {
  var staff = resolveStaffSession_(sessionToken, legacyToken);
  if (staff.role !== 'admin') {
    throw new Error('Hak akses ditolak: pengaturan ini khusus untuk Wali Kelas.');
  }
  return staff;
}

function invalidateStaffSession_(sessionToken) {
  var st = String(sessionToken || '').trim();
  if (!st) return;
  var cache = CacheService.getScriptCache();
  cache.remove('tw_adm_' + st);
  cache.remove('tw_ben_' + st);
}

/* ======================== LAYANAN PESERTA DIDIK ======================== */

function handleStudentAuth_(ss, payload) {
  var ident = String(payload.identifier || '').trim();
  var secret = String(payload.secret || '').trim();
  if (!ident || !secret) throw new Error('Identitas dan kode akses wajib diisi.');

  var students = readTableObjects_(ss, 'students');
  if (!students.length) {
    throw new Error('Data peserta didik belum tersedia pada server. Wali Kelas perlu masuk terlebih dahulu lalu menekan "Simpan Data ke Server" di menu Pengaturan → Akun & Koneksi Server.');
  }

  var identDigits = ident.replace(/\D/g, '');
  var identLower = ident.toLowerCase().replace(/\s+/g, ' ');
  var hasLetters = /[a-zA-Z]/.test(ident);
  var identNisn = (!hasLetters && identDigits.length >= 7 && identDigits.length <= 10)
    ? normalizeNisn_(identDigits)
    : '';

  var rlKey = 'siswa_' + sha256Hex_(identLower.slice(0, 64) || 'anon').slice(0, 16);
  checkRateLimit_(rlKey);

  var matched = null;
  for (var i = 0; i < students.length; i++) {
    var s = students[i];
    if (String(s.status || '').trim().toLowerCase() !== 'aktif') continue;
    var sUser = String(s.portalUser || '').trim().toLowerCase();
    var sNisn = normalizeNisn_(s.nisn);
    var sNama = String(s.nama || '').trim().toLowerCase().replace(/\s+/g, ' ');
    var byPortalUser = !!sUser && identLower === sUser;
    var byNisn = !!identNisn && sNisn === identNisn;
    var byNama = sNama === identLower;
    if (byPortalUser || byNisn || byNama) {
      var expected = String(s.kodeAkses || '').trim() || (sNisn.length >= 4 ? sNisn.slice(-4) : '');
      if (expected && secret === expected) {
        matched = s;
        matched.nisn = sNisn;
        break;
      }
    }
  }

  if (!matched) {
    recordRateFail_(rlKey);
    throw new Error('Identitas peserta didik atau kode akses tidak sesuai.');
  }

  resetRateLimit_(rlKey);
  var stToken = Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('tw_stu_' + stToken, String(matched.id), SESSION_TTL_SEC);

  var bundle = buildStudentPortalData_(ss, matched);
  bundle.studentToken = stToken;
  return bundle;
}

function handleStudentRefresh_(ss, payload) {
  var stToken = String(payload.studentToken || '').trim();
  if (!stToken) throw new Error('Sesi peserta didik telah berakhir. Silakan masuk kembali.');
  var cache = CacheService.getScriptCache();
  var studentId = cache.get('tw_stu_' + stToken);
  if (!studentId) throw new Error('Sesi peserta didik telah berakhir. Silakan masuk kembali.');
  cache.put('tw_stu_' + stToken, studentId, SESSION_TTL_SEC);

  var students = readTableObjects_(ss, 'students');
  var matched = null;
  for (var i = 0; i < students.length; i++) {
    if (String(students[i].id || '').trim() === String(studentId) && String(students[i].status || '').trim().toLowerCase() === 'aktif') {
      matched = students[i];
      matched.nisn = normalizeNisn_(matched.nisn);
      break;
    }
  }
  if (!matched) throw new Error('Data peserta didik tidak ditemukan atau berstatus nonaktif.');
  return buildStudentPortalData_(ss, matched);
}

function buildStudentPortalData_(ss, matched) {
  var att = readTableObjects_(ss, 'attendance').filter(function (a) {
    return String(a.studentId) === String(matched.id);
  });
  var myCurhat = readTableObjects_(ss, 'curhatInbox').filter(function (c) {
    var anon = c.isAnonim === true || String(c.isAnonim).toLowerCase() === 'true';
    return !anon && String(c.studentId) === String(matched.id);
  });

  var kasPrograms = readTableObjects_(ss, 'kasPrograms').map(function (p) {
    return {
      id: p.id,
      semester: p.semester || '',
      nama: p.nama,
      tipe: p.tipe,
      frekuensi: p.frekuensi,
      nominal: Number(p.nominal) || 0,
      periodeMulai: p.periodeMulai || '',
      bebasIds: p.bebasIds || '',
      status: p.status || 'Aktif'
    };
  });

  var allDues = readTableObjects_(ss, 'kasDues');
  var totalDuesMasuk = 0;
  var myDues = [];
  allDues.forEach(function (d) {
    var nom = Number(d.nominal) || 0;
    totalDuesMasuk += nom;
    if (String(d.studentId) === String(matched.id)) {
      myDues.push({
        id: d.id,
        tanggal: d.tanggal,
        programId: d.programId,
        periodeKey: d.periodeKey,
        labelPeriode: d.labelPeriode,
        nominal: nom,
        status: d.status,
        metode: d.metode
      });
    }
  });

  var approvedLedger = readTableObjects_(ss, 'kasLedger').filter(function (l) {
    return String(l.statusPersetujuan || 'Disetujui') === 'Disetujui';
  });
  var ledgerMasuk = 0;
  var ledgerKeluar = 0;
  var expenses = [];
  approvedLedger.forEach(function (l) {
    var nom = Number(l.nominal) || 0;
    if (l.jenis === 'Masuk') {
      ledgerMasuk += nom;
    } else if (l.jenis === 'Keluar') {
      ledgerKeluar += nom;
      expenses.push({
        id: l.id,
        tanggal: l.tanggal,
        kategori: l.kategori,
        uraian: l.uraian,
        nominal: nom
      });
    }
  });
  expenses.sort(function (a, b) {
    return String(b.tanggal || '').localeCompare(String(a.tanggal || ''));
  });

  return {
    ok: true,
    student: {
      id: matched.id,
      nisn: matched.nisn,
      portalUser: String(matched.portalUser || '').trim(),
      nama: matched.nama,
      gender: matched.gender,
      tempatLahir: matched.tempatLahir || '',
      tanggalLahir: matched.tanggalLahir || '',
      status: matched.status
    },
    attendance: att,
    curhat: myCurhat,
    kas: {
      programs: kasPrograms,
      myDues: myDues,
      summary: {
        totalMasuk: totalDuesMasuk + ledgerMasuk,
        totalKeluar: ledgerKeluar,
        saldo: (totalDuesMasuk + ledgerMasuk) - ledgerKeluar
      },
      recentExpenses: expenses.slice(0, 12)
    },
    meta: readPublicMeta_(ss)
  };
}

function handleSubmitCurhat_(ss, payload) {
  var rec = payload.record;
  if (!rec || !rec.id || !rec.topik || !rec.pesan) throw new Error('Data laporan konseling tidak lengkap.');

  var isAnon = rec.isAnonim === true || String(rec.isAnonim).toLowerCase() === 'true';
  var sid = '';
  if (!isAnon) {
    var stToken = String(payload.studentToken || '').trim();
    var verifiedId = stToken ? CacheService.getScriptCache().get('tw_stu_' + stToken) : null;
    if (!verifiedId || String(verifiedId) !== String(rec.studentId || '')) {
      throw new Error('Sesi peserta didik tidak valid. Silakan masuk kembali sebelum mengirim pesan.');
    }
    sid = String(verifiedId);
  }

  var headers = ['id', 'tanggal', 'studentId', 'isAnonim', 'topik', 'pesan', 'status', 'catatanSolusi'];
  var sh = ss.getSheetByName('curhatInbox');
  if (!sh) {
    sh = ss.insertSheet('curhatInbox');
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
  } else if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
  }

  var nextRow = sh.getLastRow() + 1;
  sh.getRange(nextRow, 2, 1, 1).setNumberFormat('@');

  var rowValues = [
    String(rec.id),
    String(rec.tanggal || new Date().toISOString().slice(0, 10)),
    sid,
    isAnon ? 'true' : 'false',
    String(rec.topik).slice(0, 100),
    String(rec.pesan).slice(0, 2000),
    'Baru',
    ''
  ];
  sh.getRange(nextRow, 1, 1, headers.length).setValues([rowValues]);

  return { ok: true, id: rec.id, savedAt: new Date().toISOString() };
}

/* ======================== SINKRONISASI MULTI-PERAN ======================== */

function getLockedMonthsMap_(ss) {
  var closings = readTableObjects_(ss, 'kasClosings');
  var locked = {};
  closings.forEach(function (c) {
    if (c.bulan && String(c.status) === 'Terkunci') {
      locked[String(c.bulan)] = true;
    }
  });
  return locked;
}

function getRecordMonth_(table, obj) {
  if (!obj) return '';
  if (table === 'kasClosings') return String(obj.bulan || '').slice(0, 7);
  if (table === 'kasDues') {
    var pk = String(obj.periodeKey || '');
    if (/^\d{4}-\d{2}/.test(pk)) return pk.slice(0, 7);
  }
  return String(obj.tanggal || '').slice(0, 7);
}

function isProtectedFromBendahara_(table, obj, lockedMonths) {
  if (!obj) return false;
  var ym = getRecordMonth_(table, obj);
  if (ym && lockedMonths[ym]) return true;
  if (table === 'kasClosings' && String(obj.status) === 'Terkunci') return true;
  if (table === 'kasLedger' && String(obj.statusPersetujuan) === 'Disetujui') {
    var appBy = String(obj.disetujuiOleh || '');
    if (appBy && appBy.indexOf('Otomatis') !== 0) return true;
  }
  return false;
}

function mergeTableRowsById_(ss, name, incomingHeaders, incomingRows, deletedSet, staffRole, lockedMonths) {
  var existingObjs = readTableObjects_(ss, name);
  var existingMap = {};
  existingObjs.forEach(function (ex) {
    if (ex.id) existingMap[String(ex.id)] = ex;
  });

  var incomingMap = {};
  (incomingRows || []).forEach(function (r) {
    var obj = rowToObj_(incomingHeaders, r);
    if (!obj.id) return;
    incomingMap[String(obj.id)] = obj;
  });

  var resultMap = {};
  Object.keys(existingMap).forEach(function (id) {
    var ex = existingMap[id];
    if (deletedSet[id]) {
      if (staffRole === 'bendahara' && isProtectedFromBendahara_(name, ex, lockedMonths)) {
        resultMap[id] = ex;
      }
      return;
    }
    var inc = incomingMap[id];
    if (!inc) {
      resultMap[id] = ex;
      return;
    }
    if (staffRole === 'bendahara') {
      if (isProtectedFromBendahara_(name, ex, lockedMonths) || isProtectedFromBendahara_(name, inc, lockedMonths)) {
        resultMap[id] = ex;
        return;
      }
    }
    var exTs = String(ex.updatedAt || '');
    var incTs = String(inc.updatedAt || '');
    if (!exTs || !incTs || incTs >= exTs) {
      resultMap[id] = inc;
    } else {
      resultMap[id] = ex;
    }
  });

  Object.keys(incomingMap).forEach(function (id) {
    if (deletedSet[id] || resultMap[id]) return;
    var inc = incomingMap[id];
    if (staffRole === 'bendahara' && isProtectedFromBendahara_(name, inc, lockedMonths)) {
      return;
    }
    resultMap[id] = inc;
  });

  var mergedObjs = Object.keys(resultMap).map(function (k) { return resultMap[k]; });
  var rows = mergedObjs.map(function (obj) {
    return incomingHeaders.map(function (h) {
      return obj[h] === undefined || obj[h] === null ? '' : obj[h];
    });
  });

  return { headers: incomingHeaders, rows: rows };
}

function handleSyncUp_(ss, payload, staff) {
  if (!payload.sheets) throw new Error('Data tabel tidak ditemukan pada muatan permintaan.');
  var staffRole = (staff && staff.role) ? staff.role : 'admin';
  var deletedSet = {};
  if (Array.isArray(payload.deletedIds)) {
    payload.deletedIds.forEach(function (id) { if (id) deletedSet[String(id)] = true; });
  }

  var lockedMonths = getLockedMonthsMap_(ss);
  var mergedCurhat = null;
  var mergedKas = {};

  Object.keys(payload.sheets).forEach(function (name) {
    if (name === META_SHEET) return;
    if (staffRole === 'bendahara' && BENDAHARA_WRITABLE_SHEETS.indexOf(name) === -1) {
      return;
    }
    var incoming = payload.sheets[name];
    if (!incoming || !Array.isArray(incoming.headers)) return;

    var rowsToWrite = incoming.rows || [];

    if (name === 'curhatInbox') {
      var existingObjs = readTableObjects_(ss, 'curhatInbox');
      var incomingMap = {};
      rowsToWrite.forEach(function (r) {
        var obj = rowToObj_(incoming.headers, r);
        if (obj.id && !deletedSet[obj.id]) incomingMap[obj.id] = obj;
      });
      existingObjs.forEach(function (ex) {
        if (!ex.id || deletedSet[ex.id]) return;
        if (!incomingMap[ex.id]) {
          incomingMap[ex.id] = ex;
        }
      });
      var mergedObjs = Object.keys(incomingMap).map(function (k) { return incomingMap[k]; });
      rowsToWrite = mergedObjs.map(function (obj) {
        return incoming.headers.map(function (h) { return obj[h] === undefined || obj[h] === null ? '' : obj[h]; });
      });
      mergedCurhat = { headers: incoming.headers, rows: rowsToWrite };
    } else if (KAS_MERGE_SHEETS.indexOf(name) !== -1) {
      var mergedTable = mergeTableRowsById_(ss, name, incoming.headers, rowsToWrite, deletedSet, staffRole, lockedMonths);
      rowsToWrite = mergedTable.rows;
      mergedKas[name] = mergedTable;
    } else if (Object.keys(deletedSet).length) {
      var idIdx = incoming.headers.indexOf('id');
      if (idIdx !== -1) {
        rowsToWrite = rowsToWrite.filter(function (r) { return !deletedSet[String(r[idIdx])]; });
      }
    }

    writeSheetSnapshot_(ss, name, incoming.headers, rowsToWrite);
  });

  if (staffRole === 'admin' && payload.meta && typeof payload.meta === 'object') {
    writePublicMeta_(ss, payload.meta);
  }

  return {
    ok: true,
    syncedAt: new Date().toISOString(),
    mergedCurhat: mergedCurhat,
    mergedKas: mergedKas
  };
}

/* ======================== FUNGSI BANTU ======================== */

function checkRateLimit_(kind) {
  var raw = CacheService.getScriptCache().get('tw_rl_' + kind);
  if (!raw) return;
  try {
    var st = JSON.parse(raw);
    if (st.until && Date.now() < st.until) {
      var sec = Math.ceil((st.until - Date.now()) / 1000);
      throw new Error('Terlalu banyak percobaan masuk yang gagal. Silakan coba kembali dalam ' + sec + ' detik.');
    }
  } catch (e) {
    if (String(e.message || e).indexOf('Terlalu banyak') !== -1) throw e;
  }
}

function recordRateFail_(kind) {
  var cache = CacheService.getScriptCache();
  var key = 'tw_rl_' + kind;
  var st = { n: 0, until: 0 };
  try {
    var raw = cache.get(key);
    if (raw) st = JSON.parse(raw);
  } catch (_) {}
  st.n = (st.n || 0) + 1;
  if (st.n >= 5) {
    st.until = Date.now() + 30000;
    st.n = 0;
  }
  cache.put(key, JSON.stringify(st), 120);
}

function resetRateLimit_(kind) {
  CacheService.getScriptCache().remove('tw_rl_' + kind);
}

function sha256Hex_(input) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input), Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  return hex;
}

function normalizeNisn_(val) {
  var d = String(val || '').replace(/\D/g, '');
  if (d && d.length < 10) d = ('0000000000' + d).slice(-10);
  return d;
}

function writeSheetSnapshot_(ss, name, headers, rows) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clearContents();
  var values = [headers].concat(rows || []);
  var range = sh.getRange(1, 1, values.length, headers.length);
  TEXT_COLUMNS.forEach(function (colName) {
    var colIdx = headers.indexOf(colName);
    if (colIdx !== -1 && values.length > 1) {
      sh.getRange(2, colIdx + 1, values.length - 1, 1).setNumberFormat('@');
    }
  });
  range.setValues(values);
  sh.setFrozenRows(1);
}

function readAllSheets_(ss) {
  var out = {};
  ss.getSheets().forEach(function (sh) {
    var name = sh.getName();
    if (name === META_SHEET) return;
    var v = sh.getDataRange().getDisplayValues();
    if (v.length && v[0].some(Boolean)) {
      out[name] = { headers: v[0] || [], rows: v.slice(1) };
    }
  });
  return { sheets: out, meta: readPublicMeta_(ss) };
}

function readBendaharaSheets_(ss) {
  var out = {};
  var stuCols = ['id', 'nisn', 'nama', 'gender', 'status'];
  var stuObjs = readTableObjects_(ss, 'students');
  out.students = {
    headers: stuCols,
    rows: stuObjs.map(function (s) {
      return [s.id || '', s.nisn || '', s.nama || '', s.gender || 'L', s.status || 'Aktif'];
    })
  };
  BENDAHARA_READ_SHEETS.forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() === 0) return;
    var v = sh.getDataRange().getDisplayValues();
    if (v.length && v[0].some(Boolean)) {
      out[name] = { headers: v[0] || [], rows: v.slice(1) };
    }
  });
  return { sheets: out, meta: readPublicMeta_(ss) };
}

function readTableObjects_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getDisplayValues();
  var headers = v[0] || [];
  var list = [];
  for (var i = 1; i < v.length; i++) {
    var obj = rowToObj_(headers, v[i]);
    if (String(obj.id || '').trim()) list.push(obj);
  }
  return list;
}

function rowToObj_(headers, row) {
  var obj = {};
  for (var j = 0; j < headers.length; j++) {
    var key = String(headers[j] || '').trim();
    if (key) obj[key] = row[j] !== undefined ? row[j] : '';
  }
  return obj;
}

function writePublicMeta_(ss, meta) {
  var rows = [];
  var CHUNK = 45000;
  PUBLIC_META_KEYS.forEach(function (k) {
    if (meta[k] === undefined) return;
    var val = String(meta[k] || '');
    if (val.length <= CHUNK) {
      rows.push([k, val]);
    } else {
      var parts = Math.ceil(val.length / CHUNK);
      for (var i = 0; i < parts; i++) {
        rows.push([k + '__' + i, val.slice(i * CHUNK, (i + 1) * CHUNK)]);
      }
    }
  });
  writeSheetSnapshot_(ss, META_SHEET, ['key', 'value'], rows);
}

function readPublicMeta_(ss) {
  var sh = ss.getSheetByName(META_SHEET);
  if (!sh || sh.getLastRow() < 2) return {};
  var v = sh.getDataRange().getDisplayValues();
  var raw = {};
  var chunked = {};
  for (var i = 1; i < v.length; i++) {
    var k = String(v[i][0] || '');
    var val = String(v[i][1] || '');
    if (!k) continue;
    var m = k.match(/^(.+)__(\d+)$/);
    if (m) {
      var base = m[1];
      var idx = Number(m[2]);
      if (!chunked[base]) chunked[base] = [];
      chunked[base][idx] = val;
    } else {
      raw[k] = val;
    }
  }
  Object.keys(chunked).forEach(function (base) {
    raw[base] = chunked[base].join('');
  });
  var meta = {};
  PUBLIC_META_KEYS.forEach(function (pk) {
    if (raw[pk] !== undefined) meta[pk] = raw[pk];
  });
  return meta;
}

function cleanErr_(err) {
  return String(err && err.message ? err.message : err);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
