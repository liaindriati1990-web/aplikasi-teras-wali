/* TerasWali — Utils: fungsi bantu murni (tanggal, teks, parser CSV/TSV, kompresi gambar) */
window.TW = window.TW || {};

TW.Utils = (() => {
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => toISO(new Date());
  const parseISO = (s) => {
    const [y, m, d] = String(s).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  };
  const thisMonth = () => today().slice(0, 7);

  const fmtDate = (s, withDay = false) => {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return '-';
    return parseISO(s).toLocaleDateString('id-ID', {
      weekday: withDay ? 'long' : undefined,
      day: 'numeric',
      month: withDay ? 'long' : 'short',
      year: 'numeric',
    });
  };

  const fmtLongDate = (s) => {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
    return parseISO(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const fmtTTL = (tempat, tgl) => {
    const tp = String(tempat || '').trim();
    const dt = fmtLongDate(tgl);
    if (tp && dt) return `${tp}, ${dt}`;
    return tp || dt || '-';
  };

  const calcAge = (tgl) => {
    if (!tgl || !/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return null;
    const b = parseISO(tgl);
    const now = new Date();
    let age = now.getFullYear() - b.getFullYear();
    const m = now.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
    return age >= 0 && age < 100 ? age : null;
  };

  /** Normalisasi format tanggal dari CSV/Excel (YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY) menjadi YYYY-MM-DD. */
  const normalizeDateStr = (raw) => {
    const s = String(raw ?? '').trim();
    if (!s) return '';
    let y, m, d;
    let match = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (match) {
      [, y, m, d] = match;
    } else {
      match = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
      if (match) [, d, m, y] = match;
    }
    if (!y) return null;
    const yn = Number(y), mn = Number(m), dn = Number(d);
    if (mn < 1 || mn > 12 || dn < 1 || dn > 31 || yn < 1980 || yn > 2100) return null;
    const check = new Date(yn, mn - 1, dn);
    if (check.getFullYear() !== yn || check.getMonth() !== mn - 1 || check.getDate() !== dn) return null;
    return `${yn}-${pad(mn)}-${pad(dn)}`;
  };

  const fmtMonth = (ym) =>
    parseISO(ym + '-01').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

  /** Mengurai Tahun Pelajaran "2026/2027" menjadi [2026, 2027]. */
  function parseTahunPelajaran(raw) {
    const m = String(raw || '').match(/(\d{4})\s*\/\s*(\d{4})/);
    if (m) {
      const y1 = Number(m[1]);
      const y2 = Number(m[2]);
      if (y1 >= 2000 && y2 >= y1) return [y1, y2];
    }
    return [2026, 2027];
  }

  /** Informasi lengkap rentang kalender Semester Ganjil (Jul–Des) & Semester Genap (Jan–Jun). */
  function semesterInfo(sem = 'Ganjil', tpRaw = '2026/2027') {
    const [y1, y2] = parseTahunPelajaran(tpRaw);
    const tp = `${y1}/${y2}`;
    const isGenap = String(sem || '').trim().toLowerCase() === 'genap';
    const id = isGenap ? 'Genap' : 'Ganjil';
    const year = isGenap ? y2 : y1;
    const months = isGenap
      ? ['01', '02', '03', '04', '05', '06'].map((m) => `${year}-${m}`)
      : ['07', '08', '09', '10', '11', '12'].map((m) => `${year}-${m}`);
    const startMonth = months[0];
    const endMonth = months[5];
    const startDate = `${startMonth}-01`;
    const endDate = isGenap ? `${endMonth}-30` : `${endMonth}-31`;
    return {
      id,
      tp,
      year,
      code: `${tp}-${id}`,
      label: `Semester ${id} TA ${tp}`,
      formalLabel: `${tp} · Semester ${id}`,
      shortLabel: `${tp} · ${id}`,
      rangeLabel: isGenap ? `Januari – Juni ${y2}` : `Juli – Desember ${y1}`,
      shortRange: isGenap ? `Jan–Jun ${y2}` : `Jul–Des ${y1}`,
      months,
      startMonth,
      endMonth,
      startDate,
      endDate,
    };
  }

  /** Memeriksa apakah tanggal (YYYY-MM-DD) atau bulan (YYYY-MM) berada dalam rentang semester. */
  function inSemester(dateOrYm, semObj) {
    if (!dateOrYm || !semObj) return true;
    const s = String(dateOrYm).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s >= semObj.startDate && s <= semObj.endDate;
    if (/^\d{4}-\d{2}/.test(s)) {
      const ym = s.slice(0, 7);
      return ym >= semObj.startMonth && ym <= semObj.endMonth;
    }
    return true;
  }

  /** Mendeteksi semester ('Ganjil' | 'Genap') dari tanggal YYYY-MM-DD atau YYYY-MM. */
  function semesterFromDate(dateOrYm) {
    const m = Number(String(dateOrYm || '').slice(5, 7));
    return m >= 1 && m <= 6 ? 'Genap' : 'Ganjil';
  }

  const fmtRp = (val) => {
    const n = Math.round(Number(val) || 0);
    const abs = Math.abs(n).toLocaleString('id-ID');
    return `${n < 0 ? '-' : ''}Rp ${abs}`;
  };

  /** Mengembalikan daftar 4 pekan standar (M1..M4) dalam satu bulan YYYY-MM. */
  const weeksInMonth = (ym) => {
    const [y, m] = String(ym || thisMonth()).split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    return [
      { key: `${ym}-W1`, num: 1, short: 'M1', label: 'Minggu 1', range: 'Tgl 1–7' },
      { key: `${ym}-W2`, num: 2, short: 'M2', label: 'Minggu 2', range: 'Tgl 8–14' },
      { key: `${ym}-W3`, num: 3, short: 'M3', label: 'Minggu 3', range: 'Tgl 15–21' },
      { key: `${ym}-W4`, num: 4, short: 'M4', label: 'Minggu 4', range: `Tgl 22–${lastDay}` },
    ];
  };

  /** Mengubah ukuran dan mengompresi foto bukti transaksi (maksimal 480 px, JPEG ringkas). */
  function compressReceiptImage(file, maxDim = 480, quality = 0.62) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        return reject(new Error('Pilih berkas gambar dengan format PNG, JPG, atau WebP.'));
      }
      if (file.size > 8 * 1024 * 1024) {
        return reject(new Error('Ukuran berkas gambar melebihi batas maksimal 8 MB.'));
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Berkas gambar tidak dapat dibaca.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Format gambar tidak dapat dimuat.'));
        img.onload = () => {
          let w = img.naturalWidth || maxDim;
          let h = img.naturalHeight || maxDim;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, w);
          canvas.height = Math.max(1, h);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  const uid = (prefix = 'id') =>
    `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

  /** Menormalkan nomor telepon seluler ke format kode negara 628... */
  const normalizeWA = (raw) => {
    let d = String(raw ?? '').replace(/\D/g, '');
    if (d.startsWith('08')) d = '628' + d.slice(2);
    else if (d.startsWith('620')) d = '62' + d.slice(3);
    else if (d.startsWith('0')) d = '62' + d.slice(1);
    else if (d.startsWith('8')) d = '62' + d;
    return d;
  };
  const isValidWA = (n) => /^628\d{7,12}$/.test(n);

  const lastWeekdays = (n) => {
    const out = [];
    const d = new Date();
    while (out.length < n) {
      const day = d.getDay();
      if (day !== 0 && day !== 6) out.unshift(toISO(d));
      d.setDate(d.getDate() - 1);
    }
    return out;
  };

  const sortDesc = (arr, key = 'tanggal') =>
    [...arr].sort((a, b) => String(b[key]).localeCompare(String(a[key])));

  const initials = (name) =>
    String(name || '?')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();

  const download = (filename, text, type = 'application/json') => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  /** Parser CSV / TSV yang mendukung pemisah koma, titik-koma, dan tab. */
  function parseDelimited(rawText) {
    const text = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!text) return [];
    const firstLine = text.split('\n')[0] || '';
    const counts = {
      '\t': (firstLine.match(/\t/g) || []).length,
      ';': (firstLine.match(/;/g) || []).length,
      ',': (firstLine.match(/,/g) || []).length,
    };
    const delim = counts['\t'] > 0 ? '\t' : counts[';'] >= counts[','] && counts[';'] > 0 ? ';' : ',';

    const rows = [];
    let row = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cur += ch;
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        row.push(cur.trim());
        cur = '';
      } else if (ch === '\n') {
        row.push(cur.trim());
        if (row.some((c) => c !== '')) rows.push(row);
        row = [];
        cur = '';
      } else {
        cur += ch;
      }
    }
    row.push(cur.trim());
    if (row.some((c) => c !== '')) rows.push(row);
    return rows;
  }

  /** Mengubah ukuran dan mengompresi gambar logo (maksimal 240x240 px). */
  function compressImageFile(file, maxDim = 240) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        return reject(new Error('Pilih berkas gambar dengan format PNG, JPG, WebP, atau SVG.'));
      }
      if (file.size > 8 * 1024 * 1024) {
        return reject(new Error('Ukuran berkas gambar melebihi batas maksimal 8 MB.'));
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Berkas gambar tidak dapat dibaca.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Format gambar tidak dapat dimuat.'));
        img.onload = () => {
          let w = img.naturalWidth || maxDim;
          let h = img.naturalHeight || maxDim;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, w);
          canvas.height = Math.max(1, h);
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/png'));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  return {
    esc, toISO, today, parseISO, thisMonth, fmtDate, fmtLongDate, fmtTTL, calcAge,
    normalizeDateStr, fmtMonth, parseTahunPelajaran, semesterInfo, inSemester, semesterFromDate,
    fmtRp, weeksInMonth, uid, normalizeWA, isValidWA, lastWeekdays, sortDesc,
    initials, download, parseDelimited, compressImageFile, compressReceiptImage,
  };
})();
