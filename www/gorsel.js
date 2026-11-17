/* ==========================================================================
   Topçular — Görsel yenileme (Mr. Anduv! Görsel Kayıt Defteri çizgisi)
   Kare/çubuk çizimler yerine konturlu, gölgeli, ışıklı vektör çizimler.
   index.html'deki oyun betiğinden SONRA yüklenir; oyun mantığına, ölçülere,
   çarpışmaya dokunmaz. Yalnız çizim işlevlerini (aynı adla) değiştirir ve
   arazi bitmapinin üstüne doku boyar (maske aynı kalır).
   Dil ve yöntem: kurt-yolu src/cizim/kalem.js, Tulpar/Gökalp www/gorsel.js.
   ========================================================================== */
(function () {
'use strict';
let g = ctx;
const OL = '#1e130b';
const PI = Math.PI;

/* ---------- kalem (ortak çizim araçları) ---------- */
const SHC = {};
function ton(h, a) {
  const k = h + a; if (SHC[k]) return SHC[k];
  const n = parseInt(h.slice(1), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  const f = a < 0 ? 0 : 255, p = Math.abs(a);
  r = Math.round((f - r) * p + r); gg = Math.round((f - gg) * p + gg); b = Math.round((f - b) * p + b);
  return (SHC[k] = '#' + ((1 << 24) | (r << 16) | (gg << 8) | b).toString(16).slice(1));
}
const daire = (x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0.01, r), 0, 6.2832); };
const elips = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, 6.2832); };
function kutu(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function kapsul(x1, y1, x2, y2, r) {
  const a = Math.atan2(y2 - y1, x2 - x1); g.beginPath();
  g.arc(x1, y1, r, a + PI / 2, a - PI / 2); g.arc(x2, y2, r, a - PI / 2, a + PI / 2); g.closePath();
}
function cokgen(p) { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); }
function boya(d, ol = OL, lw = 0.45) { g.fillStyle = d; g.fill(); if (ol) { g.lineWidth = lw; g.strokeStyle = ol; g.lineJoin = 'round'; g.stroke(); } }
function dog(x0, y0, x1, y1, st) { const gr = g.createLinearGradient(x0, y0, x1, y1); st.forEach((c, i) => gr.addColorStop(i / (st.length - 1), c)); return gr; }
function dai(x, y, r0, r1, st, x1 = x, y1 = y) { const gr = g.createRadialGradient(x, y, r0, x1, y1, r1); st.forEach((c, i) => gr.addColorStop(i / (st.length - 1), c)); return gr; }
function cizgi(x1, y1, x2, y2, c, w) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.stroke(); }
function tohum(s) { s = Math.abs(s | 0) % 2147483646 + 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function yerGolgesi(x, y, rx, ry, a = 0.3) { elips(x, y, rx, ry); g.fillStyle = `rgba(30,14,4,${a})`; g.fill(); }
const HALE = {};
function haleSpr(rgb) {
  if (HALE[rgb]) return HALE[rgb];
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.3, `rgba(${rgb},0.5)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return (HALE[rgb] = c);
}
function hale(x, y, r, rgb, a = 1) {
  if (a <= 0 || r <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, a); g.drawImage(haleSpr(rgb), x - r, y - r, r * 2, r * 2); g.restore();
}
function goz(x, y, r, iris) {
  elips(x, y, r * 0.8, r); boya('#fbf6ec', OL, 0.25);
  daire(x + r * 0.2, y + r * 0.1, r * 0.58); g.fillStyle = iris; g.fill();
  daire(x + r * 0.22, y + r * 0.12, r * 0.28); g.fillStyle = '#0d0805'; g.fill();
  daire(x - r * 0.05, y - r * 0.25, r * 0.18); g.fillStyle = '#fff'; g.fill();
}

/* ---------- renkler ---------- */
// Osmanlı topçusu: al dolama, lacivert şalvar, sarı mest, ak üsküf, altın kuşak
const OSM = { kaftan: '#b3241e', astar: '#e8c35a', salvar: '#2c3552', cizme: '#c9952f', ten: '#e2b285', bork: '#f3ede0', bant: '#d9a536', kusak: '#e0b04a', biyik: '#2a1a10', kas: '#3a2414' };
// Kale savunucusu: mavi yelek, gri pantolon, çelik göğüslük ve miğfer (saygılı, karikatür değil)
const KAL = { kaftan: '#3d5878', astar: '#c9cdd4', salvar: '#5a5650', cizme: '#4a3424', ten: '#e6bd96', celik: '#9aa2ac', kusak: '#7a2a24', biyik: '#5a3a1e', kas: '#2a2a30' };

/* ---------- asker ---------- */
// Köken: ayak ortası; yukarı eksi. Boy ≈41 birim (eski ölçü). fc: 1 sağa, -1 sola bakar.
function bacak(P, team, hx, hip, ang, on) {
  g.save(); g.translate(hx, hip); g.rotate(ang);
  const c = on ? P.salvar : ton(P.salvar, -0.25);
  if (team === 0) { // bol şalvar
    g.beginPath(); g.moveTo(-2.6, 0); g.quadraticCurveTo(-3.6, 3.6, -2, 5.6); g.lineTo(1.9, 5.6); g.quadraticCurveTo(3.4, 3, 2.4, 0); g.closePath();
    boya(dog(-3, 0, 3, 0, [ton(c, 0.18), c, ton(c, -0.25)]));
  } else { kapsul(0, 0, 0, 5.4, 1.75); boya(dog(-2, 0, 2, 0, [ton(c, 0.15), c, ton(c, -0.25)])); }
  const b = on ? P.cizme : ton(P.cizme, -0.2);
  g.beginPath(); g.moveTo(-1.8, 4.6); g.lineTo(1.7, 4.6); g.lineTo(1.9, 7.2); g.quadraticCurveTo(4.6, 7.4, 4.4, 8.4); g.lineTo(-1.9, 8.4); g.closePath();
  boya(dog(0, 4.6, 0, 8.4, [ton(b, 0.2), b, ton(b, -0.25)]), OL, 0.4);
  g.restore();
}
function kol(P, sx, sy, hx, hy, on) {
  const c = on ? P.kaftan : ton(P.kaftan, -0.22);
  const ex = (sx + hx) / 2 - (hy - sy) * 0.12, ey = (sy + hy) / 2 + 1.2;
  kapsul(sx, sy, ex, ey, 1.5); boya(c, OL, 0.38);
  kapsul(ex, ey, hx, hy, 1.3); boya(c, OL, 0.38);
  daire(hx, hy, 1.25); boya(dai(hx - 0.4, hy - 0.4, 0.1, 1.5, [ton(P.ten, 0.2), P.ten, ton(P.ten, -0.2)]), OL, 0.3);
}
function bas(P, team, hc) {
  const s = P.ten;
  kutu(-1.1, hc + 3.2, 2.6, 2.4, 0.6); boya(ton(s, -0.18), null); // boyun
  daire(0.5, hc, 4.5); boya(dai(-0.9, hc - 1.8, 0.3, 5.6, [ton(s, 0.22), s, ton(s, -0.2)], 0.5, hc), OL, 0.42);
  elips(-2.3, hc + 0.7, 0.95, 1.3); boya(ton(s, -0.1), OL, 0.3); // kulak
  goz(2.7, hc - 0.2, 1.15, team === 0 ? '#4a2c14' : '#3c5a70');
  cizgi(1.6, hc - 1.9, 4, hc - 1.65, P.kas, 0.55); // kaş
  g.beginPath(); g.moveTo(4.8, hc + 0.2); g.quadraticCurveTo(6, hc + 1.6, 4.7, hc + 1.9); g.strokeStyle = ton(s, -0.38); g.lineWidth = 0.4; g.stroke(); // burun
  elips(2, hc + 1.9, 1, 0.55); g.fillStyle = 'rgba(220,90,80,0.32)'; g.fill(); // yanak
  if (team === 0) { // pala bıyık
    g.beginPath(); g.moveTo(4.6, hc + 2.3); g.quadraticCurveTo(3.4, hc + 2.1, 2.2, hc + 3.1); g.quadraticCurveTo(1.2, hc + 3.6, 0.6, hc + 2.6);
    g.quadraticCurveTo(2, hc + 3.1, 3, hc + 2.2); g.quadraticCurveTo(4, hc + 1.6, 4.9, hc + 2.0); g.closePath(); boya(P.biyik, null);
  } else { // kısa sakal
    g.beginPath(); g.moveTo(-1.6, hc + 1.8); g.quadraticCurveTo(-0.4, hc + 5.6, 2.6, hc + 4.4); g.quadraticCurveTo(4.4, hc + 3.8, 4.6, hc + 2.8);
    g.quadraticCurveTo(3, hc + 3.4, 1.2, hc + 2.6); g.closePath(); boya(dog(0, hc + 2, 0, hc + 5, [ton(P.biyik, 0.15), P.biyik]), OL, 0.3);
  }
  g.beginPath(); g.moveTo(3, hc + 3.3); g.quadraticCurveTo(3.8, hc + 3.7, 4.4, hc + 3.2); g.strokeStyle = '#6a2a1a'; g.lineWidth = 0.35; g.stroke();
  if (team === 0) { // ak üsküf: dik keçe, arkaya yatan yatırma, altın bant ve kaşıklık
    g.beginPath(); g.moveTo(-3.7, hc - 2.4); g.quadraticCurveTo(-3.4, hc - 9, -0.6, hc - 12.4); g.quadraticCurveTo(1.6, hc - 14.6, 0.4, hc - 15.2);
    g.quadraticCurveTo(-4, hc - 15.6, -7.8, hc - 10.2); g.quadraticCurveTo(-8.6, hc - 8.8, -7.4, hc - 7.6); g.quadraticCurveTo(-5.6, hc - 9.6, -3.6, hc - 10);
    g.quadraticCurveTo(-0.2, hc - 9, 4.1, hc - 2.4); g.closePath();
    boya(dog(-6, hc - 14, 4, hc - 3, [ '#ffffff', P.bork, ton(P.bork, -0.2)]), OL, 0.42);
    g.beginPath(); g.moveTo(-1.6, hc - 11); g.quadraticCurveTo(-4.6, hc - 11.4, -6.6, hc - 8.8); g.strokeStyle = 'rgba(120,100,70,0.45)'; g.lineWidth = 0.35; g.stroke();
    kutu(-4.4, hc - 4.2, 9.2, 2.4, 1); boya(dog(0, hc - 4.2, 0, hc - 1.8, [ton(P.bant, 0.3), P.bant, ton(P.bant, -0.3)]), OL, 0.35);
    for (let k = -3.4; k < 4.2; k += 1.6) { daire(k, hc - 3, 0.32); g.fillStyle = '#8a1a14'; g.fill(); }
    g.beginPath(); g.moveTo(3, hc - 4.2); g.lineTo(4.4, hc - 8.4); g.lineTo(5.4, hc - 8); g.lineTo(4.4, hc - 4.2); g.closePath(); boya(dog(3, 0, 5.4, 0, [ton(P.bant, 0.3), P.bant]), OL, 0.3);
  } else { // çelik miğfer (morion): kubbe, yukarı kıvrık siper, sırt
    g.beginPath(); g.moveTo(-8, hc - 1.4); g.quadraticCurveTo(-5, hc - 2.6, -4.2, hc - 3.2); g.arc(0.5, hc - 3.2, 4.8, PI, 0); g.quadraticCurveTo(6.2, hc - 2.6, 9, hc - 1.4);
    g.quadraticCurveTo(6, hc - 3.8, 0.5, hc - 3.4); g.quadraticCurveTo(-5, hc - 3.8, -8, hc - 1.4); g.closePath();
    boya(dog(-4, hc - 8, 4, hc - 1, ['#e8edf2', P.celik, ton(P.celik, -0.38)]), OL, 0.42);
    g.beginPath(); g.moveTo(-3.4, hc - 5.6); g.quadraticCurveTo(0.5, hc - 10.6, 4.4, hc - 5.6); g.quadraticCurveTo(0.5, hc - 9, -3.4, hc - 5.6); g.closePath(); boya(ton(P.celik, -0.15), OL, 0.32);
    g.beginPath(); g.arc(0.5, hc - 3.2, 3.6, PI * 1.15, PI * 1.45); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.6; g.stroke();
  }
}
function govde(P, team, sh, hip) {
  if (team === 0) { // dolama: diz altına inen al kaftan, sarı astar
    g.beginPath(); g.moveTo(-3.8, sh + 1.4); g.quadraticCurveTo(-4, sh - 0.4, -1.4, sh); g.lineTo(2.4, sh); g.quadraticCurveTo(4.3, sh - 0.2, 4.1, sh + 1.6);
    g.lineTo(5.6, hip + 5.4); g.quadraticCurveTo(0.4, hip + 6.4, -5.6, hip + 5.4); g.closePath();
    boya(dog(-4, sh, 4, hip + 5, [ton(P.kaftan, 0.22), P.kaftan, ton(P.kaftan, -0.28)]));
    g.beginPath(); g.moveTo(2.2, hip); g.lineTo(5.6, hip + 5.4); g.lineTo(3.6, hip + 5.6); g.lineTo(1.6, hip + 0.4); g.closePath(); boya(P.astar, OL, 0.3);
    cizgi(1.8, sh + 0.4, 2.2, hip - 1, P.kusak, 0.45);
    for (let k = 0; k < 4; k++) { cizgi(0.3, sh + 1.6 + k * 1.6, 2.8, sh + 1.6 + k * 1.6, P.kusak, 0.32); daire(3, sh + 1.6 + k * 1.6, 0.35); g.fillStyle = P.kusak; g.fill(); }
    kutu(-4.3, hip - 2.2, 9, 2.6, 0.8); boya(dog(0, hip - 2.2, 0, hip + 0.4, [ton(P.kusak, 0.25), P.kusak, ton(P.kusak, -0.3)]), OL, 0.35);
    cizgi(-4, hip - 1.4, 4.4, hip - 1.4, 'rgba(140,40,20,0.5)', 0.3);
  } else { // yelek + çelik göğüslük
    g.beginPath(); g.moveTo(-3.8, sh + 1.4); g.quadraticCurveTo(-4, sh - 0.4, -1.4, sh); g.lineTo(2.4, sh); g.quadraticCurveTo(4.3, sh - 0.2, 4.1, sh + 1.6);
    g.lineTo(4.6, hip + 2.6); g.lineTo(-4.6, hip + 2.6); g.closePath();
    boya(dog(-4, sh, 4, hip + 3, [ton(P.kaftan, 0.2), P.kaftan, ton(P.kaftan, -0.3)]));
    g.beginPath(); g.moveTo(-3.2, sh + 1.4); g.quadraticCurveTo(0.4, sh + 0.2, 3.8, sh + 1.6); g.quadraticCurveTo(5, hip - 4, 3.2, hip - 0.6); g.lineTo(-3, hip - 0.6); g.quadraticCurveTo(-4.2, hip - 5, -3.2, sh + 1.4); g.closePath();
    boya(dog(-3, sh, 4, hip, ['#eef2f6', P.celik, ton(P.celik, -0.35)]), OL, 0.38);
    g.beginPath(); g.moveTo(0.6, sh + 1.2); g.quadraticCurveTo(1.6, hip - 4, 0.8, hip - 0.8); g.strokeStyle = 'rgba(40,44,52,0.45)'; g.lineWidth = 0.35; g.stroke();
    g.beginPath(); g.moveTo(2.4, sh + 2.4); g.quadraticCurveTo(3.4, hip - 5, 2.6, hip - 2.6); g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 0.5; g.stroke();
    kutu(-4.3, hip - 0.9, 9, 1.8, 0.6); boya(P.kusak, OL, 0.32); kutu(0.4, hip - 1.1, 1.6, 2.2, 0.3); boya('#c9b070', OL, 0.25);
  }
}
function asker(team, dead, gear, aim, fc) {
  const P = team === 0 ? OSM : KAL;
  g.save();
  if (dead) { g.translate(0, -3); g.rotate(PI / 2 * (team === 0 ? -1 : 1)); g.translate(0, 3); }
  else yerGolgesi(0, 0.4, 7, 1.6);
  if (fc < 0) g.scale(-1, 1);
  const a = ((fc < 0 ? 180 - aim : aim) * PI) / 180; // yansımış uzayda silah açısı
  const ca = Math.cos(-a), sa = Math.sin(-a), px = 0, py = -17;
  const nok = (d, o = 0) => [px + ca * d - sa * o, py + sa * d + ca * o];
  const hip = -9, sh = -21, hc = -26.2;
  bacak(P, team, -1.1, hip, 0.12, false);
  // arka kol
  let arka, on;
  if (!dead && gear === 'bow') { arka = nok(3.5); on = nok(13.5); }
  else if (!dead && gear === 'gun') { arka = nok(-0.5, 0.6); on = nok(7.5, 0.4); }
  else if (!dead && gear === 'fitil') { arka = [-3, -12]; on = [5.6, -16.5]; }
  else { arka = [-2.4, -12.5]; on = [2.4, -12.5]; }
  kol(P, -1.2, sh + 1.2, arka[0], arka[1], false);
  bacak(P, team, 0.9, hip, -0.08, true);
  govde(P, team, sh, hip);
  bas(P, team, hc);
  if (!dead && gear === 'bow') {
    g.save(); g.translate(px, py); g.rotate(-a);
    // gerili kiriş ve oku
    g.beginPath(); g.moveTo(4 + 11 * Math.cos(-1.2), 11 * Math.sin(-1.2)); g.lineTo(3.4, 0); g.lineTo(4 + 11 * Math.cos(1.2), 11 * Math.sin(1.2));
    g.strokeStyle = '#efe4c8'; g.lineWidth = 0.4; g.stroke();
    cizgi(3.4, 0, 17, 0, '#8a6034', 0.7); cokgen([18.6, 0, 16.4, -1, 16.4, 1]); boya('#9aa0a8', OL, 0.25);
    cokgen([3.4, 0, 5.6, -1.3, 6.4, 0, 5.6, 1.3]); boya('#b5302a', null);
    // Türk yayı: kısa, kıvrık uçlu
    g.beginPath(); g.moveTo(4 + 11 * Math.cos(-1.2), 11 * Math.sin(-1.2));
    g.quadraticCurveTo(17, -7, 15.2, 0); g.quadraticCurveTo(17, 7, 4 + 11 * Math.cos(1.2), 11 * Math.sin(1.2));
    g.strokeStyle = OL; g.lineWidth = 2.1; g.lineCap = 'round'; g.stroke();
    g.strokeStyle = '#7a4a22'; g.lineWidth = 1.3; g.stroke();
    g.strokeStyle = 'rgba(255,220,160,0.5)'; g.lineWidth = 0.4; g.stroke();
    g.restore();
  }
  if (!dead && gear === 'gun') {
    g.save(); g.translate(px, py); g.rotate(-a);
    g.beginPath(); g.moveTo(-7, -1.2); g.lineTo(4, -1.4); g.lineTo(4, 1.2); g.lineTo(-4, 1.4); g.quadraticCurveTo(-7.4, 2.8, -7.6, 0.6); g.closePath();
    boya(dog(0, -1.4, 0, 1.4, ['#9a6a3a', '#6b4422', '#40260f']), OL, 0.35);
    kutu(2.6, -1.25, 17, 1.7, 0.5); boya(dog(0, -1.2, 0, 0.6, ['#c8ccd2', '#5a5e66', '#2a2c30']), OL, 0.3);
    kutu(6, -1.5, 0.9, 2.2, 0.2); boya('#c9a13a', null); kutu(12, -1.5, 0.9, 2.2, 0.2); boya('#c9a13a', null);
    g.restore();
  }
  if (!dead && gear === 'fitil') { // fitil sopası: ucunda için için yanan fitil
    cizgi(4.4, -9, 8.6, -27, OL, 1.4); cizgi(4.4, -9, 8.6, -27, '#7a5230', 0.8);
    const t = (typeof time === 'number' ? time : 0);
    daire(8.8, -27.6, 0.9); boya('#ff8a3a', null);
    hale(8.8, -27.6, 4 + Math.sin(t * 9 + fc) * 0.8, '255,150,60', 0.55);
  }
  kol(P, 1.3, sh + 1.2, on[0], on[1], true);
  g.restore();
}

/* ---------- top ---------- */
function namlu(team, rc) {
  const ana = team === 0 ? '#c8913a' : '#4a4b52';
  const ac = team === 0 ? '#f4d27a' : '#9a9ea8', kara = team === 0 ? '#6e4614' : '#1c1c22';
  // dökme namlu: dip kalın, ağza doğru incelir, ağızda kabarma
  g.beginPath();
  g.moveTo(rc - 9, -6.6); g.lineTo(rc + 24, -4.3); g.quadraticCurveTo(rc + 26, -4.4, rc + 26.4, -5.3); g.lineTo(rc + 29.4, -5.3); g.lineTo(rc + 29.4, 5.3);
  g.lineTo(rc + 26.4, 5.3); g.quadraticCurveTo(rc + 26, 4.4, rc + 24, 4.3); g.lineTo(rc - 9, 6.6); g.arc(rc - 9, 0, 6.6, PI / 2, PI * 1.5); g.closePath();
  boya(dog(0, -6.6, 0, 6.6, [ac, ana, ana, kara]), OL, 0.55);
  // kuşaklar
  for (const [x, r] of [[rc - 6, 6.6], [rc + 4.5, 6], [rc + 14, 5.2], [rc + 23, 4.7]]) {
    kutu(x - 0.9, -r - 0.35, 1.8, 2 * r + 0.7, 0.5); boya(dog(0, -r, 0, r, [ton(ac, 0.2), ton(ana, 0.05), kara]), OL, 0.3);
  }
  // dip topuzu (kuyruk)
  kapsul(rc - 16.5, 0, rc - 13, 0, 1.4); boya(kara, OL, 0.3);
  daire(rc - 16.6, 0, 2.5); boya(dai(rc - 17.4, -0.9, 0.2, 3, [ac, ana, kara]), OL, 0.35);
  // ağız ve parlama
  elips(rc + 29.5, 0, 1.1, 3.4); boya('#120c08', OL, 0.3);
  cizgi(rc - 6, -4.6, rc + 23, -3.2, 'rgba(255,255,255,0.45)', 0.8);
  if (team === 0) { // ince altın nakış (lale dalı)
    g.strokeStyle = 'rgba(255,236,170,0.75)'; g.lineWidth = 0.32;
    g.beginPath(); g.moveTo(rc + 6.5, 0); g.bezierCurveTo(rc + 8.5, -2.2, rc + 10.5, 2.2, rc + 12.4, 0); g.stroke();
    g.beginPath(); g.moveTo(rc - 4, 0); g.bezierCurveTo(rc - 2, -2.6, rc + 0.5, 2.6, rc + 2.6, 0); g.stroke();
    daire(rc + 9.4, -1.3, 0.45); g.fillStyle = 'rgba(255,236,170,0.8)'; g.fill();
  }
  // kulak (muylu)
  daire(rc + 2, 0, 1.6); boya(dai(rc + 1.5, -0.6, 0.1, 2, [ac, kara]), OL, 0.3);
}
function teker(x, y, r, don, demir) {
  g.save(); g.translate(x, y);
  daire(0, 0, r); boya(dai(-r * 0.3, -r * 0.3, 1, r, ['#8a5a2e', '#5a3818', '#3a220c']), OL, 0.55);
  daire(0, 0, r - 1.5); g.fillStyle = 'rgba(30,18,8,0.55)'; g.fill();
  g.rotate(don);
  for (let k = 0; k < 6; k++) { const aa = (k * PI) / 3; cizgi(Math.cos(aa) * 1.6, Math.sin(aa) * 1.6, Math.cos(aa) * (r - 1.2), Math.sin(aa) * (r - 1.2), '#7a4e26', 1.2); }
  g.rotate(-don);
  daire(0, 0, r); g.strokeStyle = demir; g.lineWidth = 1.2; g.stroke();
  daire(0, 0, r - 1.3); g.strokeStyle = '#a06a34'; g.lineWidth = 0.9; g.stroke();
  daire(0, 0, 2.2); boya(dai(-0.6, -0.6, 0.2, 2.4, ['#c8b48a', '#6a5030']), OL, 0.35);
  g.beginPath(); g.arc(0, 0, r - 0.4, PI * 1.1, PI * 1.5); g.strokeStyle = 'rgba(255,240,210,0.45)'; g.lineWidth = 0.5; g.stroke();
  g.restore();
}
window.drawCannon = function (u, f) {
  g = ctx;
  // topçu (fitilci)
  g.save(); g.translate(-20 * f, 0); asker(u.team, u.dead, 'fitil', 0, f); g.restore();
  // kundak
  g.save(); g.scale(f, 1);
  yerGolgesi(-6, 0.5, 21, 2.2);
  g.beginPath(); g.moveTo(-26, 0.2); g.lineTo(-24, -3.2); g.lineTo(5.5, -16.2); g.lineTo(9, -13); g.lineTo(10, -2); g.lineTo(4, -0.5); g.closePath();
  boya(dog(0, -16, 0, 0, ['#8a5a2e', '#6a4220', '#3e240e']), OL, 0.55);
  g.strokeStyle = 'rgba(30,16,6,0.35)'; g.lineWidth = 0.35;
  for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-22 + k * 2, -2 - k * 0.4); g.lineTo(4 + k, -13 + k * 2.6); g.stroke(); }
  for (const x of [-18, -8, 2]) { const y = -3 - (x + 24) * 0.42; kutu(x, y - 0.6, 1.6, 5.2, 0.4); boya('#3a3a40', OL, 0.25); daire(x + 0.8, y + 1.2, 0.45); g.fillStyle = '#c8ccd2'; g.fill(); }
  g.restore();
  // namlu
  g.save(); g.translate(0, -14);
  const ang = u.dead ? (f > 0 ? 0.35 : PI - 0.35) : -(u.aim * PI / 180);
  g.rotate(ang); if (Math.cos(ang) < 0) g.scale(1, -1);
  namlu(u.team, -u.recoil * 7);
  g.restore();
  teker(2 * f, -7, 8, (u.wheel || 0) * f, u.team === 0 ? '#4a4a50' : '#2a2a30');
  if (u.dead) { g.fillStyle = 'rgba(20,15,10,0.35)'; daire(0, -10, 16); g.fill(); }
};
window.drawMortar = function (u) {
  g = ctx;
  g.save(); g.translate(16, 0); asker(1, u.dead, 'fitil', 0, -1); g.restore();
  yerGolgesi(0, 0.5, 16, 2);
  // yatak
  g.beginPath(); g.moveTo(-14, 0); g.lineTo(-12, -7); g.lineTo(12, -7); g.lineTo(14, 0); g.closePath();
  boya(dog(0, -7, 0, 0, ['#8a5a2e', '#5e3a1a', '#3a220c']), OL, 0.5);
  cizgi(-11, -3.5, 11, -3.5, 'rgba(30,16,6,0.4)', 0.35);
  for (const x of [-9, 7]) { kutu(x, -7.4, 2, 7.6, 0.4); boya('#34343a', OL, 0.25); }
  // havan kovanı
  g.save(); g.translate(0, -9);
  const ang = u.dead ? PI - 0.2 : -(u.aim * PI / 180);
  g.rotate(ang); if (Math.cos(ang) < 0) g.scale(1, -1);
  const rc = -u.recoil * 4;
  g.beginPath(); g.moveTo(rc - 6, -8); g.lineTo(rc + 13, -9); g.lineTo(rc + 13, 9); g.lineTo(rc - 6, 8); g.arc(rc - 6, 0, 8, PI / 2, PI * 1.5); g.closePath();
  boya(dog(0, -9, 0, 9, ['#9a9ea8', '#4a4b52', '#1c1c22']), OL, 0.55);
  kutu(rc + 12, -10.4, 4.4, 20.8, 1.2); boya(dog(0, -10, 0, 10, ['#8a8e98', '#34343a', '#141418']), OL, 0.45);
  elips(rc + 16.4, 0, 1.2, 8); boya('#0c0a08', OL, 0.3);
  kutu(rc - 1, -8.8, 2, 17.6, 0.6); boya(dog(0, -8, 0, 8, ['#aab0ba', '#3a3b42']), OL, 0.3);
  daire(rc + 3.5, 0, 2.2); boya(dai(rc + 3, -0.6, 0.2, 2.4, ['#b8bcc4', '#2a2a30']), OL, 0.3);
  cizgi(rc - 4, -6, rc + 11, -6.6, 'rgba(255,255,255,0.4)', 0.8);
  g.restore();
  if (u.dead) { g.fillStyle = 'rgba(20,15,10,0.35)'; daire(0, -8, 14); g.fill(); }
};
window.drawSoldier = function (team, dead, gear, aim) {
  g = ctx;
  const fc = gear ? (Math.cos(aim * PI / 180) < 0 ? -1 : 1) : (team === 0 ? 1 : -1);
  asker(team, dead, gear, aim, fc);
};

/* ---------- otağ ve sancak ---------- */
window.drawTent = function (x) {
  g = ctx;
  const gy = surfaceY(x); g.save(); g.translate(x, gy); g.scale(1.3, 1.3);
  yerGolgesi(0, 1, 40, 3.4, 0.35);
  // ip ve kazıklar
  for (const s of [-1, 1]) { cizgi(s * 24, -26, s * 44, 1, 'rgba(60,40,20,0.8)', 0.6); kutu(s * 44 - 0.8, -1.5, 1.6, 3, 0.3); boya('#6a4422', OL, 0.25); }
  // gövde (dik duvar) ve konik çatı
  g.beginPath(); g.moveTo(-30, 2); g.lineTo(-29, -16); g.lineTo(29, -16); g.lineTo(30, 2); g.closePath();
  boya(dog(-30, 0, 30, 0, ['#fffaf0', '#efe3c8', '#c9b48e']), OL, 0.7);
  g.save(); g.clip();
  for (let i = -30; i < 30; i += 8) { g.fillStyle = 'rgba(163,32,28,0.85)'; g.fillRect(i, -16, 3.4, 18); }
  g.fillStyle = dog(-30, 0, 30, 0, ['rgba(255,255,255,0.15)', 'rgba(0,0,0,0)', 'rgba(40,20,10,0.3)']); g.fillRect(-30, -16, 60, 18);
  g.restore();
  g.beginPath(); g.moveTo(-34, -15); g.quadraticCurveTo(-14, -34, 0, -47); g.quadraticCurveTo(14, -34, 34, -15); g.closePath();
  boya(dog(-30, -40, 30, -15, ['#d8332a', '#a3201c', '#6e1310']), OL, 0.7);
  g.save(); g.clip();
  for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(0, -47); g.lineTo(i * 11 - 2, -15); g.lineTo(i * 11 + 2, -15); g.closePath(); g.fillStyle = 'rgba(243,228,192,0.5)'; g.fill(); }
  g.restore();
  // saçak (dilimli kenar)
  g.beginPath(); g.moveTo(-34, -15);
  for (let i = -34; i < 34; i += 6.8) g.quadraticCurveTo(i + 3.4, -9.4, i + 6.8, -15);
  g.closePath(); boya(dog(0, -15, 0, -10, ['#f0c860', '#c99a32']), OL, 0.5);
  for (let i = -30.6; i < 34; i += 6.8) { daire(i, -12.4, 0.7); g.fillStyle = '#a3201c'; g.fill(); }
  // kapı perdesi
  g.beginPath(); g.moveTo(-7, 2); g.quadraticCurveTo(-6, -8, 0, -14); g.quadraticCurveTo(6, -8, 7, 2); g.closePath();
  boya(dog(0, -14, 0, 2, ['#2b1a0e', '#140c06']), OL, 0.5);
  g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(-3.6, -8, -5.6, 2); g.lineTo(-7, 2); g.quadraticCurveTo(-6, -8, 0, -14); g.closePath(); boya('#e0b04a', null);
  g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(3.6, -8, 5.6, 2); g.lineTo(7, 2); g.quadraticCurveTo(6, -8, 0, -14); g.closePath(); boya('#e0b04a', null);
  // tepe alemi
  cizgi(0, -47, 0, -53, '#8a6a2a', 1);
  daire(0, -54.5, 2.2); boya(dai(-0.6, -55.2, 0.2, 2.4, ['#fff0b0', '#d9a536', '#8a5a14']), OL, 0.4);
  hale(0, -54.5, 7, '255,220,140', 0.25);
  g.restore();
};
window.drawFlag = function (x, baseY, crescent) {
  g = ctx;
  g.save(); g.translate(x, baseY); g.scale(1.3, 1.3);
  const t = typeof time === 'number' ? time : 0;
  kutu(-1.4, -71, 2.8, 71, 1); boya(dog(-1.4, 0, 1.4, 0, ['#8a6a44', '#5a3a20', '#2e1c0e']), OL, 0.45);
  const dal = (i, ust) => (ust ? -70 : -44) + Math.sin(t * 4 + i * 0.7) * 2.5 * (i / 10);
  const yol = () => { g.beginPath(); g.moveTo(1.2, -70);
    for (let i = 0; i <= 10; i++) g.lineTo(1.2 + i * 4.2, dal(i, true));
    for (let i = 10; i >= 0; i--) g.lineTo(1.2 + i * 4.2, dal(i, false));
    g.closePath(); };
  yol(); g.save(); g.clip();
  if (crescent) { g.fillStyle = '#b3201c'; g.fillRect(0, -76, 50, 36); }
  else for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#f1ece0' : '#b5302a'; g.fillRect(0, -74 + k * 6.5, 50, 6.5); }
  // dalga gölgesi
  for (let i = 0; i < 10; i++) { const s = Math.cos(t * 4 + i * 0.7); g.fillStyle = s > 0 ? `rgba(255,240,220,${s * 0.16})` : `rgba(30,10,5,${-s * 0.22})`; g.fillRect(1.2 + i * 4.2, -76, 4.3, 36); }
  if (crescent) {
    const cy = -57 + Math.sin(t * 4 + 3.5) * 1.2;
    daire(21, cy, 7); g.fillStyle = '#fff'; g.fill(); daire(23.5, cy, 5.6); g.fillStyle = '#b3201c'; g.fill();
  }
  g.restore();
  yol(); g.lineWidth = 0.6; g.strokeStyle = OL; g.lineJoin = 'round'; g.stroke();
  // direk başı
  if (crescent) { g.beginPath(); g.arc(0, -75.5, 3.2, 0.2 * PI, 0.8 * PI, true); g.arc(0, -74.5, 2.4, 0.8 * PI, 0.2 * PI, false); g.closePath(); boya(dog(-3, 0, 3, 0, ['#fff0b0', '#d9a536', '#8a5a14']), OL, 0.35); }
  else { cokgen([0, -78, 1.8, -72, -1.8, -72]); boya('#9aa0a8', OL, 0.35); }
  g.restore();
};

/* ---------- gök, dağlar, su ---------- */
function sirt(f, base, amp, freq, renk, ust, agac) {
  const W2 = cv.width;
  g.beginPath(); g.moveTo(0, cv.height);
  let minY = cv.height;
  for (let sx = 0; sx <= W2 + 8; sx += 8) {
    const wx = sx / scale + camX * f;
    const wy = base + Math.sin(wx * freq) * amp + Math.sin(wx * freq * 2.7 + 1.3) * amp * 0.4;
    const yy = (wy - camY) * scale; if (yy < minY) minY = yy; g.lineTo(sx, yy);
  }
  g.lineTo(W2, cv.height); g.closePath();
  const gr = g.createLinearGradient(0, minY, 0, (base + amp * 2 - camY) * scale);
  gr.addColorStop(0, ust); gr.addColorStop(1, renk); g.fillStyle = gr; g.fill();
  if (agac) { // uzak servi ve kavaklar
    g.fillStyle = agac;
    const adim = 46, w0 = Math.floor((camX * f) / adim) * adim;
    for (let wx = w0; wx < camX * f + W2 / scale + adim; wx += adim) {
      const r = hash(wx | 0, 7); if (r < 0.45) continue;
      const wy = base + Math.sin(wx * freq) * amp + Math.sin(wx * freq * 2.7 + 1.3) * amp * 0.4;
      const sx = (wx - camX * f) * scale, sy = (wy - camY) * scale, h = (14 + r * 18) * scale, w = (3 + r * 2) * scale;
      g.beginPath(); g.ellipse(sx, sy - h * 0.55, w, h * 0.6, 0, 0, 7); g.fill();
    }
  }
}
window.drawSky = function () {
  g = ctx;
  const SF = SEFER[LV ? LV.sefer : 0];
  g.setTransform(1, 0, 0, 1, 0, 0);
  const gr = g.createLinearGradient(0, 0, 0, cv.height);
  gr.addColorStop(0, SF.sky[0]); gr.addColorStop(0.55, SF.sky[1]); gr.addColorStop(0.85, SF.sky[2]);
  g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
  const sx = cv.width * 0.72 - camX * scale * 0.05, sy = (250 - camY) * scale, sr = 46 * scale;
  // güneş: geniş hale, ışınlar, sıcak çekirdek
  hale(sx, sy, sr * 6, '255,214,150', 0.55);
  g.save(); g.translate(sx, sy); g.rotate((typeof time === 'number' ? time : 0) * 0.02);
  for (let k = 0; k < 12; k++) { g.rotate(PI / 6); g.beginPath(); g.moveTo(0, -sr * 1.2); g.lineTo(sr * 0.22, -sr * 4); g.lineTo(-sr * 0.22, -sr * 4); g.closePath(); g.fillStyle = 'rgba(255,240,200,0.07)'; g.fill(); }
  g.restore();
  daire(sx, sy, sr); g.fillStyle = dai(sx - sr * 0.3, sy - sr * 0.3, sr * 0.1, sr, ['#fffbe8', '#fff1cf', '#ffd890']); g.fill();
  // bulutlar: üstü ışıklı, altı gölgeli
  for (const c of clouds) {
    const cx = (c.x - camX * 0.5) * scale, cy = (c.y - camY) * scale, s = c.s * scale;
    if (cx < -140 * s || cx > cv.width + 140 * s) continue;
    g.beginPath(); g.ellipse(cx, cy, 60 * s, 18 * s, 0, 0, 7); g.ellipse(cx - 30 * s, cy + 4 * s, 34 * s, 14 * s, 0, 0, 7); g.ellipse(cx + 28 * s, cy - 6 * s, 38 * s, 20 * s, 0, 0, 7); g.ellipse(cx - 6 * s, cy - 14 * s, 26 * s, 16 * s, 0, 0, 7);
    const bg = g.createLinearGradient(0, cy - 30 * s, 0, cy + 20 * s);
    bg.addColorStop(0, 'rgba(255,252,242,0.92)'); bg.addColorStop(0.6, 'rgba(250,236,220,0.82)'); bg.addColorStop(1, 'rgba(190,170,170,0.7)');
    g.fillStyle = bg; g.fill();
  }
  sirt(0.15, 520, 60, 0.004, SF.r1, ton(SF.r1, 0.35));
  // uzak dağ pusu
  const pus = g.createLinearGradient(0, (520 - camY) * scale, 0, (640 - camY) * scale);
  pus.addColorStop(0, 'rgba(255,240,220,0)'); pus.addColorStop(1, 'rgba(255,240,220,0.35)'); g.fillStyle = pus; g.fillRect(0, (520 - camY) * scale, cv.width, 140 * scale);
  sirt(0.35, 610, 45, 0.007, SF.r2, ton(SF.r2, 0.25), ton(SF.r2, -0.18));
};
window.drawWater = function () {
  g = ctx;
  const deniz = LV && LV.ter === 'deniz', t = typeof time === 'number' ? time : 0;
  const gr = g.createLinearGradient(0, WATER, 0, H);
  gr.addColorStop(0, deniz ? '#3f93b4' : '#4f8aa6'); gr.addColorStop(0.35, deniz ? '#2a6a8a' : '#356a86'); gr.addColorStop(1, '#14283a');
  g.fillStyle = gr; g.beginPath(); g.moveTo(camX - 20, H + 60);
  for (let x = camX - 20; x <= camX + viewW + 20; x += 10) g.lineTo(x, WATER + Math.sin(x * 0.03 + t * 2) * 2);
  g.lineTo(camX + viewW + 20, H + 60); g.fill();
  // ışık pırıltıları
  g.fillStyle = 'rgba(235,248,255,0.35)';
  for (let x = Math.floor((camX - 20) / 40) * 40; x <= camX + viewW + 20; x += 40) {
    const r = hash(x, 3), y = WATER + 10 + r * 50, w = 8 + r * 18, a = 0.5 + 0.5 * Math.sin(t * 2.2 + r * 9);
    g.globalAlpha = a * 0.7; g.fillRect(x + Math.sin(t + r * 6) * 6, y, w, 1.6);
  }
  g.globalAlpha = 1;
  g.strokeStyle = 'rgba(230,246,255,0.75)'; g.lineWidth = 2.2; g.beginPath();
  for (let x = camX - 20; x <= camX + viewW + 20; x += 10) { const y = WATER + Math.sin(x * 0.03 + t * 2) * 2; x === camX - 20 ? g.moveTo(x, y) : g.lineTo(x, y); }
  g.stroke();
};

/* ---------- arazi dokusu (maske aynı; yalnız renk) ---------- */
function araziBoya() {
  if (!LV) return;
  const sand = LV.ter === 'deniz', R = tohum(LV.n * 977 + 13);
  // TOPRAK
  g = ectx; g.save(); g.globalCompositeOperation = 'source-atop';
  const ust = []; for (let x = 0; x <= W; x += 4) ust.push(Math.round(groundY(x)));
  const yy = (x) => ust[Math.max(0, Math.min(ust.length - 1, Math.round(x / 4)))];
  // derinlikle kararma ve sıcak toprak tonu
  const dg = g.createLinearGradient(0, 560, 0, H); dg.addColorStop(0, 'rgba(120,70,30,0.06)'); dg.addColorStop(1, 'rgba(20,10,4,0.45)');
  g.fillStyle = dg; g.fillRect(0, 0, W, H);
  // katmanlar (toprak damarları)
  for (let k = 0; k < 7; k++) {
    const d = 24 + k * 34 + R() * 12, ph = R() * 6;
    g.beginPath();
    for (let x = 0; x <= W; x += 12) { const y = yy(x) + d + Math.sin(x * 0.008 + ph) * 9 + Math.sin(x * 0.027 + ph * 2) * 4; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.strokeStyle = 'rgba(40,22,10,0.22)'; g.lineWidth = 3 + R() * 3; g.stroke();
    g.strokeStyle = 'rgba(230,190,140,0.10)'; g.lineWidth = 1.4; g.translate(0, 4); g.stroke(); g.translate(0, -4);
  }
  // gömülü taşlar
  for (let i = 0; i < 120; i++) { // gömülü çakıl: küçük, toprak tonlu, düzensiz
    const x = R() * W, d = 16 + Math.pow(R(), 1.4) * 300, y = yy(x) + d, r = 2 + R() * 5, n = 6, ton0 = R();
    g.beginPath();
    for (let k = 0; k < n; k++) { const aa = (k / n) * 6.283 + R() * 0.5, rr = r * (0.65 + R() * 0.45); const px = x + Math.cos(aa) * rr * 1.3, py = y + Math.sin(aa) * rr * 0.8; k ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.closePath();
    g.fillStyle = dog(x, y - r, x, y + r, ton0 < 0.5 ? ['#a0907a', '#7a6a56', '#4e4232'] : ['#9a8468', '#6e5a44', '#46382a']); g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(30,18,8,0.55)'; g.lineWidth = 0.8; g.stroke();
    elips(x - r * 0.35, y - r * 0.3, r * 0.45, r * 0.22); g.fillStyle = 'rgba(255,245,225,0.22)'; g.fill();
  }
  // kökler
  g.strokeStyle = 'rgba(70,40,18,0.55)'; g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    let x = R() * W, y = yy(x) + 6; g.lineWidth = 1 + R() * 1.4; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 14; y += 4 + R() * 6; g.lineTo(x, y); } g.stroke();
  }
  // çim örtüsü (kumsal kıyıda kum)
  for (let x = 0; x < W; x += 4) {
    const top = yy(x), kum = sand && top > WATER - 30;
    const gg2 = g.createLinearGradient(0, top - 1, 0, top + 10);
    if (kum) { gg2.addColorStop(0, '#f2dfa6'); gg2.addColorStop(1, 'rgba(200,170,110,0)'); }
    else { gg2.addColorStop(0, '#8fcf55'); gg2.addColorStop(0.45, '#4e8a2c'); gg2.addColorStop(1, 'rgba(40,70,20,0)'); }
    g.fillStyle = gg2; g.fillRect(x, top - 1, 4.4, 11);
  }
  // çimin sarkan saçağı ve yaprak çizgileri
  for (let x = 0; x < W; x += 2.2) {
    const top = yy(x); if (sand && top > WATER - 30) continue;
    const h = 5 + hash(x * 7 | 0, 11) * 7;
    cizgi(x, top, x + 0.8, top + h, hash(x | 0, 5) > 0.5 ? 'rgba(40,80,20,0.75)' : 'rgba(120,180,70,0.6)', 1.2);
  }
  // çiçekler (gelincik, lale noktaları)
  for (let i = 0; i < 90; i++) {
    const x = R() * W, top = yy(x); if (sand && top > WATER - 30) continue;
    daire(x, top + 1.8, 1.4 + R()); g.fillStyle = R() < 0.6 ? '#d8352a' : '#f2e0a0'; g.fill();
  }
  g.restore();
  // TAŞ: her taşa üstten ışık, alttan gölge; kalelere yosun ve çatlak
  g = sctx; g.save(); g.globalCompositeOperation = 'source-atop';
  let x0 = LV.cx;
  for (const [w, h] of LV.blocks) {
    if (h > 0) {
      const gy = groundY(x0 + w / 2), top = gy - h - 14, bot = Math.max(groundY(x0), groundY(x0 + w), gy) + 45;
      for (let y = Math.floor(top / 12) * 12; y < bot; y += 12) {
        const row = Math.floor(y / 12), off = (row % 2) * 13;
        for (let bx = Math.floor((x0 + off) / 26) * 26 - off; bx < x0 + w; bx += 26) {
          g.fillStyle = 'rgba(255,246,225,0.32)'; g.fillRect(bx + 2, y + 2, 24, 1.6);
          g.fillStyle = 'rgba(255,246,225,0.18)'; g.fillRect(bx + 2, y + 2, 1.4, 10);
          g.fillStyle = 'rgba(30,20,10,0.28)'; g.fillRect(bx + 2, y + 10, 24, 2); g.fillRect(bx + 24.4, y + 2, 1.6, 10);
        }
      }
      const lg2 = g.createLinearGradient(x0, 0, x0 + w, 0);
      lg2.addColorStop(0, 'rgba(255,236,200,0.16)'); lg2.addColorStop(0.5, 'rgba(0,0,0,0)'); lg2.addColorStop(1, 'rgba(20,12,6,0.32)');
      g.fillStyle = lg2; g.fillRect(x0, top, w, bot - top);
      const vg = g.createLinearGradient(0, top, 0, gy + 10);
      vg.addColorStop(0, 'rgba(255,240,210,0.12)'); vg.addColorStop(1, 'rgba(30,20,10,0.25)');
      g.fillStyle = vg; g.fillRect(x0, top, w, bot - top);
      // yosun
      for (let k = 0; k < w / 6; k++) { const mx = x0 + R() * w, my = gy - R() * 40; elips(mx, my, 3 + R() * 6, 2 + R() * 3); g.fillStyle = `rgba(90,120,50,${0.18 + R() * 0.2})`; g.fill(); }
      // çatlak
      for (let k = 0; k < 2; k++) {
        let cx = x0 + 8 + R() * (w - 16), cy = gy - h + 20 + R() * (h * 0.6);
        g.beginPath(); g.moveTo(cx, cy); for (let s = 0; s < 5; s++) { cx += (R() - 0.5) * 10; cy += 4 + R() * 7; g.lineTo(cx, cy); }
        g.strokeStyle = 'rgba(30,22,14,0.6)'; g.lineWidth = 1.3; g.stroke();
      }
    }
    x0 += w;
  }
  g.restore();
  g = ctx;
}
const eskiBuild = window.buildWorld;
window.buildWorld = function () { eskiBuild(); araziBoya(); };
try { araziBoya(); } catch (e) { /* ilk dünya */ }

/* ==========================================================================
   C2 — Patlama, duman, gülle izi, sandık ve kale ayrıntıları
   Parçacık türleri aynı (smoke, flash, spark, debris, water) + yeni süsler
   (halka: şok dalgası, kor: yükselen kıvılcım, toz: yerden kalkan toz bulutu).
   Güncelleme döngüsü eskisi gibi (index.html updateParts): yalnız çizim.
   ========================================================================== */
// Duman pofu: üst-sol ışıklı, alt gölgeli, kenarı yumuşak kümelenmiş bulut
const POF = {};
function pofSpr(tur) {
  if (POF[tur]) return POF[tur];
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const R = tohum(tur.length * 131 + 7);
  const renk = tur === 'kara' ? [[70, 62, 56], [40, 34, 30], [110, 100, 90]]
    : tur === 'toz' ? [[176, 146, 104], [120, 92, 60], [214, 190, 150]]
      : [[214, 208, 198], [150, 142, 134], [250, 246, 238]];
  const blob = (bx, by, r, rgb, a) => {
    const gr = x.createRadialGradient(bx, by, 0, bx, by, r);
    gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(0.55, `rgba(${rgb},${a * 0.7})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = gr; x.beginPath(); x.arc(bx, by, r, 0, 6.29); x.fill();
  };
  // gölge tabanı
  for (let i = 0; i < 7; i++) { const a = R() * 6.28, d = R() * 18; blob(64 + Math.cos(a) * d, 70 + Math.sin(a) * d * 0.7, 26 + R() * 12, renk[1].join(','), 0.75); }
  // gövde
  for (let i = 0; i < 9; i++) { const a = R() * 6.28, d = R() * 20; blob(62 + Math.cos(a) * d, 62 + Math.sin(a) * d * 0.8, 22 + R() * 12, renk[0].join(','), 0.7); }
  // ışık
  for (let i = 0; i < 5; i++) { const a = -2.2 + R() * 1.2, d = 8 + R() * 14; blob(60 + Math.cos(a) * d, 58 + Math.sin(a) * d, 12 + R() * 8, renk[2].join(','), 0.55); }
  return (POF[tur] = c);
}
function pof(x, y, r, a, tur, rot) {
  if (a <= 0.01 || r <= 0) return;
  g.save(); g.globalAlpha = Math.min(1, a); g.translate(x, y); if (rot) g.rotate(rot);
  g.drawImage(pofSpr(tur), -r * 1.25, -r * 1.25, r * 2.5, r * 2.5); g.restore();
}
function sabit(p) { if (p.__r === undefined) { p.__r = Math.random(); p.__d = (Math.random() - 0.5) * 9; } return p.__r; }

