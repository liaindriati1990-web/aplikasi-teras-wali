/* Pengaturan (Halaman & Modal Terpadu):
 *  1. Identitas Wali Kelas (Foto Guru & Biodata Penugasan)
 *  2. Identitas Satuan Pendidikan (Instansi, Sekolah, NPSN, Kelas, Alamat Kop, Kepala Sekolah)
 *  3. Logo & Tema (Logo Instansi/Sekolah, Pratinjau Kop Surat, Tema Warna)
 *  4. Akun & Koneksi Server (Nama Pengguna & Kata Sandi Server, URL Web App, Cadangan Data)
 */
window.TW = window.TW || {};
TW.Views = TW.Views || {};

TW.Views.settings = {
  title: 'Pengaturan',
  activeTab: 'guru',

  THEMES: [
    { id: 'emerald', name: 'Hijau Zamrud',      desc: 'Nuansa hijau profesional dan sejuk', swatch: 'from-emerald-600 to-teal-700' },
    { id: 'royal',   name: 'Biru Akademia',     desc: 'Nuansa biru resmi dan modern',       swatch: 'from-blue-600 to-indigo-700' },
    { id: 'teal',    name: 'Hijau Toska',       desc: 'Nuansa toska tenang dan berwibawa',  swatch: 'from-teal-600 to-sky-700' },
    { id: 'amber',   name: 'Kuning Keemasan',   desc: 'Nuansa emas hangat dan tegas',       swatch: 'from-amber-600 to-orange-700' },
    { id: 'violet',  name: 'Ungu Cendekia',     desc: 'Nuansa ungu elegan dan terstruktur', swatch: 'from-violet-600 to-indigo-800' },
  ],

  TABS: [
    { id: 'guru',         label: 'Identitas Wali Kelas',       ico: 'user-check' },
    { id: 'sekolah',      label: 'Identitas Satuan Pendidikan', ico: 'landmark' },
    { id: 'logo_tema',    label: 'Logo & Tema Tampilan',        ico: 'palette' },
    { id: 'akun_koneksi', label: 'Akun & Koneksi Server',       ico: 'key-round' },
  ],

  openModal(initialTab = 'guru') {
    const view = this;
    view.activeTab = initialTab || view.activeTab || 'guru';
    const { icon } = TW.UI;
    const m = TW.UI.modal({
      title: `<span class="flex items-center gap-2.5">${icon('sliders-horizontal', 'h-5 w-5 text-brand')}<span>Pengaturan &amp; Profil Wali Kelas</span></span>`,
      size: 'max-w-4xl',
      headerCls: 'band-brand',
      body: `<div id="st-modal-host"></div>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Tutup</button>`,
      onClose: () => {
        if (TW.App.route === 'settings' || TW.App.route === 'dashboard') TW.App.render({ keepScroll: true });
      },
    });
    view.mountWorkspace(m.$('#st-modal-host'), { inModal: true, modalRef: m });
    return m;
  },

  render(root, params = {}) {
    const { icon, teacherAvatarHTML } = TW.UI;
    const { esc } = TW.Utils;
    const view = this;
    if (params.tab) view.activeTab = params.tab;
    const cfg = TW.DB.getSettings();

    root.innerHTML = `
      <div class="page-hero mb-6 p-5 sm:p-6">
        <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div class="flex items-center gap-4">
            ${teacherAvatarHTML(cfg, 'h-16 w-16', 'text-lg')}
            <div>
              <span class="glass-chip inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold">
                ${icon('sliders-horizontal', 'h-3 w-3')} Konfigurasi Sistem
              </span>
              <h1 class="mt-1.5 text-2xl font-extrabold text-white">${esc(cfg.namaWali)}</h1>
              <p class="text-xs text-white/85">${esc(cfg.mapelWali || 'Wali Kelas')} · Kelas ${esc(cfg.kelas)} · ${esc(cfg.sekolah)}</p>
            </div>
          </div>
          <button type="button" class="btn glass-chip btn-sm self-start sm:self-auto" id="st-open-modal">
            ${icon('maximize-2', 'h-3.5 w-3.5')} Buka dalam Dialog
          </button>
        </div>
      </div>

      <div id="st-page-host"></div>`;

    root.querySelector('#st-open-modal').addEventListener('click', () => view.openModal(view.activeTab));
    view.mountWorkspace(root.querySelector('#st-page-host'), { inModal: false });
  },

  mountWorkspace(host, { inModal = false } = {}) {
    const { esc, today, compressImageFile } = TW.Utils;
    const { icon, letterheadHTML, teacherAvatarHTML, openPhotoCropper } = TW.UI;
    const DB = TW.DB;
    const view = this;

    function renderAll() {
      const cfg = DB.getSettings();
      host.innerHTML = `
        <div class="mb-5 overflow-x-auto">
          <div class="tab-bar min-w-max" role="tablist" aria-label="Kategori Pengaturan">
            ${view.TABS.map((t) => `
              <button type="button" role="tab" data-st-tab="${t.id}" class="tab ${view.activeTab === t.id ? 'active' : ''}">
                ${icon(t.ico, 'h-4 w-4')} ${esc(t.label)}
              </button>`).join('')}
          </div>
        </div>
        <div id="st-tab-pane" class="tab-pane-anim"></div>`;

      host.querySelector('[role=tablist]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-st-tab]');
        if (!b) return;
        view.activeTab = b.dataset.stTab;
        renderAll();
      });

      const pane = host.querySelector('#st-tab-pane');
      if (view.activeTab === 'sekolah') renderSekolah(pane, cfg);
      else if (view.activeTab === 'logo_tema') renderLogoTema(pane, cfg);
      else if (view.activeTab === 'akun_koneksi') renderAkunKoneksi(pane, cfg);
      else renderGuru(pane, cfg);

      TW.UI.refreshIcons();
    }

    function renderGuru(pane, cfg) {
      pane.innerHTML = `
        <div class="grid gap-5 lg:grid-cols-12">
          <section class="card overflow-hidden lg:col-span-5">
            <div class="band-brand px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('camera', 'h-4 w-4')} Foto Profil Wali Kelas</h2>
              <p class="text-xs opacity-85">Mendukung penyesuaian bidang pemotongan dan rotasi gambar</p>
            </div>
            <div class="flex flex-col items-center p-6 text-center">
              <div class="relative mb-4">
                ${cfg.fotoWali
                  ? `<img src="${esc(cfg.fotoWali)}" alt="Foto Guru" class="h-32 w-32 rounded-2xl border-4 border-slate-100 object-cover shadow-md">`
                  : `${teacherAvatarHTML(cfg, 'h-32 w-32', 'text-3xl')}`}
              </div>
              <div class="text-base font-extrabold text-slate-900">${esc(cfg.namaWali)}</div>
              <div class="text-xs font-medium text-slate-600">${esc(cfg.mapelWali || `Wali Kelas ${cfg.kelas}`)}</div>
              ${cfg.nipWali ? `<div class="mt-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">NIP. ${esc(cfg.nipWali)}</div>` : ''}

              <div class="mt-5 flex flex-wrap justify-center gap-2">
                <button type="button" class="btn btn-primary btn-sm" id="gr-crop-new">
                  ${icon('crop', 'h-3.5 w-3.5')} ${cfg.fotoWali ? 'Ganti Foto' : 'Unggah Foto'}
                </button>
                ${cfg.fotoWali ? `
                  <button type="button" class="btn btn-soft btn-sm" id="gr-recrop">${icon('sliders', 'h-3.5 w-3.5')} Sesuaikan Potongan</button>
                  <button type="button" class="btn btn-warn btn-sm" id="gr-del-foto">${icon('trash-2', 'h-3.5 w-3.5')} Hapus</button>` : ''}
              </div>
              <p class="mt-3 text-xs leading-relaxed text-slate-500">
                Foto profil ditampilkan pada panel navigasi, bilah atas, dasbor utama, dan halaman masuk.
              </p>
            </div>
          </section>

          <section class="card overflow-hidden lg:col-span-7">
            <div class="band-slate px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold text-slate-900">${icon('badge-check', 'h-4 w-4 text-brand')} Identitas &amp; Penugasan Guru</h2>
              <p class="text-xs text-slate-600">Digunakan pada lembar pengesahan laporan resmi dan pesan komunikasi orang tua</p>
            </div>
            <form id="gr-form" class="grid gap-3.5 p-5" autocomplete="off">
              <div>
                <label class="label" for="g-nama">Nama Lengkap beserta Gelar *</label>
                <input class="input" id="g-nama" name="namaWali" placeholder="Contoh: Budi Hartono, S.Pd., Gr." value="${esc(cfg.namaWali)}">
              </div>
              <div class="grid gap-3 sm:grid-cols-2">
                <div>
                  <label class="label" for="g-nip">NIP / NUPTK / NI PPPK</label>
                  <input class="input font-mono" id="g-nip" name="nipWali" placeholder="1990xxxxxxxxxxxxxx" value="${esc(cfg.nipWali || '')}">
                </div>
                <div>
                  <label class="label" for="g-mapel">Jabatan / Mata Pelajaran</label>
                  <input class="input" id="g-mapel" name="mapelWali" placeholder="Contoh: Guru IPA & Wali Kelas" value="${esc(cfg.mapelWali || '')}">
                </div>
              </div>
              <div class="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                <div>
                  <label class="label" for="g-sk">Nomor SK Penugasan Guru Wali</label>
                  <input class="input font-mono text-xs" id="g-sk" name="nomorSkGuruWali" placeholder="800/042/SMPN1/VII/2026" value="${esc(cfg.nomorSkGuruWali || '')}">
                </div>
                <div>
                  <label class="label" for="g-sktgl">Tanggal Penetapan SK</label>
                  <input class="input font-mono text-xs" id="g-sktgl" type="date" name="tanggalSkGuruWali" value="${esc(cfg.tanggalSkGuruWali || '')}">
                </div>
              </div>
              <div class="pt-1">
                <button class="btn btn-primary" type="submit">${icon('save', 'h-4 w-4')} Simpan Identitas Guru</button>
              </div>
            </form>
          </section>
        </div>`;

      pane.querySelector('#gr-crop-new').addEventListener('click', async () => {
        const cropped = await openPhotoCropper({ initialSrc: '', title: 'Unggah dan Sesuaikan Foto Guru' });
        if (cropped) {
          DB.saveSettings({ fotoWali: cropped });
          TW.App.refreshShell();
          if (!inModal && TW.App.route === 'settings') TW.App.render({ keepScroll: true });
          else renderAll();
          TW.UI.toast('Foto profil guru berhasil diterapkan.');
        }
      });

      pane.querySelector('#gr-recrop')?.addEventListener('click', async () => {
        const cropped = await openPhotoCropper({ initialSrc: cfg.fotoWali, title: 'Sesuaikan Potongan Foto Guru' });
        if (cropped) {
          DB.saveSettings({ fotoWali: cropped });
          TW.App.refreshShell();
          if (!inModal && TW.App.route === 'settings') TW.App.render({ keepScroll: true });
          else renderAll();
          TW.UI.toast('Potongan foto guru diperbarui.');
        }
      });

      pane.querySelector('#gr-del-foto')?.addEventListener('click', async () => {
        const ok = await TW.UI.confirm({ title: 'Hapus Foto Guru', message: 'Foto profil akan dihapus dan dikembalikan ke tampilan inisial nama.', confirmText: 'Hapus Foto', danger: true });
        if (ok) {
          DB.saveSettings({ fotoWali: '' });
          TW.App.refreshShell();
          if (!inModal && TW.App.route === 'settings') TW.App.render({ keepScroll: true });
          else renderAll();
          TW.UI.toast('Foto guru telah dihapus.', 'info');
        }
      });

      pane.querySelector('#gr-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const v = TW.UI.formValues(e.target);
        DB.saveSettings({
          namaWali: v.namaWali.trim() || 'Wali Kelas, S.Pd.',
          nipWali: v.nipWali.trim(),
          mapelWali: v.mapelWali.trim(),
          nomorSkGuruWali: v.nomorSkGuruWali.trim(),
          tanggalSkGuruWali: v.tanggalSkGuruWali,
        });
        TW.App.refreshShell();
        if (!inModal && TW.App.route === 'settings') TW.App.render({ keepScroll: true });
        else renderAll();
        TW.UI.toast('Identitas wali kelas berhasil disimpan.');
      });
    }

    function renderSekolah(pane, cfg) {
      const [semGanjil, semGenap] = DB.getBothSemesters();
      pane.innerHTML = `
        <section class="card overflow-hidden">
          <div class="band-brand px-5 py-3.5">
            <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('landmark', 'h-4 w-4')} Profil Instansi, Satuan Pendidikan &amp; Kalender 2 Semester</h2>
            <p class="text-xs opacity-85">Data ini dicantumkan otomatis pada kop surat resmi serta menentukan periode Semester Ganjil dan Semester Genap</p>
          </div>
          <form id="sk-form" class="grid gap-4 p-5 sm:grid-cols-2" autocomplete="off">
            <div class="sm:col-span-2">
              <label class="label" for="s-ins">Nama Instansi Induk / Dinas Pendidikan / Yayasan</label>
              <input class="input" id="s-ins" name="instansi" placeholder="Contoh: Pemerintah Daerah / Dinas Pendidikan" value="${esc(cfg.instansi || '')}">
            </div>
            <div>
              <label class="label" for="s-sek">Nama Satuan Pendidikan (Sekolah) *</label>
              <input class="input" id="s-sek" name="sekolah" value="${esc(cfg.sekolah)}">
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="label" for="s-npsn">NPSN</label>
                <input class="input font-mono" id="s-npsn" name="npsn" placeholder="202xxxxx" value="${esc(cfg.npsn || '')}">
              </div>
              <div>
                <label class="label" for="s-kel">Kelas Ampuan *</label>
                <input class="input font-mono" id="s-kel" name="kelas" value="${esc(cfg.kelas)}">
              </div>
            </div>
            <div class="sm:col-span-2">
              <label class="label" for="s-alm">Alamat Lengkap &amp; Kontak Sekolah</label>
              <input class="input" id="s-alm" name="alamatSekolah" placeholder="Jl. Pendidikan No. … Telp / Pos-el" value="${esc(cfg.alamatSekolah || '')}">
            </div>

            <div class="rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:col-span-2">
              <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div class="text-xs font-extrabold uppercase tracking-wider text-slate-800">Kalender Akademik 2 Semester</div>
                  <div class="text-xs text-slate-600">Anda juga dapat berpindah cepat antara Semester Ganjil dan Genap langsung dari bilah atas aplikasi.</div>
                </div>
                <span class="rounded-full bg-white px-2.5 py-1 font-mono text-xs font-bold text-brand ring-1 ring-slate-200">${esc(cfg.tahunAjaran)}</span>
              </div>
              <div class="grid gap-3 sm:grid-cols-2">
                <div>
                  <label class="label" for="s-tp">Tahun Ajaran / Tahun Pelajaran *</label>
                  <input class="input font-mono" id="s-tp" name="tahunPelajaran" placeholder="2026/2027" value="${esc(cfg.tahunPelajaran || '2026/2027')}">
                </div>
                <div>
                  <label class="label" for="s-sem">Semester Aktif Default *</label>
                  <select class="input font-semibold" id="s-sem" name="semester">
                    <option value="Ganjil" ${cfg.semester !== 'Genap' ? 'selected' : ''}>${esc(semGanjil.label)} (${esc(semGanjil.rangeLabel)})</option>
                    <option value="Genap" ${cfg.semester === 'Genap' ? 'selected' : ''}>${esc(semGenap.label)} (${esc(semGenap.rangeLabel)})</option>
                  </select>
                </div>
              </div>
            </div>

            <div class="border-t border-slate-100 pt-3">
              <label class="label" for="s-kep">Nama Kepala Satuan Pendidikan</label>
              <input class="input" id="s-kep" name="namaKepsek" placeholder="Nama Kepala Sekolah, M.Pd." value="${esc(cfg.namaKepsek || '')}">
            </div>
            <div class="border-t border-slate-100 pt-3">
              <label class="label" for="s-nipk">NIP Kepala Satuan Pendidikan</label>
              <input class="input font-mono" id="s-nipk" name="nipKepsek" placeholder="1975xxxxxxxxxxxxxx" value="${esc(cfg.nipKepsek || '')}">
            </div>
            <div class="sm:col-span-2">
              <button class="btn btn-primary" type="submit">${icon('save', 'h-4 w-4')} Simpan Identitas &amp; Kalender Semester</button>
            </div>
          </form>
        </section>`;

      pane.querySelector('#sk-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const v = TW.UI.formValues(e.target);
        const tpRaw = String(v.tahunPelajaran || '').trim();
        if (!/^\d{4}\s*\/\s*\d{4}$/.test(tpRaw)) {
          return TW.UI.toast('Format Tahun Ajaran harus YYYY/YYYY (contoh: 2026/2027).', 'warn');
        }
        const [y1, y2] = TW.Utils.parseTahunPelajaran(tpRaw);
        DB.saveSettings({
          instansi: v.instansi.trim(),
          sekolah: v.sekolah.trim() || 'Nama Satuan Pendidikan',
          npsn: v.npsn.trim(),
          kelas: v.kelas.trim() || '-',
          alamatSekolah: v.alamatSekolah.trim(),
          tahunPelajaran: `${y1}/${y2}`,
          semester: v.semester === 'Genap' ? 'Genap' : 'Ganjil',
          namaKepsek: v.namaKepsek.trim(),
          nipKepsek: v.nipKepsek.trim(),
        });
        if (TW.Views.kas) { TW.Views.kas.month = null; TW.Views.kas.programId = null; }
        if (TW.Views.report) { TW.Views.report.month = null; }
        TW.App.refreshShell();
        if (!inModal && TW.App.route === 'settings') TW.App.render({ keepScroll: true });
        else renderAll();
        TW.UI.toast('Identitas satuan pendidikan & kalender semester diperbarui.');
      });
    }

    function renderLogoTema(pane, cfg) {
      const logoSlotHTML = (kind, label, desc, currentSrc) => `
        <div class="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div class="flex items-center gap-4">
            <div class="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
              ${currentSrc
                ? `<img src="${esc(currentSrc)}" alt="${esc(label)}" class="max-h-full max-w-full object-contain">`
                : `<div class="text-center text-xs font-bold uppercase leading-tight text-slate-400">${icon('image', 'mx-auto mb-1 h-5 w-5 text-slate-300')}Kosong</div>`}
            </div>
            <div class="min-w-0 flex-1">
              <span class="inline-block rounded bg-slate-200/80 px-2 py-0.5 text-xs font-bold uppercase text-slate-700">${kind === 'logoInstansi' ? 'Sisi Kiri Kop Surat' : 'Sisi Kanan Kop & Aplikasi'}</span>
              <div class="mt-1 text-sm font-bold text-slate-900">${label}</div>
              <p class="mt-0.5 text-xs leading-relaxed text-slate-600">${desc}</p>
            </div>
          </div>
          <div class="mt-3.5 flex flex-wrap gap-2 border-t border-slate-200/70 pt-3">
            <label class="btn btn-ghost btn-sm cursor-pointer">
              ${icon('upload', 'h-3.5 w-3.5')} ${currentSrc ? 'Ganti Logo' : 'Unggah Logo'}
              <input type="file" data-upload="${kind}" accept="image/*" class="hidden">
            </label>
            ${currentSrc ? `<button type="button" class="btn btn-warn btn-sm" data-clear-logo="${kind}">${icon('trash-2', 'h-3.5 w-3.5')} Hapus</button>` : ''}
          </div>
        </div>`;

      pane.innerHTML = `
        <div class="space-y-5">
          <section class="card overflow-hidden">
            <div class="band-brand px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('palette', 'h-4 w-4')} Tema Warna &amp; Tampilan Navigasi</h2>
              <p class="text-xs opacity-85">Sesuaikan tema warna utama dan tampilan panel navigasi aplikasi</p>
            </div>
            <div class="p-5">
              <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" id="th-grid">
                ${view.THEMES.map((t) => {
                  const active = (cfg.theme || 'emerald') === t.id;
                  return `
                    <button type="button" data-theme-pick="${t.id}" class="flex flex-col rounded-xl border-2 p-3 text-left transition ${active ? 'border-slate-900 bg-slate-50 shadow-sm' : 'border-slate-200 hover:border-slate-300'}">
                      <div class="mb-2.5 flex items-center justify-between">
                        <span class="h-7 w-12 rounded-lg bg-gradient-to-r ${t.swatch} shadow-sm"></span>
                        ${active ? `<span class="rounded-full bg-slate-900 p-1 text-white">${icon('check', 'h-3 w-3')}</span>` : ''}
                      </div>
                      <div class="text-xs font-extrabold text-slate-900">${esc(t.name)}</div>
                      <div class="mt-0.5 text-xs text-slate-600">${esc(t.desc)}</div>
                    </button>`;
                }).join('')}
              </div>

              <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div>
                  <div class="text-xs font-bold text-slate-800">Tampilan Panel Navigasi Samping</div>
                  <div class="text-xs text-slate-600">Pilih tingkat kontras panel navigasi sesuai kenyamanan mata</div>
                </div>
                <div class="tab-bar" id="sb-mode-pick">
                  <button type="button" data-sb="dark" class="tab ${(cfg.sidebarMode || 'dark') === 'dark' ? 'active' : ''}">${icon('moon', 'h-3.5 w-3.5')} Gelap</button>
                  <button type="button" data-sb="light" class="tab ${cfg.sidebarMode === 'light' ? 'active' : ''}">${icon('sun', 'h-3.5 w-3.5')} Terang</button>
                </div>
              </div>
            </div>
          </section>

          <section class="card overflow-hidden">
            <div class="band-slate px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold text-slate-900">${icon('image', 'h-4 w-4 text-brand')} Logo Instansi &amp; Satuan Pendidikan</h2>
              <p class="text-xs text-slate-600">Ditampilkan pada kop surat laporan cetak, panel navigasi, dan halaman masuk</p>
            </div>
            <div class="p-5">
              <div id="lg-slots" class="grid gap-4 md:grid-cols-2">
                ${logoSlotHTML('logoInstansi', 'Logo Instansi / Dinas / Yayasan', 'Ditampilkan pada sisi kiri kop surat resmi.', cfg.logoInstansi)}
                ${logoSlotHTML('logoSekolah', 'Logo Satuan Pendidikan (Sekolah)', 'Ditampilkan pada sisi kanan kop surat, panel navigasi, dan portal siswa.', cfg.logoSekolah)}
              </div>
              <div class="mt-5">
                <div class="mb-2 flex items-center justify-between">
                  <span class="text-xs font-bold uppercase tracking-wider text-slate-600">Pratinjau Kop Surat Resmi</span>
                  <span class="text-xs text-slate-500">Format A4</span>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-inner">${letterheadHTML(cfg)}</div>
              </div>
            </div>
          </section>
        </div>`;

      pane.querySelector('#th-grid').addEventListener('click', (e) => {
        const b = e.target.closest('[data-theme-pick]');
        if (!b) return;
        DB.saveSettings({ theme: b.dataset.themePick });
        TW.App.refreshShell();
        renderAll();
        TW.UI.toast('Tema warna aplikasi diperbarui.');
      });

      pane.querySelector('#sb-mode-pick').addEventListener('click', (e) => {
        const b = e.target.closest('[data-sb]');
        if (!b) return;
        DB.saveSettings({ sidebarMode: b.dataset.sb });
        TW.App.refreshShell();
        renderAll();
      });

      pane.querySelector('#lg-slots').addEventListener('change', async (e) => {
        const inp = e.target.closest('[data-upload]');
        if (!inp || !inp.files?.[0]) return;
        const key = inp.dataset.upload;
        try {
          const dataUrl = await compressImageFile(inp.files[0], 240);
          DB.saveSettings({ [key]: dataUrl });
          TW.App.refreshShell();
          renderAll();
          TW.UI.toast(key === 'logoInstansi' ? 'Logo instansi diperbarui.' : 'Logo sekolah diperbarui.');
        } catch (ex) {
          TW.UI.toast(ex.message, 'error');
        }
        inp.value = '';
      });

      pane.querySelector('#lg-slots').addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-clear-logo]');
        if (!btn) return;
        const key = btn.dataset.clearLogo;
        const ok = await TW.UI.confirm({ title: 'Hapus Logo', message: 'Logo akan dihapus dari kop surat dan tampilan aplikasi.', confirmText: 'Ya, Hapus', danger: true });
        if (ok) {
          DB.saveSettings({ [key]: '' });
          TW.App.refreshShell();
          renderAll();
          TW.UI.toast('Logo telah dihapus.', 'info');
        }
      });
    }

    function renderAkunKoneksi(pane, cfg) {
      const isCloud = !!(cfg.apiUrl || TW.Config?.GAS_WEB_APP_URL);
      const studentsList = DB.activeStudents();
      const draftCreds = new Map(
        studentsList.map((s) => [s.id, { portalUser: s.portalUser || '', kodeAkses: s.kodeAkses || '' }])
      );
      let showAllPasswords = false;
      let portalQuery = '';
      let portalDirty = false;

      pane.innerHTML = `
        <div class="grid gap-5 lg:grid-cols-2">
          <section class="card overflow-hidden">
            <div class="band-brand px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('key-round', 'h-4 w-4')} Akun Administrator (Wali Kelas)</h2>
              <p class="text-xs opacity-85">${isCloud ? 'Kredensial disimpan aman dan terverifikasi pada server Apps Script' : 'Kelola nama pengguna dan kata sandi akses lokal'}</p>
            </div>
            <form id="auth-upd-form" class="space-y-3.5 p-5" autocomplete="off">
              <div>
                <label class="label" for="u-name">Nama Pengguna *</label>
                <input class="input font-mono" id="u-name" name="newUsername" minlength="3" maxlength="32" value="${esc(cfg.username || 'walikelas')}" required>
              </div>
              <div>
                <label class="label" for="p-old">Kata Sandi Saat Ini *</label>
                <input class="input font-mono" id="p-old" name="currentPassword" type="password" maxlength="32" placeholder="Masukkan kata sandi saat ini untuk konfirmasi" required>
              </div>
              <div class="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                <div>
                  <label class="label" for="p-new">Kata Sandi Baru (Opsional)</label>
                  <input class="input font-mono" id="p-new" name="newPassword" type="password" maxlength="32" placeholder="Kosongkan jika tetap">
                </div>
                <div>
                  <label class="label" for="p-new2">Konfirmasi Kata Sandi</label>
                  <input class="input font-mono" id="p-new2" name="newPasswordConfirm" type="password" maxlength="32" placeholder="Ulangi kata sandi baru">
                </div>
              </div>
              <p id="pin-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
              <div>
                <button class="btn btn-primary" id="auth-upd-btn" type="submit">${icon('shield-check', 'h-4 w-4')} Simpan Perubahan Akun</button>
              </div>
            </form>
          </section>

          <section class="card overflow-hidden">
            <div class="band-slate px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold text-slate-900">${icon('cloud', 'h-4 w-4 text-brand')} Koneksi Server Google Sheets</h2>
              <p class="text-xs text-slate-600">Sinkronisasi data antarperangkat melalui layanan Google Apps Script</p>
            </div>
            <div class="space-y-3 p-5">
              <div>
                <label class="label" for="s-api">Alamat Web App Apps Script (/exec)</label>
                <input class="input font-mono text-xs" id="s-api" type="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(cfg.apiUrl)}">
              </div>
              <div>
                <label class="label" for="s-tok">Token Tambahan (Opsional — sesuai SECRET_TOKEN di Code.gs)</label>
                <input class="input font-mono text-xs" id="s-tok" type="password" placeholder="Kosongkan apabila menggunakan autentikasi sesi standar" value="${esc(cfg.syncToken || '')}">
              </div>
              <label class="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <input type="checkbox" id="s-autosync" class="mt-0.5 h-4 w-4" ${cfg.autoSync ? 'checked' : ''}>
                <span><b>Sinkronisasi Otomatis:</b> mengirim pembaruan ke server secara otomatis setelah data disimpan</span>
              </label>
              <div class="flex flex-wrap gap-2 pt-1">
                <button class="btn btn-ghost btn-sm" id="sy-save">Simpan Alamat</button>
                <button class="btn btn-ghost btn-sm" id="sy-test">${icon('plug-zap', 'h-3.5 w-3.5')} Uji Koneksi</button>
                <button class="btn btn-soft btn-sm" id="sy-pull">${icon('cloud-download', 'h-3.5 w-3.5')} Ambil Data Server</button>
                <button class="btn btn-primary btn-sm" id="sy-run">${icon('refresh-cw', 'h-3.5 w-3.5')} Simpan Data ke Server</button>
              </div>
              <p id="sy-status" class="hidden rounded-lg border px-3 py-2 text-xs font-medium"></p>
            </div>
          </section>

          <section class="card overflow-hidden lg:col-span-2">
            <div class="band-amber flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div>
                <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('wallet', 'h-4 w-4')} Akun Bendahara Kelas (Pengelola Kas)</h2>
                <p class="text-xs opacity-85">Kelola akun login khusus Bendahara Kelas yang hanya memiliki akses pada modul Uang Kas Kelas.</p>
              </div>
              <span id="ben-status-pill" class="rounded-full bg-white/85 px-2.5 py-1 text-xs font-bold text-slate-800 ring-1 ring-inset ring-black/10">
                ${(cfg.bendaharaEnabled === false || String(cfg.bendaharaEnabled).toLowerCase() === 'false') ? 'Nonaktif' : 'Aktif'}
              </span>
            </div>
            <form id="ben-upd-form" class="grid gap-3.5 p-5 sm:grid-cols-2 lg:grid-cols-12" autocomplete="off">
              <div class="lg:col-span-4">
                <label class="label" for="b-nama">Nama Lengkap Bendahara Kelas</label>
                <input class="input" id="b-nama" name="namaBendahara" placeholder="Contoh: Siti Nurhaliza (Bendahara)" value="${esc(cfg.namaBendahara || 'Bendahara Kelas')}">
                <p class="mt-1 text-[11px] text-slate-500">Ditampilkan pada laporan kas resmi dan panel sesi Bendahara.</p>
              </div>
              <div class="lg:col-span-3">
                <label class="label" for="b-user">Nama Pengguna Bendahara *</label>
                <input class="input font-mono" id="b-user" name="newUsername" minlength="3" maxlength="32" value="${esc(cfg.bendaharaUser || 'bendahara')}" required>
              </div>
              <div class="lg:col-span-3">
                <label class="label" for="b-pass">Kata Sandi Baru Bendahara</label>
                <input class="input font-mono" id="b-pass" name="newPassword" type="password" maxlength="32" placeholder="Kosongkan jika tetap">
                <p class="mt-1 text-[11px] text-slate-500">Bawaan awal: <code class="font-mono">1234</code>. Segera ganti.</p>
              </div>
              <div class="lg:col-span-2">
                <label class="label" for="b-enable">Status Login</label>
                <select class="input text-xs font-semibold" id="b-enable" name="enabled">
                  <option value="true" ${cfg.bendaharaEnabled !== false && String(cfg.bendaharaEnabled).toLowerCase() !== 'false' ? 'selected' : ''}>Aktif</option>
                  <option value="false" ${cfg.bendaharaEnabled === false || String(cfg.bendaharaEnabled).toLowerCase() === 'false' ? 'selected' : ''}>Nonaktif</option>
                </select>
              </div>
              <div class="sm:col-span-2 lg:col-span-6">
                <label class="label" for="b-adm-pass">Konfirmasi Kata Sandi Wali Kelas Saat Ini *</label>
                <input class="input font-mono" id="b-adm-pass" name="currentAdminPassword" type="password" maxlength="32" placeholder="Masukkan kata sandi Wali Kelas untuk otorisasi" required>
              </div>
              <div class="flex items-end sm:col-span-2 lg:col-span-6">
                <button class="btn btn-primary w-full sm:w-auto" id="ben-upd-btn" type="submit">${icon('shield-check', 'h-4 w-4')} Simpan Akun Bendahara</button>
              </div>
              <div class="sm:col-span-2 lg:col-span-12">
                <p id="ben-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
              </div>
            </form>
          </section>

          <section class="card overflow-hidden lg:col-span-2">
            <div class="band-brand flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div>
                <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('graduation-cap', 'h-4 w-4')} Pengaturan Akun &amp; Kata Sandi Portal Siswa</h2>
                <p class="text-xs opacity-85">Kelola username kustom dan kata sandi pribadi tiap peserta didik aktif agar data kehadiran serta konseling tetap privat.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="rounded-full bg-white/80 px-2.5 py-1 font-mono text-xs font-bold text-slate-800 ring-1 ring-inset ring-black/10">${studentsList.length} Siswa Aktif</span>
                <span id="sp-dirty-badge" class="hidden rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 ring-1 ring-inset ring-amber-300">Perubahan belum disimpan</span>
              </div>
            </div>

            <div class="space-y-4 p-5">
              <div id="sp-server-cap" class="hidden rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"></div>

              <div class="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs leading-relaxed text-slate-600">
                <b>Cara Masuk Peserta Didik:</b> Pada layar Portal Siswa, peserta didik dapat masuk memakai <b>Username Kustom</b> (opsional bila diisi), <b>NISN</b>, atau <b>Nama Lengkap</b>. Apabila kolom kata sandi dikosongkan, sistem otomatis memakai <b>4 digit terakhir NISN</b> masing-masing peserta didik.
              </div>

              <div class="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 lg:flex-row lg:items-end lg:justify-between">
                <div class="grid flex-1 gap-2.5 sm:grid-cols-2 lg:max-w-lg">
                  <div>
                    <label class="label" for="sp-q">Cari Peserta Didik</label>
                    <input class="input text-xs" id="sp-q" type="search" placeholder="Cari nama, NISN, atau username…" autocomplete="off">
                  </div>
                  <div>
                    <label class="label" for="sp-bulk-pass">Atur Kata Sandi Seragam (Opsional)</label>
                    <div class="flex gap-1.5">
                      <input class="input font-mono text-xs" id="sp-bulk-pass" type="text" maxlength="16" placeholder="4–16 karakter">
                      <button type="button" class="btn btn-ghost btn-sm shrink-0" id="sp-apply-bulk">Terapkan</button>
                    </div>
                  </div>
                </div>
                <div class="flex flex-wrap gap-2">
                  <button type="button" class="btn btn-ghost btn-sm" id="sp-toggle-vis">${icon('eye', 'h-3.5 w-3.5')} Tampilkan Sandi</button>
                  <button type="button" class="btn btn-soft btn-sm" id="sp-gen-users">${icon('at-sign', 'h-3.5 w-3.5')} Buat Username Otomatis</button>
                  <button type="button" class="btn btn-soft btn-sm" id="sp-gen-rand">${icon('shuffle', 'h-3.5 w-3.5')} Acak Kata Sandi</button>
                  <button type="button" class="btn btn-warn btn-sm" id="sp-reset-default">${icon('rotate-ccw', 'h-3.5 w-3.5')} Default 4 Digit NISN</button>
                </div>
              </div>

              <div class="scroll-x rounded-xl border border-slate-200">
                <table class="tbl text-xs">
                  <thead>
                    <tr>
                      <th class="w-10 text-center">No</th>
                      <th>Nama Peserta Didik &amp; NISN</th>
                      <th>Username Kustom (Opsional)</th>
                      <th>Kata Sandi / Kode Akses</th>
                      <th>Sandi Aktif &amp; Uji</th>
                    </tr>
                  </thead>
                  <tbody id="sp-tbody"></tbody>
                </table>
              </div>

              <p id="sp-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
              <p id="sp-sync-msg" class="hidden rounded-lg border px-3 py-2 text-xs font-medium" role="status"></p>

              <div class="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3">
                <div class="flex flex-wrap gap-2">
                  <button type="button" class="btn btn-ghost btn-sm" id="sp-csv">${icon('download', 'h-3.5 w-3.5')} Unduh Rekap Akun (.CSV)</button>
                  <button type="button" class="btn btn-soft btn-sm" id="sp-print-cards">${icon('printer', 'h-3.5 w-3.5')} Cetak Kartu Akun Siswa</button>
                </div>
                <button type="button" class="btn btn-primary" id="sp-save">${icon('save', 'h-4 w-4')} ${isCloud ? 'Simpan & Sinkronkan Akun Siswa' : 'Simpan Akun Portal Siswa'}</button>
              </div>

              <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div class="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 class="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-800">${icon('scan-search', 'h-3.5 w-3.5 text-brand')} Uji Diagnosa Login Portal Siswa</h3>
                    <p class="mt-0.5 text-xs text-slate-600">Uji kecocokan kredensial siswa terhadap server Google Sheets maupun data lokal tanpa keluar dari sesi Wali Kelas.</p>
                  </div>
                </div>
                <div class="grid gap-2.5 sm:grid-cols-12 sm:items-end">
                  <div class="sm:col-span-5">
                    <label class="label" for="sp-test-user">Identitas Siswa (Username / NISN / Nama)</label>
                    <input class="input text-xs" id="sp-test-user" type="text" placeholder="Masukkan username, NISN, atau nama lengkap" autocomplete="off">
                  </div>
                  <div class="sm:col-span-4">
                    <label class="label" for="sp-test-pass">Kata Sandi / Kode Akses</label>
                    <input class="input font-mono text-xs" id="sp-test-pass" type="text" maxlength="16" placeholder="Masukkan kata sandi siswa" autocomplete="off">
                  </div>
                  <div class="sm:col-span-3">
                    <button type="button" class="btn btn-dark w-full text-xs" id="sp-test-btn">${icon('shield-check', 'h-3.5 w-3.5')} Uji Login Siswa</button>
                  </div>
                </div>
                <div id="sp-test-res" class="mt-3 hidden rounded-lg border px-3 py-2.5 text-xs leading-relaxed"></div>
              </div>
            </div>
          </section>

          <section class="card overflow-hidden lg:col-span-2">
            <div class="band-rose px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('database', 'h-4 w-4')} Pencadangan, Pemulihan &amp; Pengaturan Ulang Data</h2>
              <p class="text-xs opacity-85">Ekspor arsip basis data dalam format JSON, pulihkan dari berkas cadangan, atau kembalikan ke data awal</p>
            </div>
            <div class="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <p class="max-w-xl text-xs leading-relaxed text-slate-600">
                Data sementara tersimpan pada penyimpanan peramban perangkat ini (<code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono">teraswali_db</code>). Disarankan mengunduh berkas cadangan <b>.json</b> secara berkala sebagai arsip pengaman.
              </p>
              <div class="flex shrink-0 flex-wrap gap-2.5">
                <button class="btn btn-ghost" id="bk-export">${icon('download', 'h-4 w-4')} Unduh Cadangan (.json)</button>
                <label class="btn btn-soft cursor-pointer">${icon('upload', 'h-4 w-4')} Pulihkan Cadangan<input type="file" id="bk-import" accept=".json,application/json" class="hidden"></label>
                <button class="btn btn-danger" id="bk-reset">${icon('rotate-ccw', 'h-4 w-4')} Atur Ulang Data Awal</button>
              </div>
            </div>
          </section>
        </div>`;

      const markPortalDirty = (flag) => {
        portalDirty = !!flag;
        pane.querySelector('#sp-dirty-badge')?.classList.toggle('hidden', !portalDirty);
      };

      const drawPortalTable = () => {
        const tbody = pane.querySelector('#sp-tbody');
        if (!tbody) return;
        const q = portalQuery.trim().toLowerCase();
        const filtered = studentsList.filter((s) => {
          if (!q) return true;
          const draft = draftCreds.get(s.id) || {};
          return [s.nama, s.nisn, draft.portalUser].some((v) => String(v || '').toLowerCase().includes(q));
        });
        tbody.innerHTML = filtered.length ? filtered.map((s, idx) => {
          const d = draftCreds.get(s.id) || { portalUser: '', kodeAkses: '' };
          const defCode = s.nisn ? s.nisn.slice(-4) : '';
          const cleanCustom = String(d.kodeAkses || '').trim();
          const effLabel = cleanCustom
            ? (showAllPasswords ? `Sandi: ${esc(cleanCustom)}` : `Sandi Kustom (${cleanCustom.length} krk)`)
            : `Default: ${esc(defCode)}`;
          return `
            <tr data-sid="${esc(s.id)}">
              <td class="text-center font-mono text-xs text-slate-400">${idx + 1}</td>
              <td>
                <div class="font-bold text-slate-900">${esc(s.nama)}</div>
                <div class="font-mono text-xs text-slate-500">NISN ${esc(s.nisn)}</div>
              </td>
              <td>
                <input type="text" data-sp-field="portalUser" data-sid="${esc(s.id)}" maxlength="32"
                  class="input font-mono text-xs" placeholder="Opsional (min. 3 huruf)" value="${esc(d.portalUser)}">
              </td>
              <td>
                <input type="${showAllPasswords ? 'text' : 'password'}" data-sp-field="kodeAkses" data-sid="${esc(s.id)}" maxlength="16"
                  class="input font-mono text-xs" placeholder="Kosong = ${esc(defCode)}" value="${esc(d.kodeAkses)}">
              </td>
              <td class="whitespace-nowrap">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono text-xs text-slate-600" data-sp-hint="${esc(s.id)}">${effLabel}</span>
                  <button type="button" class="btn btn-ghost btn-sm" data-sp-probe-sid="${esc(s.id)}" title="Uji login akun peserta didik ini">Uji</button>
                </div>
              </td>
            </tr>`;
        }).join('') : `<tr><td colspan="5">${TW.UI.empty('users', 'Tidak ditemukan peserta didik aktif yang sesuai dengan pencarian.')}</td></tr>`;
      };

      drawPortalTable();

      if (isCloud && typeof DB.checkServerCapabilities === 'function') {
        const capUrl = cfg.apiUrl || TW.Config?.GAS_WEB_APP_URL;
        DB.checkServerCapabilities(capUrl).then((cap) => {
          const capEl = pane.querySelector('#sp-server-cap');
          if (!capEl || !cap.ok) return;
          if (!cap.supportsPortalUser || !cap.supportsBendahara) {
            capEl.className = 'rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950';
            capEl.innerHTML = `<b>Pembaruan Skrip Server Diperlukan (Saat Ini v${esc(cap.version)}):</b> Server Google Apps Script Anda belum di-deploy dengan kode terbaru v2.4.0, sehingga fitur terbaru (Username Kustom Siswa / Peran Login Bendahara) belum aktif di server. Buka Google Sheets → <b>Ekstensi → Apps Script</b>, tempel seluruh isi terbaru <span class="font-mono">apps-script/Code.gs</span>, lalu pilih <b>Deploy → Manage deployments → ikon Edit (pensil) → Version: New version → Deploy</b>.`;
            capEl.classList.remove('hidden');
          } else {
            capEl.className = 'rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-xs font-medium text-emerald-900';
            capEl.innerHTML = `<b>Status Skrip Server:</b> Layanan Google Apps Script <b>v${esc(cap.version)}</b> aktif dan mendukung penuh akun Wali Kelas, Bendahara Kelas, serta Portal Siswa.`;
            capEl.classList.remove('hidden');
          }
        }).catch(() => {});
      }

      pane.querySelector('#sp-q')?.addEventListener('input', (e) => {
        portalQuery = e.target.value;
        drawPortalTable();
      });

      pane.querySelector('#sp-tbody')?.addEventListener('input', (e) => {
        const inp = e.target.closest('[data-sp-field]');
        if (!inp) return;
        const sid = inp.dataset.sid;
        const field = inp.dataset.spField;
        const cur = draftCreds.get(sid) || { portalUser: '', kodeAkses: '' };
        cur[field] = inp.value;
        draftCreds.set(sid, cur);
        markPortalDirty(true);
        if (field === 'kodeAkses') {
          const s = studentsList.find((x) => x.id === sid);
          const hint = pane.querySelector(`[data-sp-hint="${CSS.escape(sid)}"]`);
          if (hint && s) {
            const cleanCustom = cur.kodeAkses.trim();
            hint.textContent = cleanCustom
              ? (showAllPasswords ? `Sandi: ${cleanCustom}` : `Sandi Kustom (${cleanCustom.length} krk)`)
              : `Default: ${s.nisn.slice(-4)}`;
          }
        }
      });

      pane.querySelector('#sp-tbody')?.addEventListener('click', (e) => {
        const probeBtn = e.target.closest('[data-sp-probe-sid]');
        if (!probeBtn) return;
        const sid = probeBtn.dataset.spProbeSid;
        const s = studentsList.find((x) => x.id === sid);
        if (!s) return;
        const d = draftCreds.get(sid) || { portalUser: '', kodeAkses: '' };
        const identVal = String(d.portalUser || '').trim() || s.nisn;
        const passVal = String(d.kodeAkses || '').trim() || s.nisn.slice(-4);
        const uInp = pane.querySelector('#sp-test-user');
        const pInp = pane.querySelector('#sp-test-pass');
        if (uInp) uInp.value = identVal;
        if (pInp) pInp.value = passVal;
        runStudentProbe();
      });

      pane.querySelector('#sp-toggle-vis')?.addEventListener('click', () => {
        showAllPasswords = !showAllPasswords;
        const btn = pane.querySelector('#sp-toggle-vis');
        btn.innerHTML = `${icon(showAllPasswords ? 'eye-off' : 'eye', 'h-3.5 w-3.5')} ${showAllPasswords ? 'Sembunyikan Sandi' : 'Tampilkan Sandi'}`;
        drawPortalTable();
        TW.UI.refreshIcons();
      });

      pane.querySelector('#sp-apply-bulk')?.addEventListener('click', async () => {
        const val = String(pane.querySelector('#sp-bulk-pass')?.value || '').trim();
        if (val.length < 4 || val.length > 16) {
          return TW.UI.toast('Kata sandi seragam harus terdiri atas 4–16 karakter.', 'warn');
        }
        if (!studentsList.length) return;
        const ok = await TW.UI.confirm({
          title: 'Terapkan Kata Sandi Seragam',
          message: `Seluruh peserta didik aktif (${studentsList.length} siswa) akan memakai kata sandi portal yang sama sementara waktu.`,
          confirmText: 'Ya, Terapkan',
        });
        if (!ok) return;
        studentsList.forEach((s) => {
          const cur = draftCreds.get(s.id) || { portalUser: '', kodeAkses: '' };
          cur.kodeAkses = val;
          draftCreds.set(s.id, cur);
        });
        const bulkInp = pane.querySelector('#sp-bulk-pass');
        if (bulkInp) bulkInp.value = '';
        showAllPasswords = true;
        pane.querySelector('#sp-toggle-vis').innerHTML = `${icon('eye-off', 'h-3.5 w-3.5')} Sembunyikan Sandi`;
        markPortalDirty(true);
        drawPortalTable();
        TW.UI.refreshIcons();
        TW.UI.toast('Kata sandi diterapkan pada draf. Klik Simpan Akun Siswa untuk memberlakukan.');
      });

      pane.querySelector('#sp-gen-users')?.addEventListener('click', () => {
        const used = new Set(
          [...draftCreds.values()].map((v) => String(v.portalUser || '').trim().toLowerCase()).filter(Boolean)
        );
        let added = 0;
        studentsList.forEach((s) => {
          const cur = draftCreds.get(s.id) || { portalUser: '', kodeAkses: '' };
          if (String(cur.portalUser || '').trim()) return;
          const firstWord = String(s.nama || 'siswa').toLowerCase().replace(/[^a-z]+/g, ' ').trim().split(/\s+/)[0] || 'siswa';
          const tail = String(s.nisn || '').slice(-4) || '01';
          let candidate = `${firstWord.slice(0, 14)}.${tail}`;
          let seq = 2;
          while (used.has(candidate.toLowerCase())) {
            candidate = `${firstWord.slice(0, 12)}${seq}.${tail}`;
            seq++;
          }
          used.add(candidate.toLowerCase());
          cur.portalUser = candidate;
          draftCreds.set(s.id, cur);
          added++;
        });
        if (!added) return TW.UI.toast('Seluruh peserta didik aktif sudah memiliki username kustom.', 'info');
        markPortalDirty(true);
        drawPortalTable();
        TW.UI.toast(`Username otomatis dibuat untuk ${added} peserta didik. Klik Simpan untuk menerapkan.`);
      });

      pane.querySelector('#sp-gen-rand')?.addEventListener('click', async () => {
        if (!studentsList.length) return;
        const ok = await TW.UI.confirm({
          title: 'Buat Kata Sandi Acak',
          message: `Kata sandi portal baru sepanjang 6 karakter akan dibuat secara acak untuk ${studentsList.length} peserta didik aktif.`,
          confirmText: 'Buat Sandi Acak',
        });
        if (!ok) return;
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
        const makeCode = () => {
          let out = '';
          const arr = typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(6)) : null;
          for (let i = 0; i < 6; i++) {
            const idx = arr ? arr[i] % chars.length : Math.floor(Math.random() * chars.length);
            out += chars[idx];
          }
          return out;
        };
        studentsList.forEach((s) => {
          const cur = draftCreds.get(s.id) || { portalUser: '', kodeAkses: '' };
          cur.kodeAkses = makeCode();
          draftCreds.set(s.id, cur);
        });
        showAllPasswords = true;
        pane.querySelector('#sp-toggle-vis').innerHTML = `${icon('eye-off', 'h-3.5 w-3.5')} Sembunyikan Sandi`;
        markPortalDirty(true);
        drawPortalTable();
        TW.UI.refreshIcons();
        TW.UI.toast('Kata sandi acak dibuat pada draf. Klik Simpan untuk menyimpan dan mencetak kartu.');
      });

      pane.querySelector('#sp-reset-default')?.addEventListener('click', async () => {
        if (!studentsList.length) return;
        const ok = await TW.UI.confirm({
          title: 'Kembalikan ke Default 4 Digit NISN',
          message: 'Seluruh kata sandi kustom peserta didik akan dikosongkan sehingga kembali memakai 4 digit terakhir NISN.',
          confirmText: 'Kembalikan Default',
          danger: true,
        });
        if (!ok) return;
        studentsList.forEach((s) => {
          const cur = draftCreds.get(s.id) || { portalUser: '', kodeAkses: '' };
          cur.kodeAkses = '';
          draftCreds.set(s.id, cur);
        });
        markPortalDirty(true);
        drawPortalTable();
        TW.UI.toast('Seluruh kata sandi diatur ke bawaan 4 digit NISN. Klik Simpan untuk menerapkan.');
      });

      const promptAdminReauth = () => new Promise((resolve) => {
        let settled = false;
        const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
        const curSess = TW.Auth?.getSession?.() || {};
        const curUser = curSess.username || DB.getSettings().username || '';
        const m = TW.UI.modal({
          title: 'Verifikasi Ulang Sesi Wali Kelas',
          size: 'max-w-sm',
          headerCls: 'band-amber',
          body: `
            <form id="reauth-f" class="space-y-3" autocomplete="off">
              <p class="text-xs leading-relaxed text-slate-600">Sesi server Google Apps Script telah berakhir atau belum terotorisasi. Masukkan kata sandi Wali Kelas untuk melanjutkan pengiriman data ke Google Sheets.</p>
              <div>
                <label class="label" for="ra-u">Nama Pengguna Wali Kelas</label>
                <input class="input font-mono text-xs" id="ra-u" name="username" value="${esc(curUser)}" required>
              </div>
              <div>
                <label class="label" for="ra-p">Kata Sandi Wali Kelas</label>
                <input class="input font-mono text-xs" id="ra-p" name="password" type="password" placeholder="Masukkan kata sandi" required>
              </div>
              <p id="ra-err" class="hidden rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700"></p>
            </form>`,
          footer: `<button type="button" class="btn btn-ghost" data-close>Batal</button>
                   <button type="submit" form="reauth-f" class="btn btn-primary" id="ra-btn">Verifikasi &amp; Sinkronkan</button>`,
          onClose: () => finish(false),
        });
        m.$('#reauth-f').addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const btn = m.$('#ra-btn');
          const er = m.$('#ra-err');
          er.classList.add('hidden');
          btn.disabled = true;
          try {
            const res = await DB.authenticateAdmin(m.$('#ra-u').value.trim(), m.$('#ra-p').value);
            TW.Auth.setSession({ role: 'admin', username: res.username, mode: res.mode, adminToken: res.adminToken || '' });
            finish(true);
            m.close();
          } catch (ex) {
            er.textContent = ex.message || 'Kata sandi tidak sesuai.';
            er.classList.remove('hidden');
          } finally {
            btn.disabled = false;
          }
        });
      });

      const syncToCloudWithRecovery = async (url, syncToken) => {
        try {
          return await DB.syncToGoogleSheets(url, syncToken);
        } catch (syncErr) {
          if (String(syncErr?.message || '').includes('AUTH_REQUIRED')) {
            const reauthed = await promptAdminReauth();
            if (reauthed) return await DB.syncToGoogleSheets(url, syncToken);
          }
          throw syncErr;
        }
      };

      pane.querySelector('#sp-save')?.addEventListener('click', async () => {
        const btn = pane.querySelector('#sp-save');
        const err = pane.querySelector('#sp-err');
        const msgBox = pane.querySelector('#sp-sync-msg');
        err.classList.add('hidden');
        msgBox.classList.add('hidden');

        // Cegah kasus umum: guru mengetik di kotak Kata Sandi Seragam tetapi lupa menekan tombol "Terapkan"
        const unappliedBulk = String(pane.querySelector('#sp-bulk-pass')?.value || '').trim();
        if (unappliedBulk && studentsList.length) {
          if (unappliedBulk.length < 4 || unappliedBulk.length > 16) {
            err.textContent = 'Kolom Kata Sandi Seragam berisi teks kurang dari 4 karakter. Hapus teks tersebut atau lengkapi 4–16 karakter lalu klik Terapkan.';
            err.classList.remove('hidden');
            return;
          }
          const applyNow = await TW.UI.confirm({
            title: 'Terapkan Kata Sandi Seragam?',
            message: `Kolom <b>Atur Kata Sandi Seragam</b> berisi kata sandi yang belum diterapkan ke tabel. Terapkan kata sandi tersebut ke seluruh ${studentsList.length} peserta didik aktif sekarang?`,
            confirmText: 'Ya, Terapkan & Simpan',
          });
          if (applyNow) {
            studentsList.forEach((s) => {
              const cur = draftCreds.get(s.id) || { portalUser: '', kodeAkses: '' };
              cur.kodeAkses = unappliedBulk;
              draftCreds.set(s.id, cur);
            });
            pane.querySelector('#sp-bulk-pass').value = '';
            showAllPasswords = true;
            drawPortalTable();
          }
        }

        btn.disabled = true;
        try {
          const payload = [...draftCreds.entries()].map(([id, v]) => ({ id, ...v }));
          const url = pane.querySelector('#s-api')?.value.trim() || cfg.apiUrl || TW.Config?.GAS_WEB_APP_URL;
          const syncToken = pane.querySelector('#s-tok')?.value.trim() ?? (cfg.syncToken || '');
          if (typeof DB.updateStudentPortalCredsBatch === 'function') {
            DB.updateStudentPortalCredsBatch(payload, { sync: false });
          } else {
            const used = new Map();
            for (const row of payload) {
              const s = DB.student(row.id);
              if (!s) continue;
              const pu = String(row.portalUser ?? '').trim();
              const ka = String(row.kodeAkses ?? '').trim();
              if (pu) {
                if (!/^[a-zA-Z0-9._-]{3,32}$/.test(pu) || !/[a-zA-Z]/.test(pu)) {
                  throw new Error(`Username "${pu}" untuk ${s.nama} harus terdiri atas 3–32 karakter dan memuat huruf.`);
                }
                const low = pu.toLowerCase();
                if (used.has(low)) throw new Error(`Username "${pu}" dipakai ganda.`);
                used.set(low, s.nama);
              }
              if (ka && (ka.length < 4 || ka.length > 16)) {
                throw new Error(`Kata sandi / kode akses untuk ${s.nama} harus terdiri atas 4–16 karakter.`);
              }
            }
            for (const row of payload) {
              const s = DB.student(row.id);
              if (!s) continue;
              DB.updateStudent(s.id, {
                ...s,
                portalUser: String(row.portalUser ?? '').trim(),
                kodeAkses: String(row.kodeAkses ?? '').trim(),
              });
            }
          }
          markPortalDirty(false);
          if (url) {
            if (!/^https:\/\//.test(url)) throw new Error('Alamat Web App server harus diawali dengan https://');
            try {
              await syncToCloudWithRecovery(url, syncToken);
              msgBox.className = 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800';
              msgBox.textContent = `Akun ${studentsList.length} peserta didik aktif telah disimpan dan disinkronkan ke server Google Sheets.`;
              msgBox.classList.remove('hidden');
              TW.UI.toast('Akun Portal Siswa berhasil disimpan & disinkronkan ke server.');
            } catch (syncErr) {
              msgBox.className = 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800';
              msgBox.textContent = `Akun tersimpan di perangkat ini, namun sinkronisasi ke Google Sheets gagal: ${syncErr.message}`;
              msgBox.classList.remove('hidden');
              TW.UI.toast('Gagal menyinkronkan akun siswa ke Google Sheets.', 'error');
            }
          } else {
            DB.save({ sync: false });
            msgBox.className = 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800';
            msgBox.textContent = `Akun ${studentsList.length} peserta didik aktif berhasil disimpan secara lokal.`;
            msgBox.classList.remove('hidden');
            TW.UI.toast('Akun Portal Siswa berhasil disimpan.');
          }
        } catch (ex) {
          err.textContent = ex.message;
          err.classList.remove('hidden');
        } finally {
          btn.disabled = false;
        }
      });

      pane.querySelector('#sp-csv')?.addEventListener('click', () => {
        if (!studentsList.length) return TW.UI.toast('Belum terdapat peserta didik aktif.', 'warn');
        const rows = [['No', 'NISN', 'Nama Lengkap', 'Username Kustom', 'Kata Sandi / Kode Akses Efektif']];
        studentsList.forEach((s, i) => {
          const d = draftCreds.get(s.id) || { portalUser: s.portalUser || '', kodeAkses: s.kodeAkses || '' };
          const eff = String(d.kodeAkses || '').trim() || s.nisn.slice(-4);
          rows.push([String(i + 1), s.nisn, s.nama, d.portalUser || '-', eff]);
        });
        const csv = '\uFEFF' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
        TW.Utils.download(`akun-portal-siswa-${today()}.csv`, csv, 'text/csv;charset=utf-8');
        if (portalDirty) TW.UI.toast('Rekap draf diunduh. Jangan lupa tekan Simpan agar berlaku di server.', 'info');
      });

      pane.querySelector('#sp-print-cards')?.addEventListener('click', () => {
        if (!studentsList.length) return TW.UI.toast('Belum terdapat peserta didik aktif.', 'warn');
        const curCfg = DB.getSettings();
        let hostCards = document.getElementById('tw-print-cards');
        if (!hostCards) {
          hostCards = document.createElement('div');
          hostCards.id = 'tw-print-cards';
          hostCards.className = 'print-only';
          document.body.appendChild(hostCards);
        }
        hostCards.innerHTML = `
          <div style="padding:10mm">
            <div style="border-bottom:2px solid #0F172A;padding-bottom:6px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:flex-end">
              <div>
                <div style="font-size:13pt;font-weight:800;color:#0F172A">KARTU AKSES PORTAL SISWA TERASWALI</div>
                <div style="font-size:9pt;color:#334155">${esc(curCfg.sekolah)} · Kelas ${esc(curCfg.kelas)} · ${esc(curCfg.tahunAjaran || '')}</div>
              </div>
              <div style="font-size:8pt;color:#475569">Dicetak oleh: ${esc(curCfg.namaWali)}</div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
              ${studentsList.map((s) => {
                const d = draftCreds.get(s.id) || { portalUser: s.portalUser || '', kodeAkses: s.kodeAkses || '' };
                const eff = String(d.kodeAkses || '').trim() || s.nisn.slice(-4);
                const loginIdent = String(d.portalUser || '').trim() || s.nisn;
                return `
                  <div style="border:1px dashed #64748B;border-radius:8px;padding:10px 12px;break-inside:avoid;background:#FFFFFF">
                    <div style="font-size:8pt;font-weight:700;text-transform:uppercase;color:#047857">${esc(curCfg.sekolah)} · Kelas ${esc(curCfg.kelas)}</div>
                    <div style="font-size:10.5pt;font-weight:800;color:#0F172A;margin-top:2px">${esc(s.nama)}</div>
                    <table style="width:100%;margin-top:6px;font-size:8.8pt;border-collapse:collapse">
                      <tr><td style="padding:2px 0;color:#475569;width:44%">Username / NISN</td><td style="padding:2px 0;font-family:monospace;font-weight:700">: ${esc(loginIdent)}</td></tr>
                      ${d.portalUser ? `<tr><td style="padding:2px 0;color:#475569">NISN Alternatif</td><td style="padding:2px 0;font-family:monospace">: ${esc(s.nisn)}</td></tr>` : ''}
                      <tr><td style="padding:2px 0;color:#475569">Kata Sandi / Kode</td><td style="padding:2px 0;font-family:monospace;font-weight:800">: ${esc(eff)}</td></tr>
                    </table>
                    <div style="margin-top:5px;font-size:7.5pt;color:#64748B">Pilih tab <b>Portal Siswa</b> pada layar masuk TerasWali. Jaga kerahasiaan kata sandi Anda.</div>
                  </div>`;
              }).join('')}
            </div>
          </div>`;

        let styleEl = document.getElementById('tw-print-orientation');
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = 'tw-print-orientation';
          document.head.appendChild(styleEl);
        }
        styleEl.textContent = '@media print { @page { size: A4 portrait; margin: 10mm 12mm; } }';
        document.body.classList.add('printing-cards');
        const cleanupCards = () => {
          document.body.classList.remove('printing-cards');
          document.getElementById('tw-print-cards')?.remove();
        };
        window.addEventListener?.('afterprint', cleanupCards, { once: true });
        window.print();
      });

      const runStudentProbe = async () => {
        const ident = String(pane.querySelector('#sp-test-user')?.value || '').trim();
        const secret = String(pane.querySelector('#sp-test-pass')?.value || '').trim();
        const box = pane.querySelector('#sp-test-res');
        const btn = pane.querySelector('#sp-test-btn');
        if (!ident || !secret) {
          box.className = 'mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900';
          box.textContent = 'Masukkan identitas peserta didik (username, NISN, atau nama lengkap) beserta kata sandi untuk menjalankan uji login.';
          box.classList.remove('hidden');
          return;
        }
        if (portalDirty) {
          box.className = 'mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900';
          box.textContent = 'Terdapat perubahan akun pada tabel di atas yang belum disimpan. Tekan tombol Simpan terlebih dahulu sebelum menguji login.';
          box.classList.remove('hidden');
          return;
        }
        btn.disabled = true;
        box.className = 'mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700';
        box.textContent = 'Sedang memverifikasi kredensial peserta didik…';
        box.classList.remove('hidden');
        try {
          let probe;
          if (typeof DB.probeStudentPortal === 'function') {
            probe = await DB.probeStudentPortal(ident, secret);
          } else {
            const url = pane.querySelector('#s-api')?.value.trim() || cfg.apiUrl || TW.Config?.GAS_WEB_APP_URL;
            const localStudent = typeof DB.verifyLocalStudentLogin === 'function' ? DB.verifyLocalStudentLogin(ident, secret) : null;
            if (!url) {
              probe = { hasUrl: false, localStudent, remoteOk: !!localStudent, remoteStudent: localStudent, remoteError: '' };
            } else {
              try {
                const res = await DB.authenticateStudent(ident, secret);
                probe = { hasUrl: true, localStudent, remoteOk: true, remoteStudent: res.student, remoteError: '' };
              } catch (e) {
                probe = { hasUrl: true, localStudent, remoteOk: false, remoteStudent: null, remoteError: e.message };
              }
            }
          }
          if (probe.remoteOk && probe.remoteStudent) {
            const st = probe.remoteStudent;
            box.className = 'mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900';
            box.innerHTML = `<b>Uji Login Berhasil (${probe.hasUrl ? 'Server Google Sheets' : 'Mode Lokal'}):</b> Kredensial terverifikasi atas nama <b>${esc(st.nama)}</b> (NISN <span class="font-mono">${esc(st.nisn)}</span>${st.portalUser ? `, Username <span class="font-mono">${esc(st.portalUser)}</span>` : ''}). Peserta didik dapat masuk ke Portal Siswa.`;
          } else if (probe.hasUrl && probe.supportsPortalUser === false && probe.localStudent) {
            box.className = 'mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-950';
            box.innerHTML = `<b>Penyebab Ditemukan — Skrip Server Masih Versi Lama (v${esc(probe.serverVersion || '2.3')}):</b> Data lokal cocok untuk <b>${esc(probe.localStudent.nama)}</b>, tetapi Google Apps Script Anda belum di-deploy ulang sehingga belum mengenali <b>Username Kustom</b> (<span class="font-mono">${esc(ident)}</span>).<br><span class="mt-1 block"><b>Cara Mengatasi:</b> Buka Google Sheets → <b>Ekstensi → Apps Script</b>, ganti seluruh kode dengan isi terbaru <span class="font-mono">apps-script/Code.gs</span>, lalu klik <b>Deploy → Manage deployments → ikon Edit (pensil) → Version: pilih "New version" → Deploy</b>.</span>`;
          } else if (probe.hasUrl && probe.localStudent && !probe.remoteOk) {
            box.className = 'mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-950';
            box.innerHTML = `<b>Data Lokal Cocok (${esc(probe.localStudent.nama)}), Namun Belum Tersinkron ke Server:</b> ${esc(probe.remoteError)}<br><span class="mt-1 block"><b>Cara Mengatasi:</b> Tekan tombol <b>"Simpan &amp; Sinkronkan Akun Siswa"</b> di atas agar perubahan akun dan kata sandi terkirim ke Google Sheets.</span>`;
          } else {
            box.className = 'mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800';
            box.innerHTML = `<b>Uji Login Belum Berhasil:</b> ${esc(probe.remoteError || 'Identitas peserta didik atau kata sandi tidak sesuai dengan daftar peserta didik aktif.')}`;
          }
        } catch (ex) {
          box.className = 'mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800';
          box.textContent = ex.message || 'Pengujian login gagal dijalankan.';
        } finally {
          btn.disabled = false;
        }
      };

      pane.querySelector('#sp-test-btn')?.addEventListener('click', runStudentProbe);
      ['#sp-test-user', '#sp-test-pass'].forEach((sel) => {
        pane.querySelector(sel)?.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); runStudentProbe(); }
        });
      });

      pane.querySelector('#auth-upd-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = pane.querySelector('#pin-err');
        const btn = pane.querySelector('#auth-upd-btn');
        err.classList.add('hidden');
        const v = TW.UI.formValues(e.target);
        if (v.newPassword && v.newPassword !== v.newPasswordConfirm) {
          err.textContent = 'Konfirmasi kata sandi baru tidak cocok.';
          err.classList.remove('hidden');
          return;
        }
        btn.disabled = true;
        try {
          const res = await DB.updateAdminCredentials({
            currentPassword: v.currentPassword,
            newUsername: v.newUsername,
            newPassword: v.newPassword,
          });
          e.target.reset();
          pane.querySelector('#u-name').value = res.username;
          TW.UI.toast(res.mode === 'remote'
            ? 'Nama pengguna dan kata sandi pada server berhasil diperbarui.'
            : 'Nama pengguna dan kata sandi lokal berhasil diperbarui.');
        } catch (ex) {
          err.textContent = ex.message;
          err.classList.remove('hidden');
        } finally {
          btn.disabled = false;
        }
      });

      pane.querySelector('#ben-upd-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = pane.querySelector('#ben-err');
        const btn = pane.querySelector('#ben-upd-btn');
        err.classList.add('hidden');
        const v = TW.UI.formValues(e.target);
        btn.disabled = true;
        try {
          const res = await DB.updateBendaharaCredentials({
            currentAdminPassword: v.currentAdminPassword,
            newUsername: v.newUsername,
            newPassword: v.newPassword,
            namaBendahara: v.namaBendahara,
            enabled: v.enabled === 'true',
          });
          pane.querySelector('#b-adm-pass').value = '';
          pane.querySelector('#b-pass').value = '';
          pane.querySelector('#b-user').value = res.username;
          const bPill = pane.querySelector('#ben-status-pill');
          if (bPill) bPill.textContent = res.enabled ? 'Aktif' : 'Nonaktif';
          TW.UI.toast(res.mode === 'remote'
            ? 'Akun Bendahara Kelas pada server berhasil diperbarui.'
            : 'Akun Bendahara Kelas lokal berhasil diperbarui.');
        } catch (ex) {
          err.textContent = ex.message;
          err.classList.remove('hidden');
        } finally {
          btn.disabled = false;
        }
      });

      pane.querySelector('#sy-save').addEventListener('click', () => {
        const url = pane.querySelector('#s-api').value.trim();
        const syncToken = pane.querySelector('#s-tok').value.trim();
        if (url && !/^https:\/\//.test(url)) return TW.UI.toast('Alamat URL harus diawali dengan https://', 'error');
        DB.saveSettings({ apiUrl: url, syncToken, autoSync: pane.querySelector('#s-autosync').checked }, { sync: false });
        TW.UI.toast('Pengaturan koneksi server disimpan.');
      });

      pane.querySelector('#sy-test').addEventListener('click', async () => {
        const btn = pane.querySelector('#sy-test');
        const box = pane.querySelector('#sy-status');
        const url = pane.querySelector('#s-api').value.trim();
        const syncToken = pane.querySelector('#s-tok').value.trim();
        if (url && !/^https:\/\//.test(url)) return TW.UI.toast('Alamat URL harus diawali dengan https://', 'error');
        btn.disabled = true;
        box.className = 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700';
        box.textContent = 'Sedang memeriksa koneksi layanan Google Apps Script…';
        try {
          const res = await DB.testConnection(url, syncToken);
          if (res.remoteStudents === 0) {
            box.className = 'rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900';
            box.textContent = `Koneksi Apps Script v${res.version} berhasil, namun data peserta didik di Google Sheets masih kosong (0 baris). Tekan "Simpan Data ke Server" agar Portal Siswa aktif.`;
          } else if (!res.supportsPortalUser || !res.supportsBendahara) {
            box.className = 'rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900';
            box.textContent = `Terhubung ke Google Sheets (${res.remoteStudents} siswa), namun Apps Script masih v${res.version} (belum mendukung fitur v2.4.0 seperti login Bendahara). Salin ulang Code.gs dan pilih Deploy → Manage deployments → Edit → New version.`;
          } else {
            box.className = 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800';
            box.textContent = `Koneksi berhasil. Layanan Apps Script v${res.version} aktif dan memuat ${res.remoteStudents} data peserta didik di Google Sheets.`;
          }
          TW.UI.toast('Koneksi server berhasil diverifikasi.');
        } catch (ex) {
          box.className = 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700';
          box.textContent = ex.message;
          TW.UI.toast('Pengujian koneksi gagal.', 'error');
        }
        btn.disabled = false;
      });

      pane.querySelector('#sy-pull').addEventListener('click', async () => {
        const btn = pane.querySelector('#sy-pull');
        const url = pane.querySelector('#s-api').value.trim();
        const syncToken = pane.querySelector('#s-tok').value.trim();
        if (!url) return TW.UI.toast('Masukkan alamat Web App terlebih dahulu.', 'warn');
        if (!/^https:\/\//.test(url)) return TW.UI.toast('Alamat URL harus diawali dengan https://', 'error');
        btn.disabled = true;
        try {
          const res = await DB.syncFromGoogleSheets(url, syncToken);
          DB.saveSettings({ apiUrl: url, syncToken, autoSync: pane.querySelector('#s-autosync').checked }, { sync: false });
          TW.App.refreshShell();
          if (res.empty) TW.UI.toast('Data pada Google Sheets masih kosong. Pilih "Simpan Data ke Server" untuk inisialisasi awal.', 'info');
          else { TW.UI.toast(`Berhasil mengambil ${res.count} data peserta didik dari server.`); TW.App.updateBadges(); renderAll(); }
        } catch (ex) { TW.UI.toast('Pengambilan data gagal: ' + ex.message, 'error'); }
        btn.disabled = false;
      });

      pane.querySelector('#sy-run').addEventListener('click', async () => {
        const btn = pane.querySelector('#sy-run');
        const url = pane.querySelector('#s-api').value.trim();
        const syncToken = pane.querySelector('#s-tok').value.trim();
        if (url && !/^https:\/\//.test(url)) return TW.UI.toast('Alamat URL harus diawali dengan https://', 'error');
        btn.disabled = true;
        try {
          const res = await syncToCloudWithRecovery(url, syncToken);
          if (!res.ok) TW.UI.toast('Alamat Web App Apps Script belum diisi.', 'warn');
          else {
            DB.saveSettings({ apiUrl: url, syncToken, autoSync: pane.querySelector('#s-autosync').checked }, { sync: false });
            TW.UI.toast('Seluruh data kelas dan identitas sekolah berhasil disimpan ke server.');
          }
        } catch (ex) { TW.UI.toast('Penyimpanan ke server gagal: ' + ex.message, 'error'); }
        btn.disabled = false;
      });

      pane.querySelector('#bk-export').addEventListener('click', () => TW.Utils.download(`teraswali-cadangan-${today()}.json`, DB.exportJSON()));
      pane.querySelector('#bk-import').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const ok = await TW.UI.confirm({
          title: 'Pulihkan Data dari Berkas Cadangan',
          message: 'Seluruh data yang tersimpan saat ini akan <b>diganti</b> dengan isi berkas cadangan JSON yang dipilih.',
          confirmText: 'Ya, Pulihkan',
          danger: true,
        });
        if (ok) {
          try {
            DB.importJSON(await file.text());
            TW.App.refreshShell();
            TW.UI.toast('Basis data berhasil dipulihkan.');
            TW.App.updateBadges();
            renderAll();
          } catch (ex) { TW.UI.toast('Berkas cadangan tidak valid: ' + ex.message, 'error'); }
        }
        e.target.value = '';
      });

      pane.querySelector('#bk-reset').addEventListener('click', async () => {
        const ok = await TW.UI.confirm({
          title: 'Atur Ulang ke Data Awal',
          message: 'Seluruh catatan dan perubahan peserta didik pada perangkat ini akan dikembalikan ke data contoh awal.',
          confirmText: 'Ya, Atur Ulang',
          danger: true,
        });
        if (ok) { DB.reset(); TW.UI.toast('Data awal berhasil dipulihkan.', 'info'); TW.App.updateBadges(); renderAll(); }
      });
    }

    renderAll();
  },
};
