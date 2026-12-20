/* Presensi Harian — Pencatatan Kehadiran Tervalidasi per Tanggal & Peserta Didik */
window.TW = window.TW || {};
TW.Views = TW.Views || {};

TW.Views.attendance = {
  title: 'Presensi Harian',
  render(root, params = {}) {
    const { esc, today, fmtDate, initials, inSemester, semesterFromDate } = TW.Utils;
    const { icon, ATT, pageHeadHTML } = TW.UI;
    const DB = TW.DB;
    const E = TW.Engine;
    const sem = E.activeSemester();

    const st = { date: params.tanggal || E.defaultDate(sem), draft: {}, hasSaved: false, dirty: false };

    root.innerHTML = `
      ${pageHeadHTML({
        iconName: 'calendar-check-2',
        badge: `Presensi · ${sem.label}`,
        title: 'Presensi Harian Kelas',
        subtitle: `Periode aktif: <b>${esc(sem.label)}</b> (${esc(sem.rangeLabel)}). Penyimpanan ulang pada tanggal yang sama memperbarui catatan.`,
      })}
      <div class="card mb-4 overflow-hidden">
        <div class="band-brand flex flex-col gap-3 p-3.5 sm:flex-row sm:items-end">
          <div class="sm:w-56"><label class="label" for="at-date">Tanggal Presensi</label><input id="at-date" type="date" class="input font-mono text-xs" value="${st.date}"></div>
          <div class="flex flex-1 flex-wrap gap-2">
            <button class="btn btn-ghost" id="at-today">${inSemester(today(), sem) ? 'Hari Ini' : `Awal ${sem.id}`}</button>
            <button class="btn btn-soft" id="at-allh">${icon('check-check', 'h-4 w-4')} Tandai Semua Hadir</button>
          </div>
        </div>
      </div>
      <div id="at-status" class="mb-3 flex flex-wrap items-center gap-2 text-sm"></div>
      <div id="at-list" class="card divide-y divide-slate-100"></div>
      <div class="sticky bottom-20 z-20 mt-4 lg:bottom-4">
        <div class="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-lg backdrop-blur sm:gap-3 sm:p-3">
          <div id="at-counts" class="flex flex-wrap gap-1 text-xs font-semibold sm:gap-2"></div>
          <button class="btn btn-primary shrink-0" id="at-save">${icon('save', 'h-4 w-4')} Simpan Presensi</button>
        </div>
      </div>`;

    const $ = (s) => root.querySelector(s);

    function loadDay() {
      const students = DB.activeStudents();
      const saved = {};
      DB.all('attendance').filter((a) => a.tanggal === st.date).forEach((a) => { saved[a.studentId] = a.status; });
      st.hasSaved = students.some((s) => saved[s.id]);
      st.draft = {};
      students.forEach((s) => { st.draft[s.id] = saved[s.id] || 'H'; });
      st.dirty = false;
      draw();
    }

    function drawStatus() {
      const dateInSem = inSemester(st.date, sem);
      $('#at-status').innerHTML = (st.hasSaved
        ? `<span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">${icon('check-circle-2', 'h-4 w-4')} Data presensi tersimpan</span>`
        : `<span class="inline-flex items-center gap-1.5 rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">${icon('circle-dashed', 'h-4 w-4')} Presensi belum disimpan (bawaan: Hadir)</span>`)
        + (st.dirty ? `<span class="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">${icon('pencil', 'h-4 w-4')} Terdapat perubahan belum disimpan</span>` : '')
        + (!dateInSem ? `<span class="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">${icon('alert-triangle', 'h-3.5 w-3.5')} Tanggal masuk Semester ${esc(semesterFromDate(st.date))} (di luar ${esc(sem.shortLabel)})</span>` : '')
        + `<span class="text-xs font-medium text-slate-600">${esc(fmtDate(st.date, true))}</span>`;
      const c = { H: 0, S: 0, I: 0, A: 0 };
      Object.values(st.draft).forEach((v) => c[v]++);
      $('#at-counts').innerHTML = Object.keys(c).map((k) => `<span class="rounded-lg px-2 py-1 sm:px-2.5 ${ATT[k].cls}"><span class="sm:hidden">${k}</span><span class="hidden sm:inline">${ATT[k].label}</span>: ${c[k]}</span>`).join('');
      TW.UI.refreshIcons();
    }

    function draw() {
      const students = DB.activeStudents();
      $('#at-list').innerHTML = students.length ? students.map((s, i) => {
        const v = st.draft[s.id];
        const rowTint = v === 'A' ? 'bg-rose-50/60' : v === 'S' ? 'bg-sky-50/50' : v === 'I' ? 'bg-amber-50/50' : '';
        return `
        <div class="p-3 transition sm:px-4 ${rowTint}" data-row="${esc(s.id)}">
          <div class="flex items-center gap-3">
            <span class="hidden w-5 text-right text-xs text-slate-400 sm:block">${i + 1}</span>
            <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${s.gender === 'P' ? 'bg-pink-100 text-pink-700' : 'bg-sky-100 text-sky-700'} text-xs font-bold">${esc(initials(s.nama))}</div>
            <div class="min-w-0 flex-1"><div class="truncate text-sm font-semibold text-slate-900">${esc(s.nama)}</div><div class="font-mono text-xs text-slate-500">${esc(s.nisn)}</div></div>
            <div class="seg" role="group" aria-label="Status ${esc(s.nama)}">
              ${['H', 'S', 'I', 'A'].map((k) => `<button type="button" data-set="${k}" data-sid="${esc(s.id)}" class="${v === k ? 'on-' + k : ''}" aria-pressed="${v === k}" title="${ATT[k].label}">${k}</button>`).join('')}
            </div>
          </div>
          ${v === 'A' ? `
          <div class="mt-2 flex flex-wrap gap-2 sm:pl-[3.75rem]">
            <button type="button" class="btn btn-warn btn-sm" data-act="followup" data-sid="${esc(s.id)}">${icon('hand-heart', 'h-3.5 w-3.5')} Catat Pembinaan</button>
            <button type="button" class="btn btn-soft btn-sm" data-act="wa" data-sid="${esc(s.id)}">${icon('message-circle', 'h-3.5 w-3.5')} Hubungi Orang Tua (WA)</button>
          </div>` : ''}
        </div>`;
      }).join('') : TW.UI.empty('users', 'Belum terdapat peserta didik berstatus Aktif pada Data Induk Siswa.');
      drawStatus();
    }

    function save(silent = false) {
      const res = DB.saveAttendanceBatch(st.date, st.draft);
      st.hasSaved = true;
      st.dirty = false;
      draw();
      TW.App?.updateBadges?.();
      if (!silent) TW.UI.toast(`Presensi tanggal ${fmtDate(st.date)} berhasil disimpan (${res.inserted} catatan baru, ${res.updated} diperbarui).`);
      return res;
    }

    $('#at-date').addEventListener('change', async (e) => {
      const next = e.target.value;
      if (!next) { e.target.value = st.date; return; }
      if (next === st.date) return;
      if (st.dirty) {
        const ok = await TW.UI.confirm({ title: 'Batalkan Perubahan Presensi?', message: 'Terdapat perubahan status kehadiran yang belum disimpan. Berpindah tanggal akan membatalkan perubahan tersebut.', confirmText: 'Ya, Pindah Tanggal' });
        if (!ok) { e.target.value = st.date; return; }
      }
      st.date = next;
      loadDay();
    });
    $('#at-today').addEventListener('click', () => { $('#at-date').value = E.defaultDate(sem); $('#at-date').dispatchEvent(new Event('change')); });
    $('#at-allh').addEventListener('click', () => { Object.keys(st.draft).forEach((id) => { st.draft[id] = 'H'; }); st.dirty = true; draw(); });
    $('#at-save').addEventListener('click', () => { if (DB.activeStudents().length) save(); });

    $('#at-list').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.set) {
        st.draft[b.dataset.sid] = b.dataset.set;
        st.dirty = true;
        draw();
        return;
      }
      if (b.dataset.act) {
        if (st.dirty || !st.hasSaved) { save(true); TW.UI.toast('Presensi disimpan secara otomatis.', 'info'); }
        const target = b.dataset.act === 'wa' ? 'comms' : 'restorative';
        TW.App.navigate(target, { studentId: b.dataset.sid, template: 'alpa', tanggal: st.date });
      }
    });

    loadDay();
  },
};
