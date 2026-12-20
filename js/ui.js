/* TerasWali — UI: komponen antarmuka, modal, notifikasi, kop surat resmi, & pengolah foto */
window.TW = window.TW || {};

TW.UI = (() => {
  const { esc, fmtLongDate, today, initials } = TW.Utils;

  const icon = (name, cls = 'h-4 w-4') => `<i data-lucide="${name}" class="${cls}"></i>`;
  const refreshIcons = () => { try { window.lucide && window.lucide.createIcons(); } catch (_) {} };

  const brandCrestSVG = (cls = 'h-6 w-6') => `
    <svg viewBox="0 0 40 40" fill="none" class="${cls}" aria-hidden="true">
      <rect width="40" height="40" rx="10" style="fill:var(--brand-deep, #064E3B)"/>
      <path d="M20 9 7 15.8 20 22.6l10.5-5.5V25H33V15.8L20 9Zm-8 10.9v5.8c0 2.6 3.6 4.9 8 4.9s8-2.3 8-4.9v-5.8L20 24.2l-8-4.3Z" style="fill:var(--brand-accent-light, #34D399)"/>
    </svg>`;

  function teacherAvatarHTML(cfg, sizeCls = 'h-10 w-10', textCls = 'text-xs') {
    if (cfg?.fotoWali) {
      return `<img src="${esc(cfg.fotoWali)}" alt="${esc(cfg.namaWali || 'Foto Guru')}" class="${sizeCls} shrink-0 rounded-xl object-cover ring-2 ring-white/25 shadow-sm">`;
    }
    return `<div class="${sizeCls} ${textCls} flex shrink-0 items-center justify-center rounded-xl font-extrabold text-white shadow-sm" style="background:linear-gradient(135deg,var(--brand),var(--brand-dark))">${esc(initials(cfg?.namaWali || 'WK'))}</div>`;
  }

  function pageHeadHTML({ iconName = 'layout-grid', badge = '', title = '', subtitle = '', actionsHTML = '' } = {}) {
    return `
      <div class="page-head no-print mb-5 p-4 sm:px-5 sm:py-4">
        <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div class="flex items-start gap-3.5">
            <div class="page-head-icon mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
              ${icon(iconName, 'h-5 w-5')}
            </div>
            <div class="min-w-0">
              ${badge ? `<div class="text-xs font-bold uppercase tracking-wider text-brand">${esc(badge)}</div>` : ''}
              <h1 class="text-xl font-extrabold text-slate-900 sm:text-2xl">${esc(title)}</h1>
              ${subtitle ? `<p class="mt-0.5 text-xs text-slate-600 sm:text-sm">${subtitle}</p>` : ''}
            </div>
          </div>
          ${actionsHTML ? `<div class="flex flex-wrap items-center gap-2 shrink-0">${actionsHTML}</div>` : ''}
        </div>
      </div>`;
  }

  function printDoc(orientation = 'landscape') {
    document.body.classList.remove('printing-cards');
    const oldCards = document.getElementById('tw-print-cards');
    if (oldCards) oldCards.remove();
    const mode = orientation === 'portrait' ? 'portrait' : 'landscape';
    let styleEl = document.getElementById('tw-print-orientation');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'tw-print-orientation';
      document.head.appendChild(styleEl);
    }
    const margin = mode === 'portrait' ? '12mm 14mm' : '11mm 12mm';
    styleEl.textContent = `@media print { @page { size: A4 ${mode}; margin: ${margin}; } }`;
    window.print();
  }

  /* ------------------------------ NOTIFIKASI ------------------------------ */
  function toast(message, type = 'success') {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const tones = {
      success: 'border-slate-700 bg-slate-900 text-white',
      error: 'border-red-600 bg-red-600 text-white',
      info: 'border-slate-700 bg-slate-900 text-white',
      warn: 'border-amber-600 bg-amber-600 text-white',
    };
    const icons = {
      success: 'check-circle-2',
      error: 'alert-octagon',
      info: 'info',
      warn: 'alert-triangle',
    };
    const iconTone = type === 'success' ? 'text-emerald-400' : 'text-white';
    const el = document.createElement('div');
    el.className = `toast pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-xl ${tones[type] || tones.info}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `${icon(icons[type] || icons.info, `mt-0.5 h-4 w-4 shrink-0 ${iconTone}`)}<span class="leading-snug">${esc(message)}</span>`;
    root.appendChild(el);
    refreshIcons();
    setTimeout(() => { el.classList.add('toast-out'); setTimeout(() => el.remove(), 240); }, type === 'error' ? 5000 : 2800);
  }

  /* ------------------------------ MODAL ------------------------------ */
  const stack = [];

  function modal({ title = '', body = '', footer = '', size = 'max-w-lg', headerCls = 'band-brand', onClose } = {}) {
    const el = document.createElement('div');
    el.className = 'modal-backdrop no-print';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = `
      <div class="modal-panel ${size}">
        <div class="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 rounded-t-[1.05rem] ${headerCls}">
          <h3 class="text-base font-bold leading-snug text-slate-900">${title}</h3>
          <button type="button" data-close class="rounded-lg p-1.5 text-slate-500 hover:bg-black/5 hover:text-slate-800" aria-label="Tutup">${icon('x', 'h-5 w-5')}</button>
        </div>
        <div class="modal-body flex-1 overflow-y-auto px-5 py-4">${body}</div>
        ${footer ? `<div class="flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50/90 px-5 py-3 rounded-b-[1.05rem]">${footer}</div>` : ''}
      </div>`;
    const api = {
      el,
      $: (sel) => el.querySelector(sel),
      $$: (sel) => [...el.querySelectorAll(sel)],
      close() {
        const i = stack.indexOf(api);
        if (i >= 0) stack.splice(i, 1);
        el.remove();
        if (!stack.length) document.body.classList.remove('modal-open');
        if (onClose) onClose();
      },
    };
    el.addEventListener('mousedown', (e) => { if (e.target === el) api.close(); });
    el.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', api.close));
    document.body.appendChild(el);
    document.body.classList.add('modal-open');
    stack.push(api);
    refreshIcons();
    const first = el.querySelector('input:not([type=hidden]):not([type=file]),select,textarea');
    if (first) setTimeout(() => first.focus(), 50);
    return api;
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stack.length) stack[stack.length - 1].close();
  });

  function confirm({ title = 'Konfirmasi', message = '', confirmText = 'Ya, Lanjutkan', danger = false } = {}) {
    return new Promise((resolve) => {
      let answered = false;
      const done = (v) => { if (!answered) { answered = true; resolve(v); } };
      const m = modal({
        title: esc(title),
        size: 'max-w-sm',
        headerCls: danger ? 'band-rose' : 'band-brand',
        body: `<p class="text-sm leading-relaxed text-slate-600">${message}</p>`,
        footer: `<button type="button" class="btn btn-ghost" data-no>Batal</button>
                 <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${esc(confirmText)}</button>`,
        onClose: () => done(false),
      });
      m.$('[data-no]').addEventListener('click', () => m.close());
      m.$('[data-yes]').addEventListener('click', () => { done(true); m.close(); });
    });
  }

  /* ---------------- PENGOLAH & PEMOTONG FOTO GURU ---------------- */
  function openPhotoCropper({ initialSrc = '', title = 'Unggah dan Sesuaikan Foto Guru' } = {}) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (val) => { if (!done) { done = true; resolve(val); } };

      const m = modal({
        title: `<span class="flex items-center gap-2">${icon('crop', 'h-5 w-5 text-brand')} ${esc(title)}</span>`,
        size: 'max-w-2xl',
        headerCls: 'band-brand',
        body: `
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label class="btn btn-primary btn-sm cursor-pointer">
              ${icon('upload', 'h-3.5 w-3.5')} Pilih Berkas Foto
              <input type="file" id="cp-file" accept="image/*" class="hidden">
            </label>
            <div class="flex flex-wrap gap-1.5" id="cp-tools">
              <button type="button" class="btn btn-ghost btn-sm" data-preset="free" title="Rasio bebas">Bebas</button>
              <button type="button" class="btn btn-ghost btn-sm" data-preset="1:1" title="Rasio persegi 1:1">1:1</button>
              <button type="button" class="btn btn-ghost btn-sm" data-preset="3:4" title="Rasio pasfoto 3:4">3:4</button>
              <button type="button" class="btn btn-ghost btn-sm" data-preset="full" title="Pilih seluruh bidang gambar">Penuh</button>
              <button type="button" class="btn btn-ghost btn-sm" id="cp-rot" title="Putar 90 derajat">${icon('rotate-cw', 'h-3.5 w-3.5')} Putar</button>
            </div>
          </div>

          <div class="crop-stage" id="cp-stage">
            <div id="cp-empty" class="${initialSrc ? 'hidden' : ''} p-8 text-center text-slate-400">
              ${icon('image-plus', 'mx-auto mb-2 h-10 w-10 text-slate-500')}
              <p class="text-sm font-medium text-slate-300">Pilih berkas foto untuk mulai menyesuaikan bidang gambar</p>
              <p class="mt-1 text-xs text-slate-400">Tarik sudut atau sisi bingkai untuk mengatur area pemotongan.</p>
            </div>
            <div class="crop-img-wrap ${initialSrc ? '' : 'hidden'}" id="cp-wrap">
              <img id="cp-img" alt="Sumber Foto">
              <div class="crop-box" id="cp-box">
                ${['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((h) => `<span class="crop-handle" data-h="${h}"></span>`).join('')}
              </div>
            </div>
          </div>

          <div class="mt-3 flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div class="flex items-center gap-3">
              <canvas id="cp-prev" width="64" height="64" class="h-14 w-14 rounded-xl border border-slate-300 bg-white object-cover shadow-sm"></canvas>
              <div class="text-xs">
                <div class="font-bold text-slate-800">Pratinjau Hasil</div>
                <div class="text-slate-600" id="cp-dim">Sesuaikan bingkai pada foto menggunakan delapan titik kendali.</div>
              </div>
            </div>
          </div>`,
        footer: `
          <button type="button" class="btn btn-ghost" data-cancel>Batal</button>
          <button type="button" class="btn btn-primary" id="cp-save" disabled>${icon('check', 'h-4 w-4')} Terapkan Foto</button>`,
        onClose: () => finish(null),
      });

      const img = m.$('#cp-img');
      const wrap = m.$('#cp-wrap');
      const emptyEl = m.$('#cp-empty');
      const boxEl = m.$('#cp-box');
      const prevCanvas = m.$('#cp-prev');
      const saveBtn = m.$('#cp-save');
      const dimLabel = m.$('#cp-dim');

      const rect = { x: 10, y: 10, w: 120, h: 120 };
      let loaded = false;

      function clampRect() {
        const iw = img.clientWidth || 1;
        const ih = img.clientHeight || 1;
        rect.w = Math.max(28, Math.min(iw, rect.w));
        rect.h = Math.max(28, Math.min(ih, rect.h));
        rect.x = Math.max(0, Math.min(iw - rect.w, rect.x));
        rect.y = Math.max(0, Math.min(ih - rect.h, rect.y));
      }

      function renderBox() {
        if (!loaded) return;
        clampRect();
        boxEl.style.left = rect.x + 'px';
        boxEl.style.top = rect.y + 'px';
        boxEl.style.width = rect.w + 'px';
        boxEl.style.height = rect.h + 'px';

        const iw = img.clientWidth || 1;
        const ih = img.clientHeight || 1;
        const sx = (rect.x / iw) * img.naturalWidth;
        const sy = (rect.y / ih) * img.naturalHeight;
        const sw = Math.max(1, (rect.w / iw) * img.naturalWidth);
        const sh = Math.max(1, (rect.h / ih) * img.naturalHeight);
        const pctx = prevCanvas.getContext('2d');
        prevCanvas.width = 96;
        prevCanvas.height = 96;
        pctx.clearRect(0, 0, 96, 96);
        const scale = Math.max(96 / sw, 96 / sh);
        const dw = sw * scale, dh = sh * scale;
        pctx.drawImage(img, sx, sy, sw, sh, (96 - dw) / 2, (96 - dh) / 2, dw, dh);
        dimLabel.textContent = `Dimensi terpilih: ${Math.round(sw)} × ${Math.round(sh)} piksel`;
      }

      function applyPreset(kind) {
        if (!loaded) return;
        const iw = img.clientWidth;
        const ih = img.clientHeight;
        if (kind === 'full' || kind === 'free') {
          const pad = kind === 'full' ? 0 : Math.min(iw, ih) * 0.08;
          rect.x = pad; rect.y = pad;
          rect.w = iw - pad * 2; rect.h = ih - pad * 2;
        } else if (kind === '1:1') {
          const side = Math.min(iw, ih) * 0.82;
          rect.w = side; rect.h = side;
          rect.x = (iw - side) / 2; rect.y = (ih - side) / 2;
        } else if (kind === '3:4') {
          let h = ih * 0.86;
          let w = (h * 3) / 4;
          if (w > iw * 0.86) { w = iw * 0.86; h = (w * 4) / 3; }
          rect.w = w; rect.h = h;
          rect.x = (iw - w) / 2; rect.y = (ih - h) / 2;
        }
        renderBox();
      }

      function loadSrc(src) {
        img.onload = () => {
          loaded = true;
          emptyEl.classList.add('hidden');
          wrap.classList.remove('hidden');
          saveBtn.disabled = false;
          requestAnimationFrame(() => applyPreset('1:1'));
        };
        img.onerror = () => toast('Berkas gambar tidak dapat dimuat.', 'error');
        img.src = src;
      }

      m.$('#cp-file').addEventListener('change', (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        if (!f.type.startsWith('image/')) return toast('Pilih berkas gambar dengan format JPG, PNG, atau WebP.', 'error');
        const r = new FileReader();
        r.onload = () => loadSrc(r.result);
        r.readAsDataURL(f);
        e.target.value = '';
      });

      m.$('#cp-tools').addEventListener('click', (e) => {
        const b = e.target.closest('[data-preset]');
        if (b) applyPreset(b.dataset.preset);
      });

      m.$('#cp-rot').addEventListener('click', () => {
        if (!loaded) return;
        const c = document.createElement('canvas');
        const maxSide = 1000;
        const nw = img.naturalHeight, nh = img.naturalWidth;
        const sc = Math.min(1, maxSide / Math.max(nw, nh));
        c.width = Math.round(nw * sc);
        c.height = Math.round(nh * sc);
        const ctx = c.getContext('2d');
        ctx.translate(c.width / 2, c.height / 2);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(img, -c.height / 2, -c.width / 2, c.height, c.width);
        loadSrc(c.toDataURL('image/jpeg', 0.92));
      });

      let drag = null;
      boxEl.addEventListener('pointerdown', (e) => {
        if (!loaded) return;
        e.preventDefault();
        boxEl.setPointerCapture(e.pointerId);
        const handle = e.target.dataset?.h || 'move';
        drag = {
          handle,
          sx: e.clientX,
          sy: e.clientY,
          orig: { ...rect },
          iw: img.clientWidth,
          ih: img.clientHeight,
        };
      });

      boxEl.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        const o = drag.orig;
        const h = drag.handle;
        const minS = 28;

        if (h === 'move') {
          rect.x = o.x + dx;
          rect.y = o.y + dy;
        } else {
          if (h.includes('e')) rect.w = Math.max(minS, Math.min(drag.iw - o.x, o.w + dx));
          if (h.includes('s')) rect.h = Math.max(minS, Math.min(drag.ih - o.y, o.h + dy));
          if (h.includes('w')) {
            const nx = Math.max(0, Math.min(o.x + o.w - minS, o.x + dx));
            rect.w = o.w + (o.x - nx);
            rect.x = nx;
          }
          if (h.includes('n')) {
            const ny = Math.max(0, Math.min(o.y + o.h - minS, o.y + dy));
            rect.h = o.h + (o.y - ny);
            rect.y = ny;
          }
        }
        renderBox();
      });

      const endDrag = () => { drag = null; };
      boxEl.addEventListener('pointerup', endDrag);
      boxEl.addEventListener('pointercancel', endDrag);

      saveBtn.addEventListener('click', () => {
        if (!loaded) return;
        const iw = img.clientWidth || 1;
        const ih = img.clientHeight || 1;
        const sx = (rect.x / iw) * img.naturalWidth;
        const sy = (rect.y / ih) * img.naturalHeight;
        const sw = Math.max(1, (rect.w / iw) * img.naturalWidth);
        const sh = Math.max(1, (rect.h / ih) * img.naturalHeight);

        const maxOut = 360;
        const scale = Math.min(1, maxOut / Math.max(sw, sh));
        const out = document.createElement('canvas');
        out.width = Math.max(1, Math.round(sw * scale));
        out.height = Math.max(1, Math.round(sh * scale));
        out.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, out.width, out.height);

        const dataUrl = out.toDataURL('image/jpeg', 0.88);
        finish(dataUrl);
        m.close();
      });

      m.$('[data-cancel]').addEventListener('click', () => m.close());
      if (initialSrc) loadSrc(initialSrc);
    });
  }

  /* ------------------------------ BANTUAN FORMULIR ---------------------------- */
  function studentOptions({ selectedId = '', placeholder = '— Pilih peserta didik —', includeAll = false } = {}) {
    const list = includeAll
      ? TW.DB.all('students').sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
      : TW.DB.activeStudents();
    if (!includeAll && selectedId && !list.some((s) => s.id === selectedId)) {
      const sel = TW.DB.student(selectedId);
      if (sel) list.push(sel);
    }
    const opts = list.map((s) =>
      `<option value="${esc(s.id)}" ${s.id === selectedId ? 'selected' : ''}>${esc(s.nama)}${s.status === 'Pindah' ? ' (Pindah)' : ''}</option>`);
    return `<option value="">${esc(placeholder)}</option>${opts.join('')}`;
  }

  function menteeOptions({ selectedId = '', placeholder = '— Pilih peserta didik binaan —', includeAll = false } = {}) {
    const list = includeAll
      ? TW.DB.all('gwProfiles').sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
      : TW.DB.activeMentees();
    if (!includeAll && selectedId && !list.some((m) => m.id === selectedId)) {
      const sel = TW.DB.mentee(selectedId);
      if (sel) list.push(sel);
    }
    const opts = list.map((m) =>
      `<option value="${esc(m.id)}" ${m.id === selectedId ? 'selected' : ''}>${esc(m.nama)} — Kelas ${esc(m.kelas)}${m.status === 'Selesai' ? ' (Selesai)' : ''}</option>`);
    return `<option value="">${esc(placeholder)}</option>${opts.join('')}`;
  }

  const formValues = (form) => Object.fromEntries(new FormData(form).entries());

  const empty = (iconName, text, sub = '') => `
    <div class="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">${icon(iconName, 'h-6 w-6')}</div>
      <p class="text-sm font-semibold text-slate-600">${esc(text)}</p>
      ${sub ? `<p class="max-w-xs text-xs text-slate-500">${esc(sub)}</p>` : ''}
    </div>`;

  const STATUS_CLS = {
    Proses: 'bg-amber-50 text-amber-800 ring-amber-600/25',
    Pantau: 'bg-amber-50 text-amber-800 ring-amber-600/25',
    Berjalan: 'bg-sky-50 text-sky-800 ring-sky-600/25',
    Terencana: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    Selesai: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    Tuntas: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    Terlaksana: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    Baru: 'bg-red-50 text-red-700 ring-red-600/25',
    Ditindaklanjuti: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    Positif: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    Pembinaan: 'bg-amber-50 text-amber-800 ring-amber-600/25',
    Prestasi: 'bg-sky-50 text-sky-800 ring-sky-600/25',
    Aktif: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    Pindah: 'bg-slate-100 text-slate-600 ring-slate-500/20',
    'Prioritas Intensif': 'bg-rose-50 text-rose-700 ring-rose-600/25',
    'Bimbingan Akademik': 'bg-indigo-50 text-indigo-800 ring-indigo-600/25',
    'Bimbingan Sosial-Emosional': 'bg-violet-50 text-violet-800 ring-violet-600/25',
    Mandiri: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    'Minat & Bakat': 'bg-fuchsia-50 text-fuchsia-800 ring-fuchsia-600/25',
    'Karakter & Disiplin': 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    'Sosial-Emosional': 'bg-violet-50 text-violet-800 ring-violet-600/25',
    'Karier & Studi Lanjut': 'bg-sky-50 text-sky-800 ring-sky-600/25',
    Lunas: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    Cicil: 'bg-amber-50 text-amber-800 ring-amber-600/25',
    Bebas: 'bg-sky-50 text-sky-800 ring-sky-600/25',
    Disetujui: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    Menunggu: 'bg-amber-50 text-amber-800 ring-amber-600/25',
    Ditolak: 'bg-red-50 text-red-700 ring-red-600/25',
    Terbuka: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    'Menunggu Verifikasi': 'bg-amber-50 text-amber-800 ring-amber-600/25',
    Terkunci: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    Masuk: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    Keluar: 'bg-rose-50 text-rose-700 ring-rose-600/25',
    Rutin: 'bg-indigo-50 text-indigo-800 ring-indigo-600/25',
    Insidental: 'bg-violet-50 text-violet-800 ring-violet-600/25',
    Ganjil: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
    Genap: 'bg-sky-50 text-sky-800 ring-sky-600/25',
    Tahunan: 'bg-indigo-50 text-indigo-800 ring-indigo-600/25',
  };
  const pill = (text) =>
    `<span class="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${STATUS_CLS[text] || 'bg-slate-100 text-slate-700 ring-slate-300'}">${esc(text)}</span>`;

  const ATT = {
    H: { label: 'Hadir', cls: 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20' },
    S: { label: 'Sakit', cls: 'bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-600/20' },
    I: { label: 'Izin', cls: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20' },
    A: { label: 'Alpa', cls: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20' },
  };
  const attPill = (s) => `<span class="inline-flex min-w-[1.65rem] justify-center rounded px-1.5 py-0.5 font-mono text-xs font-semibold ${ATT[s]?.cls || ''}" title="${ATT[s]?.label || s}">${esc(s)}</span>`;

  function letterheadHTML(cfg, { docTitle = '', docSubtitle = '' } = {}) {
    const leftLogo = cfg.logoInstansi
      ? `<img src="${esc(cfg.logoInstansi)}" alt="Logo Instansi">`
      : `<div class="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[10px] font-semibold text-slate-400">INSTANSI</div>`;
    const rightLogo = cfg.logoSekolah
      ? `<img src="${esc(cfg.logoSekolah)}" alt="Logo Sekolah">`
      : `<div class="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[10px] font-semibold text-slate-400">SEKOLAH</div>`;
    return `
      <div class="kop-surat">
        <div class="flex items-center justify-between gap-4">
          <div class="kop-logo-box">${leftLogo}</div>
          <div class="min-w-0 flex-1 text-center">
            ${cfg.instansi ? `<div class="text-xs font-bold uppercase tracking-wider text-slate-700">${esc(cfg.instansi)}</div>` : ''}
            <div class="mt-0.5 text-lg font-extrabold uppercase tracking-tight text-slate-900">${esc(cfg.sekolah || 'Nama Satuan Pendidikan')}</div>
            ${cfg.npsn ? `<div class="font-mono text-xs font-semibold text-slate-600">NPSN: ${esc(cfg.npsn)}</div>` : ''}
            ${cfg.alamatSekolah ? `<div class="mt-0.5 text-xs text-slate-600">${esc(cfg.alamatSekolah)}</div>` : ''}
          </div>
          <div class="kop-logo-box">${rightLogo}</div>
        </div>
      </div>
      ${docTitle ? `
        <div class="mb-4 text-center">
          <div class="text-sm font-extrabold uppercase tracking-wide text-slate-900">${esc(docTitle)}</div>
          ${docSubtitle ? `<div class="mt-0.5 text-xs text-slate-600">${docSubtitle}</div>` : ''}
        </div>` : ''}`;
  }

  function signatureBlockHTML(cfg, { rightRole = `Wali Kelas ${cfg.kelas || ''}` } = {}) {
    return `
      <div class="mt-8 grid grid-cols-2 gap-8 text-xs text-slate-800">
        <div class="text-center">
          <div>Mengetahui,</div>
          <div class="font-semibold">Kepala Satuan Pendidikan</div>
          <div class="h-16"></div>
          <div class="font-bold underline">${esc(cfg.namaKepsek || '........................................')}</div>
          ${cfg.nipKepsek ? `<div class="font-mono text-xs">NIP. ${esc(cfg.nipKepsek)}</div>` : ''}
        </div>
        <div class="text-center">
          <div>${esc(fmtLongDate(today()))}</div>
          <div class="font-semibold">${esc(rightRole)}</div>
          <div class="h-16"></div>
          <div class="font-bold underline">${esc(cfg.namaWali || '........................................')}</div>
          ${cfg.nipWali ? `<div class="font-mono text-xs">NIP. ${esc(cfg.nipWali)}</div>` : ''}
        </div>
      </div>`;
  }

  function kasSignatureBlockHTML(cfg, { includeKepsek = false } = {}) {
    return `
      <div class="mt-8 grid grid-cols-2 gap-8 text-xs text-slate-800">
        <div class="text-center">
          <div>Mengetahui &amp; Menyetujui,</div>
          <div class="font-semibold">Wali Kelas ${esc(cfg.kelas || '')}</div>
          <div class="h-16"></div>
          <div class="font-bold underline">${esc(cfg.namaWali || '........................................')}</div>
          ${cfg.nipWali ? `<div class="font-mono text-xs">NIP. ${esc(cfg.nipWali)}</div>` : ''}
        </div>
        <div class="text-center">
          <div>${esc(fmtLongDate(today()))}</div>
          <div class="font-semibold">Bendahara Kelas ${esc(cfg.kelas || '')}</div>
          <div class="h-16"></div>
          <div class="font-bold underline">${esc(cfg.namaBendahara || '........................................')}</div>
        </div>
      </div>
      ${includeKepsek ? `
      <div class="mt-6 text-center text-xs text-slate-800">
        <div>Mengetahui,</div>
        <div class="font-semibold">Kepala Satuan Pendidikan</div>
        <div class="h-14"></div>
        <div class="font-bold underline">${esc(cfg.namaKepsek || '........................................')}</div>
        ${cfg.nipKepsek ? `<div class="font-mono text-xs">NIP. ${esc(cfg.nipKepsek)}</div>` : ''}
      </div>` : ''}`;
  }

  return {
    icon, refreshIcons, brandCrestSVG, teacherAvatarHTML, pageHeadHTML, printDoc,
    toast, modal, confirm, openPhotoCropper,
    studentOptions, menteeOptions, formValues, empty, pill, attPill, ATT,
    letterheadHTML, signatureBlockHTML, kasSignatureBlockHTML,
  };
})();
