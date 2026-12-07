/* TerasWali — Engine: kalkulasi turunan, filter periode zona kehadiran, status tindak lanjut, & tren harian */
window.TW = window.TW || {};

TW.Engine = (() => {
  const DB = TW.DB;
  const { esc, today, thisMonth, toISO } = TW.Utils;

  const LIGHTS = {
    green: {
      key: 'green', name: 'Aman', hint: 'Kehadiran terjaga',
      dotCls: 'dot-green',
      badge: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
      border: 'border-l-emerald-500',
    },
    yellow: {
      key: 'yellow', name: 'Perhatian', hint: 'Perlu Ngobrol Santai',
      dotCls: 'dot-yellow',
      badge: 'bg-amber-50 text-amber-800 ring-amber-600/25',
      border: 'border-l-amber-500',
    },
    red: {
      key: 'red', name: 'Tindak Lanjut', hint: 'Wajib Hubungi Ortu',
      dotCls: 'dot-red',
      badge: 'bg-red-50 text-red-800 ring-red-600/25',
      border: 'border-l-red-500',
    },
  };

  const lightFor = (alpa) => {
    const tl = TW.Config?.TRAFFIC_LIGHT || { YELLOW_ALPA: 2, RED_ALPA: 3 };
    return alpa >= tl.RED_ALPA ? LIGHTS.red : alpa >= tl.YELLOW_ALPA ? LIGHTS.yellow : LIGHTS.green;
  };

  const lightBadge = (alpa, { showHint = false } = {}) => {
    const l = lightFor(alpa);
    return `<span class="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${l.badge}"><span class="status-dot ${l.dotCls}"></span>${l.name}${showHint ? `<span class="font-normal opacity-80">· ${l.hint}</span>` : ''}</span>`;
  };

  function dateCutoff30d() {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toISO(d);
  }

  function matchesPeriod(tanggal, period) {
    if (!period || period === 'all') return true;
    if (period === 'month') return String(tanggal || '').startsWith(thisMonth());
    if (period === '30d') return String(tanggal || '') >= dateCutoff30d();
    // Format eksplisit 'YYYY-MM'
    return String(tanggal || '').startsWith(period);
  }

  function summaryFromRecords(records, period = null) {
    const res = { H: 0, S: 0, I: 0, A: 0, total: 0, pct: null };
    (records || []).forEach((a) => {
      if (!matchesPeriod(a.tanggal, period)) return;
      if (res[a.status] !== undefined) {
        res[a.status]++;
        res.total++;
      }
    });
    res.pct = res.total ? Math.round((res.H / res.total) * 100) : null;
    return res;
  }

  function summary(studentId, period = null) {
    return summaryFromRecords(DB.byStudent('attendance', studentId), period);
  }

  /** Label nama dari FK studentId (Kewalikelasan). */
  function nameHTML(studentId) {
    const s = DB.student(studentId);
    if (!s) return '<span class="italic text-slate-400">Data siswa tidak ditemukan</span>';
    return `${esc(s.nama)}${s.status === 'Pindah' ? ' <span class="tag-pindah">Pindah</span>' : ''}`;
  }
  const nameText = (studentId) => {
    const s = DB.student(studentId);
    return s ? s.nama + (s.status === 'Pindah' ? ' (Pindah)' : '') : 'Data siswa tidak ditemukan';
  };

  /** Label nama dari FK menteeId (Murid Dampingan Guru Wali). */
  function menteeHTML(menteeId) {
    const m = DB.mentee(menteeId);
    if (!m) return '<span class="italic text-slate-400">Murid dampingan tidak ditemukan</span>';
    return `${esc(m.nama)} <span class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-700 ring-1 ring-inset ring-slate-300">${esc(m.kelas)}</span>${m.status === 'Selesai' ? ' <span class="tag-pindah">Selesai</span>' : ''}`;
  }

  function senderHTML(c) {
    if (c.isAnonim === true) {
      return '<span class="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-white"><i data-lucide="shield-question" class="h-3.5 w-3.5 text-emerald-400"></i>Siswa Anonim</span>';
    }
    return `<span class="font-semibold text-slate-900">${nameHTML(c.studentId)}</span>`;
  }

  /**
   * Distribusi Zona Kehadiran dengan dukungan filter periode ('month' | '30d' | 'all')
   * sekaligus mengecek apakah siswa sudah dihubungi/dibina pada periode tersebut.
   */
  function zones(period = 'month') {
    const rlogs = DB.all('restorativeLogs');
    const comms = DB.all('parentComms');

    const list = DB.activeStudents().map((s) => {
      const sum = summary(s.id, period);
      const hasResto = rlogs.some((r) => r.studentId === s.id && matchesPeriod(r.tanggal, period));
      const hasComm = comms.some((c) => c.studentId === s.id && matchesPeriod(c.tanggal, period));
      let followUpBadge = '';
      if (hasResto && hasComm) followUpBadge = 'Dibina & Ortu Dihubungi';
      else if (hasResto) followUpBadge = 'Tercatat Restoratif';
      else if (hasComm) followUpBadge = 'Ortu Sudah Dihubungi';

      return {
        student: s,
        alpa: sum.A,
        light: lightFor(sum.A),
        sum,
        handled: hasResto || hasComm,
        followUpBadge,
      };
    });
    return {
      period,
      list,
      green: list.filter((x) => x.light.key === 'green'),
      yellow: list.filter((x) => x.light.key === 'yellow'),
      red: list.filter((x) => x.light.key === 'red'),
    };
  }

  /** Data tren kehadiran harian untuk N tanggal presensi terakhir yang tercatat di kelas. */
  function attendanceTrend(limit = 10) {
    const aktifIds = new Set(DB.activeStudents().map((s) => s.id));
    const byDate = new Map();
    DB.all('attendance').forEach((a) => {
      if (!aktifIds.has(a.studentId) || !a.tanggal) return;
      if (!byDate.has(a.tanggal)) byDate.set(a.tanggal, { date: a.tanggal, H: 0, S: 0, I: 0, A: 0, total: 0 });
      const bucket = byDate.get(a.tanggal);
      if (bucket[a.status] !== undefined) {
        bucket[a.status]++;
        bucket.total++;
      }
    });
    const dates = [...byDate.keys()].sort().slice(-limit);
    return dates.map((dt) => {
      const b = byDate.get(dt);
      const [, m, d] = dt.split('-');
      return {
        ...b,
        shortLabel: `${d}/${m}`,
        pct: b.total ? Math.round((b.H / b.total) * 100) : 0,
      };
    });
  }

  function kpis() {
    const aktif = DB.activeStudents();
    const aktifIds = new Set(aktif.map((s) => s.id));
    const todayRecs = DB.all('attendance').filter((a) => a.tanggal === today() && aktifIds.has(a.studentId));
    return {
      totalAktif: aktif.length,
      hadirHariIni: todayRecs.filter((a) => a.status === 'H').length,
      presensiTerisi: todayRecs.length,
      curhatBaru: DB.all('curhatInbox').filter((c) => c.status === 'Baru').length,
      tindakAktif: DB.all('restorativeLogs').filter((r) => r.status === 'Proses').length,
      dampinganAktif: DB.activeMentees().length,
    };
  }

  return {
    LIGHTS, lightFor, lightBadge, summary, summaryFromRecords,
    nameHTML, nameText, menteeHTML, senderHTML, zones, attendanceTrend, kpis,
  };
})();
