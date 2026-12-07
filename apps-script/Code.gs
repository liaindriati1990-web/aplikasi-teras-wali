/**
 * TerasWali v2.2 — Backend Google Apps Script (Action-Based & Merge-Safe Web App)
 *
 * Cara pakai:
 * 1. Buka Google Sheets baru → Extensions → Apps Script → tempel seluruh kode ini.
 * 2. (Opsional) Isi SECRET_TOKEN di bawah dan samakan nilainya di menu Pengaturan → Akun & Koneksi.
 * 3. Deploy → New deployment → Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Salin URL "/exec" ke menu Pengaturan → Akun & Koneksi (atau GAS_WEB_APP_URL di js/config.js).
 *
 * Keunggulan Arsitektur v2.2:
 * - Dilengkapi LockService untuk mencegah bentrok tulis (race condition) antara Guru & Siswa.
 * - `publicMeta`: hanya mengirim identitas publik sekolah/tema ke layar login (tanpa data siswa/PIN).
 * - `studentAuth`: verifikasi login siswa di server & hanya mengembalikan data milik siswa tersebut.
 * - `submitCurhat`: menambah 1 baris ke tab `curhatInbox` tanpa menimpa data lain.
 * - `syncUp`: menggabungkan (merge) `curhatInbox` dari siswa & menghormati `deletedIds`, serta menyimpan identitas sekolah di tab `_meta`.
 */

var SECRET_TOKEN = '';
var META_SHEET = '_meta';
var TEXT_COLUMNS = ['nisn', 'waOrtu', 'tanggal', 'tanggalLahir', 'kodeAkses'];

