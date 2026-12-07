/* Pengaturan (Halaman & Modal Terpadu — 4 Tab Harmonis):
 *  1. Identitas Guru Wali Kelas (Foto Guru Bebas Crop + Biodata & SK Guru)
 *  2. Identitas Sekolah (Instansi, Sekolah, NPSN, Kelas, Alamat Kop, Kepala Sekolah)
 *  3. Logo & Tema (Unggah Logo Instansi & Sekolah, Pratinjau Kop, & 5 Tema Warna Dinamis)
 *  4. Akun & Koneksi (Username + Sandi/PIN Wali Kelas, URL & Token Apps Script, & Cadangan/Reset Database)
 */
window.TW = window.TW || {};
TW.Views = TW.Views || {};

TW.Views.settings = {
  title: 'Pengaturan',
  activeTab: 'guru',

  THEMES: [
    { id: 'emerald', name: 'Zamrud Nusantara', desc: 'Hijau zamrud segar & profesional', swatch: 'from-emerald-600 to-teal-700' },
    { id: 'royal',   name: 'Biru Akademia',    desc: 'Biru safir tegas & modern',        swatch: 'from-blue-600 to-indigo-700' },
    { id: 'teal',    name: 'Toska Samudra',    desc: 'Toska tenang & berwibawa',         swatch: 'from-teal-600 to-sky-700' },
    { id: 'amber',   name: 'Kencana Pendidikan', desc: 'Emas hangat & energik',          swatch: 'from-amber-600 to-orange-700' },
    { id: 'violet',  name: 'Ungu Cendekia',    desc: 'Ungu kreatif & elegan',            swatch: 'from-violet-600 to-indigo-800' },
  ],

  TABS: [
    { id: 'guru',         label: 'Identitas Guru Wali Kelas', ico: 'user-check' },
    { id: 'sekolah',      label: 'Identitas Sekolah',         ico: 'landmark' },
    { id: 'logo_tema',    label: 'Logo & Tema',               ico: 'palette' },
    { id: 'akun_koneksi', label: 'Akun & Koneksi',            ico: 'key-round' },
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
                ${icon('sparkles', 'h-3 w-3')} Konfigurasi Terpadu Ruang Kerja
              </span>
              <h1 class="mt-1.5 text-2xl font-extrabold text-white">${esc(cfg.namaWali)}</h1>
              <p class="text-xs text-white/85">${esc(cfg.mapelWali || 'Wali Kelas')} · Kelas ${esc(cfg.kelas)} · ${esc(cfg.sekolah)}</p>
            </div>
          </div>
          <button type="button" class="btn glass-chip btn-sm self-start sm:self-auto" id="st-open-modal">
            ${icon('maximize-2', 'h-3.5 w-3.5')} Buka dalam Modal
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

    /* ---------------- TAB 1: IDENTITAS GURU WALI KELAS ---------------- */
    function renderGuru(pane, cfg) {
      pane.innerHTML = `
        <div class="grid gap-5 lg:grid-cols-12">
          <section class="card overflow-hidden lg:col-span-5">
            <div class="band-brand px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('camera', 'h-4 w-4')} Foto Profil Guru Wali Kelas</h2>
              <p class="text-xs opacity-85">Mendukung pemotongan area bebas (Freeform Crop) &amp; rotasi</p>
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
                  ${icon('crop', 'h-3.5 w-3.5')} ${cfg.fotoWali ? 'Ganti & Crop Foto' : 'Unggah & Crop Foto'}
                </button>
                ${cfg.fotoWali ? `
                  <button type="button" class="btn btn-soft btn-sm" id="gr-recrop">${icon('sliders', 'h-3.5 w-3.5')} Crop Ulang</button>
                  <button type="button" class="btn btn-warn btn-sm" id="gr-del-foto">${icon('trash-2', 'h-3.5 w-3.5')} Hapus</button>` : ''}
              </div>
              <p class="mt-3 text-xs leading-relaxed text-slate-500">
                Foto guru otomatis ditampilkan di Sidebar kiri, Topbar atas, Dasbor, dan Layar Login kelas.
              </p>
            </div>
          </section>

          <section class="card overflow-hidden lg:col-span-7">
            <div class="band-slate px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold text-slate-900">${icon('badge-check', 'h-4 w-4 text-brand')} Data Identitas &amp; Penugasan Guru</h2>
              <p class="text-xs text-slate-600">Digunakan otomatis pada blok pengesahan laporan &amp; templat pesan orang tua</p>
            </div>
            <form id="gr-form" class="grid gap-3.5 p-5" autocomplete="off">
              <div>
                <label class="label" for="g-nama">Nama Lengkap &amp; Gelar Guru *</label>
                <input class="input" id="g-nama" name="namaWali" placeholder="mis. Budi Hartono, S.Pd., Gr." value="${esc(cfg.namaWali)}">
              </div>
              <div class="grid gap-3 sm:grid-cols-2">
                <div>
                  <label class="label" for="g-nip">NIP / NUPTK / NI PPPK</label>
                  <input class="input font-mono" id="g-nip" name="nipWali" placeholder="1990xxxxxxxxxxxxxx" value="${esc(cfg.nipWali || '')}">
                </div>
                <div>
                  <label class="label" for="g-mapel">Jabatan / Mata Pelajaran Ampuan</label>
                  <input class="input" id="g-mapel" name="mapelWali" placeholder="mis. Guru IPA & Wali Kelas" value="${esc(cfg.mapelWali || '')}">
                </div>
              </div>
              <div class="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                <div>
                  <label class="label" for="g-sk">Nomor SK Penugasan Guru Wali</label>
                  <input class="input font-mono text-xs" id="g-sk" name="nomorSkGuruWali" placeholder="800/042/SMPN1/VII/2026" value="${esc(cfg.nomorSkGuruWali || '')}">
                </div>
                <div>
                  <label class="label" for="g-sktgl">Tanggal SK Guru Wali</label>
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
        const cropped = await openPhotoCropper({ initialSrc: '', title: 'Unggah & Crop Bebas Foto Guru' });
        if (cropped) {
          DB.saveSettings({ fotoWali: cropped });
          TW.App.refreshShell();
          if (!inModal && TW.App.route === 'settings') TW.App.render({ keepScroll: true });
          else renderAll();
          TW.UI.toast('Foto profil guru berhasil diterapkan.');
        }
      });

      pane.querySelector('#gr-recrop')?.addEventListener('click', async () => {
        const cropped = await openPhotoCropper({ initialSrc: cfg.fotoWali, title: 'Sesuaikan Ulang Crop Foto Guru' });
        if (cropped) {
          DB.saveSettings({ fotoWali: cropped });
          TW.App.refreshShell();
          if (!inModal && TW.App.route === 'settings') TW.App.render({ keepScroll: true });
          else renderAll();
          TW.UI.toast('Crop foto guru diperbarui.');
        }
      });

      pane.querySelector('#gr-del-foto')?.addEventListener('click', async () => {
        const ok = await TW.UI.confirm({ title: 'Hapus Foto Guru?', message: 'Foto profil akan dikembalikan ke inisial nama.', confirmText: 'Hapus Foto', danger: true });
        if (ok) {
          DB.saveSettings({ fotoWali: '' });
          TW.App.refreshShell();
          if (!inModal && TW.App.route === 'settings') TW.App.render({ keepScroll: true });
          else renderAll();
          TW.UI.toast('Foto guru dihapus.', 'info');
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
        TW.UI.toast('Identitas Guru Wali Kelas berhasil disimpan.');
      });
    }

    /* ---------------- TAB 2: IDENTITAS SEKOLAH ---------------- */
    function renderSekolah(pane, cfg) {
      pane.innerHTML = `
        <section class="card overflow-hidden">
          <div class="band-brand px-5 py-3.5">
            <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('landmark', 'h-4 w-4')} Profil Instansi, Satuan Pendidikan &amp; Kepala Sekolah</h2>
            <p class="text-xs opacity-85">Data ini ditarik otomatis ke Kop Surat resmi dan lembar pengesahan laporan cetak</p>
          </div>
          <form id="sk-form" class="grid gap-4 p-5 sm:grid-cols-2" autocomplete="off">
            <div class="sm:col-span-2">
              <label class="label" for="s-ins">Nama Instansi Induk / Dinas Pendidikan / Yayasan</label>
              <input class="input" id="s-ins" name="instansi" placeholder="mis. Pemerintah Kabupaten … / Dinas Pendidikan" value="${esc(cfg.instansi || '')}">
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
            <div>
              <label class="label" for="s-alm">Alamat Lengkap &amp; Kontak Kop Surat</label>
              <input class="input" id="s-alm" name="alamatSekolah" placeholder="Jl. Pendidikan No. … Telp / Pos-el" value="${esc(cfg.alamatSekolah || '')}">
            </div>
            <div>
              <label class="label" for="s-ta">Tahun Ajaran / Semester Aktif</label>
              <input class="input" id="s-ta" name="tahunAjaran" placeholder="2026/2027 · Ganjil" value="${esc(cfg.tahunAjaran || '')}">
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
              <button class="btn btn-primary" type="submit">${icon('save', 'h-4 w-4')} Simpan Identitas Sekolah</button>
            </div>
          </form>
        </section>`;

      pane.querySelector('#sk-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const v = TW.UI.formValues(e.target);
        DB.saveSettings({
          instansi: v.instansi.trim(),
          sekolah: v.sekolah.trim() || 'Nama Sekolah',
          npsn: v.npsn.trim(),
          kelas: v.kelas.trim() || '-',
          alamatSekolah: v.alamatSekolah.trim(),
          tahunAjaran: v.tahunAjaran.trim(),
          namaKepsek: v.namaKepsek.trim(),
          nipKepsek: v.nipKepsek.trim(),
        });
        TW.App.refreshShell();
        if (!inModal && TW.App.route === 'settings') TW.App.render({ keepScroll: true });
        TW.UI.toast('Identitas sekolah berhasil diperbarui.');
      });
    }

    /* ---------------- TAB 3: LOGO & TEMA ---------------- */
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
              <span class="inline-block rounded bg-slate-200/80 px-2 py-0.5 text-xs font-bold uppercase text-slate-700">${kind === 'logoInstansi' ? 'Kiri Kop Surat' : 'Kanan Kop & Aplikasi'}</span>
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
              <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('palette', 'h-4 w-4')} Tema Warna Aplikasi &amp; Gaya Navigasi</h2>
              <p class="text-xs opacity-85">Pilih nuansa warna utama yang langsung diterapkan ke seluruh halaman</p>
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
                  <div class="text-xs font-bold text-slate-800">Gaya Bilah Sidebar Desktop</div>
                  <div class="text-xs text-slate-600">Sesuaikan kontras navigasi samping sesuai kenyamanan mata</div>
                </div>
                <div class="tab-bar" id="sb-mode-pick">
                  <button type="button" data-sb="dark" class="tab ${(cfg.sidebarMode || 'dark') === 'dark' ? 'active' : ''}">${icon('moon', 'h-3.5 w-3.5')} Gelap Kontras</button>
                  <button type="button" data-sb="light" class="tab ${cfg.sidebarMode === 'light' ? 'active' : ''}">${icon('sun', 'h-3.5 w-3.5')} Terang Modern</button>
                </div>
              </div>
            </div>
          </section>

          <section class="card overflow-hidden">
            <div class="band-slate px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold text-slate-900">${icon('image', 'h-4 w-4 text-brand')} Logo Instansi &amp; Satuan Pendidikan</h2>
              <p class="text-xs text-slate-600">Otomatis dipasang pada Kop Surat cetak PDF, Sidebar, dan Layar Login</p>
            </div>
            <div class="p-5">
              <div id="lg-slots" class="grid gap-4 md:grid-cols-2">
                ${logoSlotHTML('logoInstansi', 'Logo Instansi / Dinas / Yayasan', 'Tampil di sisi kiri Kop Surat dan bilah atas.', cfg.logoInstansi)}
                ${logoSlotHTML('logoSekolah', 'Logo Satuan Pendidikan (Sekolah)', 'Tampil di sisi kanan Kop Surat, Sidebar, dan Portal Siswa.', cfg.logoSekolah)}
              </div>
              <div class="mt-5">
                <div class="mb-2 flex items-center justify-between">
                  <span class="text-xs font-bold uppercase tracking-wider text-slate-600">Pratinjau Langsung Kop Surat Resmi</span>
                  <span class="text-xs text-slate-500">Siap Cetak A4</span>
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
          TW.UI.toast(key === 'logoInstansi' ? 'Logo Instansi diperbarui.' : 'Logo Sekolah diperbarui.');
        } catch (ex) {
          TW.UI.toast(ex.message, 'error');
        }
        inp.value = '';
      });

      pane.querySelector('#lg-slots').addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-clear-logo]');
        if (!btn) return;
        const key = btn.dataset.clearLogo;
        const ok = await TW.UI.confirm({ title: 'Hapus Logo?', message: 'Logo akan dihapus dari kop surat dan tampilan aplikasi.', confirmText: 'Hapus', danger: true });
        if (ok) {
          DB.saveSettings({ [key]: '' });
          TW.App.refreshShell();
          renderAll();
          TW.UI.toast('Logo dihapus.', 'info');
        }
      });
    }

    /* ---------------- TAB 4: AKUN & KONEKSI ---------------- */
    function renderAkunKoneksi(pane, cfg) {
      pane.innerHTML = `
        <div class="grid gap-5 lg:grid-cols-2">
          <!-- 1. Username & Kata Sandi / PIN Wali Kelas -->
          <section class="card overflow-hidden">
            <div class="band-brand px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('key-round', 'h-4 w-4')} Akun Akses Wali Kelas</h2>
              <p class="text-xs opacity-85">Kelola username dan kata sandi / PIN untuk login ruang kerja</p>
            </div>
            <div class="space-y-4 p-5">
              <form id="user-form" class="flex flex-col gap-2 sm:flex-row sm:items-end" autocomplete="off">
                <div class="flex-1">
                  <label class="label" for="u-name">Username Wali Kelas *</label>
                  <input class="input font-mono" id="u-name" name="username" minlength="3" maxlength="32" value="${esc(cfg.username || 'walikelas')}" required>
                </div>
                <button class="btn btn-soft shrink-0" type="submit">${icon('check', 'h-4 w-4')} Simpan Username</button>
              </form>

              <form id="pin-form" class="grid gap-3 border-t border-slate-100 pt-4" autocomplete="off">
                <div><label class="label" for="p-old">Kata Sandi / PIN Saat Ini</label><input class="input font-mono" id="p-old" type="password" maxlength="32" required></div>
                <div class="grid grid-cols-2 gap-3">
                  <div><label class="label" for="p-new">Sandi / PIN Baru (4–32 karakter)</label><input class="input font-mono" id="p-new" type="password" maxlength="32" required></div>
                  <div><label class="label" for="p-new2">Konfirmasi Sandi / PIN</label><input class="input font-mono" id="p-new2" type="password" maxlength="32" required></div>
                </div>
                <p id="pin-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
                <div><button class="btn btn-primary" type="submit">${icon('shield-check', 'h-4 w-4')} Perbarui Kata Sandi / PIN</button></div>
              </form>
            </div>
          </section>

          <!-- 2. Koneksi Backend Google Apps Script + SECRET_TOKEN -->
          <section class="card overflow-hidden">
            <div class="band-slate px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold text-slate-900">${icon('cloud', 'h-4 w-4 text-brand')} Koneksi Google Sheets (Apps Script)</h2>
              <p class="text-xs text-slate-600">Sinkronisasi aman (merge-safe) antar perangkat guru &amp; portal siswa</p>
            </div>
            <div class="space-y-3 p-5">
              <div>
                <label class="label" for="s-api">URL Web App Google Apps Script (/exec)</label>
                <input class="input font-mono text-xs" id="s-api" type="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(cfg.apiUrl)}">
              </div>
              <div>
                <label class="label" for="s-tok">Token Sinkronisasi (Opsional — samakan dengan SECRET_TOKEN di Code.gs)</label>
                <input class="input font-mono text-xs" id="s-tok" type="password" placeholder="Kosongkan jika SECRET_TOKEN tidak diatur" value="${esc(cfg.syncToken || '')}">
              </div>
              <label class="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <input type="checkbox" id="s-autosync" class="mt-0.5 h-4 w-4" ${cfg.autoSync ? 'checked' : ''}>
                <span><b>Auto-Sync Aktif:</b> kirim perubahan otomatis ke Google Sheets setiap kali menyimpan data</span>
              </label>
              <div class="flex flex-wrap gap-2 pt-1">
                <button class="btn btn-ghost btn-sm" id="sy-save">Simpan Koneksi</button>
                <button class="btn btn-ghost btn-sm" id="sy-test">${icon('plug-zap', 'h-3.5 w-3.5')} Uji Koneksi</button>
                <button class="btn btn-soft btn-sm" id="sy-pull">${icon('cloud-download', 'h-3.5 w-3.5')} Tarik dari Sheets</button>
                <button class="btn btn-primary btn-sm" id="sy-run">${icon('refresh-cw', 'h-3.5 w-3.5')} Kirim ke Sheets</button>
              </div>
              <p id="sy-status" class="hidden rounded-lg border px-3 py-2 text-xs font-medium"></p>
            </div>
          </section>

          <!-- 3. Cadangan, Pemulihan & Reset Database -->
          <section class="card overflow-hidden lg:col-span-2">
            <div class="band-rose px-5 py-3.5">
              <h2 class="flex items-center gap-2 text-sm font-extrabold">${icon('database', 'h-4 w-4')} Cadangan, Pemulihan &amp; Reset Database</h2>
              <p class="text-xs opacity-85">Ekspor berkas arsip JSON lokal, pulihkan dari cadangan, atau kembalikan ke data awal</p>
            </div>
            <div class="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <p class="max-w-xl text-xs leading-relaxed text-slate-600">
                Seluruh data relasional tersimpan pada browser perangkat ini (<code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono">teraswali_db</code>). Unduh berkas cadangan <b>.json</b> secara berkala sebelum membersihkan riwayat peramban.
              </p>
              <div class="flex shrink-0 flex-wrap gap-2.5">
                <button class="btn btn-ghost" id="bk-export">${icon('download', 'h-4 w-4')} Unduh Cadangan (.json)</button>
                <label class="btn btn-soft cursor-pointer">${icon('upload', 'h-4 w-4')} Pulihkan Cadangan<input type="file" id="bk-import" accept=".json,application/json" class="hidden"></label>
                <button class="btn btn-danger" id="bk-reset">${icon('rotate-ccw', 'h-4 w-4')} Reset Data Awal</button>
              </div>
            </div>
          </section>
        </div>`;

      pane.querySelector('#user-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const u = pane.querySelector('#u-name').value.trim();
        if (!/^[a-zA-Z0-9._-]{3,32}$/.test(u)) {
          return TW.UI.toast('Username harus 3–32 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).', 'error');
        }
        DB.saveSettings({ username: u }, { sync: false });
        TW.UI.toast(`Username diperbarui menjadi "${u}".`);
      });

      pane.querySelector('#pin-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = pane.querySelector('#pin-err');
        const o = pane.querySelector('#p-old').value;
        const n = pane.querySelector('#p-new').value;
        const n2 = pane.querySelector('#p-new2').value;
        const fail = (msg) => { err.textContent = msg; err.classList.remove('hidden'); };
        if (o !== DB.getSettings().pin) return fail('Kata sandi / PIN saat ini tidak sesuai.');
        if (n.length < 4 || n.length > 32) return fail('Sandi / PIN baru harus terdiri dari 4–32 karakter.');
        if (n !== n2) return fail('Konfirmasi sandi / PIN baru tidak cocok.');
        DB.saveSettings({ pin: n }, { sync: false });
        e.target.reset();
        err.classList.add('hidden');
        TW.UI.toast('Kata sandi / PIN keamanan berhasil diperbarui.');
      });

      pane.querySelector('#sy-save').addEventListener('click', () => {
        const url = pane.querySelector('#s-api').value.trim();
        const syncToken = pane.querySelector('#s-tok').value.trim();
        if (url && !/^https:\/\//.test(url)) return TW.UI.toast('URL harus diawali https://', 'error');
        DB.saveSettings({ apiUrl: url, syncToken, autoSync: pane.querySelector('#s-autosync').checked }, { sync: false });
        TW.UI.toast('Pengaturan koneksi Google Sheets disimpan.');
      });

      pane.querySelector('#sy-test').addEventListener('click', async () => {
        const btn = pane.querySelector('#sy-test');
        const box = pane.querySelector('#sy-status');
        const url = pane.querySelector('#s-api').value.trim();
        const syncToken = pane.querySelector('#s-tok').value.trim();
        if (url && !/^https:\/\//.test(url)) return TW.UI.toast('URL harus diawali https://', 'error');
        btn.disabled = true;
        box.className = 'rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700';
        box.textContent = 'Menguji koneksi GET, POST, dan Token ke Google Apps Script…';
        try {
          const res = await DB.testConnection(url, syncToken);
          box.className = 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800';
          box.textContent = `Terhubung! Apps Script v${res.version} aktif (GET & POST OK${res.hasToken ? ', Token cocok' : ''}).`;
          TW.UI.toast('Koneksi Google Apps Script berhasil!');
        } catch (ex) {
          box.className = 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700';
          box.textContent = ex.message;
          TW.UI.toast('Uji koneksi gagal.', 'error');
        }
        btn.disabled = false;
      });

      pane.querySelector('#sy-pull').addEventListener('click', async () => {
        const btn = pane.querySelector('#sy-pull');
        const url = pane.querySelector('#s-api').value.trim();
        const syncToken = pane.querySelector('#s-tok').value.trim();
        if (!url) return TW.UI.toast('Masukkan URL Web App terlebih dahulu.', 'warn');
        if (!/^https:\/\//.test(url)) return TW.UI.toast('URL harus diawali https://', 'error');
        btn.disabled = true;
        try {
          const res = await DB.syncFromGoogleSheets(url, syncToken);
          DB.saveSettings({ apiUrl: url, syncToken, autoSync: pane.querySelector('#s-autosync').checked }, { sync: false });
          TW.App.refreshShell();
          if (res.empty) TW.UI.toast('Google Sheets masih kosong. Klik "Kirim ke Sheets" untuk inisialisasi.', 'info');
          else { TW.UI.toast(`Berhasil menarik ${res.count} data siswa dari Google Sheets.`); TW.App.updateBadges(); }
        } catch (ex) { TW.UI.toast('Gagal menarik data: ' + ex.message, 'error'); }
        btn.disabled = false;
      });

      pane.querySelector('#sy-run').addEventListener('click', async () => {
        const btn = pane.querySelector('#sy-run');
        const url = pane.querySelector('#s-api').value.trim();
        const syncToken = pane.querySelector('#s-tok').value.trim();
        if (url && !/^https:\/\//.test(url)) return TW.UI.toast('URL harus diawali https://', 'error');
        btn.disabled = true;
        try {
          const res = await DB.syncToGoogleSheets(url, syncToken);
          if (!res.ok) TW.UI.toast('URL belum diisi. Lengkapi URL Web App Apps Script terlebih dahulu.', 'warn');
          else {
            DB.saveSettings({ apiUrl: url, syncToken, autoSync: pane.querySelector('#s-autosync').checked }, { sync: false });
            TW.UI.toast('Seluruh tabel & identitas sekolah berhasil disinkronkan ke Google Sheets.');
          }
        } catch (ex) { TW.UI.toast('Gagal mengirim: ' + ex.message, 'error'); }
        btn.disabled = false;
      });

      pane.querySelector('#bk-export').addEventListener('click', () => TW.Utils.download(`teraswali-backup-${today()}.json`, DB.exportJSON()));
      pane.querySelector('#bk-import').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const ok = await TW.UI.confirm({
          title: 'Pulihkan Database dari Cadangan?',
          message: 'Seluruh data saat ini akan <b>diganti</b> dengan isi berkas cadangan JSON yang dipilih.',
          confirmText: 'Ya, Pulihkan',
          danger: true,
        });
        if (ok) {
          try {
            DB.importJSON(await file.text());
            TW.App.refreshShell();
            TW.UI.toast('Database berhasil dipulihkan.');
            TW.App.updateBadges();
          } catch (ex) { TW.UI.toast('Berkas tidak valid: ' + ex.message, 'error'); }
        }
        e.target.value = '';
      });

      pane.querySelector('#bk-reset').addEventListener('click', async () => {
        const ok = await TW.UI.confirm({
          title: 'Reset ke Data Contoh Awal?',
          message: 'Seluruh catatan transaksi dan perubahan siswa akan dikembalikan ke data awal sistem.',
          confirmText: 'Ya, Reset Sistem',
          danger: true,
        });
        if (ok) { DB.reset(); TW.UI.toast('Data contoh awal dipulihkan.', 'info'); TW.App.updateBadges(); }
      });
    }

    renderAll();
  },
};
