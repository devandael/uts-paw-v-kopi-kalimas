/* Kopi Kalimas · script.js
   JavaScript + DOM untuk semua halaman. Dimuat di akhir <body>, setelah Bootstrap.
   Tiap halaman punya atribut <body data-halaman="..."> sebagai penanda fungsi yang dijalankan. */
'use strict';

/* ---------- Helper DOM ---------- */
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const kurangiGerak = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Membuat elemen baru: el('p', {class:'x', text:'isi'}, anak1, anak2)
function el(tag, attrs = {}, ...anak) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...anak);
  return node;
}

// Hari & jam saat ini di zona waktu WIB (tidak bergantung zona waktu perangkat)
function waktuWIB() {
  const bagian = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
  }).formatToParts(new Date());
  const p = Object.fromEntries(bagian.map(x => [x.type, x.value]));
  return { hari: p.weekday, jam: +p.hour, menit: +p.minute };
}

/* ---------- 1. Beranda: sapaan sesuai jam + angka statistik yang berhitung ---------- */
function initBeranda() {
  const lead = $('.hero-text .lead');
  if (lead) {
    const { jam } = waktuWIB();
    const sapa = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
    lead.before(el('p', { class: 'greeting', text: `${sapa}! Sudah ngopi hari ini?` }));
  }

  const angka = $$('.stat[data-target]');
  if (kurangiGerak || !('IntersectionObserver' in window)) return; // teks asli tetap tampil

  const hitung = node => {
    const target = parseFloat(node.dataset.target);
    const des = +node.dataset.desimal || 0;
    const akhiran = node.dataset.akhiran || '';
    const mulai = performance.now();
    const langkah = now => {
      const t = Math.min((now - mulai) / 1200, 1);
      const nilai = target * (1 - Math.pow(1 - t, 3)); // easing keluar
      node.textContent = nilai.toLocaleString('id-ID', { minimumFractionDigits: des, maximumFractionDigits: des }) + akhiran;
      if (t < 1) requestAnimationFrame(langkah);
    };
    requestAnimationFrame(langkah);
  };

  const pengamat = new IntersectionObserver((entri, o) => {
    entri.forEach(e => {
      if (e.isIntersecting) { hitung(e.target); o.unobserve(e.target); }
    });
  }, { threshold: 0.6 });
  angka.forEach(a => pengamat.observe(a));
}

/* ---------- 2. Menu: cari, filter kategori, urutkan harga ---------- */
function initKatalog() {
  const galeri = $('.gallery');
  if (!galeri) return;
  const kartu = $$('.gallery > .card');
  const urutanAsli = [...kartu];
  let kategori = 'semua';

  // Kontrol dibuat lewat DOM, lalu disisipkan di atas galeri
  const cari = el('input', { class: 'form-control', id: 'cari-menu', type: 'search', placeholder: 'Cari menu…', autocomplete: 'off' });
  const labelCari = el('label', { class: 'visually-hidden', for: 'cari-menu', text: 'Cari menu' });
  const urut = el('select', { class: 'form-select', id: 'urut-menu', 'aria-label': 'Urutkan menu' },
    ...[['asli', 'Urutan awal'], ['murah', 'Harga termurah'], ['mahal', 'Harga termahal']]
      .map(([v, t]) => el('option', { value: v, text: t })));
  const grup = el('div', { class: 'btn-group', role: 'group', 'aria-label': 'Filter kategori' });
  const tombol = [['semua', 'Semua'], ['minuman', 'Minuman'], ['makanan', 'Makanan']].map(([k, t]) =>
    el('button', { class: 'btn btn-outline-primary' + (k === 'semua' ? ' active' : ''), type: 'button',
      'aria-pressed': String(k === 'semua'), 'data-kategori': k, text: t }));
  grup.append(...tombol);
  const bar = el('div', { class: 'filter-bar', role: 'search' }, labelCari, cari, grup, urut);
  const status = el('p', { class: 'mb-3', role: 'status' });
  const kosong = el('p', { class: 'alert alert-warning', hidden: '', text: 'Menu tidak ditemukan. Coba kata kunci lain.' });
  galeri.before(bar, status, kosong);

  const harga = k => parseInt($('.price', k).textContent.replace(/\D/g, ''), 10);

  function terapkan() {
    const kata = cari.value.trim().toLowerCase();
    let tampil = 0;
    kartu.forEach(k => {
      const cocok = (kategori === 'semua' || k.dataset.kategori === kategori)
        && $('.card-title', k).textContent.toLowerCase().includes(kata);
      k.hidden = !cocok;
      if (cocok) tampil++;
    });
    const urutan = urut.value === 'murah' ? [...kartu].sort((a, b) => harga(a) - harga(b))
      : urut.value === 'mahal' ? [...kartu].sort((a, b) => harga(b) - harga(a))
      : urutanAsli;
    galeri.append(...urutan); // memindahkan elemen yang sudah ada = mengurutkan ulang
    status.textContent = `Menampilkan ${tampil} dari ${kartu.length} menu.`;
    kosong.hidden = tampil > 0;
  }

  grup.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    kategori = b.dataset.kategori;
    tombol.forEach(t => {
      const aktif = t === b;
      t.classList.toggle('active', aktif);
      t.setAttribute('aria-pressed', String(aktif));
    });
    terapkan();
  });
  cari.addEventListener('input', terapkan);
  urut.addEventListener('change', terapkan);
  terapkan();
}