window.drawParts = function () {
  for (const p of parts) {
    const a = clamp(p.life / p.max, 0, 1), r0 = sabit(p), yas = 1 - a;
    if (p.type === 'smoke') {
      // genç duman ateşle aydınlanır; yaşlandıkça büyür, ağarır, söner
      const kara = p.size > 14 && r0 < 0.35;
      pof(p.x, p.y, p.size * 1.2, Math.min(0.85, a * 0.8), kara ? 'kara' : 'ak', r0 * 6.28 + yas * p.__d * 0.2);
      if (yas < 0.25 && p.size > 7) hale(p.x, p.y + p.size * 0.2, p.size * 1.3, '255,140,50', (0.25 - yas) * 2.2);
    } else if (p.type === 'toz') {
      pof(p.x, p.y, p.size * (1 + yas * 0.9), a * 0.55, 'toz', r0 * 6.28);
    } else if (p.type === 'flash') {
      const R = p.size;
      hale(p.x, p.y, R * 2.2, '255,170,70', a * 0.9);
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(p.x, p.y); g.rotate(r0 * 6.28);
      // yıldız ışınları
      g.globalAlpha = a * 0.85;
      for (let k = 0; k < 8; k++) {
        const L = R * (k % 2 ? 0.9 : 1.5) * (0.8 + 0.4 * hash(k, (r0 * 999) | 0)), w = R * 0.11;
        g.rotate(PI / 4); g.beginPath(); g.moveTo(0, -w); g.lineTo(L, 0); g.lineTo(0, w); g.closePath();
        g.fillStyle = 'rgba(255,214,140,1)'; g.fill();
      }
      g.restore();
      daire(p.x, p.y, R * 0.95); g.fillStyle = dai(p.x, p.y, 0, R * 0.95, [`rgba(255,255,240,${a})`, `rgba(255,214,110,${a * 0.9})`, `rgba(255,120,30,${a * 0.5})`, 'rgba(200,60,10,0)']); g.fill();
    } else if (p.type === 'spark') {
      // hız yönünde parlayan çizgi + uçta küçük hale
      const L = 0.035, x1 = p.x - p.vx * L, y1 = p.y - p.vy * L;
      g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      g.strokeStyle = `rgba(255,${150 + (r0 * 90) | 0},60,${a})`; g.lineWidth = p.size * 0.9;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(p.x, p.y); g.stroke();
      g.strokeStyle = `rgba(255,250,220,${a})`; g.lineWidth = p.size * 0.4; g.stroke();
      g.restore();
      if (r0 < 0.4) hale(p.x, p.y, p.size * 4, '255,170,60', a * 0.5);
    } else if (p.type === 'kor') {
      const t = 0.6 + 0.4 * Math.sin((time + r0 * 9) * 18);
      hale(p.x, p.y, p.size * 5, '255,120,30', a * 0.7 * t);
      daire(p.x, p.y, p.size * 0.6); g.fillStyle = `rgba(255,${200 + (r0 * 50) | 0},120,${a})`; g.fill();
    } else if (p.type === 'halka') {
      // şok dalgası: genişleyen, incelen ışık halkası
      const R = p.size * (0.25 + 0.75 * Math.pow(yas, 0.6));
      g.save(); g.globalCompositeOperation = 'lighter';
      elips(p.x, p.y, R, R * 0.82); g.strokeStyle = `rgba(255,230,180,${a * 0.55})`; g.lineWidth = Math.max(1, p.size * 0.09 * a); g.stroke();
      g.restore();
      elips(p.x, p.y, R * 1.04, R * 0.86); g.strokeStyle = `rgba(250,244,230,${a * 0.22})`; g.lineWidth = p.size * 0.16 * a + 0.5; g.stroke();
    } else if (p.type === 'debris') {
      // dönen taş/toprak parçası: düzensiz çokgen, üstte ışık, kontur
      const s = p.size, rot = r0 * 6.28 + yas * p.__d;
      g.save(); g.globalAlpha = Math.min(1, a * 2); g.translate(p.x, p.y); g.rotate(rot);
      g.beginPath();
      for (let k = 0; k < 5; k++) { const aa = k * 1.2566 + hash(k, (r0 * 777) | 0) * 0.6, rr = s * (0.42 + 0.3 * hash(k + 3, (r0 * 555) | 0)); k ? g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr) : g.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
      g.closePath(); g.fillStyle = p.c; g.fill();
      if (s > 2.5) { g.lineWidth = Math.min(0.9, s * 0.16); g.strokeStyle = 'rgba(30,18,8,0.75)'; g.stroke(); }
      g.rotate(-rot); daire(-s * 0.12, -s * 0.14, s * 0.18); g.fillStyle = 'rgba(255,240,215,0.35)'; g.fill();
      g.restore();
    } else if (p.type === 'water') {
      // hız yönünde uzayan damla, parlak nokta
      const sp = Math.hypot(p.vx, p.vy), an = Math.atan2(p.vy, p.vx), uz = 1 + Math.min(1.6, sp / 260);
      g.save(); g.translate(p.x, p.y); g.rotate(an);
      elips(0, 0, p.size * uz, p.size * 0.8); g.fillStyle = `rgba(190,226,248,${a * 0.85})`; g.fill();
      g.lineWidth = 0.5; g.strokeStyle = `rgba(40,90,120,${a * 0.5})`; g.stroke();
      daire(p.size * 0.3, -p.size * 0.3, p.size * 0.3); g.fillStyle = `rgba(255,255,255,${a})`; g.fill();
      g.restore();
    }
  }
};

