/* Data Induk Siswa — Pengelolaan Biodata, Profil Lengkap Peserta Didik, & Impor Massal */
window.TW = window.TW || {};
TW.Views = TW.Views || {};

/* ===================== MODAL PROFIL LENGKAP PESERTA DIDIK ===================== */
TW.Profile = (() => {
  const { esc, fmtDate, fmtTTL, calcAge, sortDesc, initials } = TW.Utils;
  const { icon, pill, attPill } = TW.UI;
  const DB = TW.DB;
  const E = TW.Engine;

  function open(studentId, initialTab = 'presensi') {
    const s = DB.student(studentId);
    if (!s) return TW.UI.toast('Data peserta didik tidak ditemukan.', 'error');

    const age = calcAge(s.tanggalLahir);
    const activeSem = E.activeSemester();
    const [semGanjil, semGenap] = DB.getBothSemesters();
    let scope = activeSem.id;
    let curTab = initialTab;

    const gwp = s.nisn ? DB.all('gwProfiles').find((m) => m.nisn === s.nisn) : null;
    const box = (k, v, cls) => `
      <div class="rounded-xl ${cls} px-2 py-2.5 text-center">
        <div class="font-mono text-xl font-bold leading-none">${v}</div>
        <div class="mt-1 text-xs font-semibold">${k}</div>
      </div>`;
    const item = (inner) => `<li class="rounded-xl border border-slate-200 p-3 text-sm">${inner}</li>`;
    const emptyLi = (t) => `<li class="py-6 text-center text-sm text-slate-400">${t}</li>`;

    const m = TW.UI.modal({
      size: 'max-w-2xl',
      headerCls: 'band-brand',
      title: `
        <span class="flex items-center gap-3">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-sm font-bold text-brand ring-1 ring-inset ring-slate-200">${esc(initials(s.nama))}</span>
          <span>
            <span class="font-extrabold text-slate-900">${esc(s.nama)}</span>
            ${s.status === 'Pindah' ? '<span class="tag-pindah">Pindah</span>' : ''}
            <span class="block font-mono text-xs font-normal text-slate-600">Rekam Terpadu Peserta Didik · NISN ${esc(s.nisn)}</span>
          </span>
        </span>`,
      body: `
        <div class="grid gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs sm:grid-cols-2">
          <div><span class="text-slate-600">Tempat, Tanggal Lahir:</span> <b class="text-slate-800">${esc(fmtTTL(s.tempatLahir, s.tanggalLahir))}</b>${age !== null ? ` <span class="text-slate-500">(${age} tahun)</span>` : ''}</div>
          <div><span class="text-slate-600">Jenis Kelamin &amp; Status:</span> <b class="text-slate-800">${s.gender === 'L' ? 'Laki-laki' : 'Perempuan'}</b> · ${pill(s.status)}</div>
          <div><span class="text-slate-600">Orang Tua / Wali:</span> <b class="text-slate-800">${esc(s.namaOrtu || '-')}</b></div>
          <div><span class="text-slate-600">Nomor WhatsApp:</span> ${s.waOrtu ? `<a class="font-mono font-semibold text-brand underline" target="_blank" rel="noopener" href="https://wa.me/${esc(s.waOrtu)}">+${esc(s.waOrtu)}</a>` : '-'}</div>
          ${s.catatanKhusus ? `<div class="border-t border-slate-200/70 pt-2 sm:col-span-2"><span class="text-slate-600">Catatan Khusus:</span> <span class="font-medium text-slate-800">${esc(s.catatanKhusus)}</span></div>` : ''}
        </div>

        <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-600">Periode Rekam:</span>
          <div class="tab-bar" id="pf-scope-bar">
            <button type="button" data-pf-scope="Ganjil" class="tab px-2.5 py-1 text-xs">Ganjil (${esc(semGanjil.shortRange)})</button>
            <button type="button" data-pf-scope="Genap" class="tab px-2.5 py-1 text-xs">Genap (${esc(semGenap.shortRange)})</button>
            <button type="button" data-pf-scope="all" class="tab px-2.5 py-1 text-xs">TA ${esc(activeSem.tp)} Penuh</button>
          </div>
        </div>

        <div id="pf-dynamic"></div>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Tutup</button>
               <button type="button" class="btn btn-primary" data-edit>${icon('pencil', 'h-4 w-4')} Ubah Biodata</button>`,
    });

    function drawProfileScope() {
      const sum = E.summary(s.id, scope);
      const att = sortDesc(E.filterByScope(DB.byStudent('attendance', s.id), scope));
      const rlogs = sortDesc(E.filterByScope(DB.byStudent('restorativeLogs', s.id), scope));
      const jr = sortDesc(E.filterByScope(DB.byStudent('characterJournals', s.id), scope));
      const comms = sortDesc(E.filterByScope(DB.byStudent('parentComms', s.id), scope));
      const gwLogsAll = gwp ? [
        ...DB.byMentee('gwAcademic', gwp.id).map((x) => ({ tanggal: x.tanggal, jenis: `Akademik (${x.mapel})`, isi: `${x.kendala} — Tindak lanjut: ${x.tindakLanjut}`, status: x.status })),
        ...DB.byMentee('gwCompetency', gwp.id).map((x) => ({ tanggal: x.tanggal, jenis: `Kompetensi (${x.aspek})`, isi: `${x.kegiatan} — Capaian: ${x.capaian}`, status: 'Tercatat' })),
        ...DB.byMentee('gwCollab', gwp.id).map((x) => ({ tanggal: x.tanggal, jenis: `Koordinasi (${x.mitra})`, isi: `${x.pokokBahasan} — Tindak lanjut: ${x.tindakLanjut}`, status: x.status })),
      ].sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal))) : [];
      const gwLogs = E.filterByScope(gwLogsAll, scope);

      const tabs = {
        presensi: {
          label: 'Presensi', n: att.length,
          html: att.length
            ? `<div class="flex flex-wrap gap-1.5">${att.map((a) => `<span class="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50/70 px-2 py-1 text-xs">${esc(fmtDate(a.tanggal))} ${attPill(a.status)}</span>`).join('')}</div>`
            : '<p class="py-6 text-center text-sm text-slate-400">Belum terdapat catatan presensi pada periode ini.</p>',
        },
        tindak: {
          label: 'Pembinaan', n: rlogs.length,
          html: `<ul class="space-y-2">${rlogs.length ? rlogs.map((r) => item(`
            <div class="mb-1 flex items-center justify-between gap-2"><span class="text-xs text-slate-500">${esc(fmtDate(r.tanggal))}</span>${pill(r.status)}</div>
            <p><b>Permasalahan:</b> ${esc(r.pemicu)}</p><p class="mt-1"><b>Kesepakatan:</b> ${esc(r.kesepakatan)}</p>`)).join('') : emptyLi('Belum terdapat catatan pembinaan pada periode ini.')}</ul>`,
        },
        jurnal: {
          label: 'Jurnal', n: jr.length,
          html: `<ul class="space-y-2">${jr.length ? jr.map((j) => item(`
            <div class="mb-1 flex items-center justify-between gap-2"><span class="text-xs text-slate-500">${esc(fmtDate(j.tanggal))}</span>${pill(j.kategori)}</div><p>${esc(j.catatan)}</p>`)).join('') : emptyLi('Belum terdapat catatan jurnal pada periode ini.')}</ul>`,
        },
        komunikasi: {
          label: 'Komunikasi', n: comms.length,
          html: `<ul class="space-y-2">${comms.length ? comms.map((c) => item(`
            <div class="mb-1 flex items-center justify-between gap-2"><span class="text-xs text-slate-500">${esc(fmtDate(c.tanggal))} · ${esc(c.via)}</span><span class="text-xs font-bold text-brand">${esc(c.jenis)}</span></div><p>${esc(c.ringkasanHasil)}</p>`)).join('') : emptyLi('Belum terdapat riwayat komunikasi pada periode ini.')}</ul>`,
        },
        guruwali: {
          label: 'Guru Wali', n: gwLogs.length,
          html: `
            ${gwp ? `
              <div class="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="font-bold text-slate-900">Terdaftar dalam Tugas Guru Wali · Gaya Belajar: ${esc(gwp.gayaBelajar)}</span>
                  ${pill(gwp.tingkatBimbingan)}
                </div>
                ${gwp.minatBakat ? `<div class="mt-1"><b>Minat dan Bakat:</b> ${esc(gwp.minatBakat)}</div>` : ''}
                ${gwp.targetSemester ? `<div class="mt-0.5"><b>Target Semester:</b> ${esc(gwp.targetSemester)}</div>` : ''}
              </div>` : ''}
            <ul class="space-y-2">${gwLogs.length ? gwLogs.map((g) => item(`
              <div class="mb-1 flex items-center justify-between gap-2"><span class="text-xs font-semibold text-slate-600">${esc(fmtDate(g.tanggal))} · ${esc(g.jenis)}</span>${pill(g.status)}</div>
              <p>${esc(g.isi)}</p>`)).join('') : emptyLi('Belum terdapat catatan pendampingan Guru Wali pada periode ini.')}</ul>`,
        },
      };

      m.$$('[data-pf-scope]').forEach((b) => b.classList.toggle('active', b.dataset.pfScope === scope));

      m.$('#pf-dynamic').innerHTML = `
        <div class="mt-3 grid grid-cols-4 gap-2">
          ${box('Hadir', sum.H, 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20')}
          ${box('Sakit', sum.S, 'bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-600/20')}
          ${box('Izin', sum.I, 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20')}
          ${box('Alpa', sum.A, 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20')}
        </div>
        <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          ${E.lightBadge(sum.A, { showHint: true })}
          <span class="text-slate-600">Persentase Kehadiran: <b class="font-mono text-slate-900">${sum.pct === null ? '-' : sum.pct + '%'}</b></span>
        </div>
        <div class="tab-bar mt-4 w-full overflow-x-auto" role="tablist">
          ${Object.entries(tabs).map(([k, t]) => `<button type="button" role="tab" class="tab whitespace-nowrap" data-tab="${k}">${t.label} <span class="font-mono text-xs opacity-70">(${t.n})</span></button>`).join('')}
        </div>
        <div id="pf-pane" class="mt-3"></div>`;

      const show = (k) => {
        curTab = tabs[k] ? k : 'presensi';
        m.$('#pf-pane').innerHTML = tabs[curTab].html;
        m.$$('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === curTab));
      };
      m.$$('[data-tab]').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
      show(curTab);
    }

    m.$$('[data-pf-scope]').forEach((b) => b.addEventListener('click', () => {
      scope = b.dataset.pfScope;
      drawProfileScope();
    }));
    m.$('[data-edit]').addEventListener('click', () => { m.close(); TW.Views.students.openForm(s.id); });
    drawProfileScope();
    return m;
  }

  return { open };
})();

