/* TerasWali — Engine: kalkulasi turunan dua semester (Ganjil & Genap), indikator kehadiran, & kas */
window.TW = window.TW || {};

TW.Engine = (() => {
  const DB = TW.DB;
  const U = TW.Utils;
  const { esc, today, thisMonth, toISO } = U;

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

  /* ---------------- KALENDER AKADEMIK 2 SEMESTER ---------------- */
  function activeSemester() {
    return DB.getActiveSemester();
  }

  function semesterById(semId) {
    const tp = DB.getSettings().tahunPelajaran || '2026/2027';
    return U.semesterInfo(semId, tp);
  }

  function firstWeekday(ym) {
    const [y, m] = String(ym).split('-').map(Number);
    const d = new Date(y, (m || 1) - 1, 1);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    return toISO(d);
  }

  function defaultMonth(semObj = activeSemester()) {
    const cur = thisMonth();
    if (U.inSemester(cur, semObj)) return cur;
    return cur < semObj.startMonth ? semObj.startMonth : semObj.endMonth;
  }

  function defaultDate(semObj = activeSemester()) {
    const tdy = today();
    if (U.inSemester(tdy, semObj)) return tdy;
    return tdy < semObj.startDate ? firstWeekday(semObj.startMonth) : semObj.endDate;
  }

  function dateCutoff30d(refDate = defaultDate()) {
    const d = U.parseISO(refDate);
    d.setDate(d.getDate() - 30);
    return toISO(d);
  }

  function matchesPeriod(tanggal, period) {
    if (!period || period === 'all') return true;
    const t = String(tanggal || '');
    if (!t) return false;
    if (period === 'semester') return U.inSemester(t, activeSemester());
    if (period === 'Ganjil' || period === 'Genap') return U.inSemester(t, semesterById(period));
    if (period === 'month') return t.startsWith(defaultMonth());
    if (period === '30d') {
      const sem = activeSemester();
      return U.inSemester(t, sem) && t >= dateCutoff30d(defaultDate(sem)) && t <= defaultDate(sem);
    }
    return t.startsWith(period);
  }

  function filterByScope(records, scope = 'semester', dateKey = 'tanggal') {
    if (!Array.isArray(records)) return [];
    if (!scope || scope === 'all') return records.slice();
    if (scope === 'Ganjil' || scope === 'Genap') {
      const sem = semesterById(scope);
      return records.filter((r) => U.inSemester(r?.[dateKey], sem));
    }
    const sem = activeSemester();
    return records.filter((r) => U.inSemester(r?.[dateKey], sem));
  }

  function summaryFromRecords(records, period = 'semester') {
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

  function summary(studentId, period = 'semester') {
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

  function zones(period = 'semester') {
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

  function attendanceTrend(limit = 10, semObj = activeSemester()) {
    const aktifIds = new Set(DB.activeStudents().map((s) => s.id));
    const byDate = new Map();
    DB.all('attendance').forEach((a) => {
      if (!aktifIds.has(a.studentId) || !a.tanggal || !U.inSemester(a.tanggal, semObj)) return;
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

  /* ---------------- KEUANGAN KAS KELAS (BULANAN & SEMESTER) ---------------- */
  function kasSummary(periodOrMonth = null) {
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

    let cutoffStart = '';
    let matchFn = null;
    let ym = '';

    if (periodOrMonth === 'Ganjil' || periodOrMonth === 'Genap' || periodOrMonth === 'semester') {
      const sem = periodOrMonth === 'semester' ? activeSemester() : semesterById(periodOrMonth);
      ym = sem.id;
      cutoffStart = sem.startDate;
      matchFn = (tgl) => U.inSemester(tgl, sem);
    } else {
      ym = /^\d{4}-\d{2}$/.test(String(periodOrMonth || '')) ? String(periodOrMonth) : defaultMonth();
      cutoffStart = `${ym}-01`;
      matchFn = (tgl) => String(tgl || '').startsWith(ym);
    }

    const beforeDues = dues.filter((d) => String(d.tanggal || '') < cutoffStart).reduce((s, d) => s + (Number(d.nominal) || 0), 0);
    const beforeLedgerIn = approved.filter((l) => l.jenis === 'Masuk' && String(l.tanggal || '') < cutoffStart).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
    const beforeOut = approved.filter((l) => l.jenis === 'Keluar' && String(l.tanggal || '') < cutoffStart).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
    const saldoAwal = beforeDues + beforeLedgerIn - beforeOut;

    const periodDues = dues.filter((d) => matchFn(d.tanggal)).reduce((s, d) => s + (Number(d.nominal) || 0), 0);
    const periodLedgerIn = approved.filter((l) => l.jenis === 'Masuk' && matchFn(l.tanggal)).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
    const periodOut = approved.filter((l) => l.jenis === 'Keluar' && matchFn(l.tanggal)).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
    const periodIn = periodDues + periodLedgerIn;
    const saldoAkhir = saldoAwal + periodIn - periodOut;

    return {
      ym,
      saldoAwal,
      duesMasuk: periodDues,
      ledgerMasuk: periodLedgerIn,
      totalMasuk: periodIn,
      totalKeluar: periodOut,
      saldoAkhir,
      globalMasuk: globalIn,
      globalKeluar: globalOut,
      globalSaldo,
      pendingCount: pending.length,
      pendingNominal: pending.reduce((s, l) => s + (Number(l.nominal) || 0), 0),
      waitingClosingCount: closings.filter((c) => c.status === 'Menunggu Verifikasi').length,
    };
  }

  function kasMonthlyTrend(semObj = activeSemester()) {
    const months = (semObj && Array.isArray(semObj.months))
      ? semObj.months
      : activeSemester().months;
    const dues = DB.all('kasDues');
    const approved = DB.all('kasLedger').filter((l) => l.statusPersetujuan === 'Disetujui');
    const shortNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return months.map((ym) => {
      const inDues = dues.filter((d) => String(d.tanggal || '').startsWith(ym)).reduce((s, d) => s + (Number(d.nominal) || 0), 0);
      const inLed = approved.filter((l) => l.jenis === 'Masuk' && String(l.tanggal || '').startsWith(ym)).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
      const out = approved.filter((l) => l.jenis === 'Keluar' && String(l.tanggal || '').startsWith(ym)).reduce((s, l) => s + (Number(l.nominal) || 0), 0);
      const [yr, mo] = ym.split('-');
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

  function programMatchesSemester(program, semId) {
    if (!program || !semId || semId === 'all') return true;
    if (program.semester === 'Tahunan') return true;
    const pSem = program.semester || U.semesterFromDate(program.periodeMulai);
    return pSem === semId;
  }

  function programCapEndMonth(program) {
    const tp = DB.getSettings().tahunPelajaran || '2026/2027';
    if (program.semester === 'Ganjil') return U.semesterInfo('Ganjil', tp).endMonth;
    if (program.semester === 'Genap' || program.semester === 'Tahunan') return U.semesterInfo('Genap', tp).endMonth;
    return U.semesterInfo(U.semesterFromDate(program.periodeMulai), tp).endMonth;
  }

  function programPeriods(program, upToYm = defaultMonth()) {
    if (!program) return [];
    if (program.frekuensi === 'Sekali') {
      return [{ key: 'once', label: 'Sekali Bayar', short: 'Sekali' }];
    }
    const capEnd = programCapEndMonth(program);
    const targetEnd = upToYm && upToYm < capEnd ? upToYm : capEnd;
    const start = program.periodeMulai || targetEnd;
    const months = monthRange(start, targetEnd);
    if (program.frekuensi === 'Bulanan') {
      return months.map((ym) => ({ key: ym, label: U.fmtMonth(ym), short: ym }));
    }
    const out = [];
    months.forEach((ym) => {
      U.weeksInMonth(ym).forEach((w) => {
        out.push({ key: w.key, label: `${U.fmtMonth(ym)} · ${w.short}`, short: `${w.short} (${ym})` });
      });
    });
    return out;
  }

  function studentProgramStats(studentId, program, upToYm = defaultMonth()) {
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

  function studentAllProgramsArrears(studentId, upToYm = defaultMonth(), semFilter = activeSemester().id) {
    const programs = DB.all('kasPrograms').filter((p) => p.status === 'Aktif' && programMatchesSemester(p, semFilter));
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
    const sem = activeSemester();
    const aktif = DB.activeStudents();
    const aktifIds = new Set(aktif.map((s) => s.id));
    const refDay = U.inSemester(today(), sem) ? today() : defaultDate(sem);
    const todayRecs = DB.all('attendance').filter((a) => a.tanggal === refDay && aktifIds.has(a.studentId));
    const kas = kasSummary('semester');
    return {
      semester: sem,
      refDay,
      isTodayInSemester: U.inSemester(today(), sem),
      totalAktif: aktif.length,
      hadirHariIni: todayRecs.filter((a) => a.status === 'H').length,
      presensiTerisi: todayRecs.length,
      curhatBaru: DB.all('curhatInbox').filter((c) => c.status === 'Baru' && U.inSemester(c.tanggal, sem)).length,
      curhatBaruAll: DB.all('curhatInbox').filter((c) => c.status === 'Baru').length,
      tindakAktif: DB.all('restorativeLogs').filter((r) => r.status === 'Proses' && U.inSemester(r.tanggal, sem)).length,
      dampinganAktif: DB.activeMentees().length,
      kasSaldo: kas.saldoAkhir,
      kasGlobalSaldo: kas.globalSaldo,
      kasPending: kas.pendingCount + kas.waitingClosingCount,
    };
  }

  return {
    LIGHTS, lightFor, lightBadge,
    activeSemester, semesterById, defaultMonth, defaultDate, filterByScope,
    summary, summaryFromRecords,
    nameHTML, nameText, menteeHTML, senderHTML, zones, attendanceTrend, kpis,
    kasSummary, kasMonthlyTrend, programMatchesSemester, programPeriods, studentProgramStats, studentAllProgramsArrears,
  };
})();