/* ---------- mermiler ---------- */
function gulleCiz(x, y, r, tur, vx, vy) {
  const an = Math.atan2(vy, vx), sp = Math.hypot(vx, vy);
  // hız bulanıklığı (arkaya uzanan gölge)
  if (sp > 200) {
    g.save(); g.translate(x, y); g.rotate(an);
    const L = Math.min(r * 4, sp * 0.012);
    g.beginPath(); g.moveTo(0, -r * 0.9); g.lineTo(-L, -r * 0.35); g.lineTo(-L, r * 0.35); g.lineTo(0, r * 0.9); g.closePath();
    g.fillStyle = dog(0, 0, -L, 0, ['rgba(40,34,30,0.45)', 'rgba(40,34,30,0)']); g.fill(); g.restore();
  }
  daire(x, y, r);
  if (tur === 'tas') boya(dai(x - r * 0.35, y - r * 0.4, r * 0.1, r * 1.1, ['#d8ccb4', '#9a8a70', '#5e5040', '#3a3024']), OL, 0.9);
  else boya(dai(x - r * 0.35, y - r * 0.4, r * 0.05, r * 1.1, ['#cfd3d8', '#6c7078', '#2a2c30', '#121316']), OL, 0.9);
  if (tur === 'tas') { // taş gülle: oyuklar
    for (let k = 0; k < 4; k++) { const aa = k * 1.7 + 0.4; daire(x + Math.cos(aa) * r * 0.5, y + Math.sin(aa) * r * 0.5, r * 0.13); g.fillStyle = 'rgba(40,30,20,0.45)'; g.fill(); }
  }
  // parlama
  elips(x - r * 0.38, y - r * 0.42, r * 0.32, r * 0.2, -0.6); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fill();
}
function izCiz(p, r) {
  const n = p.trail.length; if (n < 2) return;
  // duman şeridi: ince yol + kabaran puf
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 1; i < n; i++) {
    const t0 = p.trail[i - 1], t1 = p.trail[i], f = i / n;
    g.beginPath(); g.moveTo(t0.x, t0.y); g.lineTo(t1.x, t1.y);
    g.strokeStyle = `rgba(236,230,220,${f * 0.28})`; g.lineWidth = r * (2.6 - f * 1.2); g.stroke();
  }
  g.restore();
  for (let i = 0; i < n; i += 2) {
    const t = p.trail[i], f = i / n;
    pof(t.x, t.y - (1 - f) * 6, r * (0.7 + (1 - f) * 1.6), f * 0.32, 'ak', i * 0.9);
  }
}
window.drawArrowShape = function (x, y, a, len) {
  g.save(); g.translate(x, y); g.rotate(a);
  // gövde
  cizgi(-len, 0, 0, 0, '#3a2412', 2.3); cizgi(-len, 0, 0, 0, '#a9783e', 1.3);
  // demir temren
  cokgen([6, 0, -2.5, -3, -1, 0, -2.5, 3]); boya(dog(0, -3, 0, 3, ['#e4e6ea', '#8a8e96', '#4a4c52']), OL, 0.5);
  // tüyler (al-ak)
  for (const sy of [-1, 1]) {
    g.beginPath(); g.moveTo(-len + 1, 0); g.quadraticCurveTo(-len + 4, sy * 4.2, -len + 8, sy * 0.6); g.lineTo(-len + 8, 0); g.closePath();
    boya(sy < 0 ? '#c0302a' : '#f1e8d6', OL, 0.35);
  }
  g.restore();
};
window.drawProjs = function () {
  for (const p of projs) {
    const K = KIND[p.kind];
    if (p.kind === 'ok') { drawArrowShape(p.x, p.y, Math.atan2(p.vy, p.vx), 22); continue; }
    if (p.kind === 'kursun') {
      const a = Math.atan2(p.vy, p.vx);
      g.save(); g.globalCompositeOperation = 'lighter';
      cizgi(p.x - Math.cos(a) * 22, p.y - Math.sin(a) * 22, p.x, p.y, 'rgba(255,220,150,0.35)', 3);
      cizgi(p.x - Math.cos(a) * 12, p.y - Math.sin(a) * 12, p.x, p.y, 'rgba(255,250,230,0.6)', 1.2);
      g.restore();
      daire(p.x, p.y, 2.4); boya(dai(p.x - 0.8, p.y - 0.8, 0.1, 2.6, ['#c8ccd0', '#4a4c50']), OL, 0.5);
      continue;
    }
    const r = K.size;
    izCiz(p, r);
    const humb = p.kind === 'humbara' || p.kind === 'ehavan';
    gulleCiz(p.x, p.y, r, p.kind === 'balyemez' ? 'tas' : 'demir', p.vx, p.vy);
    if (humb) {
      // humbara: ağızlık, yanan fitil
      const fx = p.x + r * 0.35, fy = p.y - r * 0.95;
      kutu(fx - r * 0.22, fy - r * 0.12, r * 0.44, r * 0.3, 1); boya('#8a6a2a', OL, 0.5);
      cizgi(fx, fy - r * 0.1, fx + r * 0.3, fy - r * 0.5, '#5a3a1e', 1.4);
      const t = 0.6 + 0.4 * Math.sin(time * 40 + p.x);
      hale(fx + r * 0.32, fy - r * 0.55, 12 + r, '255,150,50', 0.9 * t);
      daire(fx + r * 0.32, fy - r * 0.55, 1.8); g.fillStyle = '#fff6d0'; g.fill();
    }
  }
};

