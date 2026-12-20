/* Pembinaan & Tindak Lanjut (Tambah, Ubah, Tandai Selesai, & Hapus) */
window.TW = window.TW || {};
TW.Views = TW.Views || {};

TW.Views.restorative = {
  title: 'Pembinaan & Tindak Lanjut',
  filter: 'Semua',
  scope: 'semester',
  editingId: null,

  render(root, params = {}) {
    const { esc, fmtDate, sortDesc } = TW.Utils;
    const { icon, pill, studentOptions, pageHeadHTML } = TW.UI;
    const DB = TW.DB;
    const view = this;
    const E = TW.Engine;
    const sem = E.activeSemester();

    const editing = view.editingId ? DB.byId('restorativeLogs', view.editingId) : null;
    const preTriggered = !editing && params.studentId && params.tanggal
      ? `Tidak hadir tanpa keterangan (Alpa) pada tanggal ${fmtDate(params.tanggal)}.` : '';

    const def = editing || {
      studentId: params.studentId || '',
      tanggal: params.tanggal || E.defaultDate(sem),
      pemicu: preTriggered,
      kesepakatan: '',
      status: 'Proses',
    };

    root.innerHTML = `
      ${pageHeadHTML({
        iconName: 'handshake',
        badge: `Pendekatan Disiplin Positif · ${sem.label}`,
        title: 'Pembinaan & Tindak Lanjut',
        subtitle: `Pencatatan permasalahan dan kesepakatan perbaikan peserta didik (${esc(sem.rangeLabel)}).`,
      })}
      <div class="grid gap-5 lg:grid-cols-5">
        <section class="card h-fit overflow-hidden lg:col-span-2">
          <div class="${editing ? 'band-amber' : 'band-brand'} px-5 py-3.5">
            <h2 class="flex items-center gap-2 text-sm font-extrabold">
              ${icon(editing ? 'pencil' : 'plus-circle', 'h-4 w-4')}
              ${editing ? 'Ubah Catatan Pembinaan' : 'Catatan Pembinaan Baru'}
            </h2>
          </div>
          <form id="rs-form" class="space-y-3 p-4" novalidate>
            <div><label class="label" for="rs-sid">Peserta Didik (Aktif) *</label><select class="input" id="rs-sid" name="studentId">${studentOptions({ selectedId: def.studentId })}</select></div>
            <div><label class="label" for="rs-tgl">Tanggal *</label><input class="input font-mono text-xs" type="date" id="rs-tgl" name="tanggal" value="${esc(def.tanggal)}"></div>
            <div><label class="label" for="rs-pemicu">Uraian Permasalahan *</label><textarea class="input" id="rs-pemicu" name="pemicu" rows="3" placeholder="Uraikan latar belakang atau kejadian yang perlu ditindaklanjuti…">${esc(def.pemicu)}</textarea></div>
            <div><label class="label" for="rs-kes">Kesepakatan Tindak Lanjut *</label><textarea class="input" id="rs-kes" name="kesepakatan" rows="3" placeholder="Uraikan rencana perbaikan dan komitmen bersama peserta didik…">${esc(def.kesepakatan)}</textarea></div>
            <div><label class="label" for="rs-status">Status</label><select class="input" id="rs-status" name="status"><option ${def.status === 'Proses' ? 'selected' : ''}>Proses</option><option ${def.status === 'Selesai' ? 'selected' : ''}>Selesai</option></select></div>
            <p id="rs-err" class="hidden rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert"></p>
            <div class="flex gap-2">
              ${editing ? `<button type="button" class="btn btn-ghost" id="rs-cancel">Batal</button>` : ''}
              <button class="btn btn-primary flex-1" type="submit">${icon('save', 'h-4 w-4')} ${editing ? 'Simpan Perubahan' : 'Simpan Catatan'}</button>
            </div>
          </form>
        </section>

        <section class="lg:col-span-3">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <select id="rs-scope" class="input w-auto py-1.5 text-xs font-semibold" aria-label="Cakupan Semester">
              <option value="semester" ${view.scope === 'semester' ? 'selected' : ''}>${esc(sem.label)}</option>
              <option value="all" ${view.scope === 'all' ? 'selected' : ''}>Seluruh TA ${esc(sem.tp)}</option>
            </select>
            <div class="tab-bar" id="rs-tabs">
              ${['Semua', 'Proses', 'Selesai'].map((f) => `<button type="button" class="tab ${view.filter === f ? 'active' : ''}" data-f="${f}">${f}</button>`).join('')}
            </div>
          </div>
          <div id="rs-list" class="space-y-3"></div>
        </section>
      </div>`;

    const list = root.querySelector('#rs-list');
    const draw = () => {
      const rows = sortDesc(E.filterByScope(DB.all('restorativeLogs'), view.scope)).filter((r) => view.filter === 'Semua' || r.status === view.filter);
      list.innerHTML = rows.length ? rows.map((r) => `
        <article class="card p-4 ${view.editingId === r.id ? 'ring-2 ring-amber-400' : ''}">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div><div class="font-semibold text-slate-900">${E.nameHTML(r.studentId)}</div><div class="text-xs text-slate-500">${esc(fmtDate(r.tanggal, true))}</div></div>
            ${pill(r.status)}
          </div>
          <dl class="mt-3 space-y-2 text-sm">
            <div><dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Permasalahan</dt><dd class="text-slate-700">${esc(r.pemicu)}</dd></div>
            <div><dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Kesepakatan</dt><dd class="text-slate-800">${esc(r.kesepakatan)}</dd></div>
          </dl>
          <div class="mt-3 flex flex-wrap justify-end gap-1.5 border-t border-slate-100 pt-2.5">
            ${r.status === 'Proses' ? `<button type="button" class="btn btn-soft btn-sm" data-done="${esc(r.id)}">${icon('check', 'h-3.5 w-3.5')} Tandai Selesai</button>` : ''}
            <button type="button" class="btn btn-ghost btn-sm" data-edit="${esc(r.id)}">${icon('pencil', 'h-3.5 w-3.5')} Ubah</button>
            <button type="button" class="btn btn-danger-soft btn-sm" data-del="${esc(r.id)}" title="Hapus catatan">${icon('trash-2', 'h-3.5 w-3.5')}</button>
          </div>
        </article>`).join('') : `<div class="card">${TW.UI.empty('hand-heart', 'Belum terdapat catatan pembinaan pada kategori ini.')}</div>`;
      TW.UI.refreshIcons();
    };

    root.querySelector('#rs-cancel')?.addEventListener('click', () => {
      view.editingId = null;
      TW.App.render({ keepScroll: true });
    });

    root.querySelector('#rs-scope').addEventListener('change', (e) => {
      view.scope = e.target.value;
      draw();
    });

    root.querySelector('#rs-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]');
      if (!b) return;
      view.filter = b.dataset.f;
      root.querySelectorAll('#rs-tabs .tab').forEach((t) => t.classList.toggle('active', t === b));
      draw();
    });

    list.addEventListener('click', async (e) => {
      const doneBtn = e.target.closest('[data-done]');
      if (doneBtn) {
        DB.update('restorativeLogs', doneBtn.dataset.done, { status: 'Selesai' });
        TW.UI.toast('Status pembinaan diperbarui menjadi Selesai.');
        draw();
        return;
      }
      const editBtn = e.target.closest('[data-edit]');
      if (editBtn) {
        view.editingId = editBtn.dataset.edit;
        TW.App.render({ keepScroll: false });
        return;
      }
      const delBtn = e.target.closest('[data-del]');
      if (delBtn) {
        const ok = await TW.UI.confirm({
          title: 'Hapus Catatan Pembinaan',
          message: 'Catatan pembinaan dan tindak lanjut ini akan dihapus secara permanen.',
          confirmText: 'Ya, Hapus',
          danger: true,
        });
        if (ok) {
          if (view.editingId === delBtn.dataset.del) view.editingId = null;
          DB.remove('restorativeLogs', delBtn.dataset.del);
          TW.UI.toast('Catatan pembinaan telah dihapus.', 'info');
          TW.App.render({ keepScroll: true });
        }
      }
    });

    root.querySelector('#rs-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const err = root.querySelector('#rs-err');
      const v = TW.UI.formValues(e.target);
      try {
        if (!v.studentId) throw new Error('Peserta didik wajib dipilih.');
        if (!v.pemicu.trim() || !v.kesepakatan.trim()) throw new Error('Uraian permasalahan dan kesepakatan wajib diisi.');
        const payload = { ...v, pemicu: v.pemicu.trim(), kesepakatan: v.kesepakatan.trim() };
        if (editing) {
          DB.update('restorativeLogs', editing.id, payload);
          view.editingId = null;
          TW.UI.toast('Catatan pembinaan berhasil diperbarui.');
        } else {
          DB.insert('restorativeLogs', payload);
          TW.UI.toast('Catatan pembinaan berhasil disimpan.');
          view.filter = 'Semua';
        }
        TW.App.render({ keepScroll: true });
      } catch (ex) {
        err.textContent = ex.message;
        err.classList.remove('hidden');
      }
    });
    draw();
  },
};
