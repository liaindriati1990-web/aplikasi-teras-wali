/* TerasWali — App: Kerangka Aplikasi, Navigasi Akordeon Hybrid, Mini-Sidebar, & Manajemen Tema */
window.TW = window.TW || {};

TW.App = (() => {
  const { esc } = TW.Utils;
  const { icon, brandCrestSVG, teacherAvatarHTML } = TW.UI;

  const ACC_STORAGE = 'teraswali_nav_acc';
  const MINI_STORAGE = 'teraswali_sidebar_mini';

  const DASHBOARD_ITEM = {
    id: 'dashboard',
    key: 'dashboard',
    label: 'Dasbor Utama',
    short: 'Dasbor',
    icon: 'layout-grid',
    group: 'Beranda',
  };

  const NAV_GROUPS = [
    {
      id: 'admin',
      group: 'Administrasi Kelas',
      icon: 'clipboard-list',
      defaultOpen: true,
      attWarn: true,
      items: [
        { id: 'students', tab: 'list', key: 'students:list', label: 'Data Induk Siswa', icon: 'users' },
        { id: 'students', tab: 'import', key: 'students:import', label: 'Impor Data Siswa', icon: 'file-spreadsheet' },
        { id: 'attendance', key: 'attendance', label: 'Presensi Harian', icon: 'calendar-check-2', attWarn: true },
      ],
    },
    {
      id: 'guruwali',
      group: 'Tugas Guru Wali (2 JP)',
      icon: 'compass',
      defaultOpen: false,
      items: [
        { id: 'guruwali', tab: 'pemetaan', key: 'guruwali:pemetaan', label: 'Pemetaan Binaan', icon: 'users' },
        { id: 'guruwali', tab: 'akademik', key: 'guruwali:akademik', label: 'Pendampingan Akademik', icon: 'book-marked' },
        { id: 'guruwali', tab: 'kompetensi', key: 'guruwali:kompetensi', label: 'Minat & Karakter', icon: 'sparkles' },
        { id: 'guruwali', tab: 'kolaborasi', key: 'guruwali:kolaborasi', label: 'Koordinasi Lintas Pihak', icon: 'network' },
        { id: 'guruwali', tab: 'laporan', key: 'guruwali:laporan', label: 'Program & Bukti 2 JP', icon: 'award' },
      ],
    },
    {
      id: 'pembinaan',
      group: 'Pembinaan & Konseling',
      icon: 'heart-handshake',
      defaultOpen: true,
      badge: true,
      items: [
        { id: 'restorative', key: 'restorative', label: 'Pembinaan & Tindak Lanjut', icon: 'handshake' },
        { id: 'journal', tab: 'jurnal', key: 'journal:jurnal', label: 'Jurnal Perkembangan', icon: 'notebook-pen' },
        { id: 'journal', tab: 'curhat', key: 'journal:curhat', label: 'Layanan Konseling', icon: 'inbox', badge: true },
        { id: 'comms', key: 'comms', label: 'Komunikasi Orang Tua', icon: 'messages-square' },
      ],
    },
    {
      id: 'kas',
      group: 'Keuangan & Kas Kelas',
      icon: 'wallet',
      defaultOpen: true,
      kasBadge: true,
      items: [
        { id: 'kas', tab: 'ringkasan', key: 'kas:ringkasan', label: 'Dasbor Kas Kelas', icon: 'piggy-bank' },
        { id: 'kas', tab: 'iuran', key: 'kas:iuran', label: 'Iuran Kas Siswa', icon: 'list-checks' },
        { id: 'kas', tab: 'buku', key: 'kas:buku', label: 'Buku Kas Umum', icon: 'receipt' },
        { id: 'kas', tab: 'tutup', key: 'kas:tutup', label: 'Verifikasi & Tutup Buku', icon: 'shield-check', kasBadge: true },
        { id: 'kas', tab: 'laporan', key: 'kas:laporan', label: 'Laporan Kas Resmi', icon: 'file-spreadsheet' },
      ],
    },
    {
      id: 'sistem',
      group: 'Pelaporan & Sistem',
      icon: 'folder-kanban',
      defaultOpen: true,
      items: [
        { id: 'report', key: 'report', label: 'Rekapitulasi & Cetak', icon: 'printer' },
        { id: 'settings', key: 'settings', label: 'Pengaturan Sistem', icon: 'sliders-horizontal' },
      ],
    },
  ];

  const ALL_ITEMS = [
    DASHBOARD_ITEM,
    ...NAV_GROUPS.flatMap((g) => g.items.map((it) => ({ ...it, group: g.group, groupId: g.id }))),
  ];

  const BOTTOM = [
    { id: 'dashboard', short: 'Dasbor', icon: 'layout-grid' },
    { id: 'attendance', short: 'Presensi', icon: 'calendar-check-2', attWarn: true },
    { id: 'kas', tab: 'iuran', short: 'Kas', icon: 'wallet', kasBadge: true },
    { id: 'journal', short: 'Jurnal', icon: 'book-open-check', badge: true },
  ];

  const BOTTOM_BENDAHARA = [
    { id: 'kas', tab: 'ringkasan', key: 'kas:ringkasan', short: 'Dasbor', icon: 'piggy-bank' },
    { id: 'kas', tab: 'iuran', key: 'kas:iuran', short: 'Iuran', icon: 'list-checks' },
    { id: 'kas', tab: 'buku', key: 'kas:buku', short: 'Buku Kas', icon: 'receipt' },
    { id: 'kas', tab: 'tutup', key: 'kas:tutup', short: 'Tutup Buku', icon: 'shield-check', kasBadge: true },
  ];

  const app = { route: 'dashboard', params: {} };
  const $ = (id) => document.getElementById(id);

  const isStaffRole = (role) => role === 'admin' || role === 'bendahara';
  const badgeHTML = () => '<span class="nav-badge" data-badge hidden></span>';
  const kasBadgeHTML = () => '<span class="nav-badge" data-kas-badge hidden></span>';
  const attWarnHTML = () => '<span class="nav-dot-warn" data-att-warn title="Presensi hari ini belum dicatat" hidden></span>';

  function readAccState() {
    const def = {};
    NAV_GROUPS.forEach((g) => { def[g.id] = !!g.defaultOpen; });
    try {
      const saved = JSON.parse(localStorage.getItem(ACC_STORAGE));
      return saved && typeof saved === 'object' ? { ...def, ...saved } : def;
    } catch (_) {
      return def;
    }
  }

  function writeAccState(state) {
    try { localStorage.setItem(ACC_STORAGE, JSON.stringify(state)); } catch (_) {}
  }

  function isMiniSidebar() {
    try { return localStorage.getItem(MINI_STORAGE) === '1'; } catch (_) { return false; }
  }

  function applyMiniSidebar(mini) {
    document.documentElement.classList.toggle('sb-mini', !!mini);
    try { localStorage.setItem(MINI_STORAGE, mini ? '1' : '0'); } catch (_) {}
    const btn = $('sb-collapse-btn');
    if (btn) {
      btn.setAttribute('aria-label', mini ? 'Perluas panel navigasi' : 'Ciutkan panel navigasi');
      btn.setAttribute('title', mini ? 'Perluas panel navigasi' : 'Ciutkan panel navigasi');
      btn.innerHTML = icon(mini ? 'panel-left-open' : 'panel-left-close', 'h-4 w-4');
      TW.UI.refreshIcons();
    }
  }

  function applyTheme(cfg = TW.DB.getSettings()) {
    const html = document.documentElement;
    html.setAttribute('data-theme', cfg.theme || 'emerald');
    html.setAttribute('data-sidebar', cfg.sidebarMode || 'dark');
    const fav = document.getElementById('app-favicon');
    if (fav && cfg.logoSekolah) fav.href = cfg.logoSekolah;
  }

  function getActiveNavKey() {
    if (app.route === 'students') return `students:${TW.Views.students?.tab || 'list'}`;
    if (app.route === 'journal') return `journal:${TW.Views.journal?.tab || 'jurnal'}`;
    if (app.route === 'guruwali') return `guruwali:${TW.Views.guruwali?.tab || 'pemetaan'}`;
    if (app.route === 'kas') return `kas:${TW.Views.kas?.tab || 'ringkasan'}`;
    return app.route;
  }

  function setGroupOpen(groupId, open, { persist = true } = {}) {
    document.querySelectorAll(`[data-acc-group="${groupId}"]`).forEach((box) => {
      box.classList.toggle('is-open', open);
      const head = box.querySelector('[data-acc-toggle]');
      if (head) head.setAttribute('aria-expanded', String(open));
    });
    if (persist) {
      const st = readAccState();
      st[groupId] = open;
      writeAccState(st);
    }
  }

  function openBendaharaSessionModal() {
    const cfg = TW.DB.getSettings();
    const sess = TW.Auth.getSession() || {};
    const hasCloud = !!(cfg.apiUrl || TW.Config?.GAS_WEB_APP_URL);
    const m = TW.UI.modal({
      title: `<span class="flex items-center gap-2">${icon('wallet', 'h-5 w-5 text-brand')}<span>Profil Sesi Bendahara Kelas</span></span>`,
      size: 'max-w-md',
      headerCls: 'band-brand',
      body: `
        <div class="space-y-4 text-sm">
          <div class="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-extrabold text-white shadow-sm" style="background:linear-gradient(135deg,var(--brand),var(--brand-dark))">${esc(TW.Utils.initials(cfg.namaBendahara || sess.displayName || 'BK'))}</div>
            <div class="min-w-0">
              <div class="truncate font-extrabold text-slate-900">${esc(cfg.namaBendahara || sess.displayName || 'Bendahara Kelas')}</div>
              <div class="text-xs text-slate-600">Bendahara Kelas ${esc(cfg.kelas)} · Username: <span class="font-mono font-semibold">${esc(sess.username || '-')}</span></div>
            </div>
          </div>
          <div class="rounded-xl border border-slate-200 bg-white p-3.5 text-xs leading-relaxed text-slate-600">
            <b>Cakupan Hak Akses:</b> Anda dapat mencatat setoran iuran siswa, mengelola pemasukan &amp; pengeluaran kas, mengajukan verifikasi tutup buku, dan mencetak laporan keuangan resmi. Perubahan kata sandi atau pengaturan aturan iuran dilakukan oleh Wali Kelas.
          </div>
          ${hasCloud ? `
            <div class="flex flex-wrap gap-2">
              <button type="button" class="btn btn-soft flex-1" id="ben-sync-pull">${icon('cloud-download', 'h-4 w-4')} Ambil Data Server</button>
              <button type="button" class="btn btn-primary flex-1" id="ben-sync-push">${icon('refresh-cw', 'h-4 w-4')} Simpan ke Server</button>
            </div>
            <p id="ben-sync-msg" class="hidden rounded-lg border px-3 py-2 text-xs font-medium"></p>` : `
            <div class="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
              Aplikasi berjalan dalam mode penyimpanan lokal peramban (belum terhubung ke URL Google Apps Script).
            </div>`}
        </div>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Tutup</button>`,
    });

    if (hasCloud) {
      const msgEl = m.$('#ben-sync-msg');
      m.$('#ben-sync-pull')?.addEventListener('click', async () => {
        const b = m.$('#ben-sync-pull');
        b.disabled = true;
        try {
          const res = await TW.DB.syncFromGoogleSheets();
          if (res.empty) TW.UI.toast('Data pada server masih kosong.', 'info');
          else {
            refreshShell();
            app.render({ keepScroll: true });
            msgEl.className = 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800';
            msgEl.textContent = 'Data siswa dan pembukuan kas terbaru berhasil diambil dari server.';
            msgEl.classList.remove('hidden');
          }
        } catch (ex) {
          msgEl.className = 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700';
          msgEl.textContent = ex.message || 'Gagal mengambil data server.';
          msgEl.classList.remove('hidden');
        } finally {
          b.disabled = false;
        }
      });
      m.$('#ben-sync-push')?.addEventListener('click', async () => {
        const b = m.$('#ben-sync-push');
        b.disabled = true;
        try {
          await TW.DB.syncToGoogleSheets();
          refreshShell();
          app.render({ keepScroll: true });
          msgEl.className = 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800';
          msgEl.textContent = 'Data pembukuan kas berhasil dikirim dan digabungkan di server.';
          msgEl.classList.remove('hidden');
        } catch (ex) {
          msgEl.className = 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700';
          msgEl.textContent = ex.message || 'Gagal mengirim data ke server.';
          msgEl.classList.remove('hidden');
        } finally {
          b.disabled = false;
        }
      });
    }
  }

  function buildShell() {
    const accState = readAccState();
    const role = TW.Auth.getSession()?.role || 'admin';
    const isBen = role === 'bendahara';
    const groups = isBen ? NAV_GROUPS.filter((g) => g.id === 'kas') : NAV_GROUPS;
    const bottomItems = isBen ? BOTTOM_BENDAHARA : BOTTOM;

    const sidebarGroupsHTML = groups.map((g) => {
      const open = isBen ? true : !!accState[g.id];
      return `
        <div class="nav-acc ${open ? 'is-open' : ''}" data-acc-group="${g.id}">
          <button type="button" class="nav-acc-head" data-acc-toggle="${g.id}" aria-expanded="${open}" title="${esc(g.group)}">
            <span class="nav-ico">${icon(g.icon, 'h-4 w-4')}</span>
            <span class="sb-hide flex-1 truncate">${esc(g.group)}</span>
            ${g.badge ? `<span class="sb-hide">${badgeHTML()}</span>` : ''}
            ${g.kasBadge ? `<span class="sb-hide">${kasBadgeHTML()}</span>` : ''}
            ${g.attWarn ? `<span class="sb-hide">${attWarnHTML()}</span>` : ''}
            <span class="nav-acc-chev sb-hide">${icon('chevron-down', 'h-3.5 w-3.5')}</span>
          </button>
          <div class="nav-acc-body">
            <div class="nav-acc-inner">
              <div class="nav-acc-list">
                ${g.items.map((n) => `
                  <button type="button" class="nav-sub" data-route="${n.id}" ${n.tab ? `data-nav-tab="${n.tab}"` : ''} data-nav-key="${n.key}">
                    ${icon(n.icon, 'h-3.5 w-3.5 shrink-0')}
                    <span class="truncate">${esc(n.label)}</span>
                    ${n.badge ? badgeHTML() : ''}
                    ${n.kasBadge ? kasBadgeHTML() : ''}
                    ${n.attWarn ? attWarnHTML() : ''}
                  </button>`).join('')}
              </div>
            </div>
          </div>
        </div>`;
    }).join('');

    const drawerGroupsHTML = groups.map((g) => {
      const open = isBen ? true : !!accState[g.id];
      return `
        <div class="mob-acc ${open ? 'is-open' : ''}" data-acc-group="${g.id}">
          <button type="button" class="mob-acc-head" data-acc-toggle="${g.id}" aria-expanded="${open}">
            <span class="page-head-icon flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">${icon(g.icon, 'h-3.5 w-3.5')}</span>
            <span class="flex-1 truncate">${esc(g.group)}</span>
            ${g.badge ? badgeHTML() : ''}
            ${g.kasBadge ? kasBadgeHTML() : ''}
            ${g.attWarn ? attWarnHTML() : ''}
            <span class="mob-acc-chev">${icon('chevron-down', 'h-4 w-4')}</span>
          </button>
          <div class="mob-acc-body">
            <div class="overflow-hidden">
              <div class="grid grid-cols-1 gap-1.5 border-t border-slate-100 p-2.5 sm:grid-cols-2">
                ${g.items.map((n) => `
                  <button type="button" class="drawer-link" data-route="${n.id}" ${n.tab ? `data-nav-tab="${n.tab}"` : ''} data-nav-key="${n.key}">
                    ${icon(n.icon, 'h-4 w-4 shrink-0 text-brand')}
                    <span class="truncate">${esc(n.label)}</span>
                    ${n.badge ? badgeHTML() : ''}
                    ${n.kasBadge ? kasBadgeHTML() : ''}
                    ${n.attWarn ? attWarnHTML() : ''}
                  </button>`).join('')}
              </div>
            </div>
          </div>
        </div>`;
    }).join('');

    $('admin-root').innerHTML = `
      <aside id="sidebar" class="no-print fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-white/10 lg:flex">
        <div id="sb-brand" class="border-b border-white/10 px-4 py-3.5"></div>
        <nav class="flex-1 space-y-2 overflow-y-auto px-3 py-3" aria-label="Navigasi Utama">
          ${!isBen ? `
            <button type="button" class="nav-link" data-route="${DASHBOARD_ITEM.id}" data-nav-key="${DASHBOARD_ITEM.key}" title="${esc(DASHBOARD_ITEM.label)}">
              <span class="nav-ico">${icon(DASHBOARD_ITEM.icon, 'h-4 w-4')}</span>
              <span class="sb-hide truncate">${esc(DASHBOARD_ITEM.label)}</span>
            </button>` : ''}
          <div class="space-y-2 pt-1">${sidebarGroupsHTML}</div>
        </nav>
        <div class="border-t border-white/10 p-3">
          <button type="button" id="sb-who" ${isBen ? 'data-open-ben-modal title="Informasi Sesi & Sinkronisasi Bendahara"' : 'data-open-teacher-modal title="Ubah Identitas dan Foto Guru"'} class="sb-card-prof group mb-2.5 flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.05] p-2.5 text-left transition hover:border-white/25 hover:bg-white/10"></button>
          <button class="sb-logout flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white" data-logout title="Keluar Sesi">
            ${icon('log-out', 'h-3.5 w-3.5 shrink-0')} <span class="sb-hide">Keluar Sesi</span>
          </button>
        </div>
      </aside>

      <div id="main-wrap">
        <header id="topbar" class="no-print sticky top-0 z-30 border-b border-slate-200/85 bg-white/90 backdrop-blur-md">
          <div class="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 lg:px-8">
            <div class="flex min-w-0 items-center gap-2.5 lg:hidden" id="tb-mobile-brand"></div>
            <div class="hidden min-w-0 items-center gap-2 text-xs lg:flex">
              <span id="tb-group" class="font-medium text-slate-500"></span>
              <span class="text-slate-300">/</span>
              <span id="tb-crumb" class="font-bold text-slate-800"></span>
            </div>

            <div class="flex items-center gap-2">
              <span id="tb-title" class="hidden truncate text-xs font-bold text-slate-600 xs:inline lg:hidden"></span>
              <button type="button" id="tb-mob-sem" data-sem-toggle class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2 py-1 text-[11px] font-extrabold text-brand sm:hidden" title="Ganti Semester"></button>
              <div id="tb-inst" class="hidden items-center gap-2 sm:flex"></div>
              <button type="button" class="btn btn-ghost btn-sm lg:hidden" ${isBen ? 'data-open-ben-modal aria-label="Sesi dan Sinkronisasi"' : 'data-open-teacher-modal aria-label="Profil dan Pengaturan"'}>${icon(isBen ? 'wallet' : 'sliders-horizontal', 'h-3.5 w-3.5')}</button>
            </div>
          </div>
        </header>

        <main class="mx-auto max-w-6xl px-4 py-5 pb-28 lg:px-8 lg:py-6 lg:pb-12">
          <div id="view"></div>
        </main>
      </div>

      <nav id="bottom-nav" class="no-print safe-bottom fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden" aria-label="Navigasi Bawah">
        ${bottomItems.map((n) => `
          <button class="bn-item" data-route="${n.id}" ${n.tab ? `data-nav-tab="${n.tab}"` : ''} ${n.key ? `data-nav-key="${n.key}"` : ''}>
            ${icon(n.icon, 'h-5 w-5')}
            <span>${esc(n.short)}</span>
            ${n.badge ? badgeHTML() : ''}
            ${n.kasBadge ? kasBadgeHTML() : ''}
            ${n.attWarn ? attWarnHTML() : ''}
          </button>`).join('')}
        <button class="bn-item" id="bn-menu">${icon('menu', 'h-5 w-5')}<span>Menu</span></button>
      </nav>

      <div id="drawer" class="no-print fixed inset-0 z-50" hidden>
        <div class="absolute inset-0 bg-slate-900/55 backdrop-blur-[1px]" data-drawer-close></div>
        <div class="safe-bottom absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-slate-50 p-4 shadow-2xl" style="animation:slideUp .18s ease-out">
          <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300"></div>
          <div class="mb-3 flex items-center justify-between">
            <div>
              <h2 class="text-sm font-extrabold text-slate-900">${isBen ? 'Menu Bendahara Kelas' : 'Menu Navigasi'}</h2>
              <p class="text-xs text-slate-500">${isBen ? 'Pilih submodul pengelolaan uang kas kelas' : 'Pilih kelompok modul administrasi atau pembinaan'}</p>
            </div>
            <button class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70" data-drawer-close aria-label="Tutup menu">${icon('x', 'h-5 w-5')}</button>
          </div>
          <div id="dw-sem-box" class="mb-3 rounded-xl border border-slate-200 bg-white p-2.5"></div>
          <div class="space-y-2.5">
            ${!isBen ? `
              <button type="button" class="drawer-link bg-white py-2.5" data-route="${DASHBOARD_ITEM.id}" data-nav-key="${DASHBOARD_ITEM.key}">
                ${icon(DASHBOARD_ITEM.icon, 'h-4 w-4 shrink-0 text-brand')}
                <span>${esc(DASHBOARD_ITEM.label)}</span>
              </button>` : ''}
            ${drawerGroupsHTML}
          </div>
          <button class="btn btn-ghost mt-3.5 w-full" data-logout>${icon('log-out', 'h-4 w-4')} Keluar Sesi</button>
        </div>
      </div>`;

    const root = $('admin-root');
    if (!root.dataset.twBound) {
      root.dataset.twBound = '1';
      root.addEventListener('click', (e) => {
        if (e.target.closest('#sb-collapse-btn')) {
          applyMiniSidebar(!document.documentElement.classList.contains('sb-mini'));
          return;
        }
        const accBtn = e.target.closest('[data-acc-toggle]');
        if (accBtn) {
          const gid = accBtn.dataset.accToggle;
          if (document.documentElement.classList.contains('sb-mini') && accBtn.closest('#sidebar')) {
            applyMiniSidebar(false);
            setGroupOpen(gid, true);
            return;
          }
          const currentlyOpen = accBtn.closest('[data-acc-group]')?.classList.contains('is-open');
          setGroupOpen(gid, !currentlyOpen);
          return;
        }
        if (e.target.closest('[data-open-teacher-modal]')) {
          closeDrawer();
          if (TW.Auth.getSession()?.role === 'admin') TW.Views.settings.openModal('guru');
          return;
        }
        if (e.target.closest('[data-open-ben-modal]')) {
          closeDrawer();
          openBendaharaSessionModal();
          return;
        }
        const semPick = e.target.closest('[data-sem-pick]');
        if (semPick) {
          switchSemester(semPick.dataset.semPick);
          return;
        }
        if (e.target.closest('[data-sem-toggle]')) {
          const cur = TW.DB.getActiveSemester();
          switchSemester(cur.id === 'Ganjil' ? 'Genap' : 'Ganjil');
          return;
        }
        const r = e.target.closest('[data-route]');
        if (r) {
          closeDrawer();
          const extra = r.dataset.navTab ? { tab: r.dataset.navTab } : {};
          app.navigate(r.dataset.route, extra);
          return;
        }
        if (e.target.closest('#bn-menu')) { $('drawer').hidden = false; return; }
        if (e.target.closest('[data-drawer-close]')) { closeDrawer(); return; }
        if (e.target.closest('[data-logout]')) logout();
      });
    }

    refreshShell();
    applyMiniSidebar(isMiniSidebar());
  }

  const closeDrawer = () => { const d = $('drawer'); if (d) d.hidden = true; };

  function switchSemester(semId) {
    const cur = TW.DB.getActiveSemester();
    if (cur.id === semId) return;
    const next = TW.DB.switchActiveSemester(semId);
    if (TW.Views.kas) { TW.Views.kas.month = null; TW.Views.kas.programId = null; }
    if (TW.Views.report) { TW.Views.report.month = null; TW.Views.report.mode = null; }
    refreshShell();
    app.render({ keepScroll: true });
    TW.UI.toast(`Aktif: ${next.label} (${next.rangeLabel})`);
  }

  function refreshShell() {
    const cfg = TW.DB.getSettings();
    const sess = TW.Auth.getSession() || {};
    const isBen = sess.role === 'bendahara';
    const sem = TW.DB.getActiveSemester();
    const [semGanjil, semGenap] = TW.DB.getBothSemesters();
    applyTheme(cfg);
    const mini = isMiniSidebar();

    const sbBrand = $('sb-brand');
    if (sbBrand) {
      const emblem = cfg.logoSekolah
        ? `<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-sm"><img src="${esc(cfg.logoSekolah)}" alt="Logo Sekolah" class="max-h-full max-w-full object-contain"></div>`
        : brandCrestSVG('h-10 w-10 shrink-0');
      sbBrand.innerHTML = `
        <div class="sb-brand-row flex items-center justify-between gap-2.5">
          <div class="flex min-w-0 items-center gap-3">
            ${emblem}
            <div class="sb-hide min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span class="text-base font-extrabold tracking-tight text-white">Teras<span style="color:var(--brand-accent-light)">Wali</span></span>
                <span class="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">${esc(cfg.kelas)}</span>
              </div>
              <div class="truncate text-[11px] text-slate-400" title="${esc(cfg.sekolah)} · ${esc(sem.label)}">${esc(sem.shortLabel)}</div>
            </div>
          </div>
          <button type="button" id="sb-collapse-btn" class="sb-collapse-btn" aria-label="${mini ? 'Perluas panel navigasi' : 'Ciutkan panel navigasi'}" title="${mini ? 'Perluas panel navigasi' : 'Ciutkan panel navigasi'}">
            ${icon(mini ? 'panel-left-open' : 'panel-left-close', 'h-4 w-4')}
          </button>
        </div>`;
    }

    const benName = cfg.namaBendahara || sess.displayName || 'Bendahara Kelas';
    const who = $('sb-who');
    if (who) {
      if (isBen) {
        who.innerHTML = `
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-extrabold text-white shadow-sm" style="background:linear-gradient(135deg,var(--brand),var(--brand-dark))">${esc(TW.Utils.initials(benName))}</div>
          <div class="sb-hide min-w-0 flex-1">
            <div class="truncate text-xs font-bold text-white">${esc(benName)}</div>
            <div class="truncate text-[11px] text-amber-300">Bendahara Kelas ${esc(cfg.kelas)}</div>
          </div>
          <span class="sb-hide rounded-md p-1 text-slate-400 group-hover:text-white">${icon('refresh-cw', 'h-3.5 w-3.5')}</span>`;
      } else {
        who.innerHTML = `
          ${teacherAvatarHTML(cfg, 'h-9 w-9', 'text-xs')}
          <div class="sb-hide min-w-0 flex-1">
            <div class="truncate text-xs font-bold text-white">${esc(cfg.namaWali)}</div>
            <div class="truncate text-[11px] text-slate-400">${esc(cfg.mapelWali || `Wali Kelas ${cfg.kelas}`)}</div>
          </div>
          <span class="sb-hide rounded-md p-1 text-slate-400 group-hover:text-white">${icon('pen-square', 'h-3.5 w-3.5')}</span>`;
      }
    }

    const mbBrand = $('tb-mobile-brand');
    if (mbBrand) {
      const logo = cfg.logoSekolah
        ? `<img src="${esc(cfg.logoSekolah)}" alt="Logo" class="h-8 w-8 rounded-lg border border-slate-200 bg-white object-contain p-0.5">`
        : brandCrestSVG('h-8 w-8');
      mbBrand.innerHTML = `${logo}<div class="min-w-0"><div class="text-sm font-extrabold leading-none text-slate-900">Teras<span class="text-brand">Wali</span></div><div class="truncate text-[11px] text-slate-500">${esc(cfg.sekolah)}</div></div>`;
    }

    const mobSem = $('tb-mob-sem');
    if (mobSem) {
      mobSem.innerHTML = `${icon('calendar-range', 'h-3 w-3')} ${esc(sem.id)}`;
    }

    const dwSem = $('dw-sem-box');
    if (dwSem) {
      dwSem.innerHTML = `
        <div class="mb-1.5 flex items-center justify-between text-[11px]">
          <span class="font-bold uppercase tracking-wider text-slate-600">Tahun Ajaran ${esc(sem.tp)}</span>
          <span class="font-mono text-slate-500">${esc(sem.shortRange)}</span>
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          ${[semGanjil, semGenap].map((sm) => `
            <button type="button" data-sem-pick="${sm.id}" class="rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${sem.id === sm.id ? 'border-brand bg-brand text-white font-bold shadow-sm' : 'border-slate-200 bg-slate-50 text-slate-700 font-semibold'}">
              <div>Semester ${esc(sm.id)}</div>
              <div class="text-[10px] ${sem.id === sm.id ? 'text-white/85' : 'text-slate-500'}">${esc(sm.shortRange)}</div>
            </button>`).join('')}
        </div>`;
    }

    const tbInst = $('tb-inst');
    if (tbInst) {
      tbInst.innerHTML = `
        <div class="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 text-xs" role="group" aria-label="Pilih Semester">
          <span class="hidden px-2 font-mono text-[11px] font-bold text-slate-500 xl:inline">TA ${esc(sem.tp)}</span>
          <button type="button" data-sem-pick="Ganjil" title="${esc(semGanjil.label)} (${esc(semGanjil.rangeLabel)})" class="rounded-lg px-2.5 py-1 font-bold transition ${sem.id === 'Ganjil' ? 'bg-brand text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}">Ganjil</button>
          <button type="button" data-sem-pick="Genap" title="${esc(semGenap.label)} (${esc(semGenap.rangeLabel)})" class="rounded-lg px-2.5 py-1 font-bold transition ${sem.id === 'Genap' ? 'bg-brand text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}">Genap</button>
        </div>
        ${cfg.logoInstansi ? `<img src="${esc(cfg.logoInstansi)}" alt="Logo Instansi" title="${esc(cfg.instansi)}" class="hidden h-7 w-7 rounded-md border border-slate-200 bg-white object-contain p-0.5 md:block">` : ''}
        ${cfg.logoSekolah ? `<img src="${esc(cfg.logoSekolah)}" alt="Logo Sekolah" title="${esc(cfg.sekolah)}" class="hidden h-7 w-7 rounded-md border border-slate-200 bg-white object-contain p-0.5 md:block">` : ''}
        <span class="hidden rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 lg:inline-block">${esc(cfg.sekolah)} · <span class="font-mono text-brand">${esc(cfg.kelas)}</span></span>
        ${isBen ? `
          <button type="button" data-open-ben-modal title="Sesi &amp; Sinkronisasi Bendahara" class="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 py-1 pl-2 pr-2.5 text-left shadow-sm transition hover:bg-amber-100/80">
            ${icon('wallet', 'h-3.5 w-3.5 text-amber-700')}
            <span class="max-w-[10rem] truncate text-xs font-bold text-amber-950">${esc(benName)} (Bendahara)</span>
          </button>` : `
          <button type="button" data-open-teacher-modal title="Pengaturan & Profil Guru" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 text-left shadow-sm transition hover:border-slate-300 hover:bg-slate-50">
            ${teacherAvatarHTML(cfg, 'h-7 w-7', 'text-[11px]')}
            <span class="max-w-[9rem] truncate text-xs font-bold text-slate-800">${esc(cfg.namaWali)}</span>
          </button>`}`;
    }

    TW.UI.refreshIcons();
    updateBadges();
  }

  function updateBadges() {
    const role = TW.Auth.getSession()?.role;
    const isBen = role === 'bendahara';
    const k = TW.Engine.kpis();

    const n = isBen ? 0 : (k.curhatBaruAll ?? TW.DB.all('curhatInbox').filter((c) => c.status === 'Baru').length);
    document.querySelectorAll('[data-badge]').forEach((b) => {
      b.textContent = n > 9 ? '9+' : n;
      b.hidden = n === 0;
    });

    const kp = k.kasPending || 0;
    document.querySelectorAll('[data-kas-badge]').forEach((b) => {
      b.textContent = kp > 9 ? '9+' : kp;
      b.hidden = kp === 0;
    });

    const needAtt = !isBen && k.isTodayInSemester && k.totalAktif > 0 && k.presensiTerisi === 0;
    document.querySelectorAll('[data-att-warn]').forEach((dot) => {
      dot.hidden = !needAtt;
    });
  }

  function setActive() {
    const activeKey = getActiveNavKey();
    document.querySelectorAll('[data-nav-key]').forEach((b) => {
      b.classList.toggle('active', b.dataset.navKey === activeKey);
    });
    document.querySelectorAll('#bottom-nav [data-route]').forEach((b) => {
      const match = b.dataset.navKey ? b.dataset.navKey === activeKey : b.dataset.route === app.route;
      b.classList.toggle('active', match);
    });

    const activeItem = ALL_ITEMS.find((it) => it.key === activeKey) || ALL_ITEMS.find((it) => it.id === app.route);
    document.querySelectorAll('[data-acc-group]').forEach((box) => {
      const has = activeItem?.groupId === box.dataset.accGroup;
      box.classList.toggle('has-active', has);
      if (has && !box.classList.contains('is-open')) {
        setGroupOpen(box.dataset.accGroup, true, { persist: false });
      }
    });

    if (activeItem) {
      const t = $('tb-title'); if (t) t.textContent = activeItem.short || activeItem.label;
      const g = $('tb-group'); if (g) g.textContent = activeItem.group || 'Beranda';
      const c = $('tb-crumb'); if (c) c.textContent = activeItem.label;
    }
  }

  app.navigate = (route, params = {}) => {
    app.params = params;
    if (location.hash === '#/' + route) app.render();
    else location.hash = '#/' + route;
  };

  app.render = (overrideParams) => {
    const session = TW.Auth.getSession();
    if (!session || !isStaffRole(session.role)) return;
    const isBen = session.role === 'bendahara';
    const fallbackRoute = isBen ? 'kas' : 'dashboard';
    const wanted = (location.hash.replace(/^#\//, '') || fallbackRoute);
    if (isBen) {
      app.route = 'kas';
    } else {
      app.route = TW.Views[wanted] ? wanted : 'dashboard';
    }
    const params = { ...(app.params || {}), ...(overrideParams || {}) };
    app.params = {};

    const holder = $('view');
    const root = document.createElement('div');
    root.id = 'view';
    holder.replaceWith(root);
    try {
      TW.Views[app.route].render(root, params);
    } catch (err) {
      console.error(err);
      root.innerHTML = `<div class="card p-6 text-sm text-red-700">Terjadi kendala saat memuat halaman: ${esc(err.message)}</div>`;
    }
    document.title = `${TW.Views[app.route].title} · TerasWali`;
    setActive();
    updateBadges();
    TW.UI.refreshIcons();
    if (!params.keepScroll) window.scrollTo({ top: 0 });
  };

  app.updateBadges = updateBadges;
  app.refreshShell = refreshShell;
  app.applyTheme = applyTheme;
  app.switchSemester = switchSemester;

  async function pullAdminCloudData({ notifyEmpty = false } = {}) {
    if (TW.Config?.SYNC_ON_LOAD === false || !TW.DB.getSettings().apiUrl) return;
    try {
      const res = await TW.DB.syncFromGoogleSheets();
      const sessRole = TW.Auth.getSession()?.role;
      if (res.ok && (res.updated || res.empty === false)) {
        if (isStaffRole(sessRole)) {
          refreshShell();
          app.render({ keepScroll: true });
        }
      } else if (res.ok && res.empty && notifyEmpty && isStaffRole(sessRole)) {
        TW.UI.toast(
          sessRole === 'bendahara'
            ? 'Data peserta didik di server masih kosong. Hubungi Wali Kelas untuk menyinkronkan Data Induk Siswa ke server.'
            : 'Data peserta didik pada Google Sheets masih kosong. Buka Pengaturan → Akun & Koneksi Server lalu tekan "Simpan Data ke Server" agar Portal Siswa dan Bendahara dapat digunakan.',
          'warn'
        );
      }
    } catch (e) {
      const msg = String(e?.message || '');
      if (msg.includes('AUTH_REQUIRED')) {
        TW.UI.toast('Sesi server telah berakhir. Silakan masuk kembali untuk menyinkronkan data.', 'warn');
        logout();
        return;
      }
      console.warn('[TerasWali] Sinkronisasi server tertunda (menggunakan salinan lokal):', msg);
    }
  }

  function logout() {
    const sess = TW.Auth.getSession();
    if (isStaffRole(sess?.role)) TW.DB.logoutAdminSession();
    TW.Auth.clear();
    location.hash = '';
    start();
  }

  function start(evt = {}) {
    const session = TW.Auth.getSession();
    const cfg = TW.DB.getSettings();
    applyTheme(cfg);
    const auth = $('auth-root'), admin = $('admin-root'), siswa = $('student-root');
    [auth, admin, siswa].forEach((el) => { el.hidden = true; el.innerHTML = ''; });
    document.title = 'TerasWali';

    const validRemoteSiswa = session?.role === 'siswa' && session.mode === 'remote' && session.portalData?.student;
    const validLocalSiswa = session?.role === 'siswa' && session.mode !== 'remote' && TW.DB.student(session.studentId);

    if (isStaffRole(session?.role)) {
      admin.hidden = false;
      buildShell();
      app.render();
      if (evt?.justLoggedIn) {
        pullAdminCloudData({ notifyEmpty: true });
        if (evt.isDefaultPassword) {
          TW.UI.toast(
            session.role === 'bendahara'
              ? 'Anda masih memakai kata sandi bawaan Bendahara. Mintalah Wali Kelas memperbarui kata sandi melalui menu Pengaturan.'
              : 'Anda masih memakai kata sandi bawaan. Segera ubah kata sandi melalui menu Pengaturan → Akun & Koneksi Server.',
            'warn'
          );
        }
      }
    } else if (validRemoteSiswa || validLocalSiswa) {
      siswa.hidden = false;
      TW.StudentMode.render(siswa, session, { onLogout: logout });
      window.scrollTo({ top: 0 });
    } else {
      TW.Auth.clear();
      auth.hidden = false;
      TW.Auth.renderLogin(auth, start);
    }
    TW.UI.refreshIcons();
  }

  window.addEventListener('hashchange', () => { if (isStaffRole(TW.Auth.getSession()?.role)) app.render(); });

  document.addEventListener('DOMContentLoaded', async () => {
    TW.DB.load();
    start();

    if (TW.Config?.SYNC_ON_LOAD !== false && TW.DB.getSettings().apiUrl) {
      const sess = TW.Auth.getSession();
      if (isStaffRole(sess?.role)) {
        await pullAdminCloudData();
      } else if (!sess) {
        try {
          const res = await TW.DB.syncPublicMeta();
          if (res.ok && res.changed && !TW.Auth.getSession()) {
            const inputs = ['au-user', 'au-pin', 'au-ben-user', 'au-ben-pass', 'au-siswa-user', 'au-siswa-pass'];
            const onOtherTab = !document.getElementById('sw-admin')?.classList.contains('active');
            const typing = onOtherTab || inputs.some((id) => document.getElementById(id)?.value);
            if (!typing) start();
          }
        } catch (_) {}
      }
    }
  });

  return app;
})();