/* ---------- patlama ve atış süsleri (mantık aynı; yalnız parçacık eklenir) ---------- */
const eskiExplode = window.explode;
window.explode = function (x, y, r, dmg, sm) {
  const n0 = parts.length;
  eskiExplode(x, y, r, dmg, sm);
  if (parts.length > 1100) return;
  parts.push({ type: 'halka', x, y, vx: 0, vy: 0, life: 0.38, max: 0.38, size: r * 2.6, g: 0 });
  for (let k = 0; k < 6 + r / 8; k++) parts.push({ type: 'kor', x: x + rnd(-r / 2, r / 2), y: y + rnd(-r / 3, r / 4), vx: rnd(-60, 60), vy: rnd(-160, -40), life: rnd(0.8, 1.6), max: 1.6, size: rnd(1.2, 2.4), g: 60 });
  // yerde toz eteği
  const gy = surfaceY(x);
  if (Math.abs(gy - y) < r * 1.5) for (let k = 0; k < 5 + r / 10; k++) parts.push({ type: 'toz', x: x + rnd(-r, r), y: Math.min(gy, y + r * 0.4) - rnd(0, 8), vx: rnd(-90, 90), vy: rnd(-30, -5), life: rnd(1.2, 2.2), max: 2.2, size: rnd(r * 0.3, r * 0.55), g: -4 });
  void n0;
};
const eskiFire = window.fire;
window.fire = function (u, ang, pow, kind) {
  eskiFire(u, ang, pow, kind);
  if (kind === 'ok' || kind === 'kursun') return;
  const a = ang * PI / 180, dx = Math.cos(a), dy = -Math.sin(a), mx = u.x + dx * 24 * US, my = u.y - 16 * US + dy * 24 * US;
  parts.push({ type: 'halka', x: mx, y: my, vx: 0, vy: 0, life: 0.25, max: 0.25, size: 46, g: 0 });
  for (let i = 0; i < 7; i++) parts.push({ type: 'spark', x: mx, y: my, vx: dx * rnd(200, 420) + rnd(-60, 60), vy: dy * rnd(200, 420) + rnd(-60, 60), life: rnd(0.15, 0.35), max: 0.35, size: 2.2, g: 300 });
  for (let i = 0; i < 5; i++) parts.push({ type: 'smoke', x: mx + dx * rnd(4, 30), y: my + dy * rnd(4, 30), vx: dx * rnd(20, 60), vy: dy * rnd(20, 60) - rnd(10, 30), life: rnd(1.2, 2), max: 2, size: rnd(9, 15), g: -12 });
  for (let i = 0; i < 3; i++) parts.push({ type: 'toz', x: u.x + rnd(-20, 20), y: u.y - 4, vx: -dx * rnd(30, 80), vy: rnd(-25, -5), life: rnd(0.8, 1.3), max: 1.3, size: rnd(9, 14), g: -4 });
};
const eskiSplash = window.splashAt;
window.splashAt = function (x, size) {
  eskiSplash(x, size);
  parts.push({ type: 'halka', x, y: WATER, vx: 0, vy: 0, life: 0.5, max: 0.5, size: 30 + size * 5, g: 0 });
  for (let k = 0; k < 6; k++) parts.push({ type: 'water', x: x + rnd(-3, 3), y: WATER, vx: rnd(-25, 25), vy: rnd(-460, -300), life: rnd(0.7, 1), max: 1, size: rnd(2.5, 4), g: 800 });
};

