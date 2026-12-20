/* Tugas Guru Wali — Pelaksanaan Pendampingan Sesuai Permendikdasmen Nomor 11 Tahun 2025 (Ekuivalensi 2 JP / Minggu) */
window.TW = window.TW || {};
TW.Views = TW.Views || {};

TW.Views.guruwali = {
  title: 'Tugas Guru Wali',
  tab: 'pemetaan',
  scope: 'semester',
  mStatusFilter: 'Aktif',
  mQuery: '',
  akFilter: 'Semua',
  koFilter: '',
  klFilter: 'Semua',
  editingMenteeId: null,
  editingAkId: null,
  editingKoId: null,
  editingKlId: null,

  render(root, params = {}) {
    const { esc, fmtDate, fmtLongDate, sortDesc, initials, isValidWA } = TW.Utils;
    const { icon, pill, menteeOptions, letterheadHTML, signatureBlockHTML, teacherAvatarHTML, printDoc } = TW.UI;
    const DB = TW.DB;
    const E = TW.Engine;
    const view = this;
    if (params.tab) view.tab = params.tab;

    const cfg = DB.getSettings();
    const sem = E.activeSemester();
    const defDate = E.defaultDate(sem);
    const activeMentees = DB.activeMentees();
    const akAll = E.filterByScope(DB.all('gwAcademic'), view.scope);
    const koAll = E.filterByScope(DB.all('gwCompetency'), view.scope);
    const klAll = E.filterByScope(DB.all('gwCollab'), view.scope);
    const progAll = DB.all('gwPrograms').filter((p) => (p.semester || 'Ganjil') === sem.id);

    const kpiTile = (ico, label, val, sub, accent, tintBg) => `
      <div class="card kpi-card card-hover p-4" style="--kpi-accent:${accent}">
        <div class="flex items-start justify-between gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-600">${label}</span>
          <span class="flex h-8 w-8 items-center justify-center rounded-lg ${tintBg}">${icon(ico, 'h-4 w-4')}</span>
        </div>
        <div class="mt-2 font-mono text-2xl font-extrabold text-slate-900">${val}</div>
        <div class="mt-0.5 text-xs text-slate-600">${sub}</div>
      </div>`;

    const TABS = [
      { id: 'pemetaan',   label: '1. Pemetaan Binaan',        ico: 'users' },
      { id: 'akademik',   label: '2. Pendampingan Akademik',  ico: 'book-marked' },
      { id: 'kompetensi', label: '3. Minat & Karakter',       ico: 'sparkles' },
      { id: 'kolaborasi', label: '4. Koordinasi Lintas Pihak', ico: 'network' },
      { id: 'laporan',    label: '5. Program & Bukti 2 JP',   ico: 'award' },
    ];

    root.innerHTML = `
      <div class="page-hero no-print mb-5 p-5 sm:p-6">
        <div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="glass-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
                ${icon('scale', 'h-3.5 w-3.5')} Permendikdasmen No. 11 Tahun 2025
              </span>
              <span class="rounded-full bg-amber-400/25 px-2.5 py-1 font-mono text-xs font-bold text-amber-200 ring-1 ring-inset ring-amber-300/35">
                ${esc(sem.label)} · 2 JP / Minggu
              </span>
            </div>
            <h1 class="mt-2.5 text-2xl font-extrabold text-white sm:text-3xl">Pelaksanaan Tugas Guru Wali</h1>
            <p class="mt-1 max-w-2xl text-xs leading-relaxed text-white/90 sm:text-sm">
              Pendampingan berkelanjutan bagi peserta didik binaan lintas kelas: pemantauan akademik, pengembangan potensi dan karakter, serta koordinasi bersama Guru Mata Pelajaran, Guru BK, dan Orang Tua/Wali.
            </p>
          </div>

          <div class="glass-chip flex items-center gap-3 rounded-2xl p-3">
            ${teacherAvatarHTML(cfg, 'h-12 w-12', 'text-sm')}
            <div class="min-w-0 text-xs">
              <div class="font-extrabold text-white">${esc(cfg.namaWali)}</div>
              <div class="text-white/80">Guru Wali · ${esc(cfg.tahunAjaran || '')}</div>
              <div class="mt-0.5 font-mono text-xs text-white/90">${cfg.nomorSkGuruWali ? 'SK: ' + esc(cfg.nomorSkGuruWali) : 'Nomor SK belum diatur'}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="no-print mb-5 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        ${kpiTile('users', 'Peserta Didik Binaan', activeMentees.length, 'peserta didik aktif', 'var(--brand)', 'bg-slate-100 text-brand')}
        ${kpiTile('book-marked', 'Sesi Akademik', akAll.length, `${akAll.filter((x) => x.status === 'Pantau').length} dalam pemantauan`, '#0284C7', 'bg-sky-50 text-sky-700')}
        ${kpiTile('sparkles', 'Minat & Karakter', koAll.length, 'catatan pembinaan', '#7C3AED', 'bg-violet-50 text-violet-700')}
        ${kpiTile('network', 'Log Koordinasi', klAll.length, 'koordinasi lintas pihak', '#D97706', 'bg-amber-50 text-amber-700')}
      </div>

      <div class="no-print mb-5 flex flex-wrap items-center justify-between gap-2">
        <div class="overflow-x-auto">
          <div class="tab-bar min-w-max" role="tablist">
            ${TABS.map((t) => `
              <button type="button" role="tab" class="tab ${view.tab === t.id ? 'active' : ''}" data-gw-tab="${t.id}">
                ${icon(t.ico, 'h-4 w-4')} ${esc(t.label)}
              </button>`).join('')}
          </div>
        </div>
        ${['akademik', 'kompetensi', 'kolaborasi'].includes(view.tab) ? `
          <select id="gw-scope" class="input w-auto py-1.5 text-xs font-semibold" aria-label="Cakupan Semester">
            <option value="semester" ${view.scope === 'semester' ? 'selected' : ''}>${esc(sem.label)}</option>
            <option value="all" ${view.scope === 'all' ? 'selected' : ''}>Seluruh TA ${esc(sem.tp)}</option>
          </select>` : ''}
      </div>

      <div id="gw-pane" class="tab-pane-anim"></div>`;

    root.querySelector('#gw-scope')?.addEventListener('change', (e) => {
      view.scope = e.target.value;
      TW.App.render({ keepScroll: true });
    });

    root.querySelector('[role=tablist]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-gw-tab]');
      if (!b) return;
      view.tab = b.dataset.gwTab;
      view.editingMenteeId = null;
      view.editingAkId = null;
      view.editingKoId = null;
      view.editingKlId = null;
      TW.App.render({ keepScroll: true });
    });

    const pane = root.querySelector('#gw-pane');

    /* =================================================================
     * TAB 1: PEMETAAN PESERTA DIDIK BINAAN
     * ================================================================= */
    function renderPemetaan() {
      const editing = view.editingMenteeId ? DB.mentee(view.editingMenteeId) : null;
      const mDefaults = editing || { gender: 'L', kelas: cfg.kelas || 'VII-A', gayaBelajar: 'Campuran', tingkatBimbingan: 'Mandiri' };

      const LEVEL_ACCENT = {
        'Prioritas Intensif': { bar: 'border-t-4 border-t-rose-500', avatar: 'from-rose-500 to-pink-600' },
        'Bimbingan Akademik': { bar: 'border-t-4 border-t-sky-500', avatar: 'from-sky-500 to-blue-600' },
        'Bimbingan Sosial-Emosional': { bar: 'border-t-4 border-t-violet-500', avatar: 'from-violet-500 to-purple-600' },
        Mandiri: { bar: 'border-t-4 border-t-emerald-500', avatar: 'from-emerald-500 to-teal-600' },
      };

      pane.innerHTML = `
        <form id="gw-sk-form" class="card mb-5 overflow-hidden">
          <div class="band-slate flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <span class="flex items-center gap-2 text-xs font-extrabold text-slate-800">${icon('file-check-2', 'h-4 w-4 text-brand')} Dasar Surat Keputusan (SK) Kepala Satuan Pendidikan</span>
            <span class="text-xs text-slate-600">Dicantumkan pada Laporan Bukti Kinerja 2 JP</span>
          </div>
          <div class="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
            <div class="flex-1">
              <label class="label" for="gw-sk-no">Nomor SK Penugasan Guru Wali</label>
              <input class="input font-mono text-xs" id="gw-sk-no" name="nomorSkGuruWali" placeholder="Contoh: 800/042/SMPN1/VII/2026" value="${esc(cfg.nomorSkGuruWali || '')}">
            </div>
            <div class="sm:w-48">
              <label class="label" for="gw-sk-tgl">Tanggal Penetapan SK</label>
              <input class="input font-mono text-xs" id="gw-sk-tgl" type="date" name="tanggalSkGuruWali" value="${esc(cfg.tanggalSkGuruWali || '')}">
            </div>
            <button type="submit" class="btn btn-soft">${icon('save', 'h-4 w-4')} Simpan SK</button>
          </div>
        </form>

        <div class="grid gap-5 lg:grid-cols-12">
          <section class="card h-fit overflow-hidden lg:col-span-5">
            <div class="${editing ? 'band-amber' : 'band-brand'} flex items-center justify-between gap-2 px-5 py-3.5">
              <div>
                <h2 class="flex items-center gap-2 text-sm font-extrabold">
                  ${icon(editing ? 'pencil' : 'user-plus', 'h-4 w-4')}
                  ${editing ? 'Ubah Data Peserta Didik Binaan' : 'Tambah Peserta Didik Binaan'}
                </h2>
                <p class="text-xs opacity-85">Mendukung pencatatan peserta didik lintas tingkat kelas</p>
              </div>
              ${!editing && DB.activeStudents().length ? `<button type="button" class="btn btn-ghost btn-sm" id="gw-pick-homeroom" title="Salin biodata dari daftar kelas ampuan">+ Dari Kelas</button>` : ''}
            </div>

            <form id="gw-mentee-form" class="space-y-3 p-5" autocomplete="off" novalidate>
              <div>
                <label class="label" for="gm-nama">Nama Lengkap Peserta Didik *</label>
                <input class="input" id="gm-nama" name="nama" placeholder="Masukkan nama lengkap peserta didik…" value="${esc(mDefaults.nama || '')}">
              </div>
              <div class="grid grid-cols-3 gap-2.5">
                <div>
                  <label class="label" for="gm-kelas">Kelas *</label>
                  <input class="input font-mono" id="gm-kelas" name="kelas" placeholder="VIII-B" value="${esc(mDefaults.kelas || '')}">
                </div>
                <div>
                  <label class="label" for="gm-gender">L / P *</label>
                  <select class="input" id="gm-gender" name="gender">
                    <option value="L" ${mDefaults.gender === 'L' ? 'selected' : ''}>Laki-laki</option>
                    <option value="P" ${mDefaults.gender === 'P' ? 'selected' : ''}>Perempuan</option>
                  </select>
                </div>
                <div>
                  <label class="label" for="gm-nisn">NISN (Opsional)</label>
                  <input class="input font-mono text-xs" id="gm-nisn" name="nisn" inputmode="numeric" maxlength="10" placeholder="10 digit" value="${esc(mDefaults.nisn || '')}">
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2.5">
                <div>
                  <label class="label" for="gm-ortu">Nama Orang Tua / Wali</label>
                  <input class="input" id="gm-ortu" name="namaOrtu" placeholder="Nama Bapak/Ibu…" value="${esc(mDefaults.namaOrtu || '')}">
                </div>
                <div>
                  <label class="label" for="gm-wa">Nomor WA Orang Tua</label>
                  <input class="input font-mono text-xs" id="gm-wa" name="waOrtu" inputmode="tel" placeholder="0812…" value="${esc(mDefaults.waOrtu || '')}">
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3">
                <div>
                  <label class="label" for="gm-gaya">Gaya Belajar</label>
                  <select class="input" id="gm-gaya" name="gayaBelajar">
                    ${DB.ENUMS.gwProfiles.gayaBelajar.map((g) => `<option ${mDefaults.gayaBelajar === g ? 'selected' : ''}>${g}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="label" for="gm-lvl">Kategori Pendampingan</label>
                  <select class="input" id="gm-lvl" name="tingkatBimbingan">
                    ${DB.ENUMS.gwProfiles.tingkatBimbingan.map((l) => `<option ${mDefaults.tingkatBimbingan === l ? 'selected' : ''}>${l}</option>`).join('')}
                  </select>
                </div>
              </div>

              <div>
                <label class="label" for="gm-minat">Potensi, Minat, Bakat &amp; Cita-cita</label>
                <input class="input" id="gm-minat" name="minatBakat" placeholder="Contoh: Sains, olahraga futsal, desain grafis…" value="${esc(mDefaults.minatBakat || '')}">
              </div>
              <div>
                <label class="label" for="gm-target">Target Pendampingan Semester</label>
                <textarea class="input" id="gm-target" name="targetSemester" rows="2" placeholder="Target capaian akademik maupun karakter yang disepakati…">${esc(mDefaults.targetSemester || '')}</textarea>
              </div>

              <p id="gm-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"></p>
              <div class="flex gap-2 pt-1">
                ${editing ? `<button type="button" class="btn btn-ghost" id="gm-cancel-edit">Batal</button>` : ''}
                <button type="submit" class="btn btn-primary flex-1">${icon('check', 'h-4 w-4')} ${editing ? 'Simpan Perubahan' : 'Tambahkan ke Daftar Binaan'}</button>
              </div>
            </form>
          </section>

          <section class="lg:col-span-7">
            <div class="card mb-3.5 flex flex-col gap-2.5 p-3 sm:flex-row">
              <div class="relative flex-1">
                <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('search', 'h-4 w-4')}</span>
                <input id="gm-q" class="input pl-9 text-xs" type="search" placeholder="Cari nama peserta didik, kelas, atau minat…" value="${esc(view.mQuery)}">
              </div>
              <select id="gm-status" class="input text-xs sm:w-44">
                ${['Aktif', 'Selesai', 'Semua'].map((s) => `<option value="${s}" ${view.mStatusFilter === s ? 'selected' : ''}>Status: ${s}</option>`).join('')}
              </select>
            </div>
            <div id="gm-cards" class="space-y-3.5"></div>
          </section>
        </div>`;

      const cardsHost = pane.querySelector('#gm-cards');
      const drawCards = () => {
        const q = view.mQuery.trim().toLowerCase();
        const rows = DB.all('gwProfiles')
          .filter((m) => (view.mStatusFilter === 'Semua' ? true : m.status === view.mStatusFilter))
          .filter((m) => !q || [m.nama, m.kelas, m.nisn, m.minatBakat].some((v) => String(v || '').toLowerCase().includes(q)))
          .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));

        cardsHost.innerHTML = rows.length ? rows.map((m) => {
          const acc = LEVEL_ACCENT[m.tingkatBimbingan] || LEVEL_ACCENT.Mandiri;
          const nAk = E.filterByScope(DB.byMentee('gwAcademic', m.id), 'semester').length;
          const nKo = E.filterByScope(DB.byMentee('gwCompetency', m.id), 'semester').length;
          const nKl = E.filterByScope(DB.byMentee('gwCollab', m.id), 'semester').length;
          return `
            <article class="card card-hover overflow-hidden ${acc.bar} p-4 ${m.status === 'Selesai' ? 'opacity-75' : ''}">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="flex items-center gap-3">
                  <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${acc.avatar} text-xs font-extrabold text-white shadow-sm">
                    ${esc(initials(m.nama))}
                  </div>
                  <div>
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-base font-extrabold text-slate-900">${esc(m.nama)}</span>
                      <span class="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700 ring-1 ring-inset ring-slate-300">Kelas ${esc(m.kelas)}</span>
                      ${m.status === 'Selesai' ? pill('Selesai') : ''}
                    </div>
                    <div class="mt-0.5 text-xs text-slate-600">
                      ${m.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                      ${m.nisn ? ` · <span class="font-mono">NISN ${esc(m.nisn)}</span>` : ''}
                      ${m.namaOrtu ? ` · Orang Tua: ${esc(m.namaOrtu)}` : ''}
                    </div>
                  </div>
                </div>
                <div class="flex items-center gap-1.5">${pill(m.tingkatBimbingan)}</div>
              </div>

              <div class="mt-3 grid gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs sm:grid-cols-2">
                <div><span class="font-semibold text-slate-500">Gaya Belajar:</span> <b class="text-slate-800">${esc(m.gayaBelajar)}</b></div>
                <div><span class="font-semibold text-slate-500">Catatan Sesi:</span> <b class="text-sky-700">${nAk} Akademik</b> · <b class="text-violet-700">${nKo} Karakter</b> · <b class="text-amber-700">${nKl} Koordinasi</b></div>
                ${m.minatBakat ? `<div class="sm:col-span-2"><span class="font-semibold text-slate-500">Minat dan Bakat:</span> <span class="text-slate-700">${esc(m.minatBakat)}</span></div>` : ''}
                ${m.targetSemester ? `<div class="sm:col-span-2"><span class="font-semibold text-slate-500">Target Semester:</span> <span class="font-medium text-slate-900">${esc(m.targetSemester)}</span></div>` : ''}
              </div>

              <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                ${m.status === 'Aktif' ? `
                  <div class="flex flex-wrap gap-1.5">
                    <button type="button" data-jump="akademik" data-mid="${esc(m.id)}" class="btn btn-soft btn-sm">+ Akademik</button>
                    <button type="button" data-jump="kompetensi" data-mid="${esc(m.id)}" class="btn btn-soft btn-sm">+ Karakter</button>
                    <button type="button" data-jump="kolaborasi" data-mid="${esc(m.id)}" class="btn btn-soft btn-sm">+ Koordinasi</button>
                  </div>` : '<span></span>'}
                <div class="flex flex-wrap gap-1.5">
                  ${isValidWA(m.waOrtu) ? `<a href="https://wa.me/${esc(m.waOrtu)}" target="_blank" rel="noopener" class="btn btn-soft btn-sm" title="Hubungi WhatsApp Orang Tua">${icon('message-circle', 'h-3.5 w-3.5')} WA</a>` : ''}
                  <button type="button" class="btn btn-ghost btn-sm" data-edit-m="${esc(m.id)}">${icon('pencil', 'h-3.5 w-3.5')} Ubah</button>
                  ${m.status === 'Aktif'
                    ? `<button type="button" class="btn btn-warn btn-sm" data-toggle-m="${esc(m.id)}" data-next="Selesai">Selesai</button>`
                    : `<button type="button" class="btn btn-soft btn-sm" data-toggle-m="${esc(m.id)}" data-next="Aktif">Aktifkan</button>`}
                </div>
              </div>
            </article>`;
        }).join('') : `<div class="card">${TW.UI.empty('users', 'Belum terdapat peserta didik binaan pada kategori ini', 'Tambahkan peserta didik binaan melalui formulir di sebelah kiri.')}</div>`;
        TW.UI.refreshIcons();
      };

      pane.querySelector('#gm-nisn').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, ''); });
      pane.querySelector('#gm-q').addEventListener('input', (e) => { view.mQuery = e.target.value; drawCards(); });
      pane.querySelector('#gm-status').addEventListener('change', (e) => { view.mStatusFilter = e.target.value; drawCards(); });
      pane.querySelector('#gm-cancel-edit')?.addEventListener('click', () => { view.editingMenteeId = null; TW.App.render({ keepScroll: true }); });

      pane.querySelector('#gw-pick-homeroom')?.addEventListener('click', () => {
        const list = DB.activeStudents();
        const m = TW.UI.modal({
          title: 'Salin Biodata Peserta Didik Kelas Ampuan',
          headerCls: 'band-brand',
          body: `
            <p class="mb-3 text-xs text-slate-600">Pilih peserta didik untuk mengisi formulir secara otomatis (isian tetap dapat disesuaikan sebelum disimpan):</p>
            <div class="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
              ${list.map((s) => `
                <button type="button" data-pick-s="${esc(s.id)}" class="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs hover:bg-slate-50">
                  <span><b class="text-slate-900">${esc(s.nama)}</b> <span class="font-mono text-slate-500">(${esc(s.nisn)})</span></span>
                  <span class="font-bold text-brand">Pilih</span>
                </button>`).join('')}
            </div>`,
        });
        m.el.addEventListener('click', (ev) => {
          const b = ev.target.closest('[data-pick-s]');
          if (!b) return;
          const s = DB.student(b.dataset.pickS);
          if (s) {
            pane.querySelector('#gm-nama').value = s.nama;
            pane.querySelector('#gm-kelas').value = cfg.kelas || 'VII-A';
            pane.querySelector('#gm-gender').value = s.gender;
            pane.querySelector('#gm-nisn').value = s.nisn;
            pane.querySelector('#gm-ortu').value = s.namaOrtu || '';
            pane.querySelector('#gm-wa').value = s.waOrtu || '';
          }
          m.close();
        });
      });

      pane.querySelector('#gw-sk-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const v = TW.UI.formValues(e.target);
        DB.saveSettings({ nomorSkGuruWali: v.nomorSkGuruWali.trim(), tanggalSkGuruWali: v.tanggalSkGuruWali });
        TW.UI.toast('Nomor dan tanggal SK Guru Wali berhasil disimpan.');
        TW.App.render({ keepScroll: true });
      });

      pane.querySelector('#gw-mentee-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = pane.querySelector('#gm-err');
        const v = TW.UI.formValues(e.target);
        try {
          if (editing) {
            DB.updateMentee(editing.id, v);
            view.editingMenteeId = null;
            TW.UI.toast('Data peserta didik binaan diperbarui.');
          } else {
            DB.addMentee(v);
            TW.UI.toast('Peserta didik binaan berhasil ditambahkan.');
          }
          TW.App.render({ keepScroll: true });
        } catch (ex) {
          err.textContent = ex.message;
          err.classList.remove('hidden');
        }
      });

      cardsHost.addEventListener('click', (e) => {
        const jump = e.target.closest('[data-jump]');
        if (jump) {
          view.tab = jump.dataset.jump;
          TW.App.render({ menteeId: jump.dataset.mid, keepScroll: false });
          return;
        }
        const ed = e.target.closest('[data-edit-m]');
        if (ed) {
          view.editingMenteeId = ed.dataset.editM;
          TW.App.render({ keepScroll: false });
          return;
        }
        const tg = e.target.closest('[data-toggle-m]');
        if (tg) {
          DB.setMenteeStatus(tg.dataset.toggleM, tg.dataset.next);
          TW.UI.toast(`Status peserta didik binaan diubah menjadi ${tg.dataset.next}.`, 'info');
          TW.App.render({ keepScroll: true });
        }
      });

      drawCards();
    }

    /* =================================================================
     * TAB 2: PENDAMPINGAN AKADEMIK
     * ================================================================= */
    function renderAkademik() {
      const editing = view.editingAkId ? DB.byId('gwAcademic', view.editingAkId) : null;
      const def = editing || {
        menteeId: params.menteeId || '',
        tanggal: defDate,
        status: 'Pantau',
        mapel: '',
        kendala: '',
        tindakLanjut: '',
      };

      pane.innerHTML = `
        <div class="grid gap-5 lg:grid-cols-12">
          <section class="card h-fit overflow-hidden lg:col-span-5">
            <div class="${editing ? 'band-amber' : 'band-brand'} px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">
                ${icon(editing ? 'pencil' : 'book-marked', 'h-4 w-4')}
                ${editing ? 'Ubah Catatan Pendampingan Akademik' : 'Catat Pendampingan Akademik'}
              </h2>
              <p class="text-xs opacity-85">Pemantauan ketuntasan belajar dan penanganan kendala mata pelajaran</p>
            </div>
            <form id="gwa-form" class="space-y-3 p-5" novalidate>
              <div><label class="label" for="gwa-mid">Peserta Didik Binaan *</label><select class="input" id="gwa-mid" name="menteeId">${menteeOptions({ selectedId: def.menteeId })}</select></div>
              <div class="grid grid-cols-2 gap-3">
                <div><label class="label" for="gwa-tgl">Tanggal *</label><input class="input font-mono text-xs" type="date" id="gwa-tgl" name="tanggal" value="${esc(def.tanggal)}"></div>
                <div><label class="label" for="gwa-st">Status</label><select class="input" id="gwa-st" name="status"><option ${def.status === 'Pantau' ? 'selected' : ''}>Pantau</option><option ${def.status === 'Tuntas' ? 'selected' : ''}>Tuntas</option></select></div>
              </div>
              <div><label class="label" for="gwa-mapel">Mata Pelajaran / Fokus Akademik *</label><input class="input" id="gwa-mapel" name="mapel" placeholder="Contoh: Matematika, Bahasa Inggris…" value="${esc(def.mapel)}"></div>
              <div><label class="label" for="gwa-kdl">Capaian / Kendala Belajar *</label><textarea class="input" id="gwa-kdl" name="kendala" rows="3" placeholder="Uraikan perkembangan nilai, tugas tertunda, atau kendala materi…">${esc(def.kendala)}</textarea></div>
              <div><label class="label" for="gwa-tl">Strategi Bimbingan &amp; Rencana Tindak Lanjut *</label><textarea class="input" id="gwa-tl" name="tindakLanjut" rows="3" placeholder="Langkah perbaikan belajar bersama peserta didik…">${esc(def.tindakLanjut)}</textarea></div>
              <p id="gwa-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"></p>
              <div class="flex gap-2">
                ${editing ? `<button type="button" class="btn btn-ghost" id="gwa-cancel">Batal</button>` : ''}
                <button type="submit" class="btn btn-primary flex-1">${icon('save', 'h-4 w-4')} ${editing ? 'Simpan Perubahan' : 'Simpan Catatan Akademik'}</button>
              </div>
            </form>
          </section>

          <section class="lg:col-span-7">
            <div class="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-xs font-bold uppercase tracking-wider text-slate-700">Riwayat Pendampingan Akademik (${akAll.length})</h2>
              <div class="tab-bar" id="gwa-tabs">
                ${['Semua', 'Pantau', 'Tuntas'].map((f) => `<button type="button" class="tab ${view.akFilter === f ? 'active' : ''}" data-f="${f}">${f}</button>`).join('')}
              </div>
            </div>
            <div id="gwa-list" class="space-y-3"></div>
          </section>
        </div>`;

      const list = pane.querySelector('#gwa-list');
      const draw = () => {
        const rows = sortDesc(E.filterByScope(DB.all('gwAcademic'), view.scope)).filter((r) => view.akFilter === 'Semua' || r.status === view.akFilter);
        list.innerHTML = rows.length ? rows.map((r) => `
          <article class="card card-hover border-l-4 ${r.status === 'Pantau' ? 'border-l-amber-500' : 'border-l-sky-500'} p-4 ${view.editingAkId === r.id ? 'ring-2 ring-amber-400' : ''}">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div class="font-bold text-slate-900">${E.menteeHTML(r.menteeId)}</div>
                <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span>${esc(fmtDate(r.tanggal, true))}</span>
                  <span class="rounded-md bg-sky-50 px-2 py-0.5 font-bold text-sky-800">${esc(r.mapel)}</span>
                </div>
              </div>
              ${pill(r.status)}
            </div>
            <div class="mt-3 grid gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed">
              <div><span class="font-bold uppercase tracking-wider text-slate-500">Kendala / Temuan:</span> <span class="text-slate-700">${esc(r.kendala)}</span></div>
              <div><span class="font-bold uppercase tracking-wider text-brand">Rencana Tindak Lanjut:</span> <span class="font-medium text-slate-800">${esc(r.tindakLanjut)}</span></div>
            </div>
            <div class="mt-3 flex flex-wrap justify-end gap-1.5 border-t border-slate-100 pt-2.5">
              ${r.status === 'Pantau' ? `<button type="button" class="btn btn-soft btn-sm" data-done="${esc(r.id)}">${icon('check', 'h-3.5 w-3.5')} Tandai Tuntas</button>` : ''}
              <button type="button" class="btn btn-ghost btn-sm" data-edit="${esc(r.id)}">${icon('pencil', 'h-3.5 w-3.5')} Ubah</button>
              <button type="button" class="btn btn-danger-soft btn-sm" data-del="${esc(r.id)}" title="Hapus catatan">${icon('trash-2', 'h-3.5 w-3.5')}</button>
            </div>
          </article>`).join('') : `<div class="card">${TW.UI.empty('book-marked', 'Belum terdapat catatan pendampingan akademik pada kategori ini.')}</div>`;
        TW.UI.refreshIcons();
      };

      pane.querySelector('#gwa-cancel')?.addEventListener('click', () => { view.editingAkId = null; TW.App.render({ keepScroll: true }); });
      pane.querySelector('#gwa-tabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-f]');
        if (!b) return;
        view.akFilter = b.dataset.f;
        pane.querySelectorAll('#gwa-tabs .tab').forEach((t) => t.classList.toggle('active', t === b));
        draw();
      });
      list.addEventListener('click', async (e) => {
        const doneBtn = e.target.closest('[data-done]');
        if (doneBtn) {
          DB.update('gwAcademic', doneBtn.dataset.done, { status: 'Tuntas' });
          TW.UI.toast('Status pendampingan akademik diubah menjadi Tuntas.');
          TW.App.render({ keepScroll: true });
          return;
        }
        const editBtn = e.target.closest('[data-edit]');
        if (editBtn) {
          view.editingAkId = editBtn.dataset.edit;
          TW.App.render({ keepScroll: false });
          return;
        }
        const delBtn = e.target.closest('[data-del]');
        if (delBtn) {
          const ok = await TW.UI.confirm({ title: 'Hapus Catatan Akademik', message: 'Catatan pendampingan akademik ini akan dihapus secara permanen.', confirmText: 'Ya, Hapus', danger: true });
          if (ok) {
            if (view.editingAkId === delBtn.dataset.del) view.editingAkId = null;
            DB.remove('gwAcademic', delBtn.dataset.del);
            TW.UI.toast('Catatan akademik telah dihapus.', 'info');
            TW.App.render({ keepScroll: true });
          }
        }
      });
      pane.querySelector('#gwa-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = pane.querySelector('#gwa-err');
        const v = TW.UI.formValues(e.target);
        try {
          if (!v.menteeId) throw new Error('Peserta didik binaan wajib dipilih (tambahkan pada Tab 1 apabila belum tersedia).');
          if (!v.mapel.trim() || !v.kendala.trim() || !v.tindakLanjut.trim()) throw new Error('Mata pelajaran, kendala, dan rencana tindak lanjut wajib diisi.');
          const payload = { ...v, mapel: v.mapel.trim(), kendala: v.kendala.trim(), tindakLanjut: v.tindakLanjut.trim() };
          if (editing) {
            DB.update('gwAcademic', editing.id, payload);
            view.editingAkId = null;
            TW.UI.toast('Catatan akademik berhasil diperbarui.');
          } else {
            DB.insert('gwAcademic', payload);
            TW.UI.toast('Catatan akademik berhasil disimpan.');
          }
          TW.App.render({ keepScroll: true });
        } catch (ex) {
          err.textContent = ex.message;
          err.classList.remove('hidden');
        }
      });
      draw();
    }

    /* =================================================================
     * TAB 3: PENGEMBANGAN KOMPETENSI, MINAT & KARAKTER
     * ================================================================= */
    function renderKompetensi() {
      const ASPECT_BORDER = {
        'Minat & Bakat': 'border-l-fuchsia-500',
        'Karakter & Disiplin': 'border-l-emerald-500',
        'Sosial-Emosional': 'border-l-violet-500',
        'Karier & Studi Lanjut': 'border-l-sky-500',
      };
      const editing = view.editingKoId ? DB.byId('gwCompetency', view.editingKoId) : null;
      const def = editing || {
        menteeId: params.menteeId || '',
        tanggal: defDate,
        aspek: DB.ENUMS.gwCompetency.aspek[0],
        kegiatan: '',
        capaian: '',
      };

      pane.innerHTML = `
        <div class="grid gap-5 lg:grid-cols-12">
          <section class="card h-fit overflow-hidden lg:col-span-5">
            <div class="${editing ? 'band-amber' : 'band-brand'} px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">
                ${icon(editing ? 'pencil' : 'sparkles', 'h-4 w-4')}
                ${editing ? 'Ubah Catatan Pembinaan' : 'Catat Pembinaan Minat & Karakter'}
              </h2>
              <p class="text-xs opacity-85">Pengembangan potensi diri, sosial-emosional, dan perencanaan studi lanjut</p>
            </div>
            <form id="gwc-form" class="space-y-3 p-5" novalidate>
              <div><label class="label" for="gwc-mid">Peserta Didik Binaan *</label><select class="input" id="gwc-mid" name="menteeId">${menteeOptions({ selectedId: def.menteeId })}</select></div>
              <div class="grid grid-cols-2 gap-3">
                <div><label class="label" for="gwc-tgl">Tanggal *</label><input class="input font-mono text-xs" type="date" id="gwc-tgl" name="tanggal" value="${esc(def.tanggal)}"></div>
                <div>
                  <label class="label" for="gwc-asp">Aspek Pengembangan</label>
                  <select class="input" id="gwc-asp" name="aspek">
                    ${DB.ENUMS.gwCompetency.aspek.map((a) => `<option ${def.aspek === a ? 'selected' : ''}>${a}</option>`).join('')}
                  </select>
                </div>
              </div>
              <div><label class="label" for="gwc-keg">Kegiatan Bimbingan *</label><textarea class="input" id="gwc-keg" name="kegiatan" rows="3" placeholder="Contoh: Konsultasi ekstrakurikuler, pembiasaan disiplin positif…">${esc(def.kegiatan)}</textarea></div>
              <div><label class="label" for="gwc-cap">Capaian / Perkembangan *</label><textarea class="input" id="gwc-cap" name="capaian" rows="2" placeholder="Hasil perkembangan, karya, atau komitmen peserta didik…">${esc(def.capaian)}</textarea></div>
              <p id="gwc-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"></p>
              <div class="flex gap-2">
                ${editing ? `<button type="button" class="btn btn-ghost" id="gwc-cancel">Batal</button>` : ''}
                <button type="submit" class="btn btn-primary flex-1">${icon('save', 'h-4 w-4')} ${editing ? 'Simpan Perubahan' : 'Simpan Catatan'}</button>
              </div>
            </form>
          </section>

          <section class="lg:col-span-7">
            <div class="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-xs font-bold uppercase tracking-wider text-slate-700">Riwayat Minat, Bakat &amp; Karakter (${koAll.length})</h2>
              <select class="input text-xs sm:w-56" id="gwc-filter">
                <option value="">Semua Aspek Pengembangan</option>
                ${DB.ENUMS.gwCompetency.aspek.map((a) => `<option value="${a}" ${view.koFilter === a ? 'selected' : ''}>${a}</option>`).join('')}
              </select>
            </div>
            <div id="gwc-list" class="space-y-3"></div>
          </section>
        </div>`;

      const list = pane.querySelector('#gwc-list');
      const draw = () => {
        const rows = sortDesc(E.filterByScope(DB.all('gwCompetency'), view.scope)).filter((r) => !view.koFilter || r.aspek === view.koFilter);
        list.innerHTML = rows.length ? rows.map((r) => `
          <article class="card card-hover border-l-4 ${ASPECT_BORDER[r.aspek] || 'border-l-violet-500'} p-4 ${view.editingKoId === r.id ? 'ring-2 ring-amber-400' : ''}">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div class="font-bold text-slate-900">${E.menteeHTML(r.menteeId)}</div>
                <div class="mt-0.5 text-xs text-slate-600">${esc(fmtDate(r.tanggal, true))}</div>
              </div>
              ${pill(r.aspek)}
            </div>
            <div class="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed">
              <p class="text-slate-700"><b class="text-slate-900">Kegiatan:</b> ${esc(r.kegiatan)}</p>
              <p class="mt-1.5 text-slate-800"><b class="text-brand">Capaian:</b> ${esc(r.capaian)}</p>
            </div>
            <div class="mt-3 flex justify-end gap-1.5 border-t border-slate-100 pt-2.5">
              <button type="button" class="btn btn-ghost btn-sm" data-edit="${esc(r.id)}">${icon('pencil', 'h-3.5 w-3.5')} Ubah</button>
              <button type="button" class="btn btn-danger-soft btn-sm" data-del="${esc(r.id)}" title="Hapus catatan">${icon('trash-2', 'h-3.5 w-3.5')}</button>
            </div>
          </article>`).join('') : `<div class="card">${TW.UI.empty('sparkles', 'Belum terdapat catatan pembinaan minat dan karakter.')}</div>`;
        TW.UI.refreshIcons();
      };

      pane.querySelector('#gwc-cancel')?.addEventListener('click', () => { view.editingKoId = null; TW.App.render({ keepScroll: true }); });
      pane.querySelector('#gwc-filter').addEventListener('change', (e) => { view.koFilter = e.target.value; draw(); });
      list.addEventListener('click', async (e) => {
        const editBtn = e.target.closest('[data-edit]');
        if (editBtn) { view.editingKoId = editBtn.dataset.edit; TW.App.render({ keepScroll: false }); return; }
        const delBtn = e.target.closest('[data-del]');
        if (delBtn) {
          const ok = await TW.UI.confirm({ title: 'Hapus Catatan Pembinaan', message: 'Catatan minat dan karakter ini akan dihapus secara permanen.', confirmText: 'Ya, Hapus', danger: true });
          if (ok) {
            if (view.editingKoId === delBtn.dataset.del) view.editingKoId = null;
            DB.remove('gwCompetency', delBtn.dataset.del);
            TW.UI.toast('Catatan pembinaan telah dihapus.', 'info');
            TW.App.render({ keepScroll: true });
          }
        }
      });
      pane.querySelector('#gwc-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = pane.querySelector('#gwc-err');
        const v = TW.UI.formValues(e.target);
        try {
          if (!v.menteeId) throw new Error('Peserta didik binaan wajib dipilih.');
          if (!v.kegiatan.trim() || !v.capaian.trim()) throw new Error('Kegiatan bimbingan dan capaian peserta didik wajib diisi.');
          const payload = { ...v, kegiatan: v.kegiatan.trim(), capaian: v.capaian.trim() };
          if (editing) {
            DB.update('gwCompetency', editing.id, payload);
            view.editingKoId = null;
            TW.UI.toast('Catatan pembinaan berhasil diperbarui.');
          } else {
            DB.insert('gwCompetency', payload);
            TW.UI.toast('Catatan pembinaan berhasil disimpan.');
          }
          TW.App.render({ keepScroll: true });
        } catch (ex) {
          err.textContent = ex.message;
          err.classList.remove('hidden');
        }
      });
      draw();
    }

    /* =================================================================
     * TAB 4: KOORDINASI & MEDIASI LINTAS PIHAK
     * ================================================================= */
    function renderKolaborasi() {
      const editing = view.editingKlId ? DB.byId('gwCollab', view.editingKlId) : null;
      const def = editing || {
        menteeId: params.menteeId || '',
        tanggal: defDate,
        mitra: DB.ENUMS.gwCollab.mitra[0],
        pokokBahasan: '',
        tindakLanjut: '',
        status: 'Proses',
      };

      pane.innerHTML = `
        <div class="grid gap-5 lg:grid-cols-12">
          <section class="card h-fit overflow-hidden lg:col-span-5">
            <div class="${editing ? 'band-amber' : 'band-brand'} px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">
                ${icon(editing ? 'pencil' : 'network', 'h-4 w-4')}
                ${editing ? 'Ubah Log Koordinasi' : 'Catat Koordinasi & Mediasi'}
              </h2>
              <p class="text-xs opacity-85">Koordinasi bersama Guru Mata Pelajaran, Guru BK, Wali Kelas, dan Orang Tua</p>
            </div>
            <form id="gwkl-form" class="space-y-3 p-5" novalidate>
              <div><label class="label" for="gwkl-mid">Peserta Didik Binaan *</label><select class="input" id="gwkl-mid" name="menteeId">${menteeOptions({ selectedId: def.menteeId })}</select></div>
              <div class="grid grid-cols-2 gap-3">
                <div><label class="label" for="gwkl-tgl">Tanggal *</label><input class="input font-mono text-xs" type="date" id="gwkl-tgl" name="tanggal" value="${esc(def.tanggal)}"></div>
                <div>
                  <label class="label" for="gwkl-mitra">Pihak Mitra</label>
                  <select class="input" id="gwkl-mitra" name="mitra">
                    ${DB.ENUMS.gwCollab.mitra.map((m) => `<option ${def.mitra === m ? 'selected' : ''}>${m}</option>`).join('')}
                  </select>
                </div>
              </div>
              <div><label class="label" for="gwkl-pokok">Pokok Bahasan / Permasalahan *</label><textarea class="input" id="gwkl-pokok" name="pokokBahasan" rows="2" placeholder="Hal yang dikoordinasikan…">${esc(def.pokokBahasan)}</textarea></div>
              <div><label class="label" for="gwkl-tl">Kesepakatan Tindak Lanjut *</label><textarea class="input" id="gwkl-tl" name="tindakLanjut" rows="2" placeholder="Langkah tindak lanjut bersama yang disepakati…">${esc(def.tindakLanjut)}</textarea></div>
              <div><label class="label" for="gwkl-st">Status Penanganan</label><select class="input" id="gwkl-st" name="status"><option ${def.status === 'Proses' ? 'selected' : ''}>Proses</option><option ${def.status === 'Selesai' ? 'selected' : ''}>Selesai</option></select></div>
              <p id="gwkl-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"></p>
              <div class="flex gap-2">
                ${editing ? `<button type="button" class="btn btn-ghost" id="gwkl-cancel">Batal</button>` : ''}
                <button type="submit" class="btn btn-primary flex-1">${icon('save', 'h-4 w-4')} ${editing ? 'Simpan Perubahan' : 'Simpan Log Koordinasi'}</button>
              </div>
            </form>
          </section>

          <section class="lg:col-span-7">
            <div class="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-xs font-bold uppercase tracking-wider text-slate-700">Log Koordinasi &amp; Rujukan (${klAll.length})</h2>
              <div class="tab-bar" id="gwkl-tabs">
                ${['Semua', 'Proses', 'Selesai'].map((f) => `<button type="button" class="tab ${view.klFilter === f ? 'active' : ''}" data-f="${f}">${f}</button>`).join('')}
              </div>
            </div>
            <div id="gwkl-list" class="space-y-3"></div>
          </section>
        </div>`;

      const list = pane.querySelector('#gwkl-list');
      const draw = () => {
        const rows = sortDesc(E.filterByScope(DB.all('gwCollab'), view.scope)).filter((r) => view.klFilter === 'Semua' || r.status === view.klFilter);
        list.innerHTML = rows.length ? rows.map((r) => {
          const m = DB.mentee(r.menteeId);
          return `
            <article class="card card-hover border-l-4 ${r.status === 'Proses' ? 'border-l-amber-500' : 'border-l-emerald-500'} p-4 ${view.editingKlId === r.id ? 'ring-2 ring-amber-400' : ''}">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div class="font-bold text-slate-900">${E.menteeHTML(r.menteeId)}</div>
                  <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span>${esc(fmtDate(r.tanggal, true))}</span>
                    <span class="rounded-md bg-amber-100 px-2 py-0.5 font-bold text-amber-900">${esc(r.mitra)}</span>
                  </div>
                </div>
                ${pill(r.status)}
              </div>
              <div class="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                <p><b class="text-slate-900">Pokok Bahasan:</b> ${esc(r.pokokBahasan)}</p>
                <p class="mt-1.5"><b class="text-brand">Tindak Lanjut:</b> ${esc(r.tindakLanjut)}</p>
              </div>
              <div class="mt-3 flex flex-wrap justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                ${m && isValidWA(m.waOrtu) ? `<a href="https://wa.me/${esc(m.waOrtu)}" target="_blank" rel="noopener" class="btn btn-soft btn-sm">${icon('message-circle', 'h-3.5 w-3.5')} Hubungi Orang Tua</a>` : ''}
                ${r.status === 'Proses' ? `<button type="button" class="btn btn-soft btn-sm" data-done="${esc(r.id)}">${icon('check', 'h-3.5 w-3.5')} Tandai Selesai</button>` : ''}
                <button type="button" class="btn btn-ghost btn-sm" data-edit="${esc(r.id)}">${icon('pencil', 'h-3.5 w-3.5')} Ubah</button>
                <button type="button" class="btn btn-danger-soft btn-sm" data-del="${esc(r.id)}" title="Hapus catatan">${icon('trash-2', 'h-3.5 w-3.5')}</button>
              </div>
            </article>`;
        }).join('') : `<div class="card">${TW.UI.empty('network', 'Belum terdapat log koordinasi pada kategori ini.')}</div>`;
        TW.UI.refreshIcons();
      };

      pane.querySelector('#gwkl-cancel')?.addEventListener('click', () => { view.editingKlId = null; TW.App.render({ keepScroll: true }); });
      pane.querySelector('#gwkl-tabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-f]');
        if (!b) return;
        view.klFilter = b.dataset.f;
        pane.querySelectorAll('#gwkl-tabs .tab').forEach((t) => t.classList.toggle('active', t === b));
        draw();
      });
      list.addEventListener('click', async (e) => {
        const doneBtn = e.target.closest('[data-done]');
        if (doneBtn) {
          DB.update('gwCollab', doneBtn.dataset.done, { status: 'Selesai' });
          TW.UI.toast('Status koordinasi diubah menjadi Selesai.');
          TW.App.render({ keepScroll: true });
          return;
        }
        const editBtn = e.target.closest('[data-edit]');
        if (editBtn) { view.editingKlId = editBtn.dataset.edit; TW.App.render({ keepScroll: false }); return; }
        const delBtn = e.target.closest('[data-del]');
        if (delBtn) {
          const ok = await TW.UI.confirm({ title: 'Hapus Log Koordinasi', message: 'Catatan koordinasi ini akan dihapus secara permanen.', confirmText: 'Ya, Hapus', danger: true });
          if (ok) {
            if (view.editingKlId === delBtn.dataset.del) view.editingKlId = null;
            DB.remove('gwCollab', delBtn.dataset.del);
            TW.UI.toast('Log koordinasi telah dihapus.', 'info');
            TW.App.render({ keepScroll: true });
          }
        }
      });
      pane.querySelector('#gwkl-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = pane.querySelector('#gwkl-err');
        const v = TW.UI.formValues(e.target);
        try {
          if (!v.menteeId) throw new Error('Peserta didik binaan wajib dipilih.');
          if (!v.pokokBahasan.trim() || !v.tindakLanjut.trim()) throw new Error('Pokok bahasan dan kesepakatan tindak lanjut wajib diisi.');
          const payload = { ...v, pokokBahasan: v.pokokBahasan.trim(), tindakLanjut: v.tindakLanjut.trim() };
          if (editing) {
            DB.update('gwCollab', editing.id, payload);
            view.editingKlId = null;
            TW.UI.toast('Log koordinasi berhasil diperbarui.');
          } else {
            DB.insert('gwCollab', payload);
            TW.UI.toast('Log koordinasi berhasil disimpan.');
          }
          TW.App.render({ keepScroll: true });
        } catch (ex) {
          err.textContent = ex.message;
          err.classList.remove('hidden');
        }
      });
      draw();
    }

    /* =================================================================
     * TAB 5: PROGRAM KERJA & BUKTI FISIK KINERJA 2 JP
     * ================================================================= */
    function renderLaporan() {
      const doneProg = progAll.filter((p) => p.status === 'Terlaksana').length;
      const pctProg = progAll.length ? Math.round((doneProg / progAll.length) * 100) : 0;
      const skInfo = cfg.nomorSkGuruWali
        ? `SK Kepala Sekolah Nomor: <b>${esc(cfg.nomorSkGuruWali)}</b>${cfg.tanggalSkGuruWali ? ` tanggal ${esc(fmtLongDate(cfg.tanggalSkGuruWali))}` : ''}`
        : 'Nomor SK belum diatur (lengkapi pada Tab 1)';

      pane.innerHTML = `
        <div class="no-print card mb-5 overflow-hidden">
          <div class="band-brand flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div>
              <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('award', 'h-4 w-4')} Portofolio Bukti Dukung Kinerja Guru Wali (2 JP)</h2>
              <p class="text-xs opacity-85">Dokumen resmi ber-Kop Surat untuk Pengelolaan Kinerja serta pelaporan kepada Kepala Satuan Pendidikan</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="btn btn-ghost btn-sm" id="gwp-add">${icon('plus', 'h-3.5 w-3.5')} Tambah Program</button>
              <button type="button" class="btn btn-primary btn-sm" id="gwp-print">${icon('printer', 'h-3.5 w-3.5')} Cetak Laporan (PDF)</button>
            </div>
          </div>
          <div class="flex items-center gap-4 px-5 py-3 text-xs">
            <span class="font-bold text-slate-700">Keterlaksanaan Program:</span>
            <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full" style="width:${pctProg}%;background:var(--brand)"></div>
            </div>
            <span class="font-mono font-bold text-brand">${doneProg}/${progAll.length} (${pctProg}%)</span>
          </div>
        </div>

        <div class="card p-5 sm:p-8">
          ${letterheadHTML(cfg, {
            docTitle: `Laporan Pelaksanaan Tugas Pendampingan Guru Wali (${sem.label})`,
            docSubtitle: `${skInfo} · Periode: <b>${esc(sem.rangeLabel)}</b> (${esc(sem.formalLabel)})`,
          })}

          <h3 class="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">I. Matriks Program Kerja Pendampingan Guru Wali (${esc(sem.label)})</h3>
          <div class="scroll-x mb-6">
            <table class="tbl">
              <thead>
                <tr>
                  <th class="w-10 text-center">No</th>
                  <th>Periode &amp; Jadwal</th>
                  <th>Uraian Kegiatan Program</th>
                  <th>Lingkup Tugas</th>
                  <th>Bukti Fisik</th>
                  <th>Realisasi</th>
                  <th class="no-print text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody id="gwp-tbody">
                ${progAll.map((p, idx) => `
                  <tr>
                    <td class="text-center font-mono text-xs">${idx + 1}</td>
                    <td class="whitespace-nowrap text-xs"><b>${esc(p.periode)}</b><div class="text-slate-600">${esc(p.jadwal)}</div></td>
                    <td class="text-xs font-medium text-slate-800">${esc(p.kegiatan)}</td>
                    <td class="whitespace-nowrap text-xs">${esc(p.tupoksi)}</td>
                    <td class="text-xs text-slate-600">${esc(p.buktiFisik)}</td>
                    <td>${pill(p.status)}</td>
                    <td class="no-print whitespace-nowrap text-right">
                      <button type="button" class="btn btn-ghost btn-sm" data-cycle="${esc(p.id)}" title="Ubah status realisasi">${icon('refresh-cw', 'h-3 w-3')}</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-edit-prog="${esc(p.id)}" title="Ubah program">${icon('pencil', 'h-3 w-3')}</button>
                      <button type="button" class="btn btn-danger-soft btn-sm" data-del-prog="${esc(p.id)}" title="Hapus program">${icon('trash-2', 'h-3 w-3')}</button>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>

          <h3 class="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">II. Rekapitulasi Pendampingan Peserta Didik Binaan</h3>
          <div class="scroll-x">
            <table class="tbl">
              <thead>
                <tr>
                  <th class="w-10 text-center">No</th>
                  <th>NISN</th>
                  <th>Nama Peserta Didik Binaan</th>
                  <th>Kelas</th>
                  <th>Gaya Belajar &amp; Kategori</th>
                  <th class="text-center">Akademik</th>
                  <th class="text-center">Minat/Karakter</th>
                  <th class="text-center">Koordinasi</th>
                </tr>
              </thead>
              <tbody>
                ${activeMentees.length ? activeMentees.map((m, i) => `
                  <tr>
                    <td class="text-center font-mono text-xs">${i + 1}</td>
                    <td class="font-mono text-xs">${esc(m.nisn || '-')}</td>
                    <td class="font-semibold text-slate-900">${esc(m.nama)}</td>
                    <td class="font-mono text-xs font-semibold">${esc(m.kelas)}</td>
                    <td class="text-xs">${esc(m.gayaBelajar)} · <b>${esc(m.tingkatBimbingan)}</b></td>
                    <td class="text-center font-mono text-xs">${E.filterByScope(DB.byMentee('gwAcademic', m.id), sem.id).length}</td>
                    <td class="text-center font-mono text-xs">${E.filterByScope(DB.byMentee('gwCompetency', m.id), sem.id).length}</td>
                    <td class="text-center font-mono text-xs">${E.filterByScope(DB.byMentee('gwCollab', m.id), sem.id).length}</td>
                  </tr>`).join('') : `<tr><td colspan="8" class="py-6 text-center text-xs text-slate-500">Belum terdapat peserta didik binaan berstatus Aktif pada Tab 1.</td></tr>`}
              </tbody>
            </table>
          </div>

          ${signatureBlockHTML(cfg, { rightRole: 'Guru Wali' })}
        </div>`;

      function openProgramModal(editId = null) {
        const existing = editId ? DB.byId('gwPrograms', editId) : null;
        const def = existing || {
          semester: sem.id,
          periode: '', jadwal: '',
          tupoksi: DB.ENUMS.gwPrograms.tupoksi[0],
          status: DB.ENUMS.gwPrograms.status[0],
          kegiatan: '', buktiFisik: '',
        };
        const m = TW.UI.modal({
          title: existing ? 'Ubah Agenda Program Kerja Guru Wali' : `Tambah Agenda Program (${esc(sem.label)})`,
          headerCls: existing ? 'band-amber' : 'band-brand',
          body: `
            <form id="gwp-form" class="grid gap-3" novalidate>
              <div class="grid grid-cols-3 gap-3">
                <div>
                  <label class="label" for="p-sem">Semester</label>
                  <select class="input" id="p-sem" name="semester">
                    <option value="Ganjil" ${(def.semester || 'Ganjil') === 'Ganjil' ? 'selected' : ''}>Semester Ganjil</option>
                    <option value="Genap" ${def.semester === 'Genap' ? 'selected' : ''}>Semester Genap</option>
                  </select>
                </div>
                <div><label class="label" for="p-per">Periode *</label><input class="input" id="p-per" name="periode" placeholder="Contoh: Tengah Semester" value="${esc(def.periode)}"></div>
                <div><label class="label" for="p-jdw">Jadwal Pelaksanaan *</label><input class="input" id="p-jdw" name="jadwal" placeholder="Contoh: Oktober / Maret" value="${esc(def.jadwal)}"></div>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="label" for="p-tup">Lingkup Tugas</label>
                  <select class="input" id="p-tup" name="tupoksi">${DB.ENUMS.gwPrograms.tupoksi.map((t) => `<option ${def.tupoksi === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
                </div>
                <div>
                  <label class="label" for="p-sts">Status Realisasi</label>
                  <select class="input" id="p-sts" name="status">${DB.ENUMS.gwPrograms.status.map((s) => `<option ${def.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
                </div>
              </div>
              <div><label class="label" for="p-keg">Uraian Kegiatan Program *</label><textarea class="input" id="p-keg" name="kegiatan" rows="2">${esc(def.kegiatan)}</textarea></div>
              <div><label class="label" for="p-bkt">Bukti Fisik / Dokumen Pendukung *</label><input class="input" id="p-bkt" name="buktiFisik" placeholder="Contoh: Rekap Hasil Konsultasi & Daftar Hadir" value="${esc(def.buktiFisik)}"></div>
              <p id="p-err" class="hidden rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700"></p>
            </form>`,
          footer: `<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="submit" form="gwp-form" class="btn btn-primary">Simpan Program</button>`,
        });
        m.$('#gwp-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const v = TW.UI.formValues(e.target);
          try {
            if (!v.periode.trim() || !v.jadwal.trim() || !v.kegiatan.trim() || !v.buktiFisik.trim()) {
              throw new Error('Seluruh kolom program kerja wajib diisi.');
            }
            const payload = {
              semester: v.semester === 'Genap' ? 'Genap' : 'Ganjil',
              periode: v.periode.trim(), jadwal: v.jadwal.trim(),
              tupoksi: v.tupoksi, status: v.status,
              kegiatan: v.kegiatan.trim(), buktiFisik: v.buktiFisik.trim(),
            };
            if (existing) {
              DB.update('gwPrograms', existing.id, payload);
              TW.UI.toast('Agenda program kerja diperbarui.');
            } else {
              DB.insert('gwPrograms', payload);
              TW.UI.toast('Agenda program kerja berhasil ditambahkan.');
            }
            m.close();
            TW.App.render({ keepScroll: true });
          } catch (ex) {
            const err = m.$('#p-err');
            err.textContent = ex.message;
            err.classList.remove('hidden');
          }
        });
      }

      pane.querySelector('#gwp-print').addEventListener('click', () => printDoc('landscape'));
      pane.querySelector('#gwp-add').addEventListener('click', () => openProgramModal(null));

      pane.querySelector('#gwp-tbody').addEventListener('click', async (e) => {
        const cyc = e.target.closest('[data-cycle]');
        if (cyc) {
          const order = ['Terencana', 'Berjalan', 'Terlaksana'];
          const item = progAll.find((x) => x.id === cyc.dataset.cycle);
          if (!item) return;
          const next = order[(order.indexOf(item.status) + 1) % order.length];
          DB.update('gwPrograms', item.id, { status: next });
          TW.App.render({ keepScroll: true });
          return;
        }
        const ed = e.target.closest('[data-edit-prog]');
        if (ed) return openProgramModal(ed.dataset.editProg);
        const del = e.target.closest('[data-del-prog]');
        if (del) {
          const ok = await TW.UI.confirm({ title: 'Hapus Agenda Program Kerja', message: 'Baris program kerja ini akan dihapus secara permanen.', confirmText: 'Ya, Hapus', danger: true });
          if (ok) {
            DB.removeProgram(del.dataset.delProg);
            TW.UI.toast('Agenda program kerja telah dihapus.', 'info');
            TW.App.render({ keepScroll: true });
          }
        }
      });
    }

    if (view.tab === 'akademik') renderAkademik();
    else if (view.tab === 'kompetensi') renderKompetensi();
    else if (view.tab === 'kolaborasi') renderKolaborasi();
    else if (view.tab === 'laporan') renderLaporan();
    else renderPemetaan();
  },
};