/* ---------- 3. Reservasi: tanggal minimal, penghitung karakter, pesan validasi per isian ---------- */
function initReservasi() {
  const form = $('form[action="terima-kasih.html"]');
  if (!form) return;

  // Tanggal paling awal = hari ini bila sudah lewat batas awal di HTML
  const tgl = $('#tanggal');
  const sekarang = new Date();
  const hariIni = new Date(sekarang.getTime() - sekarang.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  if (hariIni > tgl.min) {
    tgl.min = hariIni;
    $('#h-tanggal').textContent = 'Pilih tanggal mulai hari ini, ' +
      sekarang.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) + '.';
  }

  // Penghitung karakter catatan
  const catatan = $('#catatan');
  const bantuan = $('#h-catatan');
  const perbarui = () => { bantuan.textContent = `Maksimal 200 karakter. Terpakai ${catatan.value.length}/200.`; };
  catatan.addEventListener('input', perbarui);
  perbarui();

  // Pesan validasi berbahasa Indonesia, dibaca dari objek ValidityState
  const pesan = f => {
    const v = f.validity;
    if (v.valueMissing) return 'Wajib diisi.';
    if (v.typeMismatch) return 'Format email tidak valid.';
    if (v.tooShort) return `Minimal ${f.minLength} karakter.`;
    if (v.patternMismatch) return 'Nomor HP diawali 0 dan terdiri dari 10–13 angka.';
    if (v.rangeUnderflow || v.rangeOverflow) return `Isi antara ${f.min} dan ${f.max}.`;
    if (v.stepMismatch) return 'Pilih jam kelipatan 30 menit.';
    return f.validationMessage;
  };

  $$('input:not([type=radio]):not([type=checkbox]), select, textarea', form).forEach(f => {
    const err = el('div', { class: 'field-error', id: `e-${f.id}`, hidden: '' });
    $(`#h-${f.id}`).after(err);
    f.setAttribute('aria-describedby', `${f.getAttribute('aria-describedby')} ${err.id}`);

    const cek = () => {
      f.setCustomValidity('');
      const msg = f.validity.valid ? '' : pesan(f);
      f.setCustomValidity(msg); // gelembung validasi browser ikut memakai pesan ini
      err.textContent = msg;
      err.hidden = !msg;
      f.setAttribute('aria-invalid', String(!!msg));
    };
    f.addEventListener('blur', () => { f.dataset.sudah = '1'; cek(); });
    f.addEventListener('input', () => { if (f.dataset.sudah) cek(); else f.setCustomValidity(''); });
    f.addEventListener('invalid', cek);
  });
}

