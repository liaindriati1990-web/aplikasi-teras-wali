/* Pengelolaan Uang Kas Kelas — Dasbor Kas, Iuran Siswa, Buku Kas Umum, Tutup Buku, & Laporan Resmi */
window.TW = window.TW || {};
TW.Views = TW.Views || {};

TW.Views.kas = {
  title: 'Pengelolaan Uang Kas',
  tab: 'ringkasan',
  month: null,
  programId: null,
  search: '',
  ledgerFilterJenis: 'Semua',
  ledgerFilterStatus: 'Semua',
  ledgerMonth: 'semester',
  reportType: 'arus_kas',
  reportScope: 'semester',
  reportOrient: 'portrait',
  includeKepsek: false,

  TABS: [
    { id: 'ringkasan', label: 'Dasbor Kas', ico: 'piggy-bank' },
    { id: 'iuran', label: 'Iuran Siswa', ico: 'list-checks' },
    { id: 'buku', label: 'Buku Kas Umum', ico: 'receipt' },
    { id: 'tutup', label: 'Verifikasi & Tutup Buku', ico: 'shield-check', showPending: true },
    { id: 'laporan', label: 'Laporan Resmi', ico: 'file-spreadsheet' },
  ],

  render(root, params = {}) {
    const { esc, fmtDate, fmtMonth, fmtRp, weeksInMonth, sortDesc, download, compressReceiptImage, inSemester, semesterFromDate } = TW.Utils;
    const { icon, pill, pageHeadHTML, letterheadHTML, kasSignatureBlockHTML, printDoc } = TW.UI;
    const DB = TW.DB;
    const E = TW.Engine;
    const view = this;

    const sem = E.activeSemester();
    const defDate = E.defaultDate(sem);
    const defMonth = E.defaultMonth(sem);

    if (params.tab && view.TABS.some((t) => t.id === params.tab)) view.tab = params.tab;
    if (!view.month || !inSemester(view.month, sem)) view.month = defMonth;

    const cfg = DB.getSettings();
    const isBen = DB.isBendaharaRole();
    const allPrograms = DB.all('kasPrograms');
    const programs = allPrograms.filter((p) => E.programMatchesSemester(p, sem.id));
    if (!view.programId || !programs.some((p) => p.id === view.programId)) {
      view.programId = (programs.find((p) => p.status === 'Aktif') || programs[0])?.id || '';
    }

    const sum = E.kasSummary(view.month);
    const semSum = E.kasSummary(sem.id);
    const pendingBadge = sum.pendingCount + sum.waitingClosingCount;

    root.innerHTML = `
      ${pageHeadHTML({
        iconName: 'wallet',
        badge: `${isBen ? 'Akses Bendahara Kelas' : 'Keuangan & Pengawasan Kelas'} · ${sem.label} TA ${sem.tp}`,
        title: `Uang Kas Kelas ${cfg.kelas || ''}`,
        subtitle: isBen
          ? `Pembukuan ${sem.label} (${sem.rangeLabel}): catat setoran iuran siswa, mutasi kas, verifikasi bulanan, dan laporan resmi.`
          : `Pembukuan ${sem.label} (${sem.rangeLabel}): kelola program iuran per semester, saldo bawaan otomatis, persetujuan pengeluaran, dan tutup buku.`,
        actionsHTML: `
          ${!isBen ? `<button type="button" class="btn btn-soft btn-sm" id="kas-add-prog">${icon('settings-2', 'h-3.5 w-3.5')} Program Iuran</button>` : ''}
          <button type="button" class="btn btn-primary btn-sm" id="kas-quick-ledger">${icon('plus', 'h-3.5 w-3.5')} Catat Transaksi</button>`,
      })}

      <div class="no-print mb-5 overflow-x-auto">
        <div class="tab-bar min-w-max" role="tablist" aria-label="Menu Pengelolaan Kas">
          ${view.TABS.map((t) => `
            <button type="button" role="tab" data-kas-tab="${t.id}" class="tab ${view.tab === t.id ? 'active' : ''}">
              ${icon(t.ico, 'h-4 w-4')}
              <span>${esc(t.label)}</span>
              ${t.showPending && pendingBadge > 0 ? `<span class="rounded-full bg-red-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">${pendingBadge}</span>` : ''}
            </button>`).join('')}
        </div>
      </div>

      <div id="kas-pane" class="tab-pane-anim"></div>`;

    const pane = root.querySelector('#kas-pane');

    const rerender = (keepScroll = true) => {
      TW.App?.updateBadges?.();
      TW.App.render({ keepScroll });
    };

    root.querySelector('[role=tablist]').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-kas-tab]');
      if (!btn) return;
      view.tab = btn.dataset.kasTab;
      TW.App.render({ keepScroll: true });
    });

    root.querySelector('#kas-quick-ledger').addEventListener('click', () => openLedgerModal(null));
    root.querySelector('#kas-add-prog')?.addEventListener('click', () => openProgramModal(null));

    /* -------------------------- MODALS -------------------------- */

    function openProgramModal(progId = null) {
      if (isBen) return TW.UI.toast('Hanya Wali Kelas yang dapat mengatur program iuran.', 'warn');
      const existing = progId ? DB.byId('kasPrograms', progId) : null;
      const def = existing || {
        semester: sem.id,
        nama: '',
        tipe: 'Rutin',
        frekuensi: 'Mingguan',
        nominal: 5000,
        periodeMulai: sem.startMonth,
        batasPersetujuan: 100000,
        bebasIds: '',
        status: 'Aktif',
        catatan: '',
      };
      const curSemVal = def.semester || semesterFromDate(def.periodeMulai);
      const exemptSet = new Set(DB.parseIdList(def.bebasIds));
      const students = DB.activeStudents();

      const m = TW.UI.modal({
        title: existing ? 'Ubah Program Iuran Kas' : 'Tambah Program Iuran Kas',
        size: 'max-w-xl',
        headerCls: existing ? 'band-amber' : 'band-brand',
        body: `
          <form id="kp-form" class="space-y-3.5" novalidate>
            <div class="grid gap-3 sm:grid-cols-3">
              <div class="sm:col-span-2">
                <label class="label" for="kp-nama">Nama Program / Jenis Iuran *</label>
                <input class="input" id="kp-nama" name="nama" placeholder="Contoh: Kas Rutin Mingguan / Dana Kegiatan" value="${esc(def.nama)}" required>
              </div>
              <div>
                <label class="label" for="kp-sem">Semester Berlaku</label>
                <select class="input text-xs font-semibold" id="kp-sem" name="semester">
                  <option value="Ganjil" ${curSemVal === 'Ganjil' ? 'selected' : ''}>Semester Ganjil</option>
                  <option value="Genap" ${curSemVal === 'Genap' ? 'selected' : ''}>Semester Genap</option>
                  <option value="Tahunan" ${curSemVal === 'Tahunan' ? 'selected' : ''}>Tahunan (2 Semester)</option>
                </select>
              </div>
            </div>
            <div class="grid gap-3 sm:grid-cols-3">
              <div>
                <label class="label" for="kp-tipe">Jenis</label>
                <select class="input" id="kp-tipe" name="tipe">
                  ${DB.ENUMS.kasPrograms.tipe.map((x) => `<option ${def.tipe === x ? 'selected' : ''}>${x}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="label" for="kp-frek">Periode Penagihan</label>
                <select class="input" id="kp-frek" name="frekuensi">
                  ${DB.ENUMS.kasPrograms.frekuensi.map((x) => `<option ${def.frekuensi === x ? 'selected' : ''}>${x}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="label" for="kp-nom">Nominal Iuran (Rp) *</label>
                <input class="input font-mono" id="kp-nom" name="nominal" type="number" min="500" step="500" value="${esc(def.nominal)}" required>
              </div>
            </div>
            <div class="grid gap-3 sm:grid-cols-3">
              <div>
                <label class="label" for="kp-mulai">Mulai Berlaku (Bulan)</label>
                <input class="input font-mono text-xs" id="kp-mulai" name="periodeMulai" type="month" value="${esc(def.periodeMulai)}">
              </div>
              <div>
                <label class="label" for="kp-batas">Batas Pengeluaran Otomatis (Rp)</label>
                <input class="input font-mono" id="kp-batas" name="batasPersetujuan" type="number" min="0" step="5000" value="${esc(def.batasPersetujuan)}">
                <p class="mt-1 text-[11px] text-slate-500">Pengeluaran Bendahara di atas batas ini butuh persetujuan Wali Kelas (0 = tanpa batas).</p>
              </div>
              <div>
                <label class="label" for="kp-status">Status</label>
                <select class="input" id="kp-status" name="status">
                  ${DB.ENUMS.kasPrograms.status.map((x) => `<option ${def.status === x ? 'selected' : ''}>${x}</option>`).join('')}
                </select>
              </div>
            </div>
            <div>
              <label class="label">Peserta Didik Penerima Keringanan / Bebas Iuran (Opsional)</label>
              <div class="max-h-36 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                ${students.length ? students.map((s) => `
                  <label class="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-white">
                    <input type="checkbox" name="bebasIds" value="${esc(s.id)}" ${exemptSet.has(s.id) ? 'checked' : ''}>
                    <span class="font-medium text-slate-800">${esc(s.nama)}</span>
                    <span class="ml-auto font-mono text-[11px] text-slate-400">${esc(s.nisn)}</span>
                  </label>`).join('') : '<span class="text-xs text-slate-500">Belum ada peserta didik aktif.</span>'}
              </div>
            </div>
            <div>
              <label class="label" for="kp-cat">Catatan Kebijakan (Opsional)</label>
              <input class="input" id="kp-cat" name="catatan" placeholder="Keterangan singkat kesepakatan kelas…" value="${esc(def.catatan)}">
            </div>
            <p id="kp-err" class="hidden rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
          </form>`,
        footer: `
          <button type="button" class="btn btn-ghost" data-close>Batal</button>
          <button type="submit" form="kp-form" class="btn btn-primary">${icon('save', 'h-4 w-4')} Simpan Program</button>`,
      });

      const tipeEl = m.$('#kp-tipe');
      const frekEl = m.$('#kp-frek');
      const semEl = m.$('#kp-sem');
      const mulaiEl = m.$('#kp-mulai');
      const syncFrek = () => {
        if (tipeEl.value === 'Insidental') {
          frekEl.value = 'Sekali';
          frekEl.disabled = true;
        } else {
          frekEl.disabled = false;
          if (frekEl.value === 'Sekali') frekEl.value = 'Mingguan';
        }
      };
      tipeEl.addEventListener('change', syncFrek);
      if (!existing && semEl && mulaiEl) {
        semEl.addEventListener('change', () => {
          const targetSem = E.semesterById(semEl.value === 'Genap' ? 'Genap' : 'Ganjil');
          mulaiEl.value = targetSem.startMonth;
        });
      }
      syncFrek();

      m.$('#kp-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = m.$('#kp-err');
        err.classList.add('hidden');
        try {
          const fd = new FormData(e.target);
          const v = Object.fromEntries(fd.entries());
          v.frekuensi = frekEl.value;
          v.bebasIds = fd.getAll('bebasIds');
          const saved = DB.saveKasProgram(existing?.id || null, v);
          view.programId = saved.id;
          m.close();
          TW.UI.toast(existing ? 'Program iuran kas diperbarui.' : 'Program iuran kas baru ditambahkan.');
          rerender(true);
        } catch (ex) {
          err.textContent = ex.message;
          err.classList.remove('hidden');
        }
      });
    }

    function openDueModal({ programId, studentId, periodeKey, labelPeriode }) {
      const program = DB.byId('kasPrograms', programId);
      const student = DB.student(studentId);
      if (!program || !student) return;

      const existing = DB.all('kasDues').find(
        (d) => d.programId === programId && d.studentId === studentId && d.periodeKey === periodeKey
      );
      const isExemptMaster = DB.parseIdList(program.bebasIds).includes(studentId);
      const def = existing || {
        tanggal: defDate,
        nominal: program.nominal,
        status: isExemptMaster ? 'Bebas' : 'Lunas',
        metode: 'Tunai',
        catatan: '',
      };

      const isWeekly = program.frekuensi === 'Mingguan' && /^\d{4}-\d{2}-W\d$/.test(periodeKey);
      const weekOpts = isWeekly ? weeksInMonth(periodeKey.slice(0, 7)) : [];

      const m = TW.UI.modal({
        title: existing ? 'Perbarui Setoran Kas Siswa' : 'Catat Setoran Kas Siswa',
        size: 'max-w-md',
        headerCls: existing ? 'band-amber' : 'band-brand',
        body: `
          <form id="kd-form" class="space-y-3.5" novalidate>
            <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <div class="font-bold text-slate-900">${esc(student.nama)}</div>
              <div class="mt-0.5 text-slate-600">${esc(program.nama)} · <b>${esc(labelPeriode)}</b></div>
            </div>

            ${!existing && isWeekly ? `
              <div>
                <label class="label">Bayar Sekaligus Beberapa Pekan (Bulan Ini)</label>
                <div class="grid grid-cols-4 gap-1.5">
                  ${weekOpts.map((w) => {
                    const already = DB.all('kasDues').some((d) => d.programId === program.id && d.studentId === student.id && d.periodeKey === w.key);
                    return `
                      <label class="flex cursor-pointer flex-col items-center rounded-lg border px-2 py-1.5 text-center text-xs ${w.key === periodeKey ? 'border-brand bg-brand-soft/60 font-bold' : 'border-slate-200 bg-white'} ${already ? 'opacity-50' : ''}">
                        <input type="checkbox" name="multiWeeks" value="${esc(w.key)}" ${w.key === periodeKey ? 'checked' : ''} ${already ? 'disabled' : ''}>
                        <span class="mt-0.5">${esc(w.short)}</span>
                        <span class="text-[10px] text-slate-500">${already ? 'Sudah' : 'Belum'}</span>
                      </label>`;
                  }).join('')}
                </div>
              </div>` : ''}

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="label" for="kd-tgl">Tanggal Bayar</label>
                <input class="input font-mono text-xs" id="kd-tgl" name="tanggal" type="date" value="${esc(def.tanggal)}">
              </div>
              <div>
                <label class="label" for="kd-met">Metode</label>
                <select class="input" id="kd-met" name="metode">
                  ${DB.ENUMS.kasDues.metode.map((x) => `<option ${def.metode === x ? 'selected' : ''}>${x}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="label" for="kd-stat">Status Setoran</label>
                <select class="input" id="kd-stat" name="status">
                  ${DB.ENUMS.kasDues.status.map((x) => `<option ${def.status === x ? 'selected' : ''}>${x}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="label" for="kd-nom">Nominal per Periode (Rp)</label>
                <input class="input font-mono" id="kd-nom" name="nominal" type="number" min="0" step="500" value="${esc(def.nominal)}">
              </div>
            </div>

            <div>
              <label class="label" for="kd-cat">Catatan (Opsional)</label>
              <input class="input" id="kd-cat" name="catatan" placeholder="Misal: titip teman / kurang Rp 2.000" value="${esc(def.catatan || '')}">
            </div>

            <p id="kd-err" class="hidden rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
          </form>`,
        footer: `
          ${existing ? `<button type="button" class="btn btn-danger-soft mr-auto" id="kd-del">${icon('trash-2', 'h-3.5 w-3.5')} Batalkan</button>` : ''}
          <button type="button" class="btn btn-ghost" data-close>Tutup</button>
          <button type="submit" form="kd-form" class="btn btn-primary">${icon('check', 'h-4 w-4')} Simpan Setoran</button>`,
      });

      const statEl = m.$('#kd-stat');
      const nomEl = m.$('#kd-nom');
      const syncStatus = () => {
        if (statEl.value === 'Bebas') {
          nomEl.value = 0;
          nomEl.disabled = true;
        } else {
          nomEl.disabled = false;
          if (statEl.value === 'Lunas' && Number(nomEl.value) === 0) nomEl.value = program.nominal;
        }
      };
      statEl.addEventListener('change', syncStatus);
      syncStatus();

      m.$('#kd-del')?.addEventListener('click', async () => {
        const ok = await TW.UI.confirm({
          title: 'Batalkan Catatan Setoran',
          message: `Catatan setoran <b>${esc(student.nama)}</b> untuk <b>${esc(labelPeriode)}</b> akan dihapus.`,
          confirmText: 'Ya, Batalkan',
          danger: true,
        });
        if (!ok) return;
        try {
          DB.removeKasDue(existing.id);
          m.close();
          TW.UI.toast('Catatan setoran dibatalkan.', 'info');
          rerender(true);
        } catch (ex) {
          const er = m.$('#kd-err');
          er.textContent = ex.message;
          er.classList.remove('hidden');
        }
      });

      m.$('#kd-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = m.$('#kd-err');
        err.classList.add('hidden');
        try {
          const fd = new FormData(e.target);
          const v = Object.fromEntries(fd.entries());
          const selectedWeeks = fd.getAll('multiWeeks');
          if (!existing && isWeekly && selectedWeeks.length > 1) {
            const ym = periodeKey.slice(0, 7);
            const entries = selectedWeeks.map((wk) => {
              const wkInfo = weekOpts.find((w) => w.key === wk);
              return {
                programId: program.id,
                studentId: student.id,
                periodeKey: wk,
                labelPeriode: `${fmtMonth(ym)} · ${wkInfo?.short || wk}`,
                tanggal: v.tanggal,
                nominal: statEl.value === 'Bebas' ? 0 : nomEl.value,
                status: v.status,
                metode: v.metode,
                catatan: v.catatan,
              };
            });
            DB.saveKasDuesBatch(entries);
            TW.UI.toast(`Setoran ${entries.length} pekan untuk ${student.nama} berhasil disimpan.`);
          } else {
            DB.upsertKasDue({
              programId: program.id,
              studentId: student.id,
              periodeKey,
              labelPeriode,
              tanggal: v.tanggal,
              nominal: statEl.value === 'Bebas' ? 0 : nomEl.value,
              status: v.status,
              metode: v.metode,
              catatan: v.catatan,
            });
            TW.UI.toast(`Setoran ${student.nama} (${labelPeriode}) berhasil disimpan.`);
          }
          m.close();
          rerender(true);
        } catch (ex) {
          err.textContent = ex.message;
          err.classList.remove('hidden');
        }
      });
    }

    function openBatchDuesModal(program) {
      if (!program) return;
      const students = DB.activeStudents();
      const exemptSet = new Set(DB.parseIdList(program.bebasIds));
      let periods = [];
      if (program.frekuensi === 'Sekali') {
        periods = [{ key: 'once', label: 'Sekali Bayar' }];
      } else if (program.frekuensi === 'Bulanan') {
        periods = [{ key: view.month, label: fmtMonth(view.month) }];
      } else {
        periods = weeksInMonth(view.month).map((w) => ({
          key: w.key,
          label: `${fmtMonth(view.month)} · ${w.label} (${w.range})`,
        }));
      }
      const defaultP = periods[0]?.key || '';

      const m = TW.UI.modal({
        title: `Setor Kolektif — ${esc(program.nama)}`,
        size: 'max-w-xl',
        headerCls: 'band-brand',
        body: `
          <form id="kb-form" class="space-y-3.5" novalidate>
            <div class="grid gap-3 sm:grid-cols-3">
              <div class="sm:col-span-2">
                <label class="label" for="kb-per">Periode Tagihan</label>
                <select class="input text-xs" id="kb-per" name="periodeKey">
                  ${periods.map((p) => `<option value="${esc(p.key)}" ${p.key === defaultP ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="label" for="kb-tgl">Tanggal Setor</label>
                <input class="input font-mono text-xs" id="kb-tgl" name="tanggal" type="date" value="${esc(defDate)}">
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-700">Centang peserta didik yang melunasi (${fmtRp(program.nominal)})</span>
              <div class="flex gap-1.5">
                <button type="button" class="btn btn-ghost btn-sm" id="kb-all">Pilih Belum Lunas</button>
                <button type="button" class="btn btn-ghost btn-sm" id="kb-none">Kosongkan</button>
              </div>
            </div>

            <div id="kb-list" class="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white"></div>
            <p id="kb-err" class="hidden rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
          </form>`,
        footer: `
          <button type="button" class="btn btn-ghost" data-close>Batal</button>
          <button type="submit" form="kb-form" class="btn btn-primary">${icon('check-check', 'h-4 w-4')} Simpan Setoran Kolektif</button>`,
      });

      const drawStudents = () => {
        const pk = m.$('#kb-per').value;
        const paidMap = new Map(
          DB.all('kasDues').filter((d) => d.programId === program.id && d.periodeKey === pk).map((d) => [d.studentId, d])
        );
        m.$('#kb-list').innerHTML = students.map((s) => {
          const ex = paidMap.get(s.id);
          const isBebas = exemptSet.has(s.id) || ex?.status === 'Bebas';
          const isLunas = ex && ex.status === 'Lunas' && ex.nominal >= program.nominal;
          const disabled = isBebas || isLunas;
          return `
            <label class="flex items-center gap-3 px-3 py-2 text-xs ${disabled ? 'bg-slate-50 opacity-60' : 'cursor-pointer hover:bg-slate-50'}">
              <input type="checkbox" name="sids" value="${esc(s.id)}" ${disabled ? 'disabled' : ''}>
              <span class="flex-1 font-semibold text-slate-800">${esc(s.nama)}</span>
              ${isBebas ? pill('Bebas') : isLunas ? pill('Lunas') : ex ? `<span class="text-amber-700 font-mono">Cicil ${fmtRp(ex.nominal)}</span>` : '<span class="text-slate-400">Belum</span>'}
            </label>`;
        }).join('');
      };

      drawStudents();
      m.$('#kb-per').addEventListener('change', drawStudents);
      m.$('#kb-all').addEventListener('click', () => {
        m.$$('input[name="sids"]:not(:disabled)').forEach((cb) => { cb.checked = true; });
      });
      m.$('#kb-none').addEventListener('click', () => {
        m.$$('input[name="sids"]:not(:disabled)').forEach((cb) => { cb.checked = false; });
      });

      m.$('#kb-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = m.$('#kb-err');
        err.classList.add('hidden');
        try {
          const fd = new FormData(e.target);
          const sids = fd.getAll('sids');
          if (!sids.length) throw new Error('Pilih minimal satu peserta didik.');
          const pk = fd.get('periodeKey');
          const pInfo = periods.find((p) => p.key === pk);
          const entries = sids.map((sid) => ({
            programId: program.id,
            studentId: sid,
            periodeKey: pk,
            labelPeriode: pInfo?.label || pk,
            tanggal: fd.get('tanggal'),
            nominal: program.nominal,
            status: 'Lunas',
            metode: 'Tunai',
            catatan: 'Setoran kolektif',
          }));
          const stats = DB.saveKasDuesBatch(entries);
          m.close();
          TW.UI.toast(`Berhasil menyimpan ${stats.inserted + stats.updated} setoran kas.`);
          rerender(true);
        } catch (ex) {
          err.textContent = ex.message;
          err.classList.remove('hidden');
        }
      });
    }

    function openLedgerModal(editId = null) {
      const existing = editId ? DB.byId('kasLedger', editId) : null;
      const limit = DB.getKasApprovalLimit();
      const def = existing || {
        tanggal: defDate,
        jenis: 'Keluar',
        kategori: 'Perlengkapan Kelas',
        uraian: '',
        nominal: '',
        metode: 'Tunai',
        buktiRef: '',
        catatan: '',
      };

      const isImg = (val) => String(val || '').startsWith('data:image/');
      let currentBukti = def.buktiRef || '';

      const m = TW.UI.modal({
        title: existing ? 'Ubah Transaksi Buku Kas' : 'Catat Pemasukan Lain / Pengeluaran',
        size: 'max-w-lg',
        headerCls: existing ? 'band-amber' : 'band-brand',
        body: `
          <form id="kl-form" class="space-y-3.5" novalidate>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="label" for="kl-jenis">Jenis Transaksi *</label>
                <select class="input" id="kl-jenis" name="jenis">
                  <option value="Keluar" ${def.jenis === 'Keluar' ? 'selected' : ''}>Pengeluaran Kas</option>
                  <option value="Masuk" ${def.jenis === 'Masuk' ? 'selected' : ''}>Pemasukan Non-Iuran</option>
                </select>
              </div>
              <div>
                <label class="label" for="kl-tgl">Tanggal *</label>
                <input class="input font-mono text-xs" id="kl-tgl" name="tanggal" type="date" value="${esc(def.tanggal)}">
              </div>
            </div>

            <div class="grid gap-3 sm:grid-cols-2">
              <div>
                <label class="label" for="kl-kat">Kategori</label>
                <select class="input" id="kl-kat" name="kategori">
                  ${DB.ENUMS.kasLedger.kategori.map((x) => `<option ${def.kategori === x ? 'selected' : ''}>${x}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="label" for="kl-met">Metode</label>
                <select class="input" id="kl-met" name="metode">
                  ${DB.ENUMS.kasLedger.metode.map((x) => `<option ${def.metode === x ? 'selected' : ''}>${x}</option>`).join('')}
                </select>
              </div>
            </div>

            <div>
              <label class="label" for="kl-ur">Uraian Keperluan / Sumber Dana *</label>
              <input class="input" id="kl-ur" name="uraian" placeholder="Contoh: Beli 2 spidol papan tulis & tinta" value="${esc(def.uraian)}" required>
            </div>

            <div>
              <label class="label" for="kl-nom">Nominal (Rp) *</label>
              <input class="input font-mono" id="kl-nom" name="nominal" type="number" min="500" step="500" placeholder="25000" value="${esc(def.nominal)}" required>
              <p id="kl-limit-hint" class="mt-1 hidden rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900"></p>
            </div>

            <div>
              <label class="label" for="kl-ref">Nomor Nota / Tautan / Foto Struk (Opsional)</label>
              <div class="flex flex-wrap gap-2">
                <input class="input flex-1 text-xs" id="kl-ref" placeholder="Nomor nota atau URL Google Drive" value="${isImg(currentBukti) ? '' : esc(currentBukti)}">
                <label class="btn btn-soft btn-sm cursor-pointer shrink-0">
                  ${icon('camera', 'h-3.5 w-3.5')} Unggah Struk
                  <input type="file" id="kl-file" accept="image/*" class="hidden">
                </label>
              </div>
              <div id="kl-img-prev" class="${isImg(currentBukti) ? '' : 'hidden'} mt-2 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img id="kl-img-tag" src="${isImg(currentBukti) ? esc(currentBukti) : ''}" alt="Pratinjau Nota" class="h-14 w-14 rounded-lg border border-slate-200 object-cover">
                <div class="flex-1 text-xs text-slate-600">Foto struk terkompresi siap disimpan.</div>
                <button type="button" class="btn btn-warn btn-sm" id="kl-img-del">Hapus Foto</button>
              </div>
            </div>

            <div>
              <label class="label" for="kl-cat">Catatan Tambahan (Opsional)</label>
              <textarea class="input" id="kl-cat" name="catatan" rows="2" placeholder="Keterangan tambahan apabila diperlukan…">${esc(def.catatan || '')}</textarea>
            </div>

            <p id="kl-err" class="hidden rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
          </form>`,
        footer: `
          <button type="button" class="btn btn-ghost" data-close>Batal</button>
          <button type="submit" form="kl-form" class="btn btn-primary">${icon('save', 'h-4 w-4')} Simpan Transaksi</button>`,
      });

      const updateLimitHint = () => {
        const h = m.$('#kl-limit-hint');
        const nom = Number(m.$('#kl-nom').value) || 0;
        const j = m.$('#kl-jenis').value;
        if (isBen && j === 'Keluar' && limit > 0 && nom > limit) {
          h.textContent = `Nominal melebihi batas otomatis (${fmtRp(limit)}). Pengeluaran akan masuk status Menunggu Persetujuan Wali Kelas.`;
          h.classList.remove('hidden');
        } else {
          h.classList.add('hidden');
        }
      };
      m.$('#kl-nom').addEventListener('input', updateLimitHint);
      m.$('#kl-jenis').addEventListener('change', updateLimitHint);
      updateLimitHint();

      m.$('#kl-file').addEventListener('change', async (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        try {
          currentBukti = await compressReceiptImage(file, 480, 0.62);
          m.$('#kl-img-tag').src = currentBukti;
          m.$('#kl-img-prev').classList.remove('hidden');
          m.$('#kl-ref').value = '';
        } catch (ex) {
          TW.UI.toast(ex.message, 'error');
        }
        ev.target.value = '';
      });

      m.$('#kl-img-del').addEventListener('click', () => {
        currentBukti = '';
        m.$('#kl-img-tag').src = '';
        m.$('#kl-img-prev').classList.add('hidden');
      });

      m.$('#kl-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = m.$('#kl-err');
        err.classList.add('hidden');
        try {
          const v = TW.UI.formValues(e.target);
          const refText = m.$('#kl-ref').value.trim();
          v.buktiRef = isImg(currentBukti) ? currentBukti : refText;
          const saved = DB.saveKasLedger(existing?.id || null, v);
          m.close();
          if (saved.statusPersetujuan === 'Menunggu') {
            TW.UI.toast('Pengeluaran dicatat dan menunggu persetujuan Wali Kelas.', 'info');
          } else {
            TW.UI.toast(existing ? 'Transaksi kas diperbarui.' : 'Transaksi kas berhasil dicatat.');
          }
          rerender(true);
        } catch (ex) {
          err.textContent = ex.message;
          err.classList.remove('hidden');
        }
      });
    }

    function openReceiptPreview(src, uraian) {
      TW.UI.modal({
        title: `Bukti Transaksi — ${esc(uraian)}`,
        size: 'max-w-lg',
        headerCls: 'band-slate',
        body: `<div class="flex justify-center rounded-xl bg-slate-900 p-3"><img src="${esc(src)}" alt="Bukti Nota" class="max-h-[70vh] rounded-lg object-contain"></div>`,
        footer: `<button type="button" class="btn btn-ghost" data-close>Tutup</button>`,
      });
    }

    /* -------------------------- TAB RENDERERS -------------------------- */

    function renderRingkasan() {
      const trend = E.kasMonthlyTrend(sem);
      const maxBar = Math.max(10000, ...trend.flatMap((t) => [t.masuk, t.keluar]));
      const activeProg = programs.find((p) => p.id === view.programId) || programs[0];
      const students = DB.activeStudents();

      let paidThisMonth = 0;
      let billableCount = 0;
      if (activeProg) {
        const exemptSet = new Set(DB.parseIdList(activeProg.bebasIds));
        students.forEach((s) => {
          if (exemptSet.has(s.id)) return;
          billableCount++;
          const hasAny = DB.all('kasDues').some(
            (d) => d.programId === activeProg.id && d.studentId === s.id &&
              (activeProg.frekuensi === 'Sekali' ? d.periodeKey === 'once' : String(d.periodeKey || '').startsWith(view.month))
          );
          if (hasAny) paidThisMonth++;
        });
      }
      const paidPct = billableCount ? Math.round((paidThisMonth / billableCount) * 100) : 100;

      const arrearsList = students.map((s) => {
        const info = E.studentAllProgramsArrears(s.id, defMonth, sem.id);
        return { student: s, ...info };
      }).filter((x) => x.totalArrears > 0).sort((a, b) => b.totalArrears - a.totalArrears);

      const recentLedger = sortDesc(DB.all('kasLedger').filter((l) => inSemester(l.tanggal, sem))).slice(0, 6);
      const otherRoutineProgs = allPrograms.filter((p) => p.tipe === 'Rutin' && !E.programMatchesSemester(p, sem.id));

      pane.innerHTML = `
        ${(sum.pendingCount > 0 || sum.waitingClosingCount > 0) ? `
          <div class="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <span class="flex items-center gap-2 font-medium">
              ${icon('clock', 'h-4 w-4 text-amber-700')}
              ${isBen
                ? `Terdapat <b>${sum.pendingCount}</b> pengeluaran menunggu persetujuan Wali Kelas dan <b>${sum.waitingClosingCount}</b> pengajuan tutup buku.`
                : `Terdapat <b>${sum.pendingCount}</b> pengajuan pengeluaran (${fmtRp(sum.pendingNominal)}) dan <b>${sum.waitingClosingCount}</b> tutup buku menunggu persetujuan Anda.`}
            </span>
            <button type="button" class="btn btn-warn btn-sm" id="kr-go-tutup">${isBen ? 'Lihat Status' : 'Tinjau Sekarang'}</button>
          </div>` : ''}

        <div class="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div class="card kpi-card p-4 sm:p-5" style="--kpi-accent:var(--brand)">
            <div class="flex items-start justify-between gap-2">
              <span class="text-xs font-bold uppercase tracking-wider text-slate-600">Saldo Akhir (${esc(sem.shortLabel)})</span>
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100/80 text-emerald-700">${icon('wallet', 'h-4 w-4')}</span>
            </div>
            <div class="mt-3 font-mono text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">${esc(fmtRp(semSum.saldoAkhir))}</div>
            <div class="mt-1 text-xs text-slate-600">Saldo Awal ${esc(fmtRp(semSum.saldoAwal))} · Total TA ${esc(fmtRp(semSum.globalSaldo))}</div>
          </div>

          <div class="card kpi-card p-4 sm:p-5" style="--kpi-accent:#0284C7">
            <div class="flex items-start justify-between gap-2">
              <span class="text-xs font-bold uppercase tracking-wider text-slate-600">Pemasukan ${esc(sem.shortLabel)}</span>
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100/80 text-sky-700">${icon('arrow-down-left', 'h-4 w-4')}</span>
            </div>
            <div class="mt-3 font-mono text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">${esc(fmtRp(semSum.totalMasuk))}</div>
            <div class="mt-1 text-xs text-slate-600">${esc(fmtMonth(view.month))}: ${esc(fmtRp(sum.totalMasuk))}</div>
          </div>

          <div class="card kpi-card p-4 sm:p-5" style="--kpi-accent:#E11D48">
            <div class="flex items-start justify-between gap-2">
              <span class="text-xs font-bold uppercase tracking-wider text-slate-600">Pengeluaran ${esc(sem.shortLabel)}</span>
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100/80 text-rose-700">${icon('arrow-up-right', 'h-4 w-4')}</span>
            </div>
            <div class="mt-3 font-mono text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">${esc(fmtRp(semSum.totalKeluar))}</div>
            <div class="mt-1 text-xs text-slate-600">${sum.pendingCount ? `${sum.pendingCount} transaksi menunggu ACC` : `${esc(fmtMonth(view.month))}: ${esc(fmtRp(sum.totalKeluar))}`}</div>
          </div>

          <div class="card kpi-card p-4 sm:p-5" style="--kpi-accent:#D97706">
            <div class="flex items-start justify-between gap-2">
              <span class="text-xs font-bold uppercase tracking-wider text-slate-600">Partisipasi (${esc(fmtMonth(view.month))})</span>
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100/80 text-amber-700">${icon('users', 'h-4 w-4')}</span>
            </div>
            <div class="mt-3 font-mono text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">${paidPct}%</div>
            <div class="mt-1 text-xs text-slate-600">${paidThisMonth} dari ${billableCount} siswa wajib iuran</div>
          </div>
        </div>

        <section class="card mt-6 overflow-hidden">
          <div class="band-slate flex flex-wrap items-center justify-between gap-2 px-5 py-3">
            <h2 class="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              ${icon('bar-chart-3', 'h-4 w-4 text-brand')} Arus Kas ${esc(sem.label)} (${esc(sem.rangeLabel)})
            </h2>
            <div class="flex items-center gap-4 text-xs text-slate-600">
              <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm" style="background:var(--brand)"></span>Pemasukan</span>
              <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-rose-500"></span>Pengeluaran</span>
            </div>
          </div>
          <div class="p-4 sm:p-5">
            <div class="grid grid-cols-6 gap-2 sm:gap-4">
              ${trend.map((t) => {
                const hIn = Math.round((t.masuk / maxBar) * 100);
                const hOut = Math.round((t.keluar / maxBar) * 100);
                return `
                  <div class="flex flex-col items-center gap-1.5" title="${esc(t.label)} · Masuk: ${esc(fmtRp(t.masuk))} · Keluar: ${esc(fmtRp(t.keluar))}">
                    <div class="flex h-28 items-end gap-1">
                      <div class="w-3.5 rounded-t bg-emerald-600 transition-all sm:w-5" style="height:${Math.max(t.masuk ? 4 : 0, hIn)}%;background:var(--brand)"></div>
                      <div class="w-3.5 rounded-t bg-rose-500 transition-all sm:w-5" style="height:${Math.max(t.keluar ? 4 : 0, hOut)}%"></div>
                    </div>
                    <div class="text-center font-mono text-[11px] font-semibold text-slate-600">${esc(t.label)}</div>
                  </div>`;
              }).join('')}
            </div>
          </div>
        </section>

        <div class="mt-6 grid gap-5 lg:grid-cols-12">
          <section class="card overflow-hidden lg:col-span-5">
            <div class="band-brand flex items-center justify-between px-5 py-3">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('layers', 'h-4 w-4')} Program Iuran (${esc(sem.shortLabel)})</h2>
              ${!isBen ? `<button type="button" class="btn btn-soft btn-sm" id="kr-add-p">${icon('plus', 'h-3.5 w-3.5')} Tambah</button>` : ''}
            </div>
            <div class="divide-y divide-slate-100">
              ${programs.length ? programs.map((p) => {
                const exCount = DB.parseIdList(p.bebasIds).length;
                const pSem = p.semester || semesterFromDate(p.periodeMulai);
                return `
                  <div class="p-4">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <div class="font-bold text-slate-900">${esc(p.nama)}</div>
                        <div class="mt-1 flex flex-wrap gap-1.5">${pill(pSem)} ${pill(p.tipe)} ${pill(p.status)}</div>
                      </div>
                      <div class="text-right font-mono text-sm font-extrabold text-brand">${esc(fmtRp(p.nominal))}</div>
                    </div>
                    <div class="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span>Frekuensi: <b>${esc(p.frekuensi)}</b>${exCount ? ` · ${exCount} siswa bebas` : ''}</span>
                      <div class="flex gap-1.5">
                        <button type="button" class="btn btn-soft btn-sm" data-open-iuran="${esc(p.id)}">Catat Iuran</button>
                        ${!isBen ? `<button type="button" class="btn btn-ghost btn-sm" data-edit-prog="${esc(p.id)}" title="Ubah Program">${icon('pencil', 'h-3.5 w-3.5')}</button>` : ''}
                      </div>
                    </div>
                  </div>`;
              }).join('') : `
                <div class="p-5 text-center">
                  ${TW.UI.empty('layers', `Belum terdapat program iuran kas pada ${sem.label}.`)}
                  ${!isBen && otherRoutineProgs.length ? `<button type="button" class="btn btn-soft btn-sm mt-2" id="kr-clone-prev">${icon('copy', 'h-3.5 w-3.5')} Salin Program Rutin ke ${esc(sem.label)}</button>` : ''}
                </div>`}
            </div>
          </section>

          <section class="card overflow-hidden lg:col-span-7">
            <div class="band-slate flex items-center justify-between px-5 py-3">
              <h2 class="flex items-center gap-2 text-sm font-extrabold text-slate-900">${icon('alert-circle', 'h-4 w-4 text-amber-600')} Pemantauan Tunggakan &amp; Mutasi Terbaru</h2>
              <span class="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-900">${arrearsList.length} siswa</span>
            </div>
            <div class="divide-y divide-slate-100">
              ${arrearsList.length ? arrearsList.slice(0, 5).map((item) => `
                <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div class="min-w-0">
                    <div class="truncate text-sm font-bold text-slate-900">${esc(item.student.nama)}</div>
                    <div class="text-xs text-slate-500">${item.details.map((d) => `${esc(d.program.nama)} (${d.unpaidCount} periode)`).join(' · ')}</div>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-xs font-extrabold text-rose-700">${esc(fmtRp(item.totalArrears))}</span>
                    <button type="button" class="btn btn-soft btn-sm" data-jump-iuran="${esc(item.student.nama)}">Bayar</button>
                    ${!isBen ? `<button type="button" class="btn btn-ghost btn-sm" data-wa-kas="${esc(item.student.id)}" title="Kirim Pengingat WA Orang Tua">${icon('message-circle', 'h-3.5 w-3.5')}</button>` : ''}
                  </div>
                </div>`).join('') : `<div class="p-4 text-center text-xs font-medium text-emerald-700">Seluruh peserta didik tertib melunasi iuran hingga bulan ini.</div>`}
            </div>
            ${recentLedger.length ? `
              <div class="border-t border-slate-200 bg-slate-50/60 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-600">Transaksi Buku Kas Terakhir</div>
              <div class="divide-y divide-slate-100">
                ${recentLedger.slice(0, 3).map((l) => `
                  <div class="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                    <div class="min-w-0">
                      <div class="truncate font-semibold text-slate-800">${esc(l.uraian)}</div>
                      <div class="text-slate-500">${esc(fmtDate(l.tanggal))} · ${esc(l.kategori)}</div>
                    </div>
                    <div class="text-right">
                      <div class="font-mono font-bold ${l.jenis === 'Masuk' ? 'text-emerald-700' : 'text-rose-700'}">${l.jenis === 'Masuk' ? '+' : '-'}${esc(fmtRp(l.nominal))}</div>
                      <div>${pill(l.statusPersetujuan)}</div>
                    </div>
                  </div>`).join('')}
              </div>` : ''}
          </section>
        </div>`;

      pane.querySelector('#kr-go-tutup')?.addEventListener('click', () => {
        view.tab = sum.pendingCount > 0 ? 'buku' : 'tutup';
        TW.App.render({ keepScroll: true });
      });
      pane.querySelector('#kr-add-p')?.addEventListener('click', () => openProgramModal(null));
      pane.querySelector('#kr-clone-prev')?.addEventListener('click', () => {
        try {
          otherRoutineProgs.forEach((src) => {
            DB.saveKasProgram(null, {
              semester: sem.id,
              nama: src.nama.replace(/\s*\(Semester\s+(Ganjil|Genap)\)/i, '') + ` (Semester ${sem.id})`,
              tipe: src.tipe,
              frekuensi: src.frekuensi,
              nominal: src.nominal,
              periodeMulai: sem.startMonth,
              batasPersetujuan: src.batasPersetujuan,
              bebasIds: src.bebasIds,
              status: 'Aktif',
              catatan: src.catatan,
            });
          });
          TW.UI.toast(`Program rutin berhasil disalin ke ${sem.label}.`);
          rerender(true);
        } catch (ex) {
          TW.UI.toast(ex.message, 'error');
        }
      });
      pane.querySelectorAll('[data-edit-prog]').forEach((b) => b.addEventListener('click', () => openProgramModal(b.dataset.editProg)));
      pane.querySelectorAll('[data-open-iuran]').forEach((b) => b.addEventListener('click', () => {
        view.programId = b.dataset.openIuran;
        view.tab = 'iuran';
        TW.App.render({ keepScroll: false });
      }));
      pane.querySelectorAll('[data-jump-iuran]').forEach((b) => b.addEventListener('click', () => {
        view.search = b.dataset.jumpIuran;
        view.tab = 'iuran';
        TW.App.render({ keepScroll: false });
      }));
      pane.querySelectorAll('[data-wa-kas]').forEach((b) => b.addEventListener('click', () => {
        TW.App.navigate('comms', { studentId: b.dataset.waKas, template: 'kas' });
      }));
    }

    function renderIuran() {
      const prog = programs.find((p) => p.id === view.programId) || programs[0];
      if (!prog) {
        pane.innerHTML = `<div class="card p-6">${TW.UI.empty('layers', `Belum ada program iuran kas pada ${sem.label}.`, !isBen ? 'Tambahkan program iuran terlebih dahulu.' : 'Hubungi Wali Kelas untuk membuat program iuran.')}</div>`;
        return;
      }

      const isOnce = prog.frekuensi === 'Sekali';
      const isWeekly = prog.frekuensi === 'Mingguan';
      const isLocked = !isOnce && DB.isMonthLocked(view.month);
      const weeks = isWeekly ? weeksInMonth(view.month) : [];
      const exemptSet = new Set(DB.parseIdList(prog.bebasIds));
      const allDues = DB.all('kasDues').filter((d) => d.programId === prog.id);
      const q = view.search.trim().toLowerCase();
      const students = DB.activeStudents().filter((s) => !q || s.nama.toLowerCase().includes(q) || s.nisn.includes(q));

      const cellHTML = (student, pKey, pLabel) => {
        const rec = allDues.find((d) => d.studentId === student.id && d.periodeKey === pKey);
        const isExempt = exemptSet.has(student.id) || rec?.status === 'Bebas';
        if (isExempt && !rec) {
          return `<span class="inline-flex rounded-md bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700 ring-1 ring-inset ring-sky-200">Bebas</span>`;
        }
        if (rec) {
          const full = rec.status === 'Lunas' && rec.nominal >= prog.nominal;
          const cls = rec.status === 'Bebas'
            ? 'bg-sky-50 text-sky-800 border-sky-200'
            : full
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
              : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100';
          const lbl = rec.status === 'Bebas' ? 'Bebas' : full ? '✓ Lunas' : fmtRp(rec.nominal);
          return `<button type="button" data-due-cell data-sid="${esc(student.id)}" data-pkey="${esc(pKey)}" data-plabel="${esc(pLabel)}" class="rounded-lg border px-2 py-1 font-mono text-[11px] font-bold transition ${cls}" title="${esc(rec.tanggal)} · ${esc(rec.metode)}">${esc(lbl)}</button>`;
        }
        if (isLocked) {
          return `<span class="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-400" title="Bulan terkunci">${icon('lock', 'h-3 w-3')}</span>`;
        }
        return `<button type="button" data-due-cell data-sid="${esc(student.id)}" data-pkey="${esc(pKey)}" data-plabel="${esc(pLabel)}" class="rounded-lg border border-dashed border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-500 transition hover:border-brand hover:bg-brand-soft/40 hover:text-brand">+ Bayar</button>`;
      };

      pane.innerHTML = `
        <div class="card mb-4 overflow-hidden">
          <div class="band-brand flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
            <div class="flex-1">
              <label class="label" for="ki-prog">Program Iuran Kas</label>
              <select class="input text-xs font-semibold" id="ki-prog">
                ${programs.map((p) => `<option value="${esc(p.id)}" ${p.id === prog.id ? 'selected' : ''}>${esc(p.nama)} (${esc(p.frekuensi)} · ${esc(fmtRp(p.nominal))})</option>`).join('')}
              </select>
            </div>
            ${!isOnce ? `
              <div class="sm:w-44">
                <label class="label" for="ki-month">Bulan Pencatatan</label>
                <input class="input font-mono text-xs" id="ki-month" type="month" min="${esc(sem.startMonth)}" max="${esc(sem.endMonth)}" value="${esc(view.month)}">
              </div>` : ''}
            <div class="sm:w-56">
              <label class="label" for="ki-q">Cari Peserta Didik</label>
              <input class="input text-xs" id="ki-q" type="search" placeholder="Nama atau NISN…" value="${esc(view.search)}">
            </div>
            <div class="flex gap-2">
              <button type="button" class="btn btn-primary" id="ki-batch" ${isLocked ? 'disabled' : ''}>${icon('check-check', 'h-4 w-4')} Bayar Kolektif</button>
            </div>
          </div>
          ${isLocked ? `
            <div class="flex items-center gap-2 border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900">
              ${icon('lock', 'h-3.5 w-3.5')} Pembukuan bulan ${esc(fmtMonth(view.month))} berstatus Terkunci (telah disahkan Wali Kelas).
            </div>` : ''}
        </div>

        <div class="card overflow-hidden">
          <div class="scroll-x">
            <table class="tbl">
              <thead>
                <tr>
                  <th class="w-10 text-center">No</th>
                  <th>Peserta Didik</th>
                  ${isWeekly
                    ? weeks.map((w) => `<th class="text-center">${esc(w.short)}<div class="text-[10px] font-normal text-slate-500">${esc(w.range)}</div></th>`).join('')
                    : `<th class="text-center">${isOnce ? 'Status Pembayaran' : `Status ${esc(fmtMonth(view.month))}`}</th>`}
                  <th class="text-right">Terbayar (${isOnce ? 'Total' : 'Bulan Ini'})</th>
                  <th class="text-right">Tunggakan s.d. Ini</th>
                </tr>
              </thead>
              <tbody>
                ${students.length ? students.map((s, idx) => {
                  const stats = E.studentProgramStats(s.id, prog, view.month);
                  let monthPaid = 0;
                  if (isOnce) {
                    monthPaid = stats.paid;
                  } else {
                    monthPaid = allDues
                      .filter((d) => d.studentId === s.id && String(d.periodeKey || '').startsWith(view.month))
                      .reduce((acc, d) => acc + (Number(d.nominal) || 0), 0);
                  }
                  return `
                    <tr>
                      <td class="text-center font-mono text-xs text-slate-400">${idx + 1}</td>
                      <td>
                        <div class="font-bold text-slate-900">${esc(s.nama)}</div>
                        <div class="font-mono text-[11px] text-slate-500">NISN ${esc(s.nisn)}${stats.isExempt ? ' · <span class="text-sky-700 font-sans font-semibold">Bebas Iuran</span>' : ''}</div>
                      </td>
                      ${isWeekly
                        ? weeks.map((w) => `<td class="text-center">${cellHTML(s, w.key, `${fmtMonth(view.month)} · ${w.short}`)}</td>`).join('')
                        : `<td class="text-center">${cellHTML(s, isOnce ? 'once' : view.month, isOnce ? 'Sekali Bayar' : fmtMonth(view.month))}</td>`}
                      <td class="text-right font-mono text-xs font-bold text-emerald-700">${esc(fmtRp(monthPaid))}</td>
                      <td class="text-right font-mono text-xs font-bold ${stats.arrears > 0 ? 'text-rose-700' : 'text-slate-400'}">${stats.isExempt ? 'Bebas' : stats.arrears > 0 ? esc(fmtRp(stats.arrears)) : 'Lunas'}</td>
                    </tr>`;
                }).join('') : `<tr><td colspan="${isWeekly ? 8 : 5}">${TW.UI.empty('users', 'Peserta didik tidak ditemukan.')}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>`;

      pane.querySelector('#ki-prog').addEventListener('change', (e) => {
        view.programId = e.target.value;
        TW.App.render({ keepScroll: true });
      });
      pane.querySelector('#ki-month')?.addEventListener('change', (e) => {
        const picked = e.target.value || defMonth;
        view.month = inSemester(picked, sem) ? picked : defMonth;
        TW.App.render({ keepScroll: true });
      });
      pane.querySelector('#ki-q').addEventListener('input', (e) => {
        view.search = e.target.value;
        renderIuran();
        const inp = pane.querySelector('#ki-q');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      });
      pane.querySelector('#ki-batch').addEventListener('click', () => openBatchDuesModal(prog));
      pane.querySelectorAll('[data-due-cell]').forEach((btn) => {
        btn.addEventListener('click', () => {
          openDueModal({
            programId: prog.id,
            studentId: btn.dataset.sid,
            periodeKey: btn.dataset.pkey,
            labelPeriode: btn.dataset.plabel,
          });
        });
      });
      TW.UI.refreshIcons();
    }

    function renderBuku() {
      const ledgerAll = sortDesc(DB.all('kasLedger'));
      const semMonths = sem.months.slice();
      if (view.ledgerMonth !== 'semester' && view.ledgerMonth !== 'Semua' && !semMonths.includes(view.ledgerMonth)) {
        view.ledgerMonth = 'semester';
      }

      const rows = ledgerAll.filter((l) => {
        if (view.ledgerMonth === 'semester' && !inSemester(l.tanggal, sem)) return false;
        if (view.ledgerMonth !== 'semester' && view.ledgerMonth !== 'Semua' && !String(l.tanggal || '').startsWith(view.ledgerMonth)) return false;
        if (view.ledgerFilterJenis !== 'Semua' && l.jenis !== view.ledgerFilterJenis) return false;
        if (view.ledgerFilterStatus !== 'Semua' && l.statusPersetujuan !== view.ledgerFilterStatus) return false;
        return true;
      });

      pane.innerHTML = `
        <div class="card mb-4 p-4">
          <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div class="grid flex-1 gap-3 sm:grid-cols-3">
              <div>
                <label class="label" for="kb-m">Cakupan Periode</label>
                <select class="input text-xs" id="kb-m">
                  <option value="semester" ${view.ledgerMonth === 'semester' ? 'selected' : ''}>${esc(sem.label)} (${esc(sem.shortRange)})</option>
                  ${semMonths.map((m) => `<option value="${esc(m)}" ${view.ledgerMonth === m ? 'selected' : ''}>— ${esc(fmtMonth(m))}</option>`).join('')}
                  <option value="Semua" ${view.ledgerMonth === 'Semua' ? 'selected' : ''}>Seluruh TA ${esc(sem.tp)} (Ganjil &amp; Genap)</option>
                </select>
              </div>
              <div>
                <label class="label" for="kb-j">Jenis Transaksi</label>
                <select class="input text-xs" id="kb-j">
                  <option value="Semua">Semua (Masuk &amp; Keluar)</option>
                  <option value="Masuk" ${view.ledgerFilterJenis === 'Masuk' ? 'selected' : ''}>Pemasukan Non-Iuran</option>
                  <option value="Keluar" ${view.ledgerFilterJenis === 'Keluar' ? 'selected' : ''}>Pengeluaran</option>
                </select>
              </div>
              <div>
                <label class="label" for="kb-s">Status Persetujuan</label>
                <select class="input text-xs" id="kb-s">
                  <option value="Semua">Semua Status</option>
                  ${DB.ENUMS.kasLedger.statusPersetujuan.map((s) => `<option ${view.ledgerFilterStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
            </div>
            <button type="button" class="btn btn-primary shrink-0" id="kb-add">${icon('plus', 'h-4 w-4')} Tambah Transaksi</button>
          </div>
        </div>

        <div class="card overflow-hidden">
          <div class="scroll-x">
            <table class="tbl">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Jenis &amp; Kategori</th>
                  <th>Uraian &amp; Bukti</th>
                  <th class="text-right">Nominal</th>
                  <th>Status</th>
                  <th>Pencatat</th>
                  <th class="text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody>
                ${rows.length ? rows.map((l) => {
                  const locked = DB.isMonthLocked(String(l.tanggal || '').slice(0, 7));
                  const benBlocked = isBen && (locked || (l.statusPersetujuan === 'Disetujui' && l.disetujuiOleh && !l.disetujuiOleh.startsWith('Otomatis')));
                  const isImg = String(l.buktiRef || '').startsWith('data:image/');
                  const isUrl = /^https?:\/\//i.test(String(l.buktiRef || ''));
                  return `
                    <tr>
                      <td class="whitespace-nowrap font-mono text-xs">${esc(fmtDate(l.tanggal))}</td>
                      <td>
                        <div>${pill(l.jenis)}</div>
                        <div class="mt-1 text-xs font-medium text-slate-600">${esc(l.kategori)}</div>
                      </td>
                      <td class="min-w-[14rem]">
                        <div class="font-semibold text-slate-900">${esc(l.uraian)}</div>
                        ${l.catatan ? `<div class="mt-0.5 text-xs text-slate-500">${esc(l.catatan)}</div>` : ''}
                        ${isImg ? `<button type="button" class="mt-1 inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-brand hover:bg-slate-200" data-view-img="${esc(l.id)}">${icon('image', 'h-3 w-3')} Lihat Foto Nota</button>`
                          : isUrl ? `<a href="${esc(l.buktiRef)}" target="_blank" rel="noopener" class="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-brand underline">${icon('external-link', 'h-3 w-3')} Tautan Bukti</a>`
                          : l.buktiRef ? `<div class="mt-0.5 font-mono text-[11px] text-slate-500">Bukti: ${esc(l.buktiRef)}</div>` : ''}
                      </td>
                      <td class="whitespace-nowrap text-right font-mono text-sm font-bold ${l.jenis === 'Masuk' ? 'text-emerald-700' : 'text-rose-700'}">
                        ${l.jenis === 'Masuk' ? '+' : '-'}${esc(fmtRp(l.nominal))}
                        <div class="text-[10px] font-normal text-slate-400">${esc(l.metode)}</div>
                      </td>
                      <td>
                        ${pill(l.statusPersetujuan)}
                        ${l.disetujuiOleh ? `<div class="mt-0.5 text-[10px] text-slate-500">${esc(l.disetujuiOleh)}</div>` : ''}
                      </td>
                      <td class="text-xs text-slate-600">${esc(l.dicatatOleh || '-')}</td>
                      <td class="whitespace-nowrap text-right">
                        <div class="inline-flex items-center gap-1">
                          ${!isBen && l.statusPersetujuan === 'Menunggu' && !locked ? `
                            <button type="button" class="btn btn-soft btn-sm" data-acc-yes="${esc(l.id)}" title="Setujui Pengeluaran">${icon('check', 'h-3.5 w-3.5')}</button>
                            <button type="button" class="btn btn-warn btn-sm" data-acc-no="${esc(l.id)}" title="Tolak Pengeluaran">${icon('x', 'h-3.5 w-3.5')}</button>` : ''}
                          ${!locked && !benBlocked ? `
                            <button type="button" class="btn btn-ghost btn-sm" data-led-edit="${esc(l.id)}" title="Ubah">${icon('pencil', 'h-3.5 w-3.5')}</button>
                            <button type="button" class="btn btn-danger-soft btn-sm" data-led-del="${esc(l.id)}" title="Hapus">${icon('trash-2', 'h-3.5 w-3.5')}</button>` : `
                            <span class="rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-400">${locked ? 'Terkunci' : 'Disahkan'}</span>`}
                        </div>
                      </td>
                    </tr>`;
                }).join('') : `<tr><td colspan="7">${TW.UI.empty('receipt', 'Belum terdapat transaksi pada buku kas umum.')}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>`;

      pane.querySelector('#kb-m').addEventListener('change', (e) => { view.ledgerMonth = e.target.value; renderBuku(); });
      pane.querySelector('#kb-j').addEventListener('change', (e) => { view.ledgerFilterJenis = e.target.value; renderBuku(); });
      pane.querySelector('#kb-s').addEventListener('change', (e) => { view.ledgerFilterStatus = e.target.value; renderBuku(); });
      pane.querySelector('#kb-add').addEventListener('click', () => openLedgerModal(null));

      pane.querySelectorAll('[data-view-img]').forEach((b) => b.addEventListener('click', () => {
        const rec = DB.byId('kasLedger', b.dataset.viewImg);
        if (rec?.buktiRef) openReceiptPreview(rec.buktiRef, rec.uraian);
      }));
      pane.querySelectorAll('[data-led-edit]').forEach((b) => b.addEventListener('click', () => openLedgerModal(b.dataset.ledEdit)));
      pane.querySelectorAll('[data-led-del]').forEach((b) => b.addEventListener('click', async () => {
        const ok = await TW.UI.confirm({
          title: 'Hapus Transaksi Kas',
          message: 'Transaksi buku kas ini akan dihapus secara permanen.',
          confirmText: 'Ya, Hapus',
          danger: true,
        });
        if (!ok) return;
        try {
          DB.removeKasLedger(b.dataset.ledDel);
          TW.UI.toast('Transaksi kas dihapus.', 'info');
          rerender(true);
        } catch (ex) {
          TW.UI.toast(ex.message, 'error');
        }
      }));
      pane.querySelectorAll('[data-acc-yes]').forEach((b) => b.addEventListener('click', () => {
        try {
          DB.approveKasLedger(b.dataset.accYes, 'Disetujui');
          TW.UI.toast('Pengeluaran kas disetujui.');
          rerender(true);
        } catch (ex) { TW.UI.toast(ex.message, 'error'); }
      }));
      pane.querySelectorAll('[data-acc-no]').forEach((b) => b.addEventListener('click', async () => {
        const ok = await TW.UI.confirm({
          title: 'Tolak Pengajuan Pengeluaran',
          message: 'Pengeluaran ini akan ditandai Ditolak dan tidak dihitung dalam saldo kas.',
          confirmText: 'Ya, Tolak',
          danger: true,
        });
        if (!ok) return;
        try {
          DB.approveKasLedger(b.dataset.accNo, 'Ditolak');
          TW.UI.toast('Pengajuan pengeluaran ditolak.', 'warn');
          rerender(true);
        } catch (ex) { TW.UI.toast(ex.message, 'error'); }
      }));
      TW.UI.refreshIcons();
    }

    function renderTutup() {
      const pendingItems = sortDesc(DB.all('kasLedger').filter((l) => l.statusPersetujuan === 'Menunggu'));
      const mSum = E.kasSummary(view.month);
      const closings = DB.all('kasClosings').sort((a, b) => String(b.bulan).localeCompare(String(a.bulan)));
      const curClosing = closings.find((c) => c.bulan === view.month);
      const curStatus = curClosing?.status || 'Terbuka';
      const pendingInMonth = pendingItems.filter((p) => String(p.tanggal || '').startsWith(view.month)).length;

      pane.innerHTML = `
        <div class="grid gap-5 lg:grid-cols-12">
          <section class="card overflow-hidden lg:col-span-5">
            <div class="${pendingItems.length ? 'band-amber' : 'band-slate'} px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('file-check-2', 'h-4 w-4')} Persetujuan Pengeluaran</h2>
              <p class="text-xs opacity-85">Pengeluaran di atas batas otomatis memerlukan persetujuan Wali Kelas</p>
            </div>
            <div class="divide-y divide-slate-100">
              ${pendingItems.length ? pendingItems.map((l) => `
                <div class="p-4">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <div class="font-bold text-slate-900">${esc(l.uraian)}</div>
                      <div class="mt-0.5 text-xs text-slate-500">${esc(fmtDate(l.tanggal))} · ${esc(l.kategori)}</div>
                    </div>
                    <span class="font-mono text-sm font-extrabold text-rose-700">${esc(fmtRp(l.nominal))}</span>
                  </div>
                  ${l.catatan ? `<p class="mt-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-600">${esc(l.catatan)}</p>` : ''}
                  <div class="mt-3 flex items-center justify-between gap-2">
                    <span class="text-[11px] text-slate-500">Oleh: ${esc(l.dicatatOleh || '-')}</span>
                    ${!isBen ? `
                      <div class="flex gap-1.5">
                        <button type="button" class="btn btn-warn btn-sm" data-t-no="${esc(l.id)}">Tolak</button>
                        <button type="button" class="btn btn-primary btn-sm" data-t-yes="${esc(l.id)}">${icon('check', 'h-3.5 w-3.5')} Setujui</button>
                      </div>` : pill('Menunggu')}
                  </div>
                </div>`).join('') : TW.UI.empty('check-circle-2', 'Tidak ada pengajuan pengeluaran yang menunggu.')}
            </div>
          </section>

          <section class="card overflow-hidden lg:col-span-7">
            <div class="band-brand flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div>
                <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('lock', 'h-4 w-4')} Tutup Buku &amp; Rekonsiliasi Bulanan</h2>
                <p class="text-xs opacity-85">Bulan berstatus Terkunci melindungi catatan keuangan dari perubahan sepihak</p>
              </div>
              <input class="input w-40 font-mono text-xs" type="month" id="kt-month" min="${esc(sem.startMonth)}" max="${esc(sem.endMonth)}" value="${esc(view.month)}">
            </div>

            <div class="space-y-4 p-5">
              <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <div class="text-xs font-semibold text-slate-500">Status Pembukuan ${esc(fmtMonth(view.month))}</div>
                  <div class="mt-1">${pill(curStatus)}</div>
                </div>
                <div class="text-right text-xs text-slate-600">
                  ${curClosing?.diajukanOleh ? `<div>Diajukan: <b>${esc(curClosing.diajukanOleh)}</b></div>` : ''}
                  ${curClosing?.disahkanOleh ? `<div>Disahkan: <b>${esc(curClosing.disahkanOleh)}</b> (${esc(fmtDate(curClosing.tanggalSah))})</div>` : ''}
                </div>
              </div>

              <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div class="rounded-xl border border-slate-200 bg-white p-3">
                  <div class="text-[11px] font-semibold text-slate-500">Saldo Awal</div>
                  <div class="mt-1 font-mono text-sm font-extrabold text-slate-900">${esc(fmtRp(mSum.saldoAwal))}</div>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white p-3">
                  <div class="text-[11px] font-semibold text-slate-500">Pemasukan</div>
                  <div class="mt-1 font-mono text-sm font-extrabold text-emerald-700">${esc(fmtRp(mSum.totalMasuk))}</div>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white p-3">
                  <div class="text-[11px] font-semibold text-slate-500">Pengeluaran</div>
                  <div class="mt-1 font-mono text-sm font-extrabold text-rose-700">${esc(fmtRp(mSum.totalKeluar))}</div>
                </div>
                <div class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                  <div class="text-[11px] font-semibold text-emerald-800">Saldo Akhir</div>
                  <div class="mt-1 font-mono text-sm font-extrabold text-emerald-950">${esc(fmtRp(mSum.saldoAkhir))}</div>
                </div>
              </div>

              ${pendingInMonth > 0 ? `
                <div class="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Masih terdapat <b>${pendingInMonth}</b> pengeluaran berstatus Menunggu pada bulan ini. Selesaikan persetujuan terlebih dahulu sebelum mengunci buku.
                </div>` : ''}

              <div>
                <label class="label" for="kt-note">Catatan Verifikasi / Saldo Fisik Tunai &amp; Rekening (Opsional)</label>
                <input class="input text-xs" id="kt-note" placeholder="Contoh: Cocok dengan uang tunai di brankas Bendahara" value="${esc(curClosing?.catatan || '')}" ${curStatus === 'Terkunci' && isBen ? 'disabled' : ''}>
              </div>

              <div class="flex flex-wrap justify-end gap-2">
                ${curStatus !== 'Terkunci' ? `
                  <button type="button" class="btn btn-soft" id="kt-submit">${icon('send', 'h-4 w-4')} ${curStatus === 'Menunggu Verifikasi' ? 'Perbarui Pengajuan' : 'Ajukan Verifikasi Bulanan'}</button>` : ''}
                ${!isBen ? (curStatus === 'Terkunci'
                  ? `<button type="button" class="btn btn-warn" id="kt-unlock">${icon('unlock', 'h-4 w-4')} Buka Kunci Bulan Ini</button>`
                  : `<button type="button" class="btn btn-primary" id="kt-lock">${icon('shield-check', 'h-4 w-4')} Sahkan &amp; Kunci Buku</button>`) : ''}
              </div>
            </div>

            <div class="border-t border-slate-200">
              <div class="band-slate px-5 py-2.5 text-xs font-bold uppercase tracking-wider">Riwayat Tutup Buku</div>
              <div class="scroll-x">
                <table class="tbl text-xs">
                  <thead><tr><th>Bulan</th><th>Semester</th><th class="text-right">Masuk</th><th class="text-right">Keluar</th><th class="text-right">Saldo Akhir</th><th>Status</th></tr></thead>
                  <tbody>
                    ${closings.length ? closings.map((c) => `
                      <tr>
                        <td class="font-semibold">${esc(fmtMonth(c.bulan))}</td>
                        <td>${pill(semesterFromDate(c.bulan))}</td>
                        <td class="text-right font-mono text-emerald-700">${esc(fmtRp(c.totalMasuk))}</td>
                        <td class="text-right font-mono text-rose-700">${esc(fmtRp(c.totalKeluar))}</td>
                        <td class="text-right font-mono font-bold">${esc(fmtRp(c.saldoAkhir))}</td>
                        <td>${pill(c.status)}</td>
                      </tr>`).join('') : `<tr><td colspan="6" class="py-4 text-center text-slate-400">Belum terdapat riwayat tutup buku bulanan.</td></tr>`}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>`;

      pane.querySelectorAll('[data-t-yes]').forEach((b) => b.addEventListener('click', () => {
        try {
          DB.approveKasLedger(b.dataset.tYes, 'Disetujui');
          TW.UI.toast('Pengeluaran kas disetujui.');
          rerender(true);
        } catch (ex) { TW.UI.toast(ex.message, 'error'); }
      }));
      pane.querySelectorAll('[data-t-no]').forEach((b) => b.addEventListener('click', async () => {
        const ok = await TW.UI.confirm({ title: 'Tolak Pengeluaran', message: 'Pengeluaran ini akan berstatus Ditolak.', confirmText: 'Ya, Tolak', danger: true });
        if (!ok) return;
        try {
          DB.approveKasLedger(b.dataset.tNo, 'Ditolak');
          TW.UI.toast('Pengeluaran ditolak.', 'warn');
          rerender(true);
        } catch (ex) { TW.UI.toast(ex.message, 'error'); }
      }));
      pane.querySelector('#kt-month').addEventListener('change', (e) => {
        const picked = e.target.value || defMonth;
        view.month = inSemester(picked, sem) ? picked : defMonth;
        renderTutup();
      });
      pane.querySelector('#kt-submit')?.addEventListener('click', () => {
        try {
          const note = pane.querySelector('#kt-note')?.value || '';
          DB.submitKasClosing(view.month, mSum, note);
          TW.UI.toast(`Verifikasi kas bulan ${fmtMonth(view.month)} diajukan.`);
          rerender(true);
        } catch (ex) { TW.UI.toast(ex.message, 'error'); }
      });
      pane.querySelector('#kt-lock')?.addEventListener('click', async () => {
        if (pendingInMonth > 0) return TW.UI.toast('Selesaikan persetujuan pengeluaran yang masih Menunggu terlebih dahulu.', 'warn');
        const ok = await TW.UI.confirm({
          title: 'Sahkan & Kunci Buku Bulanan',
          message: `Setelah dikunci, transaksi bulan <b>${esc(fmtMonth(view.month))}</b> tidak dapat diubah oleh Bendahara.`,
          confirmText: 'Sahkan & Kunci',
        });
        if (!ok) return;
        try {
          const note = pane.querySelector('#kt-note')?.value || '';
          DB.settleKasClosing(view.month, 'lock', mSum, note);
          TW.UI.toast(`Buku kas ${fmtMonth(view.month)} resmi disahkan dan dikunci.`);
          rerender(true);
        } catch (ex) { TW.UI.toast(ex.message, 'error'); }
      });
      pane.querySelector('#kt-unlock')?.addEventListener('click', async () => {
        const ok = await TW.UI.confirm({
          title: 'Buka Kunci Buku Bulanan',
          message: `Pembukuan bulan <b>${esc(fmtMonth(view.month))}</b> akan dibuka kembali agar koreksi dapat dilakukan.`,
          confirmText: 'Ya, Buka Kunci',
          danger: true,
        });
        if (!ok) return;
        try {
          DB.settleKasClosing(view.month, 'unlock', mSum);
          TW.UI.toast(`Kunci pembukuan ${fmtMonth(view.month)} dibuka.`, 'info');
          rerender(true);
        } catch (ex) { TW.UI.toast(ex.message, 'error'); }
      });
      TW.UI.refreshIcons();
    }

    function renderLaporan() {
      const m = view.month;
      const isSemScope = view.reportScope === 'semester';
      const mSum = E.kasSummary(isSemScope ? sem.id : m);
      const prog = programs.find((p) => p.id === view.programId) || programs[0];
      const periodLabel = isSemScope ? `${sem.label} (${sem.rangeLabel})` : fmtMonth(m);
      const startRefDate = isSemScope ? sem.startDate : `${m}-01`;
      const targetYm = isSemScope ? defMonth : m;

      const rowsArus = [];
      if (isSemScope) {
        sem.months.forEach((ym) => {
          const ymDues = DB.all('kasDues').filter((d) => String(d.tanggal || '').startsWith(ym) && d.nominal > 0);
          const ymTotal = ymDues.reduce((acc, d) => acc + (Number(d.nominal) || 0), 0);
          if (ymTotal > 0) {
            rowsArus.push({
              tanggal: `${ym}-01`,
              uraian: `Akumulasi Setoran Iuran Kas Siswa (${ymDues.length} transaksi setoran pada ${fmtMonth(ym)})`,
              kategori: 'Iuran Kas Siswa',
              masuk: ymTotal,
              keluar: 0,
            });
          }
        });
        DB.all('kasLedger')
          .filter((l) => inSemester(l.tanggal, sem) && l.statusPersetujuan === 'Disetujui')
          .forEach((l) => {
            rowsArus.push({
              tanggal: l.tanggal,
              uraian: l.uraian,
              kategori: l.kategori,
              masuk: l.jenis === 'Masuk' ? l.nominal : 0,
              keluar: l.jenis === 'Keluar' ? l.nominal : 0,
            });
          });
        rowsArus.sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
      } else {
        const monthLedger = DB.all('kasLedger')
          .filter((l) => String(l.tanggal || '').startsWith(m) && l.statusPersetujuan === 'Disetujui')
          .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
        const monthDuesCount = DB.all('kasDues').filter((d) => String(d.tanggal || '').startsWith(m) && d.nominal > 0).length;
        if (mSum.duesMasuk > 0) {
          rowsArus.push({
            tanggal: `${m}-01`,
            uraian: `Akumulasi Setoran Iuran Kas Siswa (${monthDuesCount} transaksi setoran pada ${fmtMonth(m)})`,
            kategori: 'Iuran Kas Siswa',
            masuk: mSum.duesMasuk,
            keluar: 0,
          });
        }
        monthLedger.forEach((l) => {
          rowsArus.push({
            tanggal: l.tanggal,
            uraian: l.uraian,
            kategori: l.kategori,
            masuk: l.jenis === 'Masuk' ? l.nominal : 0,
            keluar: l.jenis === 'Keluar' ? l.nominal : 0,
          });
        });
      }

      const students = DB.activeStudents();

      pane.innerHTML = `
        <div class="card no-print mb-4 p-4">
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div class="flex flex-wrap items-end gap-3">
              <div>
                <label class="label" for="klp-type">Jenis Laporan</label>
                <select class="input text-xs font-semibold" id="klp-type">
                  <option value="arus_kas" ${view.reportType === 'arus_kas' ? 'selected' : ''}>Laporan Arus Kas (LPJ)</option>
                  <option value="iuran_siswa" ${view.reportType === 'iuran_siswa' ? 'selected' : ''}>Rekap Iuran &amp; Tunggakan Siswa</option>
                </select>
              </div>
              ${view.reportType === 'iuran_siswa' && programs.length ? `
                <div>
                  <label class="label" for="klp-prog">Program Iuran</label>
                  <select class="input text-xs" id="klp-prog">
                    ${programs.map((p) => `<option value="${esc(p.id)}" ${p.id === prog?.id ? 'selected' : ''}>${esc(p.nama)}</option>`).join('')}
                  </select>
                </div>` : ''}
              <div>
                <label class="label" for="klp-scope">Cakupan Periode</label>
                <select class="input text-xs font-semibold" id="klp-scope">
                  <option value="semester" ${isSemScope ? 'selected' : ''}>1 Semester Penuh (${esc(sem.shortLabel)})</option>
                  <option value="month" ${!isSemScope ? 'selected' : ''}>Per Bulan</option>
                </select>
              </div>
              ${!isSemScope ? `
                <div>
                  <label class="label" for="klp-month">Periode Bulan</label>
                  <input class="input w-40 font-mono text-xs" type="month" id="klp-month" min="${esc(sem.startMonth)}" max="${esc(sem.endMonth)}" value="${esc(m)}">
                </div>` : ''}
              <div>
                <label class="label" for="klp-orient">Kertas</label>
                <select class="input w-36 text-xs font-semibold" id="klp-orient">
                  <option value="portrait" ${view.reportOrient === 'portrait' ? 'selected' : ''}>A4 Portrait</option>
                  <option value="landscape" ${view.reportOrient === 'landscape' ? 'selected' : ''}>A4 Landscape</option>
                </select>
              </div>
              <label class="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                <input type="checkbox" id="klp-kepsek" ${view.includeKepsek ? 'checked' : ''}> TTD Kepala Sekolah
              </label>
            </div>
            <div class="flex gap-2">
              <button type="button" class="btn btn-ghost btn-sm" id="klp-csv">${icon('download', 'h-3.5 w-3.5')} Ekspor CSV</button>
              <button type="button" class="btn btn-primary btn-sm" id="klp-print">${icon('printer', 'h-3.5 w-3.5')} Cetak Laporan (PDF)</button>
            </div>
          </div>
        </div>

        <div class="card p-5 sm:p-7">
          ${letterheadHTML(cfg, {
            docTitle: view.reportType === 'arus_kas'
              ? `Laporan Pertanggungjawaban Keuangan Kas Kelas ${cfg.kelas || ''}`
              : `Rekapitulasi Iuran Kas Siswa Kelas ${cfg.kelas || ''}`,
            docSubtitle: `${view.reportType === 'iuran_siswa' && prog ? `Program: <b>${esc(prog.nama)}</b> · ` : ''}Periode: <b>${esc(periodLabel)}</b> · Tahun Pelajaran ${esc(sem.tp)}`,
          })}

          ${view.reportType === 'arus_kas' ? `
            <div class="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                <div class="text-slate-500">Saldo Awal ${isSemScope ? esc(sem.shortLabel) : 'Bulan'}</div>
                <div class="mt-0.5 font-mono font-bold text-slate-900">${esc(fmtRp(mSum.saldoAwal))}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                <div class="text-slate-500">Total Pemasukan</div>
                <div class="mt-0.5 font-mono font-bold text-emerald-700">${esc(fmtRp(mSum.totalMasuk))}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                <div class="text-slate-500">Total Pengeluaran</div>
                <div class="mt-0.5 font-mono font-bold text-rose-700">${esc(fmtRp(mSum.totalKeluar))}</div>
              </div>
              <div class="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs">
                <div class="text-emerald-800">Saldo Akhir ${isSemScope ? esc(sem.shortLabel) : 'Bulan'}</div>
                <div class="mt-0.5 font-mono font-extrabold text-emerald-950">${esc(fmtRp(mSum.saldoAkhir))}</div>
              </div>
            </div>

            <div class="scroll-x">
              <table class="tbl">
                <thead>
                  <tr>
                    <th class="w-10 text-center">No</th>
                    <th>Tanggal</th>
                    <th>Kategori</th>
                    <th>Uraian Transaksi</th>
                    <th class="text-right">Masuk (Rp)</th>
                    <th class="text-right">Keluar (Rp)</th>
                    <th class="text-right">Saldo (Rp)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td class="text-center font-mono text-xs">-</td>
                    <td class="font-mono text-xs">${esc(fmtDate(startRefDate))}</td>
                    <td class="text-xs">Saldo Awal</td>
                    <td class="font-semibold">Saldo kas bawaan dari periode sebelumnya</td>
                    <td class="text-right font-mono text-xs">-</td>
                    <td class="text-right font-mono text-xs">-</td>
                    <td class="text-right font-mono text-xs font-bold">${esc(fmtRp(mSum.saldoAwal))}</td>
                  </tr>
                  ${(() => {
                    let run = mSum.saldoAwal;
                    return rowsArus.length ? rowsArus.map((r, i) => {
                      run += r.masuk - r.keluar;
                      return `
                        <tr>
                          <td class="text-center font-mono text-xs">${i + 1}</td>
                          <td class="whitespace-nowrap font-mono text-xs">${esc(fmtDate(r.tanggal))}</td>
                          <td class="text-xs">${esc(r.kategori)}</td>
                          <td>${esc(r.uraian)}</td>
                          <td class="text-right font-mono text-xs text-emerald-700">${r.masuk ? esc(fmtRp(r.masuk)) : '-'}</td>
                          <td class="text-right font-mono text-xs text-rose-700">${r.keluar ? esc(fmtRp(r.keluar)) : '-'}</td>
                          <td class="text-right font-mono text-xs font-bold">${esc(fmtRp(run))}</td>
                        </tr>`;
                    }).join('') : `<tr><td colspan="7" class="py-4 text-center text-xs text-slate-500">Belum terdapat mutasi kas pada periode ${esc(periodLabel)}.</td></tr>`;
                  })()}
                </tbody>
                <tfoot>
                  <tr class="bg-slate-50 font-bold">
                    <td colspan="4" class="text-right text-xs uppercase tracking-wider text-slate-700">Total Mutasi &amp; Saldo Akhir (${esc(isSemScope ? sem.label : fmtMonth(m))})</td>
                    <td class="text-right font-mono text-xs text-emerald-700">${esc(fmtRp(mSum.totalMasuk))}</td>
                    <td class="text-right font-mono text-xs text-rose-700">${esc(fmtRp(mSum.totalKeluar))}</td>
                    <td class="text-right font-mono text-xs text-slate-900">${esc(fmtRp(mSum.saldoAkhir))}</td>
                  </tr>
                </tfoot>
              </table>
            </div>` : `
            <div class="scroll-x">
              <table class="tbl">
                <thead>
                  <tr>
                    <th class="w-10 text-center">No</th>
                    <th>NISN</th>
                    <th>Nama Peserta Didik</th>
                    <th class="text-right">Terbayar (${esc(isSemScope ? sem.shortLabel : fmtMonth(m))})</th>
                    <th class="text-right">Total Terbayar</th>
                    <th class="text-right">Tunggakan s.d. ${esc(fmtMonth(targetYm))}</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  ${prog && students.length ? students.map((s, i) => {
                    const stats = E.studentProgramStats(s.id, prog, targetYm);
                    const mPaid = prog.frekuensi === 'Sekali'
                      ? stats.paid
                      : DB.all('kasDues')
                          .filter((d) => d.programId === prog.id && d.studentId === s.id && (isSemScope ? inSemester(String(d.periodeKey || '').slice(0, 7), sem) : String(d.periodeKey || '').startsWith(m)))
                          .reduce((acc, d) => acc + (Number(d.nominal) || 0), 0);
                    return `
                      <tr>
                        <td class="text-center font-mono text-xs">${i + 1}</td>
                        <td class="font-mono text-xs">${esc(s.nisn)}</td>
                        <td class="font-semibold">${esc(s.nama)}</td>
                        <td class="text-right font-mono text-xs">${esc(fmtRp(mPaid))}</td>
                        <td class="text-right font-mono text-xs font-semibold text-emerald-700">${esc(fmtRp(stats.paid))}</td>
                        <td class="text-right font-mono text-xs font-bold ${stats.arrears > 0 ? 'text-rose-700' : ''}">${stats.isExempt ? 'Rp 0' : esc(fmtRp(stats.arrears))}</td>
                        <td class="text-xs">${stats.isExempt ? 'Bebas Iuran' : stats.arrears === 0 ? 'Lunas' : `Kurang ${stats.unpaidCount} periode`}</td>
                      </tr>`;
                  }).join('') : `<tr><td colspan="7" class="py-4 text-center text-xs text-slate-500">Data tidak tersedia.</td></tr>`}
                </tbody>
              </table>
            </div>`}

          ${kasSignatureBlockHTML(cfg, { includeKepsek: view.includeKepsek })}
        </div>`;

      pane.querySelector('#klp-type').addEventListener('change', (e) => { view.reportType = e.target.value; renderLaporan(); });
      pane.querySelector('#klp-prog')?.addEventListener('change', (e) => { view.programId = e.target.value; renderLaporan(); });
      pane.querySelector('#klp-scope').addEventListener('change', (e) => { view.reportScope = e.target.value; renderLaporan(); });
      pane.querySelector('#klp-month')?.addEventListener('change', (e) => {
        const picked = e.target.value || defMonth;
        view.month = inSemester(picked, sem) ? picked : defMonth;
        renderLaporan();
      });
      pane.querySelector('#klp-orient').addEventListener('change', (e) => { view.reportOrient = e.target.value; });
      pane.querySelector('#klp-kepsek').addEventListener('change', (e) => { view.includeKepsek = e.target.checked; renderLaporan(); });
      pane.querySelector('#klp-print').addEventListener('click', () => printDoc(view.reportOrient));
      pane.querySelector('#klp-csv').addEventListener('click', () => {
        const fileSuffix = isSemScope ? sem.code : m;
        if (view.reportType === 'arus_kas') {
          const csvRows = [['Tanggal', 'Kategori', 'Uraian', 'Pemasukan', 'Pengeluaran']];
          rowsArus.forEach((r) => csvRows.push([r.tanggal, r.kategori, r.uraian, String(r.masuk), String(r.keluar)]));
          const csv = '\uFEFF' + csvRows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
          download(`laporan-kas-${fileSuffix}.csv`, csv, 'text/csv;charset=utf-8');
        } else if (prog) {
          const csvRows = [['No', 'NISN', 'Nama', `Terbayar (${isSemScope ? sem.shortLabel : m})`, 'Total Terbayar', 'Tunggakan']];
          students.forEach((s, i) => {
            const st = E.studentProgramStats(s.id, prog, targetYm);
            const mPaid = prog.frekuensi === 'Sekali'
              ? st.paid
              : DB.all('kasDues').filter((d) => d.programId === prog.id && d.studentId === s.id && (isSemScope ? inSemester(String(d.periodeKey || '').slice(0, 7), sem) : String(d.periodeKey || '').startsWith(m))).reduce((acc, d) => acc + (Number(d.nominal) || 0), 0);
            csvRows.push([String(i + 1), s.nisn, s.nama, String(mPaid), String(st.paid), String(st.arrears)]);
          });
          const csv = '\uFEFF' + csvRows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
          download(`rekap-iuran-kas-${fileSuffix}.csv`, csv, 'text/csv;charset=utf-8');
        }
      });
      TW.UI.refreshIcons();
    }

    if (view.tab === 'iuran') renderIuran();
    else if (view.tab === 'buku') renderBuku();
    else if (view.tab === 'tutup') renderTutup();
    else if (view.tab === 'laporan') renderLaporan();
    else renderRingkasan();
  },
};
