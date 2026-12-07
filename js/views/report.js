/* Rekapitulasi & Cetak Laporan Resmi (Kop Surat Resmi & Pengesahan Kepala Satuan Pendidikan) */
window.TW = window.TW || {};
TW.Views = TW.Views || {};

TW.Views.report = {
  title: 'Rekapitulasi & Cetak',
  month: null,
  orientation: 'landscape',

  render(root) {
    const { esc, thisMonth, fmtMonth, fmtTTL } = TW.Utils;
    const { icon, letterheadHTML, signatureBlockHTML, pageHeadHTML, printDoc } = TW.UI;
    const DB = TW.DB;
    const E = TW.Engine;
    const view = this;
    const cfg = DB.getSettings();
    if (!view.month) view.month = thisMonth();

    root.innerHTML = `
      ${pageHeadHTML({
        iconName: 'printer',
        badge: 'Pelaporan Administrasi Kelas',
        title: 'Rekapitulasi & Cetak Laporan',
        subtitle: 'Laporan bulanan berkop surat resmi instansi dan satuan pendidikan beserta kolom pengesahan Kepala Sekolah.',
        actionsHTML: `
          <input class="input w-40 font-mono text-xs" type="month" id="rp-month" value="${esc(view.month)}" aria-label="Periode Bulan">
          <select class="input w-36 text-xs font-semibold" id="rp-orient" aria-label="Orientasi Kertas">
            <option value="landscape" ${view.orientation === 'landscape' ? 'selected' : ''}>A4 Landscape</option>
            <option value="portrait" ${view.orientation === 'portrait' ? 'selected' : ''}>A4 Portrait</option>
          </select>
          <button class="btn btn-primary" id="rp-print">${icon('printer', 'h-4 w-4')} Cetak Laporan (PDF)</button>`,
      })}

      <div class="card p-5 sm:p-7">
        <div id="rp-kop"></div>

        <div class="scroll-x">
          <table class="tbl">
            <thead>
              <tr>
                <th class="w-10 text-center">No</th>
                <th>NISN</th>
                <th>Nama Peserta Didik</th>
                <th>Status</th>
                <th class="text-center">S</th>
                <th class="text-center">I</th>
                <th class="text-center">A</th>
                <th class="text-center">% Hadir</th>
                <th>Status Kehadiran</th>
                <th class="text-center">Pembinaan</th>
                <th class="text-center">Jurnal</th>
              </tr>
            </thead>
            <tbody id="rp-body"></tbody>
          </table>
        </div>

        <div class="print-only" id="rp-sign"></div>
      </div>

      <p class="no-print mt-3 text-xs text-slate-600">
        <b>Keterangan:</b> Logo instansi, logo sekolah, alamat kop surat, serta identitas Kepala Satuan Pendidikan dapat disesuaikan melalui menu <button type="button" class="font-semibold text-brand underline" id="rp-cfg">Pengaturan</button>.
      </p>`;

    const draw = () => {
      const m = view.month;
      const periodLabel = m ? fmtMonth(m) : '-';
      root.querySelector('#rp-kop').innerHTML = letterheadHTML(cfg, {
        docTitle: `Laporan Rekapitulasi Kehadiran dan Pembinaan Kelas ${cfg.kelas}`,
        docSubtitle: `Periode: <b>${esc(periodLabel)}</b> · Tahun Ajaran ${esc(cfg.tahunAjaran || '-')}`,
      });
      root.querySelector('#rp-sign').innerHTML = signatureBlockHTML(cfg, { rightRole: `Wali Kelas ${cfg.kelas}` });

      const rows = DB.all('students')
        .map((s) => ({ s, sum: E.summary(s.id, m) }))
        .filter((r) => r.s.status === 'Aktif' || r.sum.total > 0)
        .sort((a, b) => a.s.nama.localeCompare(b.s.nama, 'id'));
      const inMonth = (t, sid) => DB.byStudent(t, sid).filter((x) => x.tanggal.startsWith(m)).length;
      const body = root.querySelector('#rp-body');

      body.innerHTML = rows.length ? rows.map(({ s, sum }, i) => `
        <tr>
          <td class="text-center font-mono text-xs text-slate-500">${i + 1}</td>
          <td class="font-mono text-xs text-slate-600">${esc(s.nisn)}</td>
          <td>
            <div class="font-semibold text-slate-900">${E.nameHTML(s.id)}</div>
            ${(s.tempatLahir || s.tanggalLahir) ? `<div class="no-print text-xs text-slate-500">${esc(fmtTTL(s.tempatLahir, s.tanggalLahir))}</div>` : ''}
          </td>
          <td class="text-xs font-medium">${esc(s.status)}</td>
          <td class="text-center font-mono">${sum.S}</td>
          <td class="text-center font-mono">${sum.I}</td>
          <td class="text-center font-mono font-bold ${sum.A ? 'text-red-600' : ''}">${sum.A}</td>
          <td class="text-center font-mono font-semibold">${sum.pct === null ? '-' : sum.pct + '%'}</td>
          <td>${sum.total ? E.lightBadge(sum.A) : '<span class="text-slate-400">-</span>'}</td>
          <td class="text-center font-mono">${inMonth('restorativeLogs', s.id)}</td>
          <td class="text-center font-mono">${inMonth('characterJournals', s.id)}</td>
        </tr>`).join('') : `<tr><td colspan="11">${TW.UI.empty('file-x', 'Tidak terdapat data presensi pada periode bulan yang dipilih.')}</td></tr>`;
      TW.UI.refreshIcons();
    };

    root.querySelector('#rp-month').addEventListener('change', (e) => { view.month = e.target.value || thisMonth(); draw(); });
    root.querySelector('#rp-orient').addEventListener('change', (e) => { view.orientation = e.target.value; });
    root.querySelector('#rp-print').addEventListener('click', () => printDoc(view.orientation));
    root.querySelector('#rp-cfg').addEventListener('click', () => TW.App.navigate('settings'));
    draw();
  },
};
