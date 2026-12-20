/* Komunikasi Orang Tua / Wali — Penyampaian Pesan WhatsApp & Pencatatan Riwayat */
window.TW = window.TW || {};
TW.Views = TW.Views || {};

TW.Views.comms = {
  title: 'Komunikasi Orang Tua',
  logFilter: '',
  scope: 'semester',

  render(root, params = {}) {
    const { esc, fmtDate, sortDesc, isValidWA } = TW.Utils;
    const { icon, studentOptions, pageHeadHTML } = TW.UI;
    const DB = TW.DB;
    const E = TW.Engine;
    const view = this;
    const cfg = DB.getSettings();
    const sem = E.activeSemester();
    const defDate = E.defaultDate(sem);

    const TPL = {
      alpa: { label: '1. Konfirmasi Ketidakhadiran (Alpa)', jenis: 'Konfirmasi Alpa' },
      apresiasi: { label: '2. Penyampaian Apresiasi / Prestasi', jenis: 'Apresiasi' },
      undangan: { label: '3. Undangan Pertemuan Orang Tua', jenis: 'Undangan' },
      kas: { label: '4. Informasi Iuran Uang Kas Kelas', jenis: 'Lainnya' },
    };

    root.innerHTML = `
      ${pageHeadHTML({
        iconName: 'messages-square',
        badge: `Kemitraan Sekolah & Orang Tua · ${sem.label}`,
        title: 'Komunikasi Orang Tua / Wali',
        subtitle: `Pengiriman pesan resmi WhatsApp beserta pencatatan riwayat komunikasi (${esc(sem.rangeLabel)}).`,
      })}

      <section class="card mb-6 overflow-hidden" aria-labelledby="ca-h">
        <div class="band-brand px-5 py-3.5">
          <h2 id="ca-h" class="flex items-center gap-2 text-sm font-extrabold">${icon('send', 'h-4 w-4')} A. Penyampaian Pesan WhatsApp Terstruktur</h2>
        </div>
        <div class="grid gap-4 p-4 sm:p-5 lg:grid-cols-2">
          <div class="space-y-3">
            <div><label class="label" for="ca-sid">Peserta Didik (Aktif)</label><select class="input" id="ca-sid">${studentOptions({ selectedId: params.studentId })}</select></div>
            <div id="ca-info" class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"></div>
            <div><label class="label" for="ca-tpl">Templat Pesan</label>
              <select class="input" id="ca-tpl">${Object.entries(TPL).map(([k, t]) => `<option value="${k}" ${params.template === k ? 'selected' : ''}>${t.label}</option>`).join('')}</select></div>
            <div id="ca-extra" class="space-y-3"></div>
          </div>
          <div class="flex flex-col">
            <label class="label" for="ca-msg">Pratinjau Pesan (dapat disesuaikan)</label>
            <textarea class="input flex-1" id="ca-msg" rows="12" style="min-height:14rem"></textarea>
            <p class="mt-1 text-xs text-slate-500">Perubahan pilihan peserta didik, templat, atau rincian di sebelah kiri akan memperbarui isi pesan.</p>
            <button class="btn btn-primary mt-3 w-full" id="ca-send">${icon('message-circle', 'h-4 w-4')} Kirim via WhatsApp &amp; Catat Riwayat</button>
          </div>
        </div>
      </section>

      <section class="card overflow-hidden" aria-labelledby="cb-h">
        <div class="band-slate flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <h2 id="cb-h" class="flex items-center gap-2 text-sm font-extrabold text-slate-900">${icon('history', 'h-4 w-4 text-brand')} B. Riwayat Komunikasi Orang Tua / Wali</h2>
          <div class="flex w-full flex-wrap gap-2 sm:w-auto">
            <select class="input w-auto text-xs font-semibold" id="cb-scope" aria-label="Cakupan Semester">
              <option value="semester" ${view.scope === 'semester' ? 'selected' : ''}>${esc(sem.label)}</option>
              <option value="all" ${view.scope === 'all' ? 'selected' : ''}>Seluruh TA ${esc(sem.tp)}</option>
            </select>
            <select class="input text-xs sm:w-52" id="cb-filter" aria-label="Saring peserta didik">${studentOptions({ selectedId: view.logFilter, placeholder: 'Semua peserta didik', includeAll: true })}</select>
            <button class="btn btn-soft btn-sm" id="cb-add">${icon('plus', 'h-3.5 w-3.5')} Tambah Catatan</button>
          </div>
        </div>
        <div class="scroll-x"><table class="tbl" id="cb-table"><thead><tr><th>Tanggal</th><th>Peserta Didik</th><th>Jenis</th><th>Saluran</th><th>Ringkasan Hasil</th><th class="text-right">Tindakan</th></tr></thead><tbody></tbody></table></div>
      </section>`;

    const $ = (s) => root.querySelector(s);
    const sidEl = $('#ca-sid');
    const tplEl = $('#ca-tpl');
    const msgEl = $('#ca-msg');

    const fmtWA = (n) => (n ? '+' + n : '-');

    function drawInfo() {
      const s = DB.student(sidEl.value);
      if (!s) { $('#ca-info').innerHTML = '<span class="text-slate-500">Pilih peserta didik untuk menampilkan kontak orang tua atau wali.</span>'; return; }
      const ok = isValidWA(s.waOrtu);
      $('#ca-info').innerHTML = `
        <div class="grid grid-cols-[6rem_1fr] gap-y-1 text-xs">
          <span class="text-slate-500">Peserta Didik</span><b>${esc(s.nama)}</b>
          <span class="text-slate-500">Orang Tua/Wali</span><b>${esc(s.namaOrtu || '-')}</b>
          <span class="text-slate-500">Nomor WA</span><b class="${ok ? '' : 'text-red-600'}">${esc(fmtWA(s.waOrtu))}${ok ? '' : ' (belum valid — perbarui di Data Induk)'}</b>
        </div>`;
    }

    function drawExtra() {
      const t = tplEl.value;
      const prev = (id) => root.querySelector('#' + id)?.value;
      let html = '';
      if (t === 'apresiasi') {
        html = `<div><label class="label" for="x-detail">Hal yang Diapresiasi</label><input class="input" id="x-detail" placeholder="Contoh: prestasi lomba atau sikap teladan di kelas…" value="${esc(prev('x-detail') || '')}"></div>`;
      } else if (t === 'undangan') {
        html = `<div class="grid grid-cols-2 gap-3">
            <div><label class="label" for="x-tgl">Tanggal Pertemuan</label><input class="input font-mono text-xs" type="date" id="x-tgl" value="${esc(prev('x-tgl') || defDate)}"></div>
            <div><label class="label" for="x-jam">Waktu (WIB)</label><input class="input font-mono text-xs" type="time" id="x-jam" value="${esc(prev('x-jam') || '09:00')}"></div>
          </div>
          <div><label class="label" for="x-perlu">Agenda / Keperluan</label><input class="input" id="x-perlu" placeholder="Contoh: pembahasan perkembangan belajar peserta didik" value="${esc(prev('x-perlu') || 'pembahasan perkembangan belajar peserta didik')}"></div>`;
      }
      $('#ca-extra').innerHTML = html;
      const d = root.querySelector('#x-detail');
      if (d && !d.value && sidEl.value) {
        const j = sortDesc(DB.byStudent('characterJournals', sidEl.value).filter((x) => x.kategori !== 'Pembinaan'))[0];
        if (j) d.value = j.catatan;
      }
    }

    function alpaDates(studentId) {
      const ds = sortDesc(DB.byStudent('attendance', studentId).filter((a) => a.status === 'A')).slice(0, 3).map((a) => fmtDate(a.tanggal)).reverse();
      if (params.tanggal && !ds.includes(fmtDate(params.tanggal)) && sidEl.value === params.studentId) ds.push(fmtDate(params.tanggal));
      return ds;
    }

    function buildMessage() {
      const s = DB.student(sidEl.value);
      if (!s) { msgEl.value = ''; return; }
      const t = tplEl.value;
      const sapa = `Assalamu'alaikum Wr. Wb.\nYth. ${s.namaOrtu || 'Bapak/Ibu Orang Tua/Wali Peserta Didik'},\n\n`;
      const tutup = `\n\nDemikian informasi ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.\nWassalamu'alaikum Wr. Wb.\n\nHormat kami,\n${cfg.namaWali}\nWali Kelas ${cfg.kelas} — ${cfg.sekolah}`;
      let isi = '';
      if (t === 'alpa') {
        const ds = alpaDates(s.id);
        isi = `Melalui pesan ini kami bermaksud mengonfirmasi ketidakhadiran ananda ${s.nama} ${ds.length ? 'pada tanggal ' + ds.join(', ') : 'dalam beberapa hari terakhir'} tanpa keterangan (Alpa). Mohon kiranya Bapak/Ibu berkenan menyampaikan informasi mengenai kondisi ananda agar sekolah dapat memberikan pendampingan yang tepat.`;
      } else if (t === 'apresiasi') {
        const d = (root.querySelector('#x-detail')?.value || '').trim();
        isi = `Dengan hormat kami menyampaikan apresiasi atas sikap dan capaian membanggakan yang ditunjukkan oleh ananda ${s.nama}${d ? ', yaitu: ' + d : ''}. Kami berterima kasih atas dukungan Bapak/Ibu dalam mendampingi perkembangan belajar ananda di rumah.`;
      } else if (t === 'kas') {
        const arrInfo = E.studentAllProgramsArrears ? E.studentAllProgramsArrears(s.id) : { totalArrears: 0, details: [] };
        const rincian = arrInfo.details.length
          ? arrInfo.details.map((d) => `${d.program.nama}: ${TW.Utils.fmtRp(d.arrears)} (${d.unpaidCount} periode)`).join('; ')
          : 'iuran kas kelas periode berjalan';
        isi = arrInfo.totalArrears > 0
          ? `Dengan hormat kami menginformasikan catatan iuran kas kelas ananda ${s.nama} yang tercatat belum terlunasi sebesar ${TW.Utils.fmtRp(arrInfo.totalArrears)} (${rincian}). Apabila sudah dititipkan kepada bendahara kelas atau terdapat kendala, mohon berkenan mengonfirmasi kepada kami.`
          : `Dengan hormat kami menyampaikan terima kasih atas ketertiban ananda ${s.nama} dalam melunasi iuran kas kelas. Catatan administrasi kas saat ini berstatus lunas.`;
      } else {
        const tg = root.querySelector('#x-tgl')?.value;
        const jm = root.querySelector('#x-jam')?.value;
        const kp = (root.querySelector('#x-perlu')?.value || '').trim();
        isi = `Dengan hormat kami mengundang Bapak/Ibu untuk menghadiri pertemuan konsultasi terkait ananda ${s.nama}${kp ? ' dalam rangka ' + kp : ''}.\n\nHari/Tanggal: ${tg ? fmtDate(tg, true) : '-'}\nWaktu: ${jm || '-'} WIB\nTempat: Ruang Kelas ${cfg.kelas}\n\nMohon konfirmasi kesediaan kehadiran Bapak/Ibu melalui pesan ini.`;
      }
      msgEl.value = sapa + isi + tutup;
    }

    const refreshForm = () => { drawInfo(); drawExtra(); buildMessage(); };
    sidEl.addEventListener('change', () => {
      const d = root.querySelector('#x-detail');
      if (d) d.value = '';
      drawExtra(); drawInfo(); buildMessage();
    });
    tplEl.addEventListener('change', refreshForm);
    $('#ca-extra').addEventListener('input', buildMessage);

    $('#ca-send').addEventListener('click', () => {
      const s = DB.student(sidEl.value);
      if (!s) return TW.UI.toast('Peserta didik wajib dipilih terlebih dahulu.', 'warn');
      if (!isValidWA(s.waOrtu)) return TW.UI.toast('Nomor WhatsApp orang tua belum valid. Perbarui pada Data Induk Siswa.', 'error');
      const msg = msgEl.value.trim();
      if (!msg) return TW.UI.toast('Isi pesan tidak boleh kosong.', 'warn');
      const jenis = TPL[tplEl.value].jenis;
      try {
        DB.insert('parentComms', {
          tanggal: defDate, studentId: s.id, jenis, via: 'WhatsApp',
          ringkasanHasil: `Pesan WhatsApp (${jenis}) telah dikirim kepada orang tua/wali. Menunggu konfirmasi.`,
        });
      } catch (ex) { return TW.UI.toast(ex.message, 'error'); }
      const w = window.open(`https://wa.me/${s.waOrtu}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      if (!w) TW.UI.toast('Jendela sembulan (pop-up) diblokir oleh peramban. Izinkan pop-up untuk membuka WhatsApp (riwayat tetap tercatat).', 'warn');
      else TW.UI.toast('WhatsApp dibuka dan riwayat komunikasi tercatat.');
      drawLog();
    });

    function openCommModal(editId = null) {
      const existing = editId ? DB.byId('parentComms', editId) : null;
      const def = existing || {
        studentId: view.logFilter && DB.student(view.logFilter)?.status === 'Aktif' ? view.logFilter : '',
        tanggal: defDate,
        via: 'WhatsApp',
        jenis: 'Konfirmasi Alpa',
        ringkasanHasil: '',
      };
      const m = TW.UI.modal({
        title: existing ? 'Ubah Riwayat Komunikasi' : 'Tambah Riwayat Komunikasi',
        headerCls: existing ? 'band-amber' : 'band-brand',
        body: `<form id="cm-form" class="grid gap-3" novalidate>
          <div><label class="label" for="cm-sid">Peserta Didik *</label><select class="input" id="cm-sid" name="studentId">${studentOptions({ selectedId: def.studentId })}</select></div>
          <div class="grid grid-cols-2 gap-3">
            <div><label class="label" for="cm-tgl">Tanggal</label><input class="input font-mono text-xs" type="date" id="cm-tgl" name="tanggal" value="${esc(def.tanggal)}"></div>
            <div><label class="label" for="cm-via">Saluran Komunikasi</label><select class="input" id="cm-via" name="via">${DB.ENUMS.parentComms.via.map((x) => `<option ${def.via === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
          </div>
          <div><label class="label" for="cm-jenis">Kategori Komunikasi</label><select class="input" id="cm-jenis" name="jenis">${DB.ENUMS.parentComms.jenis.map((x) => `<option ${def.jenis === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
          <div><label class="label" for="cm-ring">Ringkasan Hasil Komunikasi *</label><textarea class="input" id="cm-ring" name="ringkasanHasil" rows="3">${esc(def.ringkasanHasil)}</textarea></div>
          <p id="cm-err" class="hidden rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert"></p>
        </form>`,
        footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="submit" form="cm-form" class="btn btn-primary">Simpan</button>',
      });
      m.$('#cm-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const v = TW.UI.formValues(e.target);
        try {
          if (!v.studentId) throw new Error('Peserta didik wajib dipilih.');
          if (!v.ringkasanHasil.trim()) throw new Error('Ringkasan hasil komunikasi wajib diisi.');
          const payload = { ...v, ringkasanHasil: v.ringkasanHasil.trim() };
          if (existing) {
            DB.update('parentComms', existing.id, payload);
            TW.UI.toast('Riwayat komunikasi diperbarui.');
          } else {
            DB.insert('parentComms', payload);
            TW.UI.toast('Riwayat komunikasi berhasil disimpan.');
          }
          m.close();
          drawLog();
        } catch (ex) { const er = m.$('#cm-err'); er.textContent = ex.message; er.classList.remove('hidden'); }
      });
    }

    function drawLog() {
      const rows = sortDesc(E.filterByScope(DB.all('parentComms'), view.scope)).filter((c) => !view.logFilter || c.studentId === view.logFilter);
      $('#cb-table tbody').innerHTML = rows.length ? rows.map((c) => `
        <tr>
          <td class="whitespace-nowrap font-mono text-xs">${esc(fmtDate(c.tanggal))}</td>
          <td class="font-medium">${E.nameHTML(c.studentId)}</td>
          <td><span class="font-semibold text-brand">${esc(c.jenis)}</span></td>
          <td class="text-xs">${esc(c.via)}</td>
          <td class="min-w-[14rem] text-xs text-slate-700">${esc(c.ringkasanHasil)}</td>
          <td class="whitespace-nowrap text-right">
            <div class="inline-flex gap-1">
              <button type="button" class="btn btn-ghost btn-sm" data-c-edit="${esc(c.id)}" title="Ubah catatan">${icon('pencil', 'h-3.5 w-3.5')}</button>
              <button type="button" class="btn btn-danger-soft btn-sm" data-c-del="${esc(c.id)}" title="Hapus catatan">${icon('trash-2', 'h-3.5 w-3.5')}</button>
            </div>
          </td>
        </tr>`).join('')
        : `<tr><td colspan="6">${TW.UI.empty('history', 'Belum terdapat riwayat komunikasi orang tua.')}</td></tr>`;
      TW.UI.refreshIcons();
    }

    $('#cb-scope').addEventListener('change', (e) => { view.scope = e.target.value; drawLog(); });
    $('#cb-filter').addEventListener('change', (e) => { view.logFilter = e.target.value; drawLog(); });
    $('#cb-add').addEventListener('click', () => openCommModal(null));
    $('#cb-table tbody').addEventListener('click', async (e) => {
      const eb = e.target.closest('[data-c-edit]');
      if (eb) return openCommModal(eb.dataset.cEdit);
      const db = e.target.closest('[data-c-del]');
      if (db) {
        const ok = await TW.UI.confirm({
          title: 'Hapus Riwayat Komunikasi',
          message: 'Catatan riwayat komunikasi ini akan dihapus secara permanen.',
          confirmText: 'Ya, Hapus',
          danger: true,
        });
        if (ok) {
          DB.remove('parentComms', db.dataset.cDel);
          TW.UI.toast('Riwayat komunikasi telah dihapus.', 'info');
          drawLog();
        }
      }
    });

    refreshForm();
    drawLog();
  },
};
