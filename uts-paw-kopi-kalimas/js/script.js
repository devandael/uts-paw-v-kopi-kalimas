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
  const kosong = el('p', { class: 'alert alert-warning', hidden: '', text: 'Menu tidak ditemukan. Coba kata kunci
