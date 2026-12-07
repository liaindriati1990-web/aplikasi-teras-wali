/* Mode Siswa: Portal Kehadiran Pribadi (Terisolasi) + Bilik Curhat & Riwayat Tanggapan Wali Kelas */
window.TW = window.TW || {};

TW.StudentMode = {
  get TOPICS() {
    return TW.Config?.CURHAT_TOPICS || ['Belajar / Akademik', 'Pertemanan', 'Perundungan', 'Keluarga', 'Kesehatan & Emosi', 'Lainnya'];
  },

  render(root, sessionOrId, { onLogout }) {
    const { esc, fmtDate, fmtTTL, sortDesc } = TW.Utils;
    const { icon, ATT, attPill, pill, brandCrestSVG } = TW.UI;
    const DB = TW.DB;
    const E = TW.Engine;
    const cfg = DB.getSettings();

    const isSessionObj = sessionOrId && typeof sessionOrId === 'object';
    const isRemote = isSessionObj && sessionOrId.mode === 'remote';
    const s = isRemote ? sessionOrId.portalData?.student : DB.student(isSessionObj ? sessionOrId.studentId : sessionOrId);
    if (!s) { onLogout(); return; }

    const attList = isRemote ? (sessionOrId.portalData?.attendance || []) : DB.byStudent('attendance', s.id);
    const sum = E.summaryFromRecords(attList);
    const l = E.lightFor(sum.A);
    const msgs = {
      green: 'Kehadiranmu terjaga dengan sangat baik. Teruskan kebiasaan disiplin ini.',
      yellow: 'Tercatat 2 kali tanpa keterangan (Alpa). Mari jaga komunikasi bila berhalangan hadir.',
      red: 'Tercatat 3 kali atau lebih tanpa keterangan (Alpa). Wali kelas siap mendampingimu berdiskusi.',
    };
    const bannerCls = {
      green: 'border-emerald-700 bg-[#0A2E26] text-white',
      yellow: 'border-amber-600 bg-[#3B2506] text-white',
      red: 'border-red-700 bg-[#3B0D11] text-white',
    }[l.key];
    const recent = sortDesc(attList).slice(0, 10);

    const getMyCurhats = () => sortDesc(
      isRemote
        ? (sessionOrId.portalData?.curhat || [])
        : DB.byStudent('curhatInbox', s.id).filter((c) => !c.isAnonim)
    );

    root.innerHTML = `
      <header class="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div class="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <div class="flex items-center gap-2.5">
            ${cfg.logoSekolah
              ? `<img src="${esc(cfg.logoSekolah)}" alt="Logo Sekolah" class="h-8 w-8 rounded-lg border border-slate-200 bg-white object-contain p-0.5">`
              : brandCrestSVG('h-8 w-8')}
            <div>
              <div class="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                Teras<span class="text-brand">Wali</span>
                <span class="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold uppercase text-slate-600">Portal Siswa</span>
              </div>
              <div class="text-xs text-slate-500">${esc(cfg.sekolah)} · Kelas ${esc(cfg.kelas)}</div>
            </div>
          </div>
          <button class="btn btn-ghost btn-sm" id="sm-out">${icon('log-out', 'h-3.5 w-3.5')} Keluar</button>
        </div>
      </header>

      <main class="mx-auto max-w-2xl space-y-5 px-4 py-6 pb-12">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">Peserta Didik Aktif</p>
            <h1 class="text-2xl font-extrabold text-slate-900">${esc(s.nama)}</h1>
          </div>
          <span class="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-600">NISN ${esc(s.nisn)}</span>
        </div>

        <!-- 1. Kartu Kehadiran Pribadi (Read-Only) -->
        <section class="card overflow-hidden" aria-labelledby="sm-att">
          <div class="border-b ${bannerCls} p-5">
            <div class="flex items-center justify-between gap-3">
              <h2 id="sm-att" class="text-xs font-bold uppercase tracking-wider opacity-85">Kartu Kehadiran Pribadi</h2>
              <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold">
                <span class="status-dot ${l.dotCls}"></span>Zona ${l.name}
              </span>
            </div>
            <p class="mt-2 text-sm leading-relaxed opacity-95">${msgs[l.key]}</p>
            ${(s.tempatLahir || s.tanggalLahir) ? `<div class="mt-3 border-t border-white/10 pt-2.5 text-xs opacity-80">TTL: ${esc(fmtTTL(s.tempatLahir, s.tanggalLahir))}</div>` : ''}
          </div>

          <div class="grid grid-cols-4 gap-2.5 p-4">
            ${['H', 'S', 'I', 'A'].map((k) => `
              <div class="rounded-xl ${ATT[k].cls} py-3 text-center">
                <div class="font-mono text-2xl font-bold leading-none">${sum[k]}</div>
                <div class="mt-1.5 text-xs font-semibold">${ATT[k].label}</div>
              </div>`).join('')}
          </div>

          <div class="border-t border-slate-100 px-4 pb-4 pt-3">
            <div class="mb-2 flex items-center justify-between text-xs text-slate-600">
              <span class="font-semibold">10 Catatan Presensi Terakhir</span>
              <span class="font-mono font-semibold text-slate-800">Rasio Hadir: ${sum.pct === null ? '-' : sum.pct + '%'}</span>
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${recent.length
                ? recent.map((a) => `<span class="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50/70 px-2 py-1 text-xs">${esc(fmtDate(a.tanggal))} ${attPill(a.status)}</span>`).join('')
                : '<span class="text-sm text-slate-400">Belum ada riwayat presensi tercatat.</span>'}
            </div>
          </div>
        </section>

        <!-- 2. Form Bilik Curhat & Refleksi -->
        <section class="card p-5" aria-labelledby="sm-ch">
          <div class="mb-4 flex items-start gap-3">
            <div class="page-head-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">${icon('message-square-heart', 'h-5 w-5')}</div>
            <div>
              <h2 id="sm-ch" class="text-base font-bold text-slate-900">Bilik Curhat &amp; Refleksi Siswa</h2>
              <p class="mt-0.5 text-xs leading-relaxed text-slate-600">Sampaikan kendala belajar, pertemanan, atau hal penting lainnya secara aman langsung kepada Wali Kelas.</p>
            </div>
          </div>

          <div id="sm-done" class="hidden rounded-xl border border-emerald-200 bg-emerald-50/80 p-5 text-center text-sm text-emerald-950">
            <div class="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white">${icon('check', 'h-5 w-5')}</div>
            <div class="font-bold">Pesan Berhasil Terkirim</div>
            <p class="mt-1 text-xs text-emerald-800">Terima kasih sudah berbagi cerita. Wali kelas akan menindaklanjuti pesanmu secara bijaksana.</p>
            <div class="mt-3"><button class="btn btn-soft btn-sm" id="sm-again">Kirim Pesan Lainnya</button></div>
          </div>

          <form id="sm-form" class="space-y-3.5" novalidate>
            <div>
              <label class="label" for="sm-topik">Topik Pembahasan</label>
              <select class="input" id="sm-topik" name="topik">
                <option value="">— Pilih topik —</option>
                ${this.TOPICS.map((t) => `<option>${esc(t)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="label" for="sm-pesan">Isi Pesan / Refleksi</label>
              <textarea class="input" id="sm-pesan" name="pesan" rows="5" maxlength="1500" placeholder="Ceritakan situasi atau hal yang ingin kamu sampaikan…"></textarea>
            </div>
            <label class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm transition hover:border-slate-300">
              <input type="checkbox" id="sm-anon" class="mt-0.5 h-4 w-4 shrink-0">
              <span>
                <span class="font-bold text-slate-800">Kirim sebagai Anonim (Sembunyikan Nama Saya)</span>
                <span class="mt-0.5 block text-xs text-slate-600">Identitasmu tidak disimpan di database sehingga tampil sebagai <i>"Siswa Anonim"</i> di kotak masuk Wali Kelas.</span>
              </span>
            </label>
            <p id="sm-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
            <button class="btn btn-primary w-full py-2.5" id="sm-submit" type="submit">${icon('send', 'h-4 w-4')} Kirim ke Wali Kelas</button>
          </form>
        </section>

        <!-- 3. Riwayat Pesan & Tanggapan Wali Kelas (Dua Arah untuk Pesan Non-Anonim) -->
        <section class="card overflow-hidden" aria-labelledby="sm-hist-h">
          <div class="band-slate flex items-center justify-between px-5 py-3">
            <h2 id="sm-hist-h" class="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              ${icon('message-circle-reply', 'h-4 w-4 text-brand')} Riwayat Curhat &amp; Tanggapan Wali Kelas
            </h2>
          </div>
          <div id="sm-hist" class="divide-y divide-slate-100"></div>
        </section>
      </main>`;

    const $ = (q) => root.querySelector(q);

    function drawHistory() {
      const items = getMyCurhats();
      $('#sm-hist').innerHTML = items.length ? items.map((c) => `
        <article class="p-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs text-slate-600">${esc(fmtDate(c.tanggal, true))} · Topik: <b>${esc(c.topik)}</b></div>
            ${pill(c.status)}
          </div>
          <p class="mt-2 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm text-slate-800">${esc(c.pesan)}</p>
          ${c.catatanSolusi ? `
            <div class="mt-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
              <div class="font-bold">Tanggapan / Solusi Wali Kelas:</div>
              <p class="mt-1 whitespace-pre-line leading-relaxed">${esc(c.catatanSolusi)}</p>
            </div>` : `<div class="mt-2 text-xs text-slate-500">Menunggu tanggapan Wali Kelas.</div>`}
        </article>`).join('') : `<div class="p-4 text-center text-xs text-slate-500">Belum ada riwayat curhat atas namamu (pesan anonim tidak ditampilkan demi menjaga kerahasiaan).</div>`;
    }

    $('#sm-out').addEventListener('click', onLogout);
    $('#sm-again').addEventListener('click', () => {
      $('#sm-done').classList.add('hidden');
      $('#sm-form').classList.remove('hidden');
      TW.UI.refreshIcons();
    });

    $('#sm-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('#sm-err');
      const topik = $('#sm-topik').value;
      const pesan = $('#sm-pesan').value.trim();
      const anon = $('#sm-anon').checked;
      const btn = $('#sm-submit');
      try {
        if (!topik) throw new Error('Pilih topik pembahasan terlebih dahulu.');
        if (pesan.length < 10) throw new Error('Tuliskan pesan minimal 10 karakter agar Wali Kelas memahami kondisimu.');
        btn.disabled = true;
        const rec = await DB.submitStudentCurhat({
          studentId: anon ? null : s.id,
          isAnonim: anon,
          topik,
          pesan,
        });
        if (isRemote && !anon && sessionOrId.portalData) {
          sessionOrId.portalData.curhat = [rec, ...(sessionOrId.portalData.curhat || [])];
          TW.Auth.setSession(sessionOrId);
        }
        err.classList.add('hidden');
        e.target.reset();
        e.target.classList.add('hidden');
        $('#sm-done').classList.remove('hidden');
        drawHistory();
        TW.UI.refreshIcons();
      } catch (ex) {
        err.textContent = ex.message;
        err.classList.remove('hidden');
      } finally {
        btn.disabled = false;
      }
    });

    drawHistory();
    TW.UI.refreshIcons();
  },
};
