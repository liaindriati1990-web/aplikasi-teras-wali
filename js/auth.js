/* TerasWali — Auth: Halaman Masuk Berbasis Autentikasi Server & Isolasi Peran Pengguna */
window.TW = window.TW || {};

TW.Auth = (() => {
  const C = TW.Config || {};
  const SESSION_KEY = C.STORAGE_KEYS?.SESSION || 'teraswali_session';
  const LOCK_KEY = C.STORAGE_KEYS?.LOCKOUT || 'teraswali_auth_lock';
  const MAX_TRIES = C.MAX_LOGIN_TRIES || 5;
  const LOCK_MS = C.LOCKOUT_MS || 30000;

  const getSession = () => {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch (_) { return null; }
  };
  const setSession = (s) => sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
  const clear = () => sessionStorage.removeItem(SESSION_KEY);

  function readLocks() {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCK_KEY)) || {};
      return {
        admin: { n: Number(raw.admin?.n) || 0, until: Number(raw.admin?.until) || 0 },
        bendahara: { n: Number(raw.bendahara?.n) || 0, until: Number(raw.bendahara?.until) || 0 },
        siswa: { n: Number(raw.siswa?.n) || 0, until: Number(raw.siswa?.until) || 0 },
      };
    } catch (_) {
      return {
        admin: { n: 0, until: 0 },
        bendahara: { n: 0, until: 0 },
        siswa: { n: 0, until: 0 },
      };
    }
  }

  function writeLocks(locks) {
    try { localStorage.setItem(LOCK_KEY, JSON.stringify(locks)); } catch (_) {}
  }

  function lockLeft(kind) {
    const locks = readLocks();
    const left = Math.ceil(((locks[kind]?.until || 0) - Date.now()) / 1000);
    return left > 0 ? left : 0;
  }

  function recordFail(kind) {
    const locks = readLocks();
    const t = locks[kind] || (locks[kind] = { n: 0, until: 0 });
    t.n++;
    if (t.n >= MAX_TRIES) {
      t.until = Date.now() + LOCK_MS;
      t.n = 0;
    }
    writeLocks(locks);
  }

  function resetFail(kind) {
    const locks = readLocks();
    locks[kind] = { n: 0, until: 0 };
    writeLocks(locks);
  }

  function renderLogin(root, onSuccess) {
    const { esc } = TW.Utils;
    const { icon, brandCrestSVG } = TW.UI;
    const DB = TW.DB;
    const cfg = DB.getSettings();
    const benDisabled = cfg.bendaharaEnabled === false || String(cfg.bendaharaEnabled).toLowerCase() === 'false';

    const logosHTML = (cfg.logoInstansi || cfg.logoSekolah)
      ? `<div class="flex items-center gap-3">
          ${cfg.logoInstansi ? `<div class="flex h-12 w-12 items-center justify-center rounded-xl bg-white/95 p-1.5 shadow-sm"><img src="${esc(cfg.logoInstansi)}" alt="Logo Instansi" class="max-h-full max-w-full object-contain"></div>` : ''}
          ${cfg.logoSekolah ? `<div class="flex h-12 w-12 items-center justify-center rounded-xl bg-white/95 p-1.5 shadow-sm"><img src="${esc(cfg.logoSekolah)}" alt="Logo Sekolah" class="max-h-full max-w-full object-contain"></div>` : ''}
        </div>`
      : brandCrestSVG('h-11 w-11');

    root.innerHTML = `
      <div class="min-h-screen lg:grid lg:grid-cols-12">
        <aside class="auth-hero relative hidden flex-col justify-between p-10 text-slate-200 lg:col-span-7 lg:flex xl:p-14">
          <div class="flex items-center justify-between gap-4">
            <div class="flex items-center gap-3.5">
              ${logosHTML}
              <div>
                <div class="text-lg font-extrabold tracking-tight text-white">Teras<span style="color:var(--brand-accent-light)">Wali</span></div>
                <div class="text-xs text-slate-400">Sistem Administrasi &amp; Pembinaan Kelas</div>
              </div>
            </div>
            <span class="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-xs text-slate-200">${esc(cfg.tahunAjaran || '2026/2027')}</span>
          </div>

          <div class="my-auto max-w-xl py-10">
            ${cfg.instansi ? `<div class="mb-2 text-xs font-bold uppercase tracking-widest" style="color:var(--brand-accent-light)">${esc(cfg.instansi)}</div>` : ''}
            <h1 class="text-3xl font-extrabold leading-tight text-white xl:text-4xl">${esc(cfg.sekolah)}</h1>
            <p class="mt-3 text-base leading-relaxed text-slate-300">
              Sistem informasi terpadu pengelolaan presensi, pembinaan peserta didik, administrasi uang kas kelas, komunikasi wali murid, serta tugas <b>Guru Wali</b> dalam satu basis data induk.
            </p>

            <div class="mt-8 grid gap-3 sm:grid-cols-3">
              <div class="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
                <div class="mb-2 inline-flex rounded-lg bg-white/10 p-2" style="color:var(--brand-accent-light)">${icon('database', 'h-4 w-4')}</div>
                <div class="text-xs font-bold text-white">Basis Data Terpadu</div>
                <div class="mt-1 text-xs leading-relaxed text-slate-400">Pengelolaan data induk peserta didik terpusat berdasarkan NISN.</div>
              </div>
              <div class="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
                <div class="mb-2 inline-flex rounded-lg bg-amber-500/15 p-2 text-amber-300">${icon('wallet', 'h-4 w-4')}</div>
                <div class="text-xs font-bold text-white">Kas Kelas Transparan</div>
                <div class="mt-1 text-xs leading-relaxed text-slate-400">Pencatatan iuran &amp; pengeluaran bersama Bendahara dengan pengawasan Wali Kelas.</div>
              </div>
              <div class="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
                <div class="mb-2 inline-flex rounded-lg bg-sky-500/15 p-2 text-sky-300">${icon('award', 'h-4 w-4')}</div>
                <div class="text-xs font-bold text-white">Tugas Guru Wali</div>
                <div class="mt-1 text-xs leading-relaxed text-slate-400">Mendukung pelaporan sesuai Permendikdasmen No. 11 Tahun 2025.</div>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-slate-400">
            <div class="flex items-center gap-3">
              ${TW.UI.teacherAvatarHTML(cfg, 'h-9 w-9', 'text-xs')}
              <div>
                <div class="font-bold text-slate-100">${esc(cfg.namaWali)}</div>
                <div class="text-xs text-slate-400">Wali Kelas ${esc(cfg.kelas)}</div>
              </div>
            </div>
            ${cfg.alamatSekolah ? `<span class="text-slate-400">${esc(cfg.alamatSekolah)}</span>` : ''}
          </div>
        </aside>

        <section class="flex min-h-screen flex-col justify-center bg-[#F3F5F8] px-4 py-8 sm:px-8 lg:col-span-5 lg:bg-white lg:px-10 xl:px-14">
          <div class="mx-auto w-full max-w-md">
            <div class="mb-6 flex items-center gap-3 lg:hidden">
              ${cfg.logoSekolah
                ? `<img src="${esc(cfg.logoSekolah)}" alt="Logo Sekolah" class="h-11 w-11 rounded-xl border border-slate-200 bg-white object-contain p-1">`
                : brandCrestSVG('h-11 w-11')}
              <div class="min-w-0">
                <div class="text-lg font-extrabold leading-tight text-slate-900">Teras<span class="text-brand">Wali</span></div>
                <div class="truncate text-xs text-slate-600">${esc(cfg.sekolah)} · Kelas ${esc(cfg.kelas)}</div>
              </div>
            </div>

            <div class="mb-5">
              <h2 class="text-2xl font-extrabold text-slate-900">Masuk ke Sistem</h2>
              <p class="mt-1 text-sm text-slate-600">Pilih peran dan masukkan kredensial sesuai hak akses pengguna.</p>
            </div>

            <div class="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-slate-200/75 p-1" role="tablist" aria-label="Jenis Pengguna">
              <button type="button" id="sw-admin" data-role-tab="admin" class="tab active px-2 text-xs sm:text-[13px]" role="tab" aria-selected="true">
                ${icon('shield-check', 'h-4 w-4 shrink-0')} <span class="truncate">Wali Kelas</span>
              </button>
              <button type="button" id="sw-bendahara" data-role-tab="bendahara" class="tab px-2 text-xs sm:text-[13px]" role="tab" aria-selected="false">
                ${icon('wallet', 'h-4 w-4 shrink-0')} <span class="truncate">Bendahara</span>
              </button>
              <button type="button" id="sw-siswa" data-role-tab="siswa" class="tab px-2 text-xs sm:text-[13px]" role="tab" aria-selected="false">
                ${icon('graduation-cap', 'h-4 w-4 shrink-0')} <span class="truncate">Portal Siswa</span>
              </button>
            </div>

            <div class="card p-5 lg:border-slate-200/90 lg:p-6">
              <form id="au-admin" class="space-y-4" autocomplete="on" novalidate>
                <div>
                  <label class="label" for="au-user">Nama Pengguna Wali Kelas</label>
                  <div class="relative">
                    <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('user', 'h-4 w-4')}</span>
                    <input class="input pl-9" id="au-user" name="username" type="text" autocomplete="username" placeholder="Masukkan nama pengguna" autofocus>
                  </div>
                </div>
                <div>
                  <label class="label" for="au-pin">Kata Sandi</label>
                  <div class="relative">
                    <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('lock', 'h-4 w-4')}</span>
                    <input class="input pl-9 pr-10" id="au-pin" name="password" type="password" autocomplete="current-password" maxlength="32" placeholder="Masukkan kata sandi">
                    <button type="button" data-toggle-pw="#au-pin" class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Tampilkan kata sandi">
                      ${icon('eye', 'h-4 w-4')}
                    </button>
                  </div>
                </div>
                <p id="au-pin-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
                <button class="btn btn-primary w-full py-2.5" id="au-admin-btn" type="submit">${icon('arrow-right-to-line', 'h-4 w-4')} Masuk sebagai Wali Kelas</button>
              </form>

              <form id="au-bendahara" class="hidden space-y-4" autocomplete="on" novalidate>
                <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600">
                  <b>Akses Khusus Keuangan Kelas:</b> Bendahara dapat mencatat iuran siswa, pemasukan, pengeluaran, dan mengajukan tutup buku bulanan. Data konseling &amp; pembinaan siswa tetap terlindungi.
                </div>
                ${benDisabled ? `
                  <div class="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900">
                    Akses login Bendahara Kelas saat ini dinonaktifkan oleh Wali Kelas.
                  </div>` : ''}
                <div>
                  <label class="label" for="au-ben-user">Nama Pengguna Bendahara</label>
                  <div class="relative">
                    <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('user', 'h-4 w-4')}</span>
                    <input class="input pl-9" id="au-ben-user" name="benUsername" type="text" autocomplete="username" placeholder="Contoh: bendahara">
                  </div>
                </div>
                <div>
                  <label class="label" for="au-ben-pass">Kata Sandi Bendahara</label>
                  <div class="relative">
                    <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('lock', 'h-4 w-4')}</span>
                    <input class="input pl-9 pr-10" id="au-ben-pass" name="benPassword" type="password" autocomplete="current-password" maxlength="32" placeholder="Masukkan kata sandi bendahara">
                    <button type="button" data-toggle-pw="#au-ben-pass" class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Tampilkan kata sandi bendahara">
                      ${icon('eye', 'h-4 w-4')}
                    </button>
                  </div>
                </div>
                <p id="au-ben-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
                <button class="btn btn-primary w-full py-2.5" id="au-ben-btn" type="submit" ${benDisabled ? 'disabled' : ''}>${icon('wallet', 'h-4 w-4')} Masuk sebagai Bendahara</button>
              </form>

              <form id="au-siswa" class="hidden space-y-4" autocomplete="off" novalidate>
                <div>
                  <label class="label" for="au-siswa-user">Identitas Siswa (Username, NISN, atau Nama Lengkap)</label>
                  <div class="relative">
                    <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('user', 'h-4 w-4')}</span>
                    <input class="input pl-9" id="au-siswa-user" type="text" placeholder="Masukkan username, NISN, atau nama lengkap">
                  </div>
                </div>
                <div>
                  <label class="label" for="au-siswa-pass">Kata Sandi / Kode Akses</label>
                  <div class="relative">
                    <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${icon('key-round', 'h-4 w-4')}</span>
                    <input class="input pl-9 pr-10" id="au-siswa-pass" type="password" maxlength="16" placeholder="Masukkan kata sandi atau kode akses">
                    <button type="button" data-toggle-pw="#au-siswa-pass" class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Tampilkan kode akses">
                      ${icon('eye', 'h-4 w-4')}
                    </button>
                  </div>
                </div>
                <p id="au-siswa-err" class="hidden rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert"></p>
                <button class="btn btn-primary w-full py-2.5" id="au-siswa-btn" type="submit">${icon('log-in', 'h-4 w-4')} Masuk Portal Siswa</button>
              </form>
            </div>

            <p class="mt-5 text-center text-xs text-slate-500 lg:hidden">${esc(cfg.sekolah)} · ${esc(cfg.tahunAjaran || '')}</p>
          </div>
        </section>
      </div>`;

    const $ = (q) => root.querySelector(q);
    const showErr = (id, msg) => {
      const el = $(id);
      el.textContent = msg;
      el.classList.remove('hidden');
    };
    const hideErr = (id) => $(id)?.classList.add('hidden');

    root.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inp = $(btn.dataset.togglePw);
        if (!inp) return;
        const nextType = inp.type === 'password' ? 'text' : 'password';
        inp.type = nextType;
        btn.innerHTML = icon(nextType === 'password' ? 'eye' : 'eye-off', 'h-4 w-4');
        TW.UI.refreshIcons();
      });
    });

    const forms = { admin: '#au-admin', bendahara: '#au-bendahara', siswa: '#au-siswa' };
    const tabs = { admin: '#sw-admin', bendahara: '#sw-bendahara', siswa: '#sw-siswa' };
    const focusMap = { admin: '#au-user', bendahara: '#au-ben-user', siswa: '#au-siswa-user' };

    const swap = (targetRole) => {
      Object.keys(forms).forEach((k) => {
        $(forms[k])?.classList.toggle('hidden', k !== targetRole);
        const tb = $(tabs[k]);
        if (tb) {
          tb.classList.toggle('active', k === targetRole);
          tb.setAttribute('aria-selected', String(k === targetRole));
        }
      });
      hideErr('#au-pin-err');
      hideErr('#au-ben-err');
      hideErr('#au-siswa-err');
      setTimeout(() => $(focusMap[targetRole])?.focus(), 30);
    };

    root.querySelectorAll('[data-role-tab]').forEach((btn) => {
      btn.addEventListener('click', () => swap(btn.dataset.roleTab));
    });

    $('#au-admin').addEventListener('submit', async (e) => {
      e.preventDefault();
      hideErr('#au-pin-err');
      const wait = lockLeft('admin');
      if (wait) return showErr('#au-pin-err', `Terlalu banyak percobaan gagal. Silakan coba kembali dalam ${wait} detik.`);
      const user = $('#au-user').value.trim();
      const pass = $('#au-pin').value;
      if (!user || !pass) return showErr('#au-pin-err', 'Nama pengguna dan kata sandi wajib diisi.');

      const btn = $('#au-admin-btn');
      btn.disabled = true;
      try {
        const res = await DB.authenticateAdmin(user, pass);
        resetFail('admin');
        setSession({
          role: 'admin',
          username: res.username,
          mode: res.mode,
          adminToken: res.adminToken || '',
        });
        onSuccess({ role: 'admin', justLoggedIn: true, isDefaultPassword: !!res.isDefaultPassword });
      } catch (ex) {
        const msg = String(ex?.message || '');
        const isInfraErr = /Koneksi ke Google Apps Script gagal|versi lama|masih menjalankan kode|Respons server|kode status HTTP|akhiran "\/dev"/i.test(msg);
        if (!isInfraErr) {
          recordFail('admin');
          $('#au-pin').value = '';
        }
        const leftNow = isInfraErr ? 0 : lockLeft('admin');
        showErr('#au-pin-err', leftNow
          ? `Akses dikunci sementara selama ${leftNow} detik akibat percobaan gagal berulang.`
          : (msg || 'Nama pengguna atau kata sandi tidak sesuai.'));
      } finally {
        btn.disabled = false;
      }
    });

    $('#au-bendahara').addEventListener('submit', async (e) => {
      e.preventDefault();
      hideErr('#au-ben-err');
      const wait = lockLeft('bendahara');
      if (wait) return showErr('#au-ben-err', `Terlalu banyak percobaan gagal. Silakan coba kembali dalam ${wait} detik.`);
      const user = $('#au-ben-user').value.trim();
      const pass = $('#au-ben-pass').value;
      if (!user || !pass) return showErr('#au-ben-err', 'Nama pengguna dan kata sandi Bendahara wajib diisi.');

      const btn = $('#au-ben-btn');
      btn.disabled = true;
      try {
        const res = await DB.authenticateBendahara(user, pass);
        resetFail('bendahara');
        setSession({
          role: 'bendahara',
          username: res.username,
          displayName: res.displayName,
          mode: res.mode,
          bendaharaToken: res.bendaharaToken || '',
        });
        onSuccess({ role: 'bendahara', justLoggedIn: true, isDefaultPassword: !!res.isDefaultPassword });
      } catch (ex) {
        const msg = String(ex?.message || '');
        const isInfraErr = /Koneksi ke Google Apps Script gagal|versi lama|masih menjalankan kode|Respons server|kode status HTTP|akhiran "\/dev"|dinonaktifkan/i.test(msg);
        if (!isInfraErr) {
          recordFail('bendahara');
          $('#au-ben-pass').value = '';
        }
        const leftNow = isInfraErr ? 0 : lockLeft('bendahara');
        showErr('#au-ben-err', leftNow
          ? `Akses dikunci sementara selama ${leftNow} detik akibat percobaan gagal berulang.`
          : (msg || 'Nama pengguna atau kata sandi Bendahara tidak sesuai.'));
      } finally {
        btn.disabled = false;
      }
    });

    $('#au-siswa').addEventListener('submit', async (e) => {
      e.preventDefault();
      hideErr('#au-siswa-err');
      const wait = lockLeft('siswa');
      if (wait) return showErr('#au-siswa-err', `Terlalu banyak percobaan gagal. Silakan coba kembali dalam ${wait} detik.`);

      const ident = $('#au-siswa-user').value.trim();
      const secret = $('#au-siswa-pass').value.trim();
      if (!ident || !secret) return showErr('#au-siswa-err', 'Identitas peserta didik dan kode akses wajib diisi.');

      const btn = $('#au-siswa-btn');
      btn.disabled = true;
      try {
        const res = await DB.authenticateStudent(ident, secret);
        resetFail('siswa');
        setSession({
          role: 'siswa',
          studentId: res.student.id,
          mode: res.mode,
          studentToken: res.studentToken || '',
          portalData: res.mode === 'remote' ? {
            student: res.student,
            attendance: res.attendance,
            curhat: res.curhat,
            kas: res.kas || null,
          } : null,
        });
        onSuccess({ role: 'siswa', justLoggedIn: true });
      } catch (ex) {
        const msg = String(ex?.message || '');
        const isInfraErr = /belum tersedia pada server|belum tersinkron|Koneksi ke Google Apps Script gagal|versi lama|Respons server|kode status HTTP|akhiran "\/dev"/i.test(msg);
        if (!isInfraErr) {
          recordFail('siswa');
          $('#au-siswa-pass').value = '';
        }
        const leftNow = isInfraErr ? 0 : lockLeft('siswa');
        showErr('#au-siswa-err', leftNow
          ? `Akses dikunci sementara selama ${leftNow} detik akibat percobaan gagal berulang.`
          : (msg || 'Identitas peserta didik atau kode akses tidak sesuai.'));
      } finally {
        btn.disabled = false;
      }
    });
  }

  return { getSession, setSession, clear, renderLogin };
})();