/* ---------- ikmal sandığı ---------- */
window.drawCrates = function () {
  for (const c of crates) {
    if (c.gone) continue;
    g.save(); g.translate(c.x, c.y); g.scale(US, US);
    if (c.chute) {
      const sal = Math.sin(time * 2.2 + c.x) * 0.06;
      g.save(); g.rotate(sal);
      // ipler
      g.lineWidth = 0.5; g.strokeStyle = 'rgba(70,46,22,0.9)';
      for (const ux of [-16, -8, 0, 8, 16]) { g.beginPath(); g.moveTo(ux * 0.45, -12.5); g.lineTo(ux, -30); g.stroke(); }
      // kubbe: al-ak dilimli bez
      g.beginPath(); g.moveTo(-18, -30); g.bezierCurveTo(-18, -50, 18, -50, 18, -30); g.quadraticCurveTo(13.5, -33, 9, -30); g.quadraticCurveTo(4.5, -33, 0, -30); g.quadraticCurveTo(-4.5, -33, -9, -30); g.quadraticCurveTo(-13.5, -33, -18, -30); g.closePath();
      g.save(); g.clip();
      for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#efe2c2' : '#b3261e'; g.fillRect(-18 + k * 9, -52, 9, 24); }
      g.fillStyle = dog(-18, 0, 18, 0, ['rgba(255,240,210,0.35)', 'rgba(0,0,0,0)', 'rgba(30,10,4,0.4)']); g.fillRect(-18, -52, 36, 24);
      g.fillStyle = dog(0, -46, 0, -30, ['rgba(255,255,255,0.18)', 'rgba(0,0,0,0.15)']); g.fillRect(-18, -52, 36, 24);
      g.restore();
      g.lineWidth = 0.7; g.strokeStyle = OL; g.stroke();
      for (const ux of [-9, 0, 9]) cizgi(ux, -30.5, ux * 0.4, -45, 'rgba(60,20,10,0.35)', 0.5);
      g.restore();
    }
    // gölge (yerde)
    if (c.land) yerGolgesi(0, 0.5, 11, 2.2, 0.35);
    const sifa = c.kind === 'sifa', ah = sifa ? '#5a8a46' : '#9a6a36';
    // tahta sandık
    kutu(-8.5, -13.5, 17, 13.5, 1.2); boya(dog(0, -13.5, 0, 0, [ton(ah, 0.15), ah, ton(ah, -0.3)]), OL, 0.7);
    for (const yy of [-9, -4.5]) cizgi(-8, yy, 8, yy, 'rgba(30,16,6,0.45)', 0.5);
    for (let k = 0; k < 6; k++) { daire(-6 + k * 2.4, -11 + (k % 3) * 4, 0.35); g.fillStyle = 'rgba(30,16,6,0.4)'; g.fill(); }
    // demir köşelik
    for (const [kx, ky] of [[-8.5, -13.5], [6, -13.5], [-8.5, -2.5], [6, -2.5]]) { kutu(kx, ky, 2.5, 2.5, 0.4); boya('#4a4c52', OL, 0.3); }
    // halat kuşak
    kutu(-8.6, -8.3, 17.2, 2.2, 0.6); boya(dog(0, -8.3, 0, -6.1, ['#f0cf7a', '#c9952f', '#8a6418']), OL, 0.35);
    kutu(-1.1, -13.6, 2.2, 13.7, 0.6); boya(dog(-1.1, 0, 1.1, 0, ['#f0cf7a', '#c9952f']), OL, 0.35);
    if (sifa) { // şifa: ak keçe üstünde hilal
      daire(4, -11, 2.4); boya('#f3e8cf', OL, 0.3);
      daire(4, -11, 1.6); g.fillStyle = '#c0302a'; g.fill(); daire(4.6, -11.2, 1.3); g.fillStyle = '#f3e8cf'; g.fill();
    } else { // mühimmat: üstte iki gülle
      gulleCiz(-3.6, -15, 2.2, 'demir', 0, 0); gulleCiz(3.6, -15, 2.2, 'demir', 0, 0);
    }
    g.restore();
  }
};