var PUBLIC_META_KEYS = [
  'instansi', 'sekolah', 'npsn', 'alamatSekolah', 'kelas', 'tahunAjaran',
  'namaWali', 'nipWali', 'mapelWali', 'fotoWali', 'namaKepsek', 'nipKepsek',
  'logoInstansi', 'logoSekolah', 'theme', 'sidebarMode',
  'nomorSkGuruWali', 'tanggalSkGuruWali'
];

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = params.action || 'syncDown';
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      return json({ ok: true, app: 'TerasWali', version: '2.2', method: 'GET', hasToken: !!SECRET_TOKEN });
    }

    if (action === 'publicMeta') {
      return json({ ok: true, app: 'TerasWali', meta: readPublicMeta_(ss) });
    }

    assertToken_(params.token);
    var out = readAllSheets_(ss);
    return json({ ok: true, app: 'TerasWali', sheets: out.sheets, meta: out.meta });
  } catch (err) {
    return json({ ok: false, error: cleanErr_(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    if (!e || !e.postData || !e.postData.contents) throw new Error('Payload kosong.');
    var payload = JSON.parse(e.postData.contents);
    if (payload.app !== 'TerasWali') throw new Error('Aplikasi tidak dikenali.');

    var action = payload.action || 'syncUp';
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      return json({ ok: true, app: 'TerasWali', version: '2.2', method: 'POST', hasToken: !!SECRET_TOKEN });
    }

    if (action === 'publicMeta') {
      return json({ ok: true, app: 'TerasWali', meta: readPublicMeta_(ss) });
    }

    if (action === 'studentAuth') {
      return json(handleStudentAuth_(ss, payload));
    }

    lock.waitLock(15000);

    if (action === 'submitCurhat') {
      return json(handleSubmitCurhat_(ss, payload));
    }

    if (action === 'syncUp') {
      assertToken_(payload.token);
      return json(handleSyncUp_(ss, payload));
    }

    throw new Error('Aksi tidak dikenali: ' + action);
  } catch (err) {
    return json({ ok: false, error: cleanErr_(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

/* ======================== HANDLERS ======================== */

function handleStudentAuth_(ss, payload) {
  var ident = String(payload.identifier || '').trim();
  var secret = String(payload.secret || '').trim();
  if (!ident || !secret) throw new Error('Username dan kode akses wajib diisi.');

  var students = readTableObjects_(ss, 'students');
  if (!students.length) throw new Error('Data kelas belum tersedia di server.');

  var identDigits = ident.replace(/\D/g, '');
  var identLower = ident.toLowerCase().replace(/\s+/g, ' ');

  var matched = null;
  for (var i = 0; i < students.length; i++) {
    var s = students[i];
    if (s.status !== 'Aktif') continue;
    var sNisn = String(s.nisn || '').replace(/\D/g, '');
    if (sNisn && sNisn.length < 10) sNisn = ('0000000000' + sNisn).slice(-10);
    var sNama = String(s.nama || '').trim().toLowerCase().replace(/\s+/g, ' ');
    var byNisn = identDigits.length === 10 && sNisn === identDigits;
    var byNama = sNama === identLower;
    if (byNisn || byNama) {
      var expected = String(s.kodeAkses || '').trim() || sNisn.slice(-4);
      if (expected && secret === expected) {
        matched = s;
        matched.nisn = sNisn;
        break;
      }
    }
  }

  if (!matched) throw new Error('Username siswa atau kode akses tidak sesuai.');

  var att = readTableObjects_(ss, 'attendance').filter(function (a) {
    return String(a.studentId) === String(matched.id);
  });

  var myCurhat = readTableObjects_(ss, 'curhatInbox').filter(function (c) {
    var anon = c.isAnonim === true || String(c.isAnonim).toLowerCase() === 'true';
    return !anon && String(c.studentId) === String(matched.id);
  });

  return {
    ok: true,
    student: {
      id: matched.id,
      nisn: matched.nisn,
      nama: matched.nama,
      gender: matched.gender,
      tempatLahir: matched.tempatLahir || '',
      tanggalLahir: matched.tanggalLahir || '',
      status: matched.status
    },
    attendance: att,
    curhat: myCurhat,
    meta: readPublicMeta_(ss)
  };
}

function handleSubmitCurhat_(ss, payload) {
  var rec = payload.record;
  if (!rec || !rec.id || !rec.topik || !rec.pesan) throw new Error('Data pesan curhat tidak lengkap.');

  var isAnon = rec.isAnonim === true || String(rec.isAnonim).toLowerCase() === 'true';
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
  var tanggalCell = sh.getRange(nextRow, 2, 1, 1);
  tanggalCell.setNumberFormat('@');

  var rowValues = [
    String(rec.id),
    String(rec.tanggal || new Date().toISOString().slice(0, 10)),
    isAnon ? '' : String(rec.studentId || ''),
    isAnon ? 'true' : 'false',
    String(rec.topik).slice(0, 100),
    String(rec.pesan).slice(0, 2000),
    'Baru',
    ''
  ];
  sh.getRange(nextRow, 1, 1, headers.length).setValues([rowValues]);

  return { ok: true, id: rec.id, savedAt: new Date().toISOString() };
}

function handleSyncUp_(ss, payload) {
  if (!payload.sheets) throw new Error('Data tabel tidak ditemukan pada payload.');
  var deletedSet = {};
  if (Array.isArray(payload.deletedIds)) {
    payload.deletedIds.forEach(function (id) { if (id) deletedSet[String(id)] = true; });
  }

  var mergedCurhat = null;

  Object.keys(payload.sheets).forEach(function (name) {
    if (name === META_SHEET) return;
    var incoming = payload.sheets[name];
    if (!incoming || !Array.isArray(incoming.headers)) return;

    var rowsToWrite = incoming.rows || [];

    // Merge cerdas curhatInbox agar kiriman curhat siswa dari perangkat lain tidak tertimpa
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
    } else if (Object.keys(deletedSet).length) {
      var idIdx = incoming.headers.indexOf('id');
      if (idIdx !== -1) {
        rowsToWrite = rowsToWrite.filter(function (r) { return !deletedSet[String(r[idIdx])]; });
      }
    }

    writeSheetSnapshot_(ss, name, incoming.headers, rowsToWrite);
  });

  if (payload.meta && typeof payload.meta === 'object') {
    writePublicMeta_(ss, payload.meta);
  }

  return {
    ok: true,
    syncedAt: new Date().toISOString(),
    mergedCurhat: mergedCurhat
  };
}

/* ======================== HELPERS ======================== */

function assertToken_(clientToken) {
  if (SECRET_TOKEN && String(clientToken || '') !== String(SECRET_TOKEN)) {
    throw new Error('Token sinkronisasi tidak valid. Periksa Pengaturan → Akun & Koneksi.');
  }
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

function readTableObjects_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getDisplayValues();
  var headers = v[0] || [];
  var list = [];
  for (var i = 1; i < v.length; i++) {
    var obj = rowToObj_(headers, v[i]);
    if (obj.id) list.push(obj);
  }
  return list;
}

function rowToObj_(headers, row) {
  var obj = {};
  for (var j = 0; j < headers.length; j++) {
    obj[headers[j]] = row[j] !== undefined ? row[j] : '';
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
