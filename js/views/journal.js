/* Jurnal Karakter (Tab A: CRUD lengkap) & Kotak Masuk Bilik Curhat (Tab B: Tanggapi & Hapus) */
window.TW = window.TW || {};
TW.Views = TW.Views || {};

TW.Views.journal = {
  title: 'Jurnal & Bilik Curhat',
  tab: 'jurnal',
  jFilter: { sid: '', kat: '' },
  cFilter: 'Semua',
  editingJournalId: null,

  render(root, params = {}) {
    const { esc, today, fmtDate, sortDesc } = TW.Utils;
    const { icon, pill, studentOptions, pageHeadHTML } = TW.UI;
    const DB = TW.DB;
    const E = TW.Engine;
    const view = this;
    if (params.tab) view.tab = params.tab;

    const baru = DB.all('curhatInbox').filter((c) => c.status === 'Baru').length;
    root.innerHTML = `
      ${pageHeadHTML({
        iconName: 'book-open-check',
        badge: 'Pembinaan Sikap & Ruang Aman Siswa',
        title: 'Jurnal Karakter & Bilik Curhat',
        subtitle: 'Catatan anekdot sikap, ibadah, prestasi — serta kotak masuk refleksi & curhat siswa.',
      })}
      <div class="tab-bar mb-5" role="tablist">
        <button class="tab ${view.tab === 'jurnal' ? 'active' : ''}" data-tab="jurnal" role="tab">${icon('notebook-pen', 'h-4 w-4')} Jurnal Karakter</button>
        <button class="tab ${view.tab === 'curhat' ? 'active' : ''}" data-tab="curhat" role="tab">${icon('inbox', 'h-4 w-4')} Kotak Masuk Curhat ${baru ? `<span class="nav-badge" style="margin-left:.25rem">${baru}</span>` : ''}</button>
      </div>
      <div id="jr-pane" class="tab-pane-anim"></div>`;

    const pane = root.querySelector('#jr-pane');
    root.querySelector('[role=tablist]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]');
      if (!b) return;
      view.tab = b.dataset.tab;
      view.editingJournalId = null;
      TW.App.render({ keepScroll: true });
    });

    /* ------------------------- TAB A: JURNAL ------------------------- */
    function tabJurnal() {
      const editing = view.editingJournalId ? DB.byId('characterJournals', view.editingJournalId) : null;
      const def = editing || {
        studentId: params.studentId || '',
        tanggal: today(),
        kategori: 'Positif',
        catatan: '',
      };

      pane.innerHTML = `
        <div class="grid gap-5 lg:grid-cols-5">
          <section class="card h-fit overflow-hidden lg:col-span-2">
            <div class="${editing ? 'band-amber' : 'band-brand'} px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">
                ${icon(editing ? 'pencil' : 'notebook-pen', 'h-4 w-4')}
                ${editing ? 'Edit Catatan Jurnal' : 'Catatan Jurnal Baru'}
              </h2>
            </div>
            <form id="jr-form" class="space-y-3 p-4" novalidate>
              <div><label class="label" for="jr-sid">Siswa (Aktif) *</label><select class="input" id="jr-sid" name="studentId">${studentOptions({ selectedId: def.studentId })}</select></div>
              <div class="grid grid-cols-2 gap-3">
                <div><label class="label" for="jr-tgl">Tanggal</label><input class="input font-mono text-xs" type="date" id="jr-tgl" name="tanggal" value="${esc(def.tanggal)}"></div>
                <div><label class="label" for="jr-kat">Kategori</label><select class="input" id="jr-kat" name="kategori">${['Positif', 'Pembinaan', 'Prestasi'].map((k) => `<option ${def.kategori === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
              </div>
              <div><label class="label" for="jr-cat">Catatan *</label><textarea class="input" id="jr-cat" name="catatan" rows="4" placeholder="Apa yang diamati? (sikap, ibadah, prestasi…)">${esc(def.catatan)}</textarea></div>
              <p id="jr-err" class="hidden rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert"></p>
              <div class="flex gap-2">
                ${editing ? `<button type="button" class="btn btn-ghost" id="jr-cancel">Batal</button>` : ''}
                <button class="btn btn-primary flex-1" type="submit">${icon('save', 'h-4 w-4')} ${editing ? 'Perbarui Catatan' : 'Simpan Catatan'}</button>
              </div>
            </form>
          </section>
          <section class="lg:col-span-3">
            <div class="mb-3 grid gap-2 sm:grid-cols-2">
              <select class="input" id="jr-fs" aria-label="Filter siswa">${studentOptions({ selectedId: view.jFilter.sid, placeholder: 'Semua siswa', includeAll: true })}</select>
              <select class="input" id="jr-fk" aria-label="Filter kategori"><option value="">Semua kategori</option>${['Positif', 'Pembinaan', 'Prestasi'].map((k) => `<option ${view.jFilter.kat === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
            </div>
            <div id="jr-list" class="space-y-3"></div>
          </section>
        </div>`;

      const list = pane.querySelector('#jr-list');
      const draw = () => {
        const f = view.jFilter;
        const rows = sortDesc(DB.all('characterJournals')).filter((j) => (!f.sid || j.studentId === f.sid) && (!f.kat || j.kategori === f.kat));
        list.innerHTML = rows.length ? rows.map((j) => {
          const bdr = j.kategori === 'Prestasi' ? 'border-l-sky-500' : j.kategori === 'Pembinaan' ? 'border-l-amber-500' : 'border-l-emerald-500';
          return `
          <article class="card card-hover border-l-4 ${bdr} p-4 ${view.editingJournalId === j.id ? 'ring-2 ring-amber-400' : ''}">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div><div class="font-semibold text-slate-900">${E.nameHTML(j.studentId)}</div><div class="text-xs text-slate-500">${esc(fmtDate(j.tanggal, true))}</div></div>${pill(j.kategori)}
            </div>
            <p class="mt-2 whitespace-pre-line text-sm text-slate-700">${esc(j.catatan)}</p>
            <div class="mt-3 flex justify-end gap-1.5 border-t border-slate-100 pt-2.5">
              <button type="button" class="btn btn-ghost btn-sm" data-j-edit="${esc(j.id)}">${icon('pencil', 'h-3.5 w-3.5')} Edit</button>
              <button type="button" class="btn btn-danger-soft btn-sm" data-j-del="${esc(j.id)}" title="Hapus catatan">${icon('trash-2', 'h-3.5 w-3.5')}</button>
            </div>
          </article>`;
        }).join('') : `<div class="card">${TW.UI.empty('notebook', 'Belum ada catatan jurnal.')}</div>`;
        TW.UI.refreshIcons();
      };

      pane.querySelector('#jr-cancel')?.addEventListener('click', () => {
        view.editingJournalId = null;
        TW.App.render({ keepScroll: true });
      });
      pane.querySelector('#jr-fs').addEventListener('change', (e) => { view.jFilter.sid = e.target.value; draw(); });
      pane.querySelector('#jr-fk').addEventListener('change', (e) => { view.jFilter.kat = e.target.value; draw(); });

      list.addEventListener('click', async (e) => {
        const eb = e.target.closest('[data-j-edit]');
        if (eb) {
          view.editingJournalId = eb.dataset.jEdit;
          TW.App.render({ keepScroll: false });
          return;
        }
        const db = e.target.closest('[data-j-del]');
        if (db) {
          const ok = await TW.UI.confirm({
            title: 'Hapus Catatan Jurnal?',
            message: 'Catatan jurnal karakter ini akan dihapus permanen.',
            confirmText: 'Ya, Hapus',
            danger: true,
          });
          if (ok) {
            if (view.editingJournalId === db.dataset.jDel) view.editingJournalId = null;
            DB.remove('characterJournals', db.dataset.jDel);
            TW.UI.toast('Catatan jurnal dihapus.', 'info');
            TW.App.render({ keepScroll: true });
          }
        }
      });

      pane.querySelector('#jr-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = pane.querySelector('#jr-err');
        const v = TW.UI.formValues(e.target);
        try {
          if (!v.studentId) throw new Error('Pilih siswa terlebih dahulu.');
          if (!v.catatan.trim()) throw new Error('Catatan tidak boleh kosong.');
          const payload = { ...v, catatan: v.catatan.trim() };
          if (editing) {
            DB.update('characterJournals', editing.id, payload);
            view.editingJournalId = null;
            TW.UI.toast('Catatan jurnal diperbarui.');
          } else {
            DB.insert('characterJournals', payload);
            TW.UI.toast('Catatan jurnal tersimpan.');
          }
          TW.App.render({ keepScroll: true });
        } catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
      });
      draw();
    }

    /* ----------------------- TAB B: BILIK CURHAT ---------------------- */
    function tabCurhat() {
      pane.innerHTML = `
        <div class="tab-bar mb-3" id="cf-tabs">
          ${['Semua', 'Baru', 'Ditindaklanjuti'].map((f) => `<button class="tab flex-1 ${view.cFilter === f ? 'active' : ''}" data-f="${f}">${f}</button>`).join('')}
        </div>
        <div id="cf-list" class="space-y-3"></div>`;
      const list = pane.querySelector('#cf-list');
      const draw = () => {
        const rows = sortDesc(DB.all('curhatInbox')).filter((c) => view.cFilter === 'Semua' || c.status === view.cFilter);
        list.innerHTML = rows.length ? rows.map((c) => `
          <article class="card p-4 ${c.status === 'Baru' ? 'border-l-4 border-l-red-500' : ''}" data-id="${esc(c.id)}">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>${E.senderHTML(c)}<div class="mt-1 text-xs text-slate-600">${esc(fmtDate(c.tanggal, true))} · Topik: <b>${esc(c.topik)}</b></div></div>${pill(c.status)}
            </div>
            <p class="mt-3 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm text-slate-800">${esc(c.pesan)}</p>
            <label class="label mt-3" for="sol-${esc(c.id)}">Catatan solusi / balasan tindak lanjut ${c.isAnonim ? '(internal guru)' : '(tampil ke siswa terkait)'}</label>
            <textarea class="input" id="sol-${esc(c.id)}" rows="2" placeholder="Tulis langkah atau tanggapan yang Anda berikan…">${esc(c.catatanSolusi)}</textarea>
            <div class="mt-2.5 flex flex-wrap justify-end gap-2">
              <button type="button" class="btn btn-danger-soft btn-sm" data-del-curhat="${esc(c.id)}" title="Hapus pesan">${icon('trash-2', 'h-3.5 w-3.5')} Hapus</button>
              <button type="button" class="btn btn-primary btn-sm" data-save="${esc(c.id)}">${icon('check-check', 'h-3.5 w-3.5')} ${c.status === 'Baru' ? 'Simpan &amp; Tandai Ditindaklanjuti' : 'Perbarui Catatan'}</button>
            </div>
          </article>`).join('') : `<div class="card">${TW.UI.empty('inbox', 'Tidak ada pesan pada filter ini.')}</div>`;
        TW.UI.refreshIcons();
      };
      pane.querySelector('#cf-tabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-f]');
        if (!b) return;
        view.cFilter = b.dataset.f;
        pane.querySelectorAll('#cf-tabs .tab').forEach((t) => t.classList.toggle('active', t === b));
        draw();
      });
      list.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-save]');
        if (b) {
          const id = b.dataset.save;
          const note = list.querySelector(`#sol-${CSS.escape(id)}`).value.trim();
          if (!note) return TW.UI.toast('Isi catatan solusi terlebih dahulu.', 'warn');
          DB.update('curhatInbox', id, { catatanSolusi: note, status: 'Ditindaklanjuti' });
          TW.UI.toast('Pesan ditandai Ditindaklanjuti.');
          TW.App.updateBadges();
          TW.App.render({ keepScroll: true });
          return;
        }
        const del = e.target.closest('[data-del-curhat]');
        if (del) {
          const ok = await TW.UI.confirm({
            title: 'Hapus Pesan Bilik Curhat?',
            message: 'Pesan curhat ini akan dihapus permanen dari kotak masuk.',
            confirmText: 'Ya, Hapus',
            danger: true,
          });
          if (ok) {
            DB.remove('curhatInbox', del.dataset.delCurhat);
            TW.UI.toast('Pesan curhat dihapus.', 'info');
            TW.App.updateBadges();
            TW.App.render({ keepScroll: true });
          }
        }
      });
      draw();
    }

    if (view.tab === 'curhat') tabCurhat(); else tabJurnal();
  },
};