/* ---------- kale ayrıntıları (taş bitmapine boyanır; yıkılınca onunla gider) ---------- */
function kaleBoya() {
  if (!LV) return;
  g = sctx; g.save(); g.globalCompositeOperation = 'source-atop';
  let x = LV.cx, kapi = false;
  for (const [w, h, type] of LV.blocks) {
    if (h > 0) {
      const gy = groundY(x + w / 2), top = gy - h, ux = x + w / 2;
      // mazgal dişleri: üstte ışık, altta gölge, dişlerin arasında kornişe gölge
      for (let mx = x + 3; mx + 11 <= x + w; mx += 22) {
        if (type && Math.abs(mx + 5.5 - ux) < 30) continue;
        g.fillStyle = dog(mx, 0, mx + 11, 0, ['rgba(255,244,220,0.35)', 'rgba(255,244,220,0.05)', 'rgba(20,12,6,0.35)']); g.fillRect(mx, top - 14, 11, 14);
        g.fillStyle = 'rgba(255,248,230,0.45)'; g.fillRect(mx, top - 14, 11, 2);
      }
      // korniş (taş silme) dişlerin altında
      g.fillStyle = 'rgba(255,240,210,0.30)'; g.fillRect(x, top, w, 3);
      g.fillStyle = 'rgba(20,12,6,0.35)'; g.fillRect(x, top + 3, w, 3);
      // kemerli pencereler (uzun burçlarda)
      if (h >= 170 && w >= 60) {
        const xs = w >= 100 ? [x + w * 0.28, x + w * 0.72] : [ux];
        for (const wx of xs) {
          if (w >= 70 && h >= 150 && Math.abs(wx - ux) < 8) continue; // mazgal deliği burada
          const wy = top + h * 0.5, ww = 9, wh = 18;
          g.beginPath(); g.moveTo(wx - ww / 2, wy + wh); g.lineTo(wx - ww / 2, wy); g.arc(wx, wy, ww / 2, PI, 0); g.lineTo(wx + ww / 2, wy + wh); g.closePath();
          g.fillStyle = dog(0, wy - ww / 2, 0, wy + wh, ['#1a1410', '#2e241c']); g.fill();
          g.strokeStyle = 'rgba(255,240,210,0.35)'; g.lineWidth = 1.6; g.stroke();
          g.fillStyle = 'rgba(255,240,210,0.3)'; g.fillRect(wx - ww / 2 - 2, wy + wh, ww + 4, 2.4);
          // içeride meşale ışığı
          const ig = g.createRadialGradient(wx, wy + wh * 0.7, 0, wx, wy + wh * 0.7, ww); ig.addColorStop(0, 'rgba(255,170,70,0.55)'); ig.addColorStop(1, 'rgba(255,120,40,0)');
          g.fillStyle = ig; g.fillRect(wx - ww, wy - ww, ww * 2, wh + ww);
        }
      }
      // kale kapısı (ilk geniş burçta, zeminde): kemer, tahta, demir lamalar
      if (!kapi && w >= 80 && h >= 100) {
        kapi = true;
        const kw = Math.min(30, w * 0.36), kh = 40, kx = ux, ky = gy;
        g.beginPath(); g.moveTo(kx - kw / 2 - 5, ky); g.lineTo(kx - kw / 2 - 5, ky - kh + kw / 2); g.arc(kx, ky - kh + kw / 2, kw / 2 + 5, PI, 0); g.lineTo(kx + kw / 2 + 5, ky); g.closePath();
        g.fillStyle = 'rgba(30,20,12,0.45)'; g.fill();
        // kemer taşları
        for (let k = 0; k <= 6; k++) { const aa = PI + k * PI / 6; g.beginPath(); g.moveTo(kx + Math.cos(aa) * (kw / 2), ky - kh + kw / 2 + Math.sin(aa) * (kw / 2)); g.lineTo(kx + Math.cos(aa) * (kw / 2 + 5), ky - kh + kw / 2 + Math.sin(aa) * (kw / 2 + 5)); g.strokeStyle = 'rgba(255,240,210,0.4)'; g.lineWidth = 1; g.stroke(); }
        g.beginPath(); g.moveTo(kx - kw / 2, ky); g.lineTo(kx - kw / 2, ky - kh + kw / 2); g.arc(kx, ky - kh + kw / 2, kw / 2, PI, 0); g.lineTo(kx + kw / 2, ky); g.closePath();
        g.fillStyle = dog(kx - kw / 2, 0, kx + kw / 2, 0, ['#6a4224', '#8a5a30', '#4a2c16']); g.fill();
        g.save(); g.clip();
        for (let k = 1; k < 5; k++) { g.fillStyle = 'rgba(30,16,6,0.5)'; g.fillRect(kx - kw / 2 + k * kw / 5 - 0.6, ky - kh, 1.2, kh); }
        for (const ly of [ky - kh * 0.7, ky - kh * 0.3]) { g.fillStyle = '#3a3a40'; g.fillRect(kx - kw / 2, ly, kw, 3); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(kx - kw / 2, ly, kw, 0.8);
          for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(kx - kw / 2 + 3 + k * (kw - 6) / 4, ly + 1.5, 1, 0, 6.3); g.fillStyle = '#9aa0a8'; g.fill(); } }
        g.restore();
        g.strokeStyle = 'rgba(20,10,4,0.8)'; g.lineWidth = 1.2; g.stroke();
      }
    }
    x += w;
  }
  g.restore(); g = ctx;
}
const eskiBuild2 = window.buildWorld;
window.buildWorld = function () { eskiBuild2(); kaleBoya(); };
try { kaleBoya(); } catch (e) { /* ilk dünya */ }
})();
