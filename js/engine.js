/* TerasWali — Engine: kalkulasi turunan, indikator status kehadiran, & rekapitulasi tren */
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
      key: 'yellow', name: 'Perhatian', hint: 'Perlu Pembinaan Awal',
      dotCls: 'dot-yellow',
      badge: 'bg-amber-50 text-amber-800 ring-amber-600/25',
      border: 'border-l-amber-500',
    },
    red: {
      key: 'red', name: 'Tindak Lanjut', hint: 'Perlu Konfirmasi Orang Tua',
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
    return `<span class="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${l.badge}"><span class="status-dot ${l.dotCls}"></span>${l.name}${showHint ? `<span class="font-normal opacity-85">· ${l.hint}</span>` : ''}</span>`;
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

  function nameHTML(studentId) {
    const s = DB.student(studentId);
    if (!s) return '<span class="italic text-slate-400">Data peserta didik tidak ditemukan</span>';
    return `${esc(s.nama)}${s.status === 'Pindah' ? ' <span class="tag-pindah">Pindah</span>' : ''}`;
  }
  const nameText = (studentId) => {
    const s = DB.student(studentId);
    return s ? s.nama + (s.status === 'Pindah' ? ' (Pindah)' : '') : 'Data peserta didik tidak ditemukan';
  };

  function menteeHTML(menteeId) {
    const m = DB.mentee(menteeId);
    if (!m) return '<span class="italic text-slate-400">Peserta didik binaan tidak ditemukan</span>';
    return `${esc(m.nama)} <span class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-700 ring-1 ring-inset ring-slate-300">${esc(m.kelas)}</span>${m.status === 'Selesai' ? ' <span class="tag-pindah">Selesai</span>' : ''}`;
  }

  function senderHTML(c) {
    if (c.isAnonim === true) {
      return '<span class="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-white"><i data-lucide="shield-question" class="h-3.5 w-3.5 text-emerald-400"></i>Pengirim Anonim</span>';
    }
    return `<span class="font-semibold text-slate-900">${nameHTML(c.studentId)}</span>`;
  }

  function zones(period = 'month') {
    const rlogs = DB.all('restorativeLogs');
    const comms = DB.all('parentComms');

    const list = DB.activeStudents().map((s) => {
      const sum = summary(s.id, period);
      const hasResto = rlogs.some((r) => r.studentId === s.id && matchesPeriod(r.tanggal, period));
      const hasComm = comms.some((c) => c.studentId === s.id && matchesPeriod(c.tanggal, period));
      let followUpBadge = '';
      if (hasResto && hasComm) followUpBadge = 'Sudah Dibina & Dikonfirmasi';
      else if (hasResto) followUpBadge = 'Dalam Tindak Lanjut';
      else if (hasComm) followUpBadge = 'Orang Tua Dikonfirmasi';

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

  function kasSummary(month = null) {
    const dues = DB.all('kasDues');
    const ledger = DB.all('kasLedger');
    const closings = DB.all('kasClosings');

    const approved = ledger.filter((l) => l.statusPersetujuan === 'Disetujui');
    const pending = ledger.filter((l) => l.statusPersetujuan === 'Menunggu');

    const globalDues = dues.reduce((s, d) => s + (Number(d.nominal) || 0), 0);
    const globalLedgerIn = approved.filter((l) => l.jenis === 'Masuk').reduce((s, l) => s + (Number(l.nominal) || 0), 0);
    const globalOut = approved.filter((l) => l.jenis === 'Keluar').reduce((s, l) => s + (Number(l.nominal) || 0), 0);
    const globalIn = globalDues + globalLedgerIn;
    const globalSaldo = globalIn - globalOut;

    const ym = month || thisMonth();
    const cutoff = `${ym}-01`;
    const beforeDues = dues.filter((d) => String(d.tanggal || '') < cutoff).reduce((s, d) => s + (Number(d.nominal) || 0), 0);
    const beforeLedgerIn = approved.filter((l) => l.jenis === 'Masuk' && String(l.tanggal || '') < cutoff).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
    const beforeOut = approved.filter((l) => l.jenis === 'Keluar' && String(l.tanggal || '') < cutoff).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
    const saldoAwal = beforeDues + beforeLedgerIn - beforeOut;

    const monthDues = dues.filter((d) => String(d.tanggal || '').startsWith(ym)).reduce((s, d) => s + (Number(d.nominal) || 0), 0);
    const monthLedgerIn = approved.filter((l) => l.jenis === 'Masuk' && String(l.tanggal || '').startsWith(ym)).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
    const monthOut = approved.filter((l) => l.jenis === 'Keluar' && String(l.tanggal || '').startsWith(ym)).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
    const monthIn = monthDues + monthLedgerIn;
    const saldoAkhir = saldoAwal + monthIn - monthOut;

    return {
      ym,
      saldoAwal,
      duesMasuk: monthDues,
      ledgerMasuk: monthLedgerIn,
      totalMasuk: monthIn,
      totalKeluar: monthOut,
      saldoAkhir,
      globalMasuk: globalIn,
      globalKeluar: globalOut,
      globalSaldo,
      pendingCount: pending.length,
      pendingNominal: pending.reduce((s, l) => s + (Number(l.nominal) || 0), 0),
      waitingClosingCount: closings.filter((c) => c.status === 'Menunggu Verifikasi').length,
    };
  }

  function kasMonthlyTrend(limit = 6) {
    const nowYm = thisMonth();
    const [y, m] = nowYm.split('-').map(Number);
    const months = [];
    for (let i = limit - 1; i >= 0; i--) {
      const dt = new Date(y, (m - 1) - i, 1);
      const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      months.push(ym);
    }
    const dues = DB.all('kasDues');
    const approved = DB.all('kasLedger').filter((l) => l.statusPersetujuan === 'Disetujui');
    return months.map((ym) => {
      const inDues = dues.filter((d) => String(d.tanggal || '').startsWith(ym)).reduce((s, d) => s + (Number(d.nominal) || 0), 0);
      const inLed = approved.filter((l) => l.jenis === 'Masuk' && String(l.tanggal || '').startsWith(ym)).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
      const out = approved.filter((l) => l.jenis === 'Keluar' && String(l.tanggal || '').startsWith(ym)).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
      const [yr, mo] = ym.split('-');
      const shortNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      return {
        ym,
        label: `${shortNames[Math.max(0, Number(mo) - 1)]} ${yr.slice(-2)}`,
        masuk: inDues + inLed,
        keluar: out,
      };
    });
  }

  function monthRange(startYm, endYm) {
    if (!/^\d{4}-\d{2}$/.test(startYm || '') || !/^\d{4}-\d{2}$/.test(endYm || '')) return [];
    if (startYm > endYm) return [];
    const [sy, sm] = startYm.split('-').map(Number);
    const [ey, em] = endYm.split('-').map(Number);
    const out = [];
    let y = sy, m = sm, guard = 0;
    while ((y < ey || (y === ey && m <= em)) && guard < 24) {
      out.push(`${y}-${String(m).padStart(2, '0')}`);
      m++;
      if (m > 12) { m = 1; y++; }
      guard++;
    }
    return out;
  }

  function programPeriods(program, upToYm = thisMonth()) {
    if (!program) return [];
    if (program.frekuensi === 'Sekali') {
      return [{ key: 'once', label: 'Sekali Bayar', short: 'Sekali' }];
    }
    const start = program.periodeMulai || upToYm;
    const months = monthRange(start, upToYm);
    if (program.frekuensi === 'Bulanan') {
      return months.map((ym) => ({ key: ym, label: TW.Utils.fmtMonth(ym), short: ym }));
    }
    const out = [];
    months.forEach((ym) => {
      TW.Utils.weeksInMonth(ym).forEach((w) => {
        out.push({ key: w.key, label: `${TW.Utils.fmtMonth(ym)} · ${w.short}`, short: `${w.short} (${ym})` });
      });
    });
    return out;
  }

  function studentProgramStats(studentId, program, upToYm = thisMonth()) {
    if (!program) return { isExempt: false, paid: 0, expected: 0, arrears: 0, periods: [] };
    const exemptIds = DB.parseIdList(program.bebasIds);
    const isExempt = exemptIds.includes(studentId);
    const dues = DB.all('kasDues').filter((d) => d.programId === program.id && d.studentId === studentId);
    const paid = dues.reduce((s, d) => s + (Number(d.nominal) || 0), 0);
    const periods = programPeriods(program, upToYm);
    const expected = isExempt ? 0 : periods.length * (Number(program.nominal) || 0);
    const dueByKey = new Map(dues.map((d) => [d.periodeKey, d]));
    let unpaidCount = 0;
    if (!isExempt) {
      periods.forEach((p) => {
        const rec = dueByKey.get(p.key);
        if (!rec || (rec.status !== 'Bebas' && (Number(rec.nominal) || 0) < (Number(program.nominal) || 0))) {
          unpaidCount++;
        }
      });
    }
    const arrears = isExempt ? 0 : Math.max(0, expected - paid);
    return { isExempt, paid, expected, arrears, unpaidCount, periods, dueByKey };
  }

  function studentAllProgramsArrears(studentId, upToYm = thisMonth()) {
    const programs = DB.all('kasPrograms').filter((p) => p.status === 'Aktif');
    let totalArrears = 0;
    let totalPaid = 0;
    const details = [];
    programs.forEach((p) => {
      const st = studentProgramStats(studentId, p, upToYm);
      totalPaid += st.paid;
      if (!st.isExempt && st.arrears > 0) {
        totalArrears += st.arrears;
        details.push({ program: p, arrears: st.arrears, unpaidCount: st.unpaidCount });
      }
    });
    return { totalArrears, totalPaid, details };
  }

  function kpis() {
    const aktif = DB.activeStudents();
    const aktifIds = new Set(aktif.map((s) => s.id));
    const todayRecs = DB.all('attendance').filter((a) => a.tanggal === today() && aktifIds.has(a.studentId));
    const kas = kasSummary();
    return {
      totalAktif: aktif.length,
      hadirHariIni: todayRecs.filter((a) => a.status === 'H').length,
      presensiTerisi: todayRecs.length,
      curhatBaru: DB.all('curhatInbox').filter((c) => c.status === 'Baru').length,
      tindakAktif: DB.all('restorativeLogs').filter((r) => r.status === 'Proses').length,
      dampinganAktif: DB.activeMentees().length,
      kasSaldo: kas.globalSaldo,
      kasPending: kas.pendingCount + kas.waitingClosingCount,
    };
  }

  return {
    LIGHTS, lightFor, lightBadge, summary, summaryFromRecords,
    nameHTML, nameText, menteeHTML, senderHTML, zones, attendanceTrend, kpis,
    kasSummary, kasMonthlyTrend, programPeriods, studentProgramStats, studentAllProgramsArrears,
  };
})();
