/* Portal Peserta Didik: Rekap Kehadiran Pribadi (Baca-Saja), Layanan Konseling, & Pembaruan Data Langsung */
window.TW = window.TW || {};

TW.StudentMode = {
  get TOPICS() {
    return TW.Config?.CURHAT_TOPICS || [
      'Pembelajaran / Akademik',
      'Hubungan Pertemanan',
      'Perundungan',
      'Keluarga',
      'Kesehatan & Emosional',
      'Lainnya',
    ];
  },

  render(root, sessionOrId, { onLogout }) {
    const { esc, fmtDate, fmtTTL, sortDesc, fmtRp, inSemester, semesterFromDate } = TW.Utils;
    const { icon, ATT, attPill, pill, brandCrestSVG } = TW.UI;
    const DB = TW.DB;
    const E = TW.Engine;

    const isSessionObj = sessionOrId && typeof sessionOrId === 'object';
    const isRemote = isSessionObj && sessionOrId.mode === 'remote';
    const s = isRemote ? sessionOrId.portalData?.student : DB.student(isSessionObj ? sessionOrId.studentId : sessionOrId);
    if (!s) { onLogout(); return; }

    let selectedSemId = DB.getActiveSemester().id;

    function drawPortal() {
      const cfg = DB.getSettings();
      const [semGanjil, semGenap] = DB.getBothSemesters();
      const schoolActiveSem = DB.getActiveSemester();
      const selectedSem = selectedSemId === 'Genap' ? semGenap : semGanjil;
      const refYm = E.defaultMonth(selectedSem);

      const attList = isRemote ? (sessionOrId.portalData?.attendance || []) : DB.byStudent('attendance', s.id);
      const semAttList = attList.filter((a) => inSemester(a.tanggal, selectedSem));
      const sum = E.summaryFromRecords(semAttList, 'all');
      const l = E.lightFor(sum.A);
      const kasData = isRemote
        ? (sessionOrId.portalData?.kas || null)
        : (typeof DB.buildLocalStudentKasBundle === 'function' ? DB.buildLocalStudentKasBundle(s.id) : null);
      const msgs = {
        green: 'Tingkat kehadiran Anda terjaga dengan baik. Pertahankan kedisiplinan belajar Anda.',
        yellow: 'Tercatat 2 kali ketidakhadiran tanpa keterangan (Alpa) pada semester ini. Harap menyampaikan pemberitahuan kepada wali kelas apabila berhalangan hadir.',
        red: 'Tercatat 3 kali atau lebih ketidakhadiran tanpa keterangan (Alpa) pada semester ini. Silakan menghubungi wali kelas untuk melaksanakan sesi pembinaan.',
      };
      const bannerCls = {
        green: 'border-emerald-700 bg-[#0A2E26] text-white',
        yellow: 'border-amber-600 bg-[#3B2506] text-white',
        red: 'border-red-700 bg-[#3B0D11] text-white',
      }[l.key];
      const recent = sortDesc(semAttList).slice(0, 10);

      const getMyCurhats = () => sortDesc(
        isRemote
          ? (sessionOrId.portalData?.curhat || [])
          : DB.byStudent('curhatInbox', s.id).filter((c) => !c.isAnonim)
      );

      root.innerHTML = `
        <header class="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
          <div class="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-4">
            <div class="flex min-w-0 items-center gap-2.5">
              ${cfg.logoSekolah
                ? `<img src="${esc(cfg.logoSekolah)}" alt="Logo Sekolah" class="h-8 w-8 rounded-lg border border-slate-200 bg-white object-contain p-0.5">`
                : brandCrestSVG('h-8 w-8')}
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                  Teras<span class="text-brand">Wali</span>
                  <span class="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold uppercase text-slate-600">Portal Siswa</span>
                </div>
                <div class="truncate text-xs text-slate-500">${esc(cfg.sekolah)} · Kelas ${esc(cfg.kelas)}</div>
              </div>
            </div>
            <div class="flex shrink-0 items-center gap-1.5">
              ${isRemote && sessionOrId.studentToken ? `<button class="btn btn-soft btn-sm" id="sm-refresh" title="Perbarui catatan kehadiran dan tanggapan wali kelas">${icon('refresh-cw', 'h-3.5 w-3.5')} <span class="hidden sm:inline">Perbarui Data</span></button>` : ''}
              <button class="btn btn-ghost btn-sm" id="sm-out">${icon('log-out', 'h-3.5 w-3.5')} Keluar</button>
            </div>
          </div>
        </header>

        <main class="mx-auto max-w-2xl space-y-5 px-4 py-6 pb-12">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">Peserta Didik Aktif · TA ${esc(selectedSem.tp)}</p>
              <h1 class="text-2xl font-extrabold text-slate-900">${esc(s.nama)}</h1>
            </div>
            <span class="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-600">NISN ${esc(s.nisn)}</span>
          </div>

          <div class="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm" role="tablist" aria-label="Pilih Semester Akademik">
            ${[semGanjil, semGenap].map((sm) => {
              const active = sm.id === selectedSem.id;
              const isSchoolActive = sm.id === schoolActiveSem.id;
              return `
                <button type="button" role="tab" data-sm-sem="${sm.id}" aria-selected="${active}" class="flex flex-col items-start rounded-xl px-3.5 py-2 text-left transition ${active ? 'bg-emerald-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}">
                  <div class="flex w-full items-center justify-between gap-1.5">
                    <span class="text-xs font-extrabold">${esc(sm.label)}</span>
                    ${isSchoolActive ? `<span class="rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active ? 'bg-emerald-400/20 text-emerald-200' : 'bg-emerald-50 text-emerald-700'}">Aktif</span>` : ''}
                  </div>
                  <span class="mt-0.5 font-mono text-[11px] ${active ? 'text-emerald-100/90' : 'text-slate-400'}">${esc(sm.shortRange)}</span>
                </button>`;
            }).join('')}
          </div>

          <section class="card overflow-hidden" aria-labelledby="sm-att">
            <div class="border-b ${bannerCls} p-5">
              <div class="flex items-center justify-between gap-3">
                <h2 id="sm-att" class="text-xs font-bold uppercase tracking-wider opacity-85">Rekapitulasi Kehadiran · ${esc(selectedSem.label)}</h2>
                <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold">
                  <span class="status-dot ${l.dotCls}"></span>Status ${l.name}
                </span>
              </div>
              <p class="mt-2 text-sm leading-relaxed opacity-95">${msgs[l.key]}</p>
              ${(s.tempatLahir || s.tanggalLahir) ? `<div class="mt-3 border-t border-white/10 pt-2.5 text-xs opacity-80">Tempat, Tanggal Lahir: ${esc(fmtTTL(s.tempatLahir, s.tanggalLahir))}</div>` : ''}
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
                <span class="font-semibold">10 Catatan Presensi Terakhir (${esc(selectedSem.shortLabel)})</span>
                <span class="font-mono font-semibold text-slate-800">Persentase Hadir: ${sum.pct === null ? '-' : sum.pct + '%'}</span>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${recent.length
                  ? recent.map((a) => `<span class="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50/70 px-2 py-1 text-xs">${esc(fmtDate(a.tanggal))} ${attPill(a.status)}</span>`).join('')
                  : `<span class="text-sm text-slate-400">Belum terdapat catatan presensi pada ${esc(selectedSem.label)}.</span>`}
              </div>
            </div>
          </section>

          <section class="card overflow-hidden" aria-labelledby="sm-kas-h">
            <div class="band-brand flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <h2 id="sm-kas-h" class="flex items-center gap-2 text-sm font-extrabold">
                ${icon('wallet', 'h-4 w-4')} Status Iuran &amp; Transparansi Kas Kelas
              </h2>
              ${kasData?.summary ? `<span class="rounded-full bg-white/85 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-900 ring-1 ring-inset ring-black/10">Saldo Kelas: ${esc(fmtRp(kasData.summary.saldo))}</span>` : ''}
            </div>
            <div class="space-y-4 p-4 sm:p-5">
              ${kasData ? `
                <div class="grid grid-cols-3 gap-2.5 text-center">
                  <div class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
                    <div class="text-[11px] font-semibold text-emerald-800">Saldo Kas Kelas</div>
                    <div class="mt-1 font-mono text-sm font-extrabold text-emerald-950">${esc(fmtRp(kasData.summary?.saldo || 0))}</div>
                  </div>
                  <div class="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    <div class="text-[11px] font-semibold text-slate-600">Total Masuk</div>
                    <div class="mt-1 font-mono text-sm font-bold text-slate-900">${esc(fmtRp(kasData.summary?.totalMasuk || 0))}</div>
                  </div>
                  <div class="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    <div class="text-[11px] font-semibold text-slate-600">Total Keluar</div>
                    <div class="mt-1 font-mono text-sm font-bold text-rose-700">${esc(fmtRp(kasData.summary?.totalKeluar || 0))}</div>
                  </div>
                </div>

                <div>
                  <h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">Status Iuran Pribadi (${esc(selectedSem.label)})</h3>
                  <div class="space-y-2">
                    ${(() => {
                      const progs = (kasData.programs || []).filter((p) => p.status !== 'Selesai' && E.programMatchesSemester(p, selectedSem.id));
                      if (!progs.length) return `<div class="text-xs text-slate-500">Belum terdapat program iuran kas aktif pada ${esc(selectedSem.label)}.</div>`;
                      return progs.map((p) => {
                        const exempt = DB.parseIdList(p.bebasIds).includes(s.id);
                        const myPaid = (kasData.myDues || []).filter((d) => d.programId === p.id).reduce((acc, d) => acc + (Number(d.nominal) || 0), 0);
                        const periods = E.programPeriods ? E.programPeriods(p, refYm) : [];
                        const expected = exempt ? 0 : periods.length * (Number(p.nominal) || 0);
                        const arrears = exempt ? 0 : Math.max(0, expected - myPaid);
                        return `
                          <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                            <div>
                              <div class="font-bold text-slate-900">${esc(p.nama)} <span class="font-normal text-slate-500">(${esc(p.frekuensi)} · ${esc(fmtRp(p.nominal))})</span></div>
                              <div class="mt-0.5 text-slate-600">Total terbayar Anda: <b class="font-mono text-emerald-700">${esc(fmtRp(myPaid))}</b></div>
                            </div>
                            <div>
                              ${exempt ? pill('Bebas') : arrears === 0 ? pill('Lunas') : `<span class="inline-flex items-center rounded-md bg-rose-50 px-2 py-0.5 font-mono text-xs font-bold text-rose-700 ring-1 ring-inset ring-rose-600/20">Kurang ${esc(fmtRp(arrears))}</span>`}
                            </div>
                          </div>`;
                      }).join('');
                    })()}
                  </div>
                </div>

                ${(() => {
                  const semProgIds = new Set((kasData.programs || []).filter((p) => E.programMatchesSemester(p, selectedSem.id)).map((p) => p.id));
                  const semDues = sortDesc((kasData.myDues || []).filter((d) => semProgIds.has(d.programId) || inSemester(d.tanggal, selectedSem)));
                  return semDues.length ? `
                    <div>
                      <h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">Riwayat Setoran Anda (${esc(selectedSem.shortLabel)})</h3>
                      <div class="flex flex-wrap gap-1.5">
                        ${semDues.slice(0, 8).map((d) => `
                          <span class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs">
                            <b>${esc(d.labelPeriode || d.periodeKey)}</b>
                            <span class="font-mono text-emerald-700">${d.status === 'Bebas' ? 'Bebas' : esc(fmtRp(d.nominal))}</span>
                          </span>`).join('')}
                      </div>
                    </div>` : '';
                })()}

                <div>
                  <h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">Transparansi Pengeluaran (${esc(selectedSem.shortLabel)})</h3>
                  ${(() => {
                    const semExpenses = (kasData.recentExpenses || []).filter((ex) => inSemester(ex.tanggal, selectedSem));
                    return semExpenses.length ? `
                      <div class="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                        ${semExpenses.slice(0, 6).map((ex) => `
                          <div class="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                            <div class="min-w-0">
                              <div class="truncate font-semibold text-slate-800">${esc(ex.uraian)}</div>
                              <div class="text-[11px] text-slate-500">${esc(fmtDate(ex.tanggal))} · ${esc(ex.kategori)}</div>
                            </div>
                            <span class="shrink-0 font-mono font-bold text-rose-700">-${esc(fmtRp(ex.nominal))}</span>
                          </div>`).join('')}
                      </div>` : `<div class="text-xs text-slate-500">Belum terdapat catatan pengeluaran kas kelas pada ${esc(selectedSem.label)}.</div>`;
                  })()}
                </div>` : '<div class="text-xs text-slate-500">Data transparansi kas kelas belum tersedia di server.</div>'}
            </div>
          </section>

          <section class="card p-5" aria-labelledby="sm-ch">
            <div class="mb-4 flex items-start gap-3">
              <div class="page-head-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">${icon('message-square-heart', 'h-5 w-5')}</div>
              <div>
                <h2 id="sm-ch" class="text-base font-bold text-slate-900">Layanan Konseling Peserta Didik</h2>
                <p class="mt-0.5 text-xs leading-relaxed text-slate-600">Sampaikan kendala pembelajaran, pergaulan, atau hal lain yang memerlukan pendampingan wali kelas.</p>
              </div>
            </div>

            <div id="sm-done" class="hidden rounded-xl border border-emerald-200 bg-emerald-50/80 p-5 text-center text-sm text-emerald-950">
              <div class="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white">${icon('check', 'h-5 w-5')}</div>
              <div class="font-bold">Laporan Berhasil Dikirim</div>
              <p class="mt-1 text-xs text-emerald-800">Pesan Anda telah diterima. Wali kelas akan meninjau dan menindaklanjuti laporan tersebut.</p>
              <div class="mt-3"><button class="btn btn-soft btn-sm" id="sm-again">Kirim Laporan Lainnya</button></div>
            </div>

            <form id="sm-form" class="space-y-3.5" novalidate>
              <div>
                <label class="label" for="sm-topik">Topik Konseling</label>
                <select class="input" id="sm-topik" name="topik">
                  <option value="">— Pilih topik —</option>
                  ${TW.StudentMode.TOPICS.map((t) => `<option>${esc(t)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="label" for="sm-pesan">Uraian Pesan</label>
                <textarea class="input" id="sm-pesan" name="pesan" rows="5" maxlength="1500" placeholder="Tuliskan situasi atau permasalahan yang ingin disampaikan…"></textarea>
              </div>
              <label class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm transition hover:border-slate-300">
                <input type="checkbox" id="sm-anon" class="mt-0.5 h-4 w-4 shrink-0">
                <span>
                  <span class="font-bold text-slate-800">Kirim sebagai Anonim (Tanpa Identitas)</span>
                  <span class="mt-0.5 block text-xs text-slate-600">Nama dan NISN tidak disertakan dalam laporan sehingga tercatat sebagai <i>"Pengirim Anonim"</i> pada kotak masuk wali kelas.</span>
                </span>
              </label>
              <p id="sm-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
              <button class="btn btn-primary w-full py-2.5" id="sm-submit" type="submit">${icon('send', 'h-4 w-4')} Kirim ke Wali Kelas</button>
            </form>
          </section>

          <section class="card overflow-hidden" aria-labelledby="sm-hist-h">
            <div class="band-slate flex items-center justify-between px-5 py-3">
              <h2 id="sm-hist-h" class="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                ${icon('message-circle-reply', 'h-4 w-4 text-brand')} Riwayat Laporan &amp; Tanggapan Wali Kelas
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
              <div class="flex items-center gap-1.5">${pill(semesterFromDate(c.tanggal))} ${pill(c.status)}</div>
            </div>
            <p class="mt-2 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm text-slate-800">${esc(c.pesan)}</p>
            ${c.catatanSolusi ? `
              <div class="mt-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
                <div class="font-bold">Tanggapan Wali Kelas:</div>
                <p class="mt-1 whitespace-pre-line leading-relaxed">${esc(c.catatanSolusi)}</p>
              </div>` : `<div class="mt-2 text-xs text-slate-500">Menunggu tanggapan wali kelas.</div>`}
          </article>`).join('') : `<div class="p-4 text-center text-xs text-slate-500">Belum terdapat riwayat laporan konseling atas nama Anda (laporan anonim tidak ditampilkan untuk menjaga kerahasiaan).</div>`;
      }

      $('#sm-out').addEventListener('click', onLogout);

      root.querySelectorAll('[data-sm-sem]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (selectedSemId === btn.dataset.smSem) return;
          selectedSemId = btn.dataset.smSem;
          drawPortal();
        });
      });

      $('#sm-refresh')?.addEventListener('click', async () => {
        const btn = $('#sm-refresh');
        btn.disabled = true;
        try {
          const fresh = await DB.refreshStudentPortal(sessionOrId.studentToken);
          if (fresh) {
            sessionOrId.portalData = fresh;
            TW.Auth.setSession(sessionOrId);
            drawPortal();
            TW.UI.toast('Data kehadiran dan tanggapan wali kelas diperbarui.');
          }
        } catch (ex) {
          TW.UI.toast(ex.message || 'Gagal memperbarui data.', 'error');
        } finally {
          btn.disabled = false;
        }
      });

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
          if (!topik) throw new Error('Topik konseling wajib dipilih terlebih dahulu.');
          if (pesan.length < 10) throw new Error('Uraian pesan minimal terdiri atas 10 karakter agar dapat ditindaklanjuti dengan tepat.');
          btn.disabled = true;
          const rec = await DB.submitStudentCurhat({
            studentId: anon ? null : s.id,
            studentToken: isRemote ? (sessionOrId.studentToken || '') : '',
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
    }

    drawPortal();
  },
};
