/* Dasbor — Ringkasan Eksekutif Kelas, Tren Kehadiran, & Pemantauan Zona Kehadiran */
window.TW = window.TW || {};
TW.Views = TW.Views || {};

TW.Views.dashboard = {
  title: 'Dasbor Utama',
  zonePeriod: 'semester',

  render(root) {
    const { esc, fmtDate, today, initials } = TW.Utils;
    const { icon, teacherAvatarHTML } = TW.UI;
    const E = TW.Engine;
    const view = this;
    const cfg = TW.DB.getSettings();
    const sem = E.activeSemester();
    const k = E.kpis();
    const z = E.zones(view.zonePeriod);
    const trend = E.attendanceTrend(10, sem);
    const watch = [...z.red, ...z.yellow].sort((a, b) => b.alpa - a.alpa);

    const kpi = (ico, label, value, sub, accentHex, iconBg) => `
      <div class="card kpi-card card-hover p-4 sm:p-5" style="--kpi-accent:${accentHex}">
        <div class="flex items-start justify-between gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-600">${label}</span>
          <span class="flex h-9 w-9 items-center justify-center rounded-xl ${iconBg}">${icon(ico, 'h-4 w-4')}</span>
        </div>
        <div class="mt-3 font-mono text-3xl font-extrabold tracking-tight text-slate-900">${value}</div>
        <div class="mt-1 text-xs text-slate-600">${sub}</div>
      </div>`;

    const hadirVal = k.presensiTerisi
      ? `${k.hadirHariIni}<span class="text-base font-medium text-slate-400">/${k.totalAktif}</span>`
      : '<span class="text-xl text-slate-400">—</span>';
    const hadirLabel = k.isTodayInSemester ? 'Hadir Hari Ini' : `Hadir (${fmtDate(k.refDay)})`;
    const hadirSub = k.presensiTerisi
      ? `peserta didik hadir (${k.isTodayInSemester ? 'hari ini' : fmtDate(k.refDay)})`
      : (k.isTodayInSemester ? 'Presensi hari ini belum diisi' : `Belum ada presensi di ${sem.shortLabel}`);

    const totalZ = Math.max(1, z.list.length);
    const pctBar = (n) => Math.round((n / totalZ) * 100);

    const lightCard = (l, n, barColor, softBg) => `
      <div class="card card-hover p-4 ${softBg}">
        <div class="flex items-center justify-between gap-2">
          <span class="inline-flex items-center gap-2 text-xs font-extrabold text-slate-800">
            <span class="status-dot ${l.dotCls}"></span>${l.name}
          </span>
          <span class="font-mono text-xl font-extrabold text-slate-900">${n}</span>
        </div>
        <div class="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-inset ring-black/5">
          <div class="h-full rounded-full ${barColor}" style="width:${pctBar(n)}%"></div>
        </div>
        <div class="mt-2 text-xs font-medium text-slate-600">${l.hint}</div>
      </div>`;

    const periodLabels = {
      semester: `${sem.label} (${sem.shortRange})`,
      month: 'Bulan Berjalan Semester',
      '30d': '30 Hari Terakhir',
      all: `Tahun Ajaran ${sem.tp} Penuh`,
    };
    const avgTrendPct = trend.length ? Math.round(trend.reduce((s, d) => s + d.pct, 0) / trend.length) : null;

    root.innerHTML = `
      <div class="page-hero mb-5 p-5 sm:p-6">
        <div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="glass-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
                ${icon('calendar', 'h-3.5 w-3.5')} ${esc(fmtDate(today(), true))}
              </div>
              <div class="inline-flex items-center gap-1.5 rounded-full bg-amber-400/25 px-3 py-1 text-xs font-bold text-amber-100 ring-1 ring-inset ring-amber-300/35">
                ${icon('calendar-range', 'h-3.5 w-3.5')} ${esc(sem.label)} · ${esc(sem.shortRange)}
              </div>
            </div>
            <h1 class="mt-2.5 text-2xl font-extrabold text-white sm:text-3xl">Dasbor Kelas ${esc(cfg.kelas)}</h1>
            <p class="mt-1 text-xs text-white/90 sm:text-sm">${esc(cfg.sekolah)} · ${esc(sem.formalLabel)} (${esc(sem.rangeLabel)})</p>
            <div class="no-print mt-4 flex flex-wrap gap-2">
              <button class="btn glass-chip btn-sm" data-go="attendance">${icon('calendar-check-2', 'h-3.5 w-3.5')} ${k.presensiTerisi && k.isTodayInSemester ? 'Lihat Presensi' : 'Catat Presensi'}</button>
              <button class="btn glass-chip btn-sm" data-go="kas">${icon('wallet', 'h-3.5 w-3.5')} Kas Kelas (${esc(TW.Utils.fmtRp(k.kasSaldo))})${k.kasPending ? ` · ${k.kasPending} Menunggu` : ''}</button>
              <button class="btn glass-chip btn-sm" data-go="guruwali">${icon('compass', 'h-3.5 w-3.5')} Tugas Guru Wali (${k.dampinganAktif} Binaan)</button>
            </div>
          </div>

          <button type="button" id="db-teacher-card" class="glass-chip group flex items-center gap-3.5 rounded-2xl p-3.5 text-left transition hover:bg-white/20">
            ${teacherAvatarHTML(cfg, 'h-14 w-14', 'text-base')}
            <div class="min-w-0">
              <div class="text-xs font-bold uppercase tracking-wider text-white/80">Wali Kelas</div>
              <div class="text-sm font-extrabold text-white">${esc(cfg.namaWali)}</div>
              <div class="text-xs text-white/85">${esc(cfg.mapelWali || `Wali Kelas ${cfg.kelas}`)}</div>
              ${cfg.nipWali ? `<div class="mt-0.5 font-mono text-xs text-white/75">NIP. ${esc(cfg.nipWali)}</div>` : ''}
            </div>
          </button>
        </div>
      </div>

      ${!k.isTodayInSemester ? `
      <div class="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950">
        <span class="flex items-center gap-2 font-medium">${icon('info', 'h-4 w-4 text-sky-700')} Anda sedang menampilkan data <b>${esc(sem.label)}</b> (${esc(sem.rangeLabel)}). Gunakan tombol Ganjil / Genap di bilah atas untuk berpindah semester.</span>
      </div>` : (k.presensiTerisi === 0 ? `
      <div class="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <span class="flex items-center gap-2.5 font-medium">${icon('clock', 'h-4 w-4 text-amber-700')} Daftar hadir peserta didik untuk hari ini belum dicatat.</span>
        <button class="btn btn-warn btn-sm" data-go="attendance">Catat Daftar Hadir</button>
      </div>` : '')}

      <div class="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        ${kpi('users', 'Peserta Didik Aktif', k.totalAktif, 'terdaftar aktif di kelas', 'var(--brand)', 'bg-slate-100 text-brand')}
        ${kpi('user-check', hadirLabel, hadirVal, hadirSub, '#0284C7', 'bg-sky-100/80 text-sky-700')}
        ${kpi('inbox', 'Konseling Baru', k.curhatBaru, `di ${sem.shortLabel}`, '#E11D48', 'bg-rose-100/80 text-rose-700')}
        ${kpi('handshake', 'Pembinaan Berjalan', k.tindakAktif, `status Proses (${sem.id})`, '#D97706', 'bg-amber-100/80 text-amber-700')}
      </div>

      <section class="card mt-6 overflow-hidden">
        <div class="band-slate flex flex-wrap items-center justify-between gap-2 px-5 py-3">
          <div>
            <h2 class="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              ${icon('bar-chart-3', 'h-4 w-4 text-brand')} Tren Kehadiran ${esc(sem.label)} (${trend.length} Hari Terakhir)
            </h2>
          </div>
          <div class="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm" style="background:var(--brand)"></span>Hadir</span>
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-sky-500"></span>Sakit</span>
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-amber-500"></span>Izin</span>
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-red-500"></span>Alpa</span>
            ${avgTrendPct !== null ? `<span class="rounded-md bg-white px-2 py-0.5 font-mono font-bold text-slate-800 ring-1 ring-slate-200">Rata-rata: ${avgTrendPct}%</span>` : ''}
          </div>
        </div>
        <div class="p-4 sm:p-5">
          ${trend.length ? `
            <div class="grid gap-2 sm:gap-3" style="grid-template-columns:repeat(${trend.length},minmax(0,1fr))">
              ${trend.map((d) => {
                const tot = Math.max(1, d.total);
                const pH = (d.H / tot) * 100;
                const pS = (d.S / tot) * 100;
                const pI = (d.I / tot) * 100;
                const pA = (d.A / tot) * 100;
                return `
                  <div class="group flex flex-col items-center gap-1.5" title="${esc(fmtDate(d.date, true))} · Hadir:${d.H} Sakit:${d.S} Izin:${d.I} Alpa:${d.A} (${d.pct}%)">
                    <div class="font-mono text-xs font-bold text-slate-700">${d.pct}%</div>
                    <div class="flex h-28 w-full max-w-[2.2rem] flex-col-reverse overflow-hidden rounded-lg bg-slate-100 ring-1 ring-inset ring-slate-200">
                      ${pH ? `<div style="height:${pH}%;background:var(--brand)" class="w-full transition-all"></div>` : ''}
                      ${pS ? `<div style="height:${pS}%" class="w-full bg-sky-500 transition-all"></div>` : ''}
                      ${pI ? `<div style="height:${pI}%" class="w-full bg-amber-500 transition-all"></div>` : ''}
                      ${pA ? `<div style="height:${pA}%" class="w-full bg-red-500 transition-all"></div>` : ''}
                    </div>
                    <div class="font-mono text-xs font-medium text-slate-500">${esc(d.shortLabel)}</div>
                  </div>`;
              }).join('')}
            </div>` : TW.UI.empty('bar-chart-3', 'Belum terdapat catatan presensi untuk menampilkan grafik tren.')}
        </div>
      </section>

      <div class="mt-6 grid gap-5 lg:grid-cols-12">
        <section class="lg:col-span-5">
          <div class="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-xs font-bold uppercase tracking-wider text-slate-700">Distribusi Status Kehadiran</h2>
            <select id="db-zone-period" class="input w-auto py-1 text-xs font-semibold" aria-label="Pilih periode evaluasi kehadiran">
              ${Object.entries(periodLabels).map(([val, lbl]) => `<option value="${val}" ${view.zonePeriod === val ? 'selected' : ''}>${lbl}</option>`).join('')}
            </select>
          </div>
          <div class="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            ${lightCard(E.LIGHTS.green, z.green.length, 'bg-emerald-500', 'bg-gradient-to-br from-white to-emerald-50/50')}
            ${lightCard(E.LIGHTS.yellow, z.yellow.length, 'bg-amber-500', 'bg-gradient-to-br from-white to-amber-50/60')}
            ${lightCard(E.LIGHTS.red, z.red.length, 'bg-red-500', 'bg-gradient-to-br from-white to-rose-50/60')}
          </div>
        </section>

        <section class="lg:col-span-7">
          <div class="mb-2.5 flex items-center justify-between">
            <h2 class="text-xs font-bold uppercase tracking-wider text-slate-700">Daftar Pemantauan Prioritas (${esc(periodLabels[view.zonePeriod])})</h2>
            <span class="rounded-full bg-rose-100 px-2.5 py-0.5 font-mono text-xs font-bold text-rose-800">${watch.length} siswa</span>
          </div>
          <div class="card divide-y divide-slate-100 overflow-hidden">
            <div class="band-amber px-4 py-2.5 text-xs font-bold">Peserta didik dengan akumulasi Alpa ≥ 2 pada periode terpilih</div>
            ${watch.length ? watch.map((w) => `
              <div class="flex flex-col gap-3 border-l-4 ${w.light.border} p-4 sm:flex-row sm:items-center">
                <div class="flex min-w-0 flex-1 items-center gap-3">
                  <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${w.light.key === 'red' ? 'from-rose-500 to-red-600' : 'from-amber-500 to-orange-500'} text-xs font-bold text-white shadow-sm">${esc(initials(w.student.nama))}</div>
                  <div class="min-w-0">
                    <button class="truncate text-left text-sm font-bold text-slate-900 hover:text-brand hover:underline" data-profile="${esc(w.student.id)}">${esc(w.student.nama)}</button>
                    <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      ${E.lightBadge(w.alpa, { showHint: true })}
                      <span class="font-mono text-xs">Alpa: <b class="text-slate-900">${w.alpa} kali</b></span>
                      ${w.handled ? `<span class="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-600/20">${icon('check-circle-2', 'h-3 w-3')} ${esc(w.followUpBadge)}</span>` : ''}
                    </div>
                  </div>
                </div>
                <div class="no-print flex gap-2">
                  <button class="btn btn-soft btn-sm flex-1 sm:flex-none" data-go="comms" data-sid="${esc(w.student.id)}" data-tpl="alpa">${icon('send', 'h-3.5 w-3.5')} Hubungi Orang Tua</button>
                  <button class="btn btn-warn btn-sm flex-1 sm:flex-none" data-go="restorative" data-sid="${esc(w.student.id)}">${icon('handshake', 'h-3.5 w-3.5')} Tindak Lanjut</button>
                </div>
              </div>`).join('') : TW.UI.empty('shield-check', 'Seluruh peserta didik berada dalam status Aman', `Tidak terdapat peserta didik dengan akumulasi Alpa ≥ 2 pada periode ${periodLabels[view.zonePeriod]}.`)}
          </div>
        </section>
      </div>`;

    root.querySelector('#db-teacher-card').addEventListener('click', () => TW.Views.settings.openModal('guru'));
    root.querySelector('#db-zone-period').addEventListener('change', (e) => {
      view.zonePeriod = e.target.value;
      TW.App.render({ keepScroll: true });
    });
    root.addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]');
      if (go) return TW.App.navigate(go.dataset.go, { studentId: go.dataset.sid, template: go.dataset.tpl });
      const p = e.target.closest('[data-profile]');
      if (p) TW.Profile.open(p.dataset.profile);
    });
  },
};