/* ---------- 4. Terima kasih: tampilkan data reservasi dari parameter URL ---------- */
function initTerimaKasih() {
  const param = new URLSearchParams(location.search);
  const tombol = $('main .btn');
  if (!tombol) return;

  if (![...param.keys()].length) {
    tombol.before(el('p', { class: 'alert alert-warning', text: 'Belum ada data reservasi. Silakan isi form reservasi terlebih dahulu.' }));
    return;
  }

  const perlu = { santai: 'Santai', kerja: 'Kerja kelompok', acara: 'Acara kecil' };
  const extra = { colokan: 'Dekat colokan', kursibayi: 'Kursi bayi', nonrokok: 'Area bebas rokok' };
  const tanggal = param.get('tanggal');
  const baris = [
    ['Nama', param.get('nama')],
    ['Email', param.get('email')],
    ['Nomor HP', param.get('telepon')],
    ['Tanggal', tanggal && new Date(`${tanggal}T00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
    ['Jam datang', param.get('jam') && `${param.get('jam')} WIB`],
    ['Jumlah orang', param.get('jumlah')],
    ['Area duduk', param.get('area')],
    ['Keperluan', perlu[param.get('perlu')]],
    ['Kebutuhan tambahan', param.getAll('extra').map(x => extra[x] || x).join(', ') || 'Tidak ada'],
    ['Catatan', param.get('catatan') || '-']
  ];

  // textContent (bukan innerHTML) supaya isi parameter URL tidak dieksekusi sebagai HTML
  const dl = el('dl', { class: 'row mb-0' });
  baris.forEach(([k, v]) => dl.append(el('dt', { class: 'col-sm-4', text: k }), el('dd', { class: 'col-sm-8', text: v || '-' })));
  tombol.before(el('section', { class: 'card mb-3', 'aria-label': 'Ringkasan reservasi' }, el('div', { class: 'card-body' }, dl)));

  const nama = param.get('nama');
  if (nama) $('h1').textContent = `Terima kasih, ${nama.split(' ')[0]}!`;
}

/* ---------- 5. Tentang: status buka/tutup real-time + FAQ satu terbuka ---------- */
function initTentang() {
  const tabel = $('.area-profil .table-responsive');
  if (tabel) {
    const badge = el('span', { class: 'badge' });
    const info = el('span');
    tabel.before(el('p', { class: 'status-buka', role: 'status' }, badge, info));
    const pad = n => String(n).padStart(2, '0') + '.00';

    const perbarui = () => {
      const { hari, jam, menit } = waktuWIB();
      const akhirPekan = hari === 'Sat' || hari === 'Sun'; // sama dengan tabel jam buka di halaman
      const [buka, tutup] = akhirPekan ? [7, 23] : [8, 22];
      const t = jam + menit / 60;
      const sedangBuka = t >= buka && t < tutup;
      badge.textContent = sedangBuka ? 'Buka sekarang' : 'Tutup';
      badge.className = 'badge ' + (sedangBuka ? 'badge-buka' : 'badge-tutup');
      info.textContent = ` Hari ini ${pad(buka)}–${pad(tutup)} WIB.`;
    };
    perbarui();
    setInterval(perbarui, 60000); // cek ulang tiap menit
  }

  const faq = $$('.area-faq details');
  faq.forEach(d => d.addEventListener('toggle', () => {
    if (d.open) faq.forEach(lain => { if (lain !== d) lain.open = false; });
  }));
}

/* ---------- Jalankan sesuai halaman ---------- */
const halaman = {
  index: initBeranda,
  katalog: initKatalog,
  reservasi: initReservasi,
  tentang: initTentang,
  'terima-kasih': initTerimaKasih
};
halaman[document.body.dataset.halaman]?.();