/* ===================== HALAMAN DATA INDUK & IMPOR PESERTA DIDIK ===================== */
TW.Views.students = {
  title: 'Data Induk Siswa',
  tab: 'list',
  filter: { q: '', status: 'Aktif' },

  render(root, params = {}) {
    const { esc, initials, fmtTTL, parseDelimited, normalizeDateStr, normalizeWA, isValidWA, download } = TW.Utils;
    const { icon, pill, pageHeadHTML } = TW.UI;
    const DB = TW.DB;
    const view = this;
    if (params.tab) view.tab = params.tab;

    root.innerHTML = `
      ${pageHeadHTML({
        iconName: 'users',
        badge: 'Basis Data Induk Kelas',
        title: 'Data Induk Peserta Didik',
        subtitle: 'Pengelolaan biodata peserta didik terpadu beserta fasilitas impor data format CSV/Excel.',
        actionsHTML: `<button class="btn btn-primary" id="st-add">${icon('user-plus', 'h-4 w-4')} Tambah Peserta Didik</button>`,
      })}

      <div class="tab-bar mb-5" role="tablist">
        <button type="button" class="tab ${view.tab === 'list' ? 'active' : ''}" data-main-tab="list" role="tab">
          ${icon('users', 'h-4 w-4')} Daftar Peserta Didik (${DB.activeStudents().length} Aktif)
        </button>
        <button type="button" class="tab ${view.tab === 'import' ? 'active' : ''}" data-main-tab="import" role="tab">
          ${icon('file-spreadsheet', 'h-4 w-4')} Impor Data Peserta Didik
        </button>
      </div>

      <div id="st-pane" class="tab-pane-anim"></div>`;

    root.querySelector('[role=tablist]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-main-tab]');
      if (!b) return;
      view.tab = b.dataset.mainTab;
      TW.App.render({ keepScroll: true });
    });
    root.querySelector('#st-add').addEventListener('click', () => view.openForm(null, () => { view.tab = 'list'; TW.App.render(); }));

    const pane = root.querySelector('#st-pane');

    function renderListTab() {
      const f = view.filter;
      pane.innerHTML = `
        <div class="card mb-4 flex flex-col gap-3 p-3.5 sm:flex-row">
          <div class="relative flex-1">
            <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('search', 'h-4 w-4')}</span>
            <input id="st-q" class="input pl-9" type="search" placeholder="Cari berdasarkan nama, NISN, tempat lahir, atau orang tua…" value="${esc(f.q)}" autocomplete="off">
          </div>
          <select id="st-status" class="input sm:w-48" aria-label="Saring status peserta didik">
            ${['Aktif', 'Pindah', 'Semua'].map((o) => `<option value="${o}" ${f.status === o ? 'selected' : ''}>${o === 'Semua' ? 'Semua Status' : 'Status: ' + o}</option>`).join('')}
          </select>
        </div>
        <div class="mb-2 flex items-center justify-between text-xs text-slate-600">
          <span id="st-count" class="font-medium"></span>
          <span>Pilih nama peserta didik untuk melihat rincian rekam terpadu</span>
        </div>
        <div class="card overflow-hidden">
          <div class="scroll-x">
            <table class="tbl" id="st-table">
              <thead>
                <tr>
                  <th>Peserta Didik</th>
                  <th>NISN &amp; L/P</th>
                  <th>Tempat, Tanggal Lahir</th>
                  <th>Orang Tua / WhatsApp</th>
                  <th>Status</th>
                  <th class="text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody id="st-tbody"></tbody>
            </table>
          </div>
        </div>`;

      const tbody = pane.querySelector('#st-tbody');
      const draw = () => {
        const q = f.q.trim().toLowerCase();
        const rows = DB.all('students')
          .filter((s) => (f.status === 'Semua' ? true : s.status === f.status))
          .filter((s) => !q || [s.nama, s.nisn, s.tempatLahir, s.namaOrtu].some((v) => String(v || '').toLowerCase().includes(q)))
          .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
        pane.querySelector('#st-count').textContent = `Menampilkan ${rows.length} peserta didik`;
        tbody.innerHTML = rows.length ? rows.map((s) => `
          <tr class="${s.status === 'Pindah' ? 'bg-slate-50/70 opacity-80' : ''}">
            <td>
              <div class="flex items-center gap-3">
                <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${s.gender === 'P' ? 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20' : 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20'} text-xs font-bold">${esc(initials(s.nama))}</div>
                <div class="min-w-0">
                  <button type="button" class="text-left font-bold text-slate-900 hover:text-brand hover:underline" data-profile="${esc(s.id)}">${esc(s.nama)}</button>
                  ${s.catatanKhusus ? `<div class="max-w-xs truncate text-xs text-slate-500" title="${esc(s.catatanKhusus)}">${esc(s.catatanKhusus)}</div>` : ''}
                </div>
              </div>
            </td>
            <td class="whitespace-nowrap">
              <div class="font-mono text-xs font-semibold text-slate-800">${esc(s.nisn)}</div>
              <div class="text-xs text-slate-500">${s.gender === 'L' ? 'Laki-laki (L)' : 'Perempuan (P)'}</div>
            </td>
            <td class="whitespace-nowrap text-xs text-slate-700">${esc(fmtTTL(s.tempatLahir, s.tanggalLahir))}</td>
            <td>
              <div class="text-xs font-medium text-slate-800">${esc(s.namaOrtu || '-')}</div>
              <div class="font-mono text-xs text-slate-500">${s.waOrtu ? '+' + esc(s.waOrtu) : '-'}</div>
            </td>
            <td>${pill(s.status)}</td>
            <td class="whitespace-nowrap text-right">
              <div class="inline-flex gap-1.5">
                <button type="button" class="btn btn-ghost btn-sm" data-edit="${esc(s.id)}" title="Ubah biodata">${icon('pencil', 'h-3.5 w-3.5')} Ubah</button>
                ${s.status === 'Aktif'
                  ? `<button type="button" class="btn btn-warn btn-sm" data-deact="${esc(s.id)}" title="Tandai mutasi pindah">${icon('user-minus', 'h-3.5 w-3.5')} Pindah</button>`
                  : `<button type="button" class="btn btn-soft btn-sm" data-react="${esc(s.id)}">${icon('user-check', 'h-3.5 w-3.5')} Aktifkan</button>`}
              </div>
            </td>
          </tr>`).join('') : `<tr><td colspan="6">${TW.UI.empty('users', 'Tidak ditemukan data peserta didik yang sesuai dengan kriteria.')}</td></tr>`;
        TW.UI.refreshIcons();
      };

      pane.querySelector('#st-q').addEventListener('input', (e) => { f.q = e.target.value; draw(); });
      pane.querySelector('#st-status').addEventListener('change', (e) => { f.status = e.target.value; draw(); });
      tbody.addEventListener('click', async (e) => {
        const t = e.target.closest('button');
        if (!t) return;
        if (t.dataset.profile) return TW.Profile.open(t.dataset.profile);
        if (t.dataset.edit) return view.openForm(t.dataset.edit, draw);
        if (t.dataset.deact) {
          const s = DB.student(t.dataset.deact);
          const ok = await TW.UI.confirm({
            title: 'Konfirmasi Mutasi Pindah',
            message: `Status <b>${esc(s.nama)}</b> akan diubah menjadi <b>Pindah</b>. Seluruh riwayat presensi, pembinaan, dan laporan terdahulu tetap dipertahankan.`,
            confirmText: 'Tandai Pindah',
            danger: true,
          });
          if (ok) { DB.setStudentStatus(s.id, 'Pindah'); TW.UI.toast(`Status ${s.nama} diubah menjadi Pindah.`, 'info'); draw(); }
        }
        if (t.dataset.react) {
          const s = DB.setStudentStatus(t.dataset.react, 'Aktif');
          TW.UI.toast(`Status ${s.nama} diaktifkan kembali.`); draw();
        }
      });
      draw();
    }

    function renderImportTab() {
      let validatedRows = [];

      pane.innerHTML = `
        <div class="grid gap-5 lg:grid-cols-12">
          <section class="card h-fit overflow-hidden lg:col-span-5">
            <div class="band-slate px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                ${icon('file-check-2', 'h-4 w-4 text-brand')} Ketentuan Format Impor Data
              </h2>
              <p class="text-xs text-slate-600">Mendukung berkas CSV serta salin-tempel langsung dari Excel / Dapodik</p>
            </div>
            <div class="p-5">
              <div class="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <div class="border-b border-slate-200 bg-slate-100 px-3 py-2 font-mono text-xs font-bold text-slate-700">Urutan Kolom Standar (1–8)</div>
                <ol class="divide-y divide-slate-200/70 text-xs">
                  <li class="flex justify-between px-3 py-1.5"><span>1. <b>NISN</b> <span class="text-red-600">*</span></span><span class="font-mono text-slate-500">10 digit angka</span></li>
                  <li class="flex justify-between px-3 py-1.5"><span>2. <b>Nama Lengkap</b> <span class="text-red-600">*</span></span><span class="text-slate-500">Sesuai dokumen resmi</span></li>
                  <li class="flex justify-between px-3 py-1.5"><span>3. <b>Jenis Kelamin</b> <span class="text-red-600">*</span></span><span class="font-mono text-slate-500">L / P</span></li>
                  <li class="flex justify-between px-3 py-1.5"><span>4. <b>Tempat Lahir</b></span><span class="text-slate-500">Contoh: Bandung</span></li>
                  <li class="flex justify-between px-3 py-1.5"><span>5. <b>Tanggal Lahir</b></span><span class="font-mono text-slate-500">YYYY-MM-DD / DD-MM-YYYY</span></li>
                  <li class="flex justify-between px-3 py-1.5"><span>6. <b>Nama Orang Tua</b></span><span class="text-slate-500">Ayah / Ibu / Wali</span></li>
                  <li class="flex justify-between px-3 py-1.5"><span>7. <b>Nomor WhatsApp</b></span><span class="font-mono text-slate-500">08xx (otomatis 628xx)</span></li>
                  <li class="flex justify-between px-3 py-1.5"><span>8. <b>Catatan Khusus</b></span><span class="text-slate-500">Opsional (kesehatan, dll.)</span></li>
                </ol>
              </div>
              <div class="mt-4 flex flex-wrap gap-2">
                <button type="button" class="btn btn-soft btn-sm" id="im-dl-semi">${icon('download', 'h-3.5 w-3.5')} Unduh Templat Excel (.csv)</button>
                <button type="button" class="btn btn-ghost btn-sm" id="im-dl-comma">${icon('file-down', 'h-3.5 w-3.5')} Templat CSV Koma</button>
              </div>
            </div>
          </section>

          <section class="card overflow-hidden lg:col-span-7">
            <div class="band-brand flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
              <div>
                <h2 class="text-sm font-extrabold">Impor dari Berkas atau Spreadsheet</h2>
                <p class="text-xs opacity-85">Pemisah kolom dan format nomor WhatsApp disesuaikan secara otomatis</p>
              </div>
              <label class="btn btn-ghost btn-sm cursor-pointer">
                ${icon('upload', 'h-3.5 w-3.5')} Pilih Berkas .CSV / .TSV
                <input type="file" id="im-file" accept=".csv,.tsv,.txt,text/csv,text/plain" class="hidden">
              </label>
            </div>
            <div class="p-5">
              <textarea id="im-raw" class="input font-mono text-xs" rows="7" placeholder="Tempelkan baris data dari Excel / Google Sheets di sini, atau pilih berkas CSV di atas…&#10;Contoh:&#10;0081234901;Nadia Putri Lestari;P;Bandung;2013-06-15;Bapak Dedi;081234567899;Aktif pramuka"></textarea>

              <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
                <label class="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" id="im-upsert" class="h-4 w-4" checked>
                  <span>Perbarui biodata apabila NISN sudah terdaftar (riwayat lama tetap terjaga)</span>
                </label>
                <div class="flex gap-2">
                  <button type="button" class="btn btn-ghost btn-sm" id="im-sample">Gunakan Contoh Format</button>
                  <button type="button" class="btn btn-dark btn-sm" id="im-parse">${icon('scan-search', 'h-3.5 w-3.5')} Validasi &amp; Pratinjau</button>
                </div>
              </div>

              <div id="im-preview" class="mt-5 hidden border-t border-slate-200 pt-4"></div>
            </div>
          </section>
        </div>`;

      const SAMPLE_LINES = [
        ['NISN', 'Nama Lengkap', 'L/P', 'Tempat Lahir', 'Tanggal Lahir', 'Nama Orang Tua', 'No WA Ortu', 'Catatan Khusus'],
        ['0081234901', 'Nadia Kirana Putri', 'P', 'Bandung', '2013-03-18', 'Ibu Yulianti', '0812-8899-1001', 'Anggota PMR'],
        ['0081234902', 'Bagas Adi Saputra', 'L', 'Cirebon', '14-08-2013', 'Bapak Wahyu Saputra', '0857 8899 1002', ''],
      ];

      pane.querySelector('#im-dl-semi').addEventListener('click', () => {
        const csv = '\uFEFF' + SAMPLE_LINES.map((r) => r.join(';')).join('\r\n');
        download('templat-impor-peserta-didik.csv', csv, 'text/csv;charset=utf-8');
      });
      pane.querySelector('#im-dl-comma').addEventListener('click', () => {
        const csv = '\uFEFF' + SAMPLE_LINES.map((r) => r.map((c) => `"${c}"`).join(',')).join('\r\n');
        download('templat-impor-peserta-didik-koma.csv', csv, 'text/csv;charset=utf-8');
      });
      pane.querySelector('#im-sample').addEventListener('click', () => {
        pane.querySelector('#im-raw').value = SAMPLE_LINES.map((r) => r.join(';')).join('\n');
        runPreview();
      });
      pane.querySelector('#im-file').addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        pane.querySelector('#im-raw').value = await f.text();
        e.target.value = '';
        runPreview();
      });

      function normalizeGender(raw) {
        const v = String(raw || '').trim().toUpperCase();
        if (['L', 'LK', 'LAKI', 'LAKI-LAKI', 'PUTRA', 'PRIA', 'M'].includes(v)) return 'L';
        if (['P', 'PR', 'PEREMPUAN', 'PUTRI', 'WANITA', 'F'].includes(v)) return 'P';
        return '';
      }

      function runPreview() {
        const rawText = pane.querySelector('#im-raw').value;
        const upsert = pane.querySelector('#im-upsert').checked;
        const matrix = parseDelimited(rawText);
        const box = pane.querySelector('#im-preview');

        if (!matrix.length) {
          box.classList.remove('hidden');
          box.innerHTML = '<p class="text-xs font-medium text-amber-700">Belum terdapat baris data untuk divalidasi.</p>';
          return;
        }

        let startIdx = 0;
        const firstRowStr = matrix[0].slice(0, 3).join(' ').toLowerCase();
        if (firstRowStr.includes('nisn') || firstRowStr.includes('nama')) startIdx = 1;

        const existingByNisn = new Map(DB.all('students').map((s) => [s.nisn, s]));
        const seenInBatch = new Set();
        validatedRows = [];

        for (let i = startIdx; i < matrix.length; i++) {
          const cols = matrix[i];
          const rawNisn = String(cols[0] || '').replace(/\D/g, '');
          const nisn = rawNisn.length >= 7 && rawNisn.length < 10 ? rawNisn.padStart(10, '0') : rawNisn;
          const nama = String(cols[1] || '').trim().replace(/\s+/g, ' ');
          const gender = normalizeGender(cols[2]);
          const tempatLahir = String(cols[3] || '').trim().replace(/\s+/g, ' ');
          const rawTgl = String(cols[4] || '').trim();
          const tanggalLahir = rawTgl ? normalizeDateStr(rawTgl) : '';
          const namaOrtu = String(cols[5] || '').trim();
          const waOrtu = normalizeWA(cols[6] || '');
          const catatanKhusus = String(cols[7] || '').trim();

          const errors = [];
          if (!/^\d{10}$/.test(nisn)) errors.push('NISN wajib 10 digit');
          else if (seenInBatch.has(nisn)) errors.push('Duplikasi NISN pada berkas');
          if (nama.length < 3) errors.push('Nama minimal 3 huruf');
          if (!gender) errors.push('Kode L/P tidak valid');
          if (rawTgl && !tanggalLahir) errors.push(`Format tanggal "${rawTgl}" tidak valid`);
          if (waOrtu && !isValidWA(waOrtu)) errors.push('Nomor WhatsApp tidak valid');

          if (/^\d{10}$/.test(nisn)) seenInBatch.add(nisn);
          const exists = existingByNisn.get(nisn);
          let state = 'new';
          if (errors.length) state = 'error';
          else if (exists) state = upsert ? 'update' : 'skip';

          validatedRows.push({
            line: i + 1,
            nisn, nama, gender, tempatLahir,
            tanggalLahir: tanggalLahir || '',
            namaOrtu, waOrtu, catatanKhusus,
            state, errors,
          });
        }

        const actionable = validatedRows.filter((r) => r.state === 'new' || r.state === 'update');
        const errCount = validatedRows.filter((r) => r.state === 'error').length;

        const stateBadge = (r) => {
          if (r.state === 'new') return '<span class="rounded bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">Baru</span>';
          if (r.state === 'update') return '<span class="rounded bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700 ring-1 ring-inset ring-sky-600/20">Pembaruan</span>';
          if (r.state === 'skip') return '<span class="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Dilewati</span>';
          return `<span class="rounded bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700 ring-1 ring-inset ring-red-600/20">${esc(r.errors.join(', '))}</span>`;
        };

        box.classList.remove('hidden');
        box.innerHTML = `
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs text-slate-600">
              Jumlah baris: <b>${validatedRows.length}</b> · Memenuhi syarat: <b class="text-emerald-700">${actionable.length}</b>
              ${errCount ? ` · Perlu perbaikan: <b class="text-red-600">${errCount}</b>` : ''}
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="im-commit" ${actionable.length ? '' : 'disabled'}>
              ${icon('check-check', 'h-3.5 w-3.5')} Simpan Data (${actionable.length} Siswa)
            </button>
          </div>
          <div class="scroll-x rounded-xl border border-slate-200">
            <table class="tbl text-xs">
              <thead>
                <tr><th>Brs</th><th>Status</th><th>NISN</th><th>Nama</th><th>L/P</th><th>TTL</th><th>Orang Tua / WA</th></tr>
              </thead>
              <tbody>
                ${validatedRows.map((r) => `
                  <tr class="${r.state === 'error' ? 'bg-red-50/40' : ''}">
                    <td class="font-mono text-xs text-slate-400">${r.line}</td>
                    <td>${stateBadge(r)}</td>
                    <td class="font-mono text-xs">${esc(r.nisn || '-')}</td>
                    <td class="font-semibold">${esc(r.nama || '-')}</td>
                    <td class="font-mono">${esc(r.gender || '-')}</td>
                    <td class="whitespace-nowrap text-xs">${esc(fmtTTL(r.tempatLahir, r.tanggalLahir))}</td>
                    <td class="text-xs">${esc(r.namaOrtu || '-')}${r.waOrtu ? ` <span class="font-mono text-slate-500">(+${esc(r.waOrtu)})</span>` : ''}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>`;

        TW.UI.refreshIcons();
        const commitBtn = box.querySelector('#im-commit');
        if (commitBtn) {
          commitBtn.addEventListener('click', () => {
            try {
              const res = DB.importStudentsBatch(actionable, { updateExisting: upsert });
              TW.UI.toast(`Impor selesai: ${res.inserted} data baru ditambahkan, ${res.updated} data diperbarui.`);
              view.tab = 'list';
              TW.App.render();
            } catch (ex) {
              TW.UI.toast('Impor data gagal: ' + ex.message, 'error');
            }
          });
        }
      }

      pane.querySelector('#im-parse').addEventListener('click', runPreview);
      pane.querySelector('#im-upsert').addEventListener('change', () => { if (validatedRows.length) runPreview(); });
      TW.UI.refreshIcons();
    }

    if (view.tab === 'import') renderImportTab();
    else renderListTab();
  },

  openForm(id = null, onSaved) {
    const { esc } = TW.Utils;
    const DB = TW.DB;
    const s = id ? DB.student(id) : { gender: 'L' };
    const m = TW.UI.modal({
      title: id ? 'Ubah Biodata Peserta Didik' : 'Tambah Peserta Didik Baru',
      size: 'max-w-xl',
      headerCls: id ? 'band-amber' : 'band-brand',
      body: `
        <form id="sf" class="grid gap-3.5" autocomplete="off" novalidate>
          <div>
            <label class="label" for="f-nama">Nama Lengkap Peserta Didik *</label>
            <input class="input" id="f-nama" name="nama" placeholder="Sesuai akta kelahiran / ijazah" value="${esc(s.nama || '')}">
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label" for="f-nisn">NISN (10 Digit) *</label>
              <input class="input font-mono" id="f-nisn" name="nisn" inputmode="numeric" maxlength="10" placeholder="008xxxxxxx" value="${esc(s.nisn || '')}">
            </div>
            <div>
              <label class="label" for="f-gender">Jenis Kelamin *</label>
              <select class="input" id="f-gender" name="gender">
                <option value="L" ${s.gender === 'L' ? 'selected' : ''}>Laki-laki (L)</option>
                <option value="P" ${s.gender === 'P' ? 'selected' : ''}>Perempuan (P)</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label" for="f-tmpl">Tempat Lahir</label>
              <input class="input" id="f-tmpl" name="tempatLahir" placeholder="Contoh: Bandung" value="${esc(s.tempatLahir || '')}">
            </div>
            <div>
              <label class="label" for="f-tgll">Tanggal Lahir</label>
              <input class="input font-mono" id="f-tgll" name="tanggalLahir" type="date" value="${esc(s.tanggalLahir || '')}">
            </div>
          </div>
          <div class="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
            <div>
              <label class="label" for="f-ortu">Nama Orang Tua / Wali</label>
              <input class="input" id="f-ortu" name="namaOrtu" placeholder="Nama Ayah / Ibu / Wali" value="${esc(s.namaOrtu || '')}">
            </div>
            <div>
              <label class="label" for="f-wa">Nomor WhatsApp Orang Tua</label>
              <input class="input font-mono" id="f-wa" name="waOrtu" inputmode="tel" placeholder="081234567890" value="${esc(s.waOrtu || '')}">
              <p id="f-wa-hint" class="mt-1 text-xs text-slate-500">Format nomor otomatis disesuaikan ke awalan 628.</p>
            </div>
          </div>
          <div class="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
            <div>
              <label class="label" for="f-puser">Username Portal Siswa (Opsional)</label>
              <input class="input font-mono" id="f-puser" name="portalUser" maxlength="32" placeholder="Contoh: ahmad.7a (opsional)" value="${esc(s.portalUser || '')}">
            </div>
            <div>
              <label class="label" for="f-kode">Kata Sandi / Kode Akses (Opsional)</label>
              <input class="input font-mono" id="f-kode" name="kodeAkses" maxlength="16" placeholder="Kosong = 4 digit akhir NISN" value="${esc(s.kodeAkses || '')}">
            </div>
            <div class="sm:col-span-2">
              <label class="label" for="f-cat">Catatan Khusus</label>
              <input class="input" id="f-cat" name="catatanKhusus" placeholder="Kesehatan / domisili / kebutuhan belajar" value="${esc(s.catatanKhusus || '')}">
            </div>
          </div>
          <p id="sf-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
        </form>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Batal</button>
               <button type="submit" form="sf" class="btn btn-primary">Simpan Biodata</button>`,
    });
    const wa = m.$('#f-wa');
    const hint = m.$('#f-wa-hint');
    wa.addEventListener('blur', () => {
      const n = TW.Utils.normalizeWA(wa.value);
      wa.value = n;
      hint.textContent = !n ? 'Format nomor otomatis disesuaikan ke awalan 628.' : TW.Utils.isValidWA(n) ? `Tersimpan sebagai +${n}` : 'Format nomor belum valid.';
      hint.className = `mt-1 text-xs ${!n || TW.Utils.isValidWA(n) ? 'text-slate-500' : 'text-red-600 font-medium'}`;
    });
    m.$('#f-nisn').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, ''); });
    m.$('#sf').addEventListener('submit', (e) => {
      e.preventDefault();
      const err = m.$('#sf-err');
      try {
        const data = TW.UI.formValues(e.target);
        if (id) DB.updateStudent(id, data); else DB.addStudent(data);
        TW.UI.toast(id ? 'Biodata peserta didik diperbarui.' : 'Peserta didik baru berhasil ditambahkan.');
        m.close();
        if (onSaved) onSaved(); else TW.App.render();
      } catch (ex) {
        err.textContent = ex.message;
        err.classList.remove('hidden');
      }
    });
  },
};
