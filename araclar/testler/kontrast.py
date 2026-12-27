#!/usr/bin/env python3
"""Okunurluk denetimi (G154): menülerde, pencerelerde ve SAVAŞ SIRASINDA her yazı, gerçekte üstünde durduğu zemine göre ölçülür. Normal yazı en az 4,5:1, büyük/kalın en az 3:1.
İki ölçüm vardır. SAYFA (gövde Denge ile ortak): düğme, gösterge ve pencere yazıları; gradyanda renk durakları tek tek denenir, en kötüsü sayılır; altı savaş alanı olan
yazıda ekran görüntüsünden gerçek noktalar okunur. TUVAL (gövde Yel Kanadı ile ortak): savaş alanına çizilen asker adları ve hasar sayıları; yazı rengi, harfin hemen çevresindeki
(en çok 3 CSS noktası) gerçek noktalarla karşılaştırılır, duman ya da patlama yazının üstüne çizildiyse o hali ölçülür. Gölge ve kontur ancak o çevreyi gerçekten değiştiriyorsa sayılır.
- Topçular'ın tek görünümü var (aydınlık/koyu ayrımı yok). Türkçe ve İngilizce; yan telefon 844x390, bilgisayar 1280x800, dik telefon 390x844, yan telefon 844x390 ve küçük yan telefon 667x375 klasik kumandayla.
- Her ekran ve pencere kendi seçicisiyle görünür ve en üstte olmalı, yalnız onun yazıları sayılır; açılmazsa ya da üstü kapalıysa hatadır. Kapalı (disabled) düğme sayılmaz.
- Oyunun saati ve rastgelesi sabittir: her koşu aynı savaşı ölçer. Beliren/sönen yazı tam göründüğü anda ölçülür.
Kullanım: python3 araclar/testler/kontrast.py   (KARE=klasör ekran görüntüsü bırakır, YALNIZ="tr 844x390" tek düzen, BOLUM=nisan yalnız nişandaki adları ölçer, AYRINTI=1 sayıları döker). Sorun varsa çıkış 1."""
import base64, collections, os, sys, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
WWW = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "www")
DUZEN = [("844x390", 844, 390, True, False), ("1280x800", 1280, 800, False, False), ("390x844 kumanda", 390, 844, True, True), ("844x390 kumanda", 844, 390, True, True), ("667x375 kumanda", 667, 375, True, True)]   # ad, en, boy, dokunmatik, klasik kumanda
ADRES = ""
JS = r"""(kok) => {
  const lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126*f(c[0]) + .7152*f(c[1]) + .0722*f(c[2]); };
  const oranla = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const renkler = (s) => [...s.matchAll(/rgba?\(([^)]+)\)/g)].map((m) => { const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; });
  const kar = (u, a) => [0, 1, 2].map((i) => u[i]*u[3] + a[i]*(1-u[3]));
  const karis = (u, a, o) => [0, 1, 2].map((i) => u[i]*o + a[i]*(1-o));
  const tekil = (l) => l.filter((v, i) => l.findIndex((o) => o.join() === v.join()) === i).slice(0, 48);
  const bol = (s) => { const r = []; let d = 0, b = 0; for (let i = 0; i < s.length; i++) { if (s[i] === "(") d++; else if (s[i] === ")") d--; else if (s[i] === "," && !d) { r.push(s.slice(b, i)); b = i + 1; } } r.push(s.slice(b)); return r.map((x) => x.trim()); };
  const onb = new Map();
  function bilgi(e) {   // öğenin kendi zemin katmanları (alttan üste), saydamlığı, resimli mi
    if (onb.has(e)) return onb.get(e);
    const cs = getComputedStyle(e), kat = [], c = renkler(cs.backgroundColor)[0]; let resim = false;
    if (c && c[3] > 0) kat.push([c]);
    for (const x of bol(cs.backgroundImage).reverse()) {
      if (/gradient/.test(x)) kat.push(renkler(x));
      else if (/^url\(/.test(x) && !/^url\("data:image\/svg/.test(x)) resim = true;   // gömülü SVG yalnız ince süs örgüsü
    }
    const b = { e, kat, kirpar: /^(HTML|BODY)$/.test(e.tagName) || cs.overflowX !== "visible" || cs.overflowY !== "visible", op: +cs.opacity, sabit: cs.position === "fixed", resim, dolu: kat.some((k) => k.every((r) => r[3] >= .99)) };
    onb.set(e, b); return b;
  }
  const gorunur = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === "none" || +s.opacity === 0) return false; } return getComputedStyle(e).visibility !== "hidden"; };
  // Üst öğenin zemini, yazı onun kutusundan taşıyorsa (çubuğun altındaki etiket) yazının altında değildir; kaydırılan/kırpan kutudan yazı taşamaz
  const altinda = (b, r) => { const q = b.e.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; return b.kirpar || (x >= q.left - 1 && x <= q.right + 1 && y >= q.top - 1 && y <= q.bottom + 1) ? b : { ...b, kat: [], dolu: false, resim: false }; };
  // Ekranı kaplayan pencere perdesi açıkken yalnız pencerenin içi görünür; arkadaki ekran kendi adımında ölçülür
  // Ekranın üstünde (z sırası) duran küçük pencere (ipucu, bildirim) perdenin içinde olmayabilir: ortasına dokununca kendisi çıkıyorsa üsttedir, çıkmıyorsa üstü kapalıdır
  const kutu = kok && [...document.querySelectorAll(kok)].find(gorunur), q0 = kutu && kutu.getBoundingClientRect(), dokun = document.createElement("style"); let ustte = false;
  if (kutu) { dokun.textContent = `${kok}, ${kok} * { pointer-events: auto !important }`; document.head.append(dokun); const x = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(1, q0.left + q0.width / 2)), Math.min(innerHeight - 1, Math.max(1, q0.top + q0.height / 2))); ustte = !!x && (kutu.contains(x) || x.contains(kutu)); dokun.remove(); }
  const perde = !ustte && [...document.querySelectorAll("body *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width >= innerWidth * .95 && r.height >= innerHeight * .95 && getComputedStyle(e).position === "fixed" && bilgi(e).kat.length && gorunur(e); }).pop();
  function ciftler(zincir, y) {   // [yazı, zemin] renk çiftleri: her katmanın her rengi, üst üste
    const n = zincir.length, m = zincir.findIndex((b) => b.op < 1); let s = 0, taban = [[255, 255, 255]];
    for (let i = 0; i < n && (m < 0 || i < m); i++) if (zincir[i].dolu) s = i;
    zincir.forEach((b, i) => { if (b.sabit && i > s && (m < 0 || i <= m)) { s = i; taban = [[255, 255, 255], [0, 0, 0]]; } });   // sabit katman her şeyin üstüne gelebilir
    const git = (i, p) => {
      let z = [p]; for (const k of zincir[i].kat) z = tekil(z.flatMap((a) => k.map((u) => kar(u, a))));
      let c = i === n - 1 ? z.map((b) => [kar(y, b), b]) : z.flatMap((b) => git(i + 1, b));
      if (zincir[i].op < 1) c = c.map(([t, b]) => [karis(t, p, zincir[i].op), karis(b, p, zincir[i].op)]);
      return c;
    };
    return taban.flatMap((p) => git(s, p));
  }
  const cizimler = [...document.querySelectorAll("img, canvas, video, svg")].filter((e) => !e.parentElement.closest("svg") && gorunur(e)).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width > 40 && r.height > 40);
  function cizimUstu(el, r) {   // yazının altında (kardeş) fotoğraf/tuval/çizim var ve arada dolu zemin yok mu
    if (el.closest("svg")) return true;
    for (const [c, q] of cizimler) {
      if (el.contains(c)) continue;
      const en = Math.min(r.right, q.right) - Math.max(r.left, q.left), boy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
      if (en <= 0 || boy <= 0 || en * boy < r.width * r.height * .25) continue;
      let dolu = false; for (let e = el; e && !e.contains(c); e = e.parentElement) if (altinda(bilgi(e), r).dolu) { dolu = true; break; }
      if (!dolu) return true;
    }
    return false;
  }
  const sorun = [], piksel = [], gorulen = new Set(); let olculen = 0;
  document.querySelectorAll("[data-okz]").forEach((e) => e.removeAttribute("data-okz"));
  function olc(el, t, cs, ek = "") {
    const yazi = t.replace(/\p{Emoji_Presentation}|\p{Emoji}\uFE0F|[\s\u200d]/gu, ""); if (!yazi) return;   // renkli emoji yazı rengini kullanmaz
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.right + scrollX <= 0 || !gorunur(el) || (perde && !perde.contains(el)) || (kok && !(kutu && kutu.contains(el)))) return;
    const svg = el.closest("svg"), boya = svg ? cs.fill : cs.color, y = renkler(boya)[0];
    const px = parseFloat(cs.fontSize) * (svg && el.getScreenCTM ? el.getScreenCTM().a : 1), esik = px >= 24 || (+cs.fontWeight >= 700 && px >= 18.66) ? 3 : 4.5;
    const k = { yazi: (ek + t).slice(0, 60), esik, renk: boya, sinif: el.tagName.toLowerCase() + "." + (el.getAttribute("class") || "").slice(0, 40) };
    if (!y) { sorun.push({ ...k, oran: 0, zemin: "yazı rengi çözülemedi" }); return; }
    if (y[3] === 0) return;
    olculen++;
    const zincir = []; for (let e = el; e; e = e.parentElement) zincir.unshift(altinda(bilgi(e), r));
    if (cs.textShadow !== 'none' || cizimUstu(el, r) || zincir.some((b, i) => b.resim && !zincir.slice(i + 1).some((x) => x.dolu))) {
      const op = zincir.reduce((o, b) => o * b.op, 1); el.setAttribute("data-okz", piksel.length); piksel.push({ ...k, px, y: [y[0], y[1], y[2], y[3] * op] }); return;
    }
    let kotu = null; for (const [a, b] of ciftler(zincir, y)) { const o = oranla(a, b); if (!kotu || o < kotu[0]) kotu = [o, b]; }
    if (kotu[0] < esik) sorun.push({ ...k, oran: +kotu[0].toFixed(2), zemin: `rgb(${kotu[1].map(Math.round)})` });
  }
  const pasif = (el) => { for (let e = el; e; e = e.parentElement) if (e.disabled) return true; return false; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const t = n.textContent.trim(), el = n.parentElement;
    if (!t || !el || gorulen.has(el) || /^(SCRIPT|STYLE|OPTION|TITLE|TEXTAREA)$/i.test(el.tagName) || pasif(el)) continue;
    gorulen.add(el); olc(el, t, getComputedStyle(el));
  }
  for (const el of document.querySelectorAll("input, textarea, select")) {
    if (pasif(el) || /^(checkbox|radio|range|color|file|hidden|button)$/.test(el.type)) continue;
    const v = el.tagName === "SELECT" ? el.selectedOptions[0]?.textContent.trim() : el.value;
    if (v) olc(el, v, getComputedStyle(el), "[değer] ");
    if (el.placeholder) { const ps = getComputedStyle(el, "::placeholder"); olc(el, el.placeholder, { color: ps.color, fontSize: ps.fontSize, fontWeight: ps.fontWeight }, "[ipucu] "); }
  }
  for (const el of document.querySelectorAll("body *")) for (const p of ["::before", "::after"]) {
    const cs = getComputedStyle(el, p), m = /^"(.*[\p{L}\p{N}].*)"$/u.exec(cs.content); if (m) olc(el, m[1], cs, `[${p}] `);
  }
  return { olculen, sorun, piksel, kapali: !!kok && !ustte };
}"""
ENKOTU = r"""
  const lin = []; for (let v = 0; v < 256; v++) { const x = v / 255; lin[v] = x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }
  const lum = (d, i) => .2126 * lin[d[i]] + .7152 * lin[d[i + 1]] + .0722 * lin[d[i + 2]];
  const oran = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  const yuzde = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
  // Sütun sütun (bir harf eni) en kötü karşıtlık: her sütunda yazının en açık/en koyu %10'u × çevrenin en kötü %10'u.
  function enKotu(yazi, zemin, m, w, h, r, dilim, dolu = 200) {
    let kotu = 99, say = 0; enKotu.yer = '';
    const yakin = new Uint8Array(w * h);   // harfin 2 ile r nokta ötesi, daire (1: ölçülür, 2: harfe bitişik)
    // Harfe bitişik nokta sayılmaz: tarayıcı aynı yazıyı iki tuvalde bir nokta kaydırabilir, o zaman harfin kendi yumuşak kenarı zemin sanılır.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[(y * w + x) * 4 + 3] > 40) for (let j = Math.max(0, y - r); j <= Math.min(h - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) if ((i - x) ** 2 + (j - y) ** 2 <= r * r) yakin[j * w + i] = 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[(y * w + x) * 4 + 3] > 0) for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) yakin[j * w + i] = 2;
    for (let x0 = 0; x0 < w; x0 += dilim) {
      const y = [], z = [], zk = [];
      for (let j = 0; j < h; j++) for (let i = x0; i < Math.min(w, x0 + dilim); i++) { const k = j * w + i, a = m[k * 4 + 3]; if (a > dolu) y.push(lum(yazi, k * 4)); else if (yakin[k] === 1) { z.push(lum(zemin, k * 4)); zk.push(k) } }
      if (y.length < 4 || z.length < 6) continue; say++;
      y.sort((a, b) => a - b);
      for (const t of [yuzde(y, .1), yuzde(y, .9)]) {
        const o = yuzde(z.map(v => oran(t, v)).sort((a, b) => a - b), .1); if (o >= kotu) continue; kotu = o;
        const v = zk.filter((k, i) => oran(t, z[i]) <= o), k = v[0];
        enKotu.yer = `+${k % w},${Math.floor(k / w)} zemin rgb(${zemin[k * 4]},${zemin[k * 4 + 1]},${zemin[k * 4 + 2]}); çevrede ${v.length}/${z.length} nokta`;   // bulguyu bulmak için: yazı kutusundaki yeri
      }
    }
    return say ? kotu : null;
  }
"""
# Sayfa betiklerinden önce çalışır: sabit tohum, elle ilerleyen saat, tuval yazılarının ölçümü.
TUVAL = "(() => {" + ENKOTU + r"""
  let tohum = 1923; Math.random = () => { tohum = (tohum + 0x6D2B79F5) >>> 0; let t = tohum; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 };
  let T = 0; const q = []; window.requestAnimationFrame = f => { q.push(f); return q.length }; window.cancelAnimationFrame = () => {}; performance.now = () => T;
  // Ara karelerde savaş ilerler ama çizilmez (yalnız hız için); son kare tam çizilir
  window.__kare = n => { const D = window.draw, bos = () => {}; for (let i = 0; i < (n || 1); i++) { if (D) window.draw = i < n - 1 ? bos : D; T += 16.667; for (const f of q.splice(0)) try { f(T) } catch (e) { console.error(e) } } };
  const P = CanvasRenderingContext2D.prototype, F = P.fillText; let O = null;
  const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }) };
  P.fillText = function (s, x, y) {
    const c = this; if (!O || !c.canvas.isConnected || !String(s).trim()) return F.apply(c, arguments);
    const m = c.getTransform(), o = c.measureText(s), dpr = c.canvas.width / c.canvas.clientWidth, boy = parseFloat(c.font.match(/([\d.]+)px/)[1]) * Math.hypot(m.a, m.b), px = boy / dpr, kalin = /bold/.test(c.font) || parseInt(c.font) >= 700;
    const r = Math.max(2, Math.round(Math.min(boy * .15, 3 * dpr))), nok = (a, b) => [m.a * a + m.e, m.d * b + m.f], A = nok(x - o.actualBoundingBoxLeft, y - o.actualBoundingBoxAscent), B = nok(x + o.actualBoundingBoxRight, y + o.actualBoundingBoxDescent);
    if (A[0] < 0 || A[1] < 0 || B[0] > c.canvas.width || B[1] > c.canvas.height) return F.apply(c, arguments);   // kenardan yarım görünen yazı bütün göründüğü karede ölçülür
    const X = Math.max(0, Math.floor(A[0]) - r - 1), Y = Math.max(0, Math.floor(A[1]) - r - 1), w = Math.min(c.canvas.width, Math.ceil(B[0]) + r + 1) - X, h = Math.min(c.canvas.height, Math.ceil(B[1]) + r + 1) - Y;
    const mt = tuval(w, h); mt.setTransform(m.a, m.b, m.c, m.d, m.e - X, m.f - Y); mt.font = c.font; mt.textAlign = c.textAlign; mt.textBaseline = c.textBaseline; mt.fillStyle = '#fff'; F.call(mt, s, x, y);
    F.apply(c, arguments);
    O.push({ yazi: String(s), renk: c.fillStyle, px, esik: px >= 24 || (kalin && px >= 18.66) ? 3 : 4.5, soluk: c.globalAlpha < .97, X, Y, w, h, r, dilim: Math.max(8, Math.round(boy)), maske: mt.getImageData(0, 0, w, h).data, c });
  };
  // Nişan denemesi: her açı ve güçte bir kare çizilir; adların kutuları (kontur içinde) oka, ok ucuna, atış yoluna ve sıra işaretine değmemeli, birbirine de binmemeli.
  // Şekiller oyunun gerçek çizim çağrılarından okunur, oyunun kendi yer hesabına güvenilmez.
  window.__nisan = () => {
    const ad = [], sekil = [], asil = {}, kaydet = {}; let yol = [], M, sahibi;
    const nok = (c, x, y) => { const m = c.getTransform(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f] };
    kaydet.beginPath = () => { yol = [] }; kaydet.moveTo = kaydet.lineTo = (c, x, y) => yol.push([x, y]); kaydet.arc = (c, x, y, r) => yol.push([x, y, r]);
    const ara = (c, tur, p) => { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; for (let k = 0; k <= 12; k++) sekil.push([tur, ...nok(c, a[0] + (b[0] - a[0]) * k / 12, a[1] + (b[1] - a[1]) * k / 12)]) } };
    kaydet.fill = c => { if (yol.length === 1 && yol[0][2] === 3.6) sekil.push(['yol', ...nok(c, yol[0][0], yol[0][1])]); else if (yol.length === 3 && c.lineWidth === 6 && c.lineCap === 'round') ara(c, 'uç', yol); else if (yol.length === 3 && c.fillStyle === '#e0b04a' && c.strokeStyle === '#5a3a10') ara(c, 'işaret', yol) };
    kaydet.stroke = c => { if (yol.length === 2 && c.lineWidth === 6 && c.lineCap === 'round') ara(c, 'ok', yol) };
    kaydet.strokeText = (c, t, x, y) => { M = c.getTransform(); const o = c.measureText(t), k = c.lineWidth / 2, A = nok(c, x - o.actualBoundingBoxLeft - k, y - o.actualBoundingBoxAscent - k), B = nok(c, x + o.actualBoundingBoxRight + k, y + o.actualBoundingBoxDescent + k); ad.push([t, ...A, ...B, x, y, nok(c, x, y), sahibi]) };
    for (const k in kaydet) { asil[k] = P[k]; P[k] = function () { if (this.canvas.isConnected) kaydet[k](this, ...arguments); return asil[k].apply(this, arguments) } }
    const G = {}; for (const k of ['drawSky', 'drawWater', 'drawUnit', 'drawParts', 'drawCrates', 'drawTent', 'drawFlag']) { G[k] = window[k]; window[k] = () => {} } G.sahneYazi = sahneYazi; window.sahneYazi = (...a) => { sahibi = a[7]; try { return G.sahneYazi(...a) } finally { sahibi = null } }; asil.drawImage = P.drawImage; P.drawImage = () => {};   // sahnenin kendisi bu ölçümde gerekmez, yalnız hız için
    const kotu = [], gor = { ok: 0, uç: 0, yol: 0, işaret: 0 }; let adim = 0;
    // Ad kimin: sahibinden başkasına daha yakın değil, başkasının can çubuğunu örtmüyor, yerinden en çok 40 birim uzakta
    const sahip = { karisik: [], gorunen: 0, ad: 0, sicrama: 0, yer: '', gizlenme: 0 }, can = u => [M.a * u.x + M.e, M.d * (u.y - 50 * US + 4.5) + M.f], r = () => scale * 27, by = () => scale * 4.5;
    const kimin = (etiket) => {
      const canli = units.filter(u => !u.gone && !u.dead); sahip.ad += canli.length;
      for (const [t, x0, y0, x1, y1, X, Y, , s] of ad) {
        const u = s || canli.filter(k => k.name === t).sort((a, b) => Math.hypot(a.x - X, a.y - 50 * US - 6 - Y) - Math.hypot(b.x - X, b.y - 50 * US - 6 - Y))[0]; if (!u) continue; sahip.gorunen++;
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, uz = k => { const [a, b] = can(k); return [Math.hypot(a - mx, b - my), Math.hypot(Math.max(0, x0 - a - r(), a - r() - x1), Math.max(0, y0 - b - by(), b - by() - y1))] }, ben = uz(u);
        if (Math.hypot(X - u.x, Y - (u.y - 50 * US - 6)) > 41) sahip.karisik.push(`${etiket}: ${t} yerinden ${Math.hypot(X - u.x, Y - (u.y - 50 * US - 6)) | 0} birim uzakta`);
        for (const k of canli) if (k !== u) { const o = uz(k), [a, b] = can(k); if (o[0] < ben[0] || o[1] < ben[1]) sahip.karisik.push(`${etiket}: ${t}, ${k.name} topçusuna daha yakın`); if (x0 < a + r() && x1 > a - r() && y0 < b + by() && y1 > b - by()) sahip.karisik.push(`${etiket}: ${t}, ${k.name} can çubuğunu örtüyor`) }
      }
    };
    try {
      for (let g = 5; g <= 100; g += 5) for (let a = -5; a <= 85; a += 5) {
        active.aim = a; aimPow = g / 100; time = adim++ * .37; ad.length = sekil.length = 0; draw(); kimin(`${a}°/%${g}`);
        const deg = new Set(); for (const [tur, x, y] of sekil) { gor[tur]++; for (const [t, x0, y0, x1, y1] of ad) if (x > x0 && x < x1 && y > y0 && y < y1) deg.add(`${t} ${tur} üstünde`) }
        for (let i = 0; i < ad.length; i++) for (let j = 0; j < i; j++) { const p = ad[i], q = ad[j]; if (p[1] < q[3] && q[1] < p[3] && p[2] < q[4] && q[2] < p[4]) deg.add(`${p[0]} ${q[0]} üstünde`) }
        if (deg.size) kotu.push(`${a}°/%${g}: ${[...deg].join(', ')}`);
      }
      // yarımşar derece gezerken (saniyede 30 kare) ad sıçramaz, yanıp sönmez
      for (const g of [50, 100]) for (const yon of [1, -1]) { let once = null; for (let n = 0; n <= 180; n++) {
        const a = yon > 0 ? -5 + n / 2 : 85 - n / 2; active.aim = a; aimPow = g / 100; time += 1 / 30; adim++; ad.length = sekil.length = 0; draw(); kimin(`${a}°/%${g}`);
        const simdi = new Map(); for (const x of ad) { const u = x[8] || units.filter(k => k.name === x[0]).sort((p, q) => Math.abs(p.x - x[5]) - Math.abs(q.x - x[5]))[0]; if (u) simdi.set(u, x[7]) }
        if (once) { for (const [u, p] of simdi) { const e = once.get(u); if (!e) { sahip.gizlenme++; continue } const s = Math.hypot(p[0] - e[0], p[1] - e[1]) / DPR; if (s > sahip.sicrama) { sahip.sicrama = s; sahip.yer = `${u.name} ${a}°/%${g}` } } } once = simdi } }
    } finally { for (const k in asil) P[k] = asil[k]; Object.assign(window, G); draw() }
    return { sahip: { ...sahip, karisik: sahip.karisik.slice(0, 4), n: sahip.karisik.length }, birim: scale / DPR, adim, kotu, eksik: Object.keys(gor).filter(k => !gor[k]) };
  };
  window.__olcKare = () => {   // bir kare çizilir; yazılar, üstlerine çizilen duman/patlama/su bittikten sonraki gerçek noktalarla ölçülür
    O = []; __kare(1); const l = O; O = null;
    return l.map(b => { const d = b.c.getImageData(b.X, b.Y, b.w, b.h).data, o = b.soluk ? null : enKotu(d, d, b.maske, b.w, b.h, b.r, b.dilim) ?? enKotu(d, d, b.maske, b.w, b.h, b.r, b.dilim, 100); return { yazi: b.yazi, renk: b.renk, px: +b.px.toFixed(1), esik: b.esik, soluk: b.soluk, oran: o === null ? null : +o.toFixed(2), yer: `${b.X},${b.Y} ${enKotu.yer}` } });
  };
})();"""
# Yazı bir kez parlak mor (hangi noktalara bastığı), bir kez saydam (çevresinde ne var; gölgesi durur) çekilir
GIZLE = "[data-okz], [data-okz] * { color: var(--okz) !important; -webkit-text-fill-color: var(--okz) !important; fill: var(--okz) !important; transition: none !important } :root { --okz: #f0f }"
PIKSEL = "async ([cekim, kutular, liste, olcek]) => {" + ENKOTU + r"""
  const oku = async (k) => { const im = new Image(); im.src = "data:image/png;base64," + k; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0); return x; };
  const sonuc = [], ac = []; for (const c of cekim) ac.push(await Promise.all(c.map(oku)));
  for (let i = 0; i < liste.length; i++) {
    if (!kutular[i]) { sonuc.push(null); continue; }
    const [n, x, y, w, h] = kutular[i], [m, d] = ac[n].map((t) => t.getImageData(x, y, w, h).data), k = liste[i], maske = new Uint8ClampedArray(d.length), yazi = new Uint8ClampedArray(d.length), fark = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
    for (let j = 0; j < d.length; j += 4) {
      const p = [d[j], d[j + 1], d[j + 2]], tam = fark(p, [255, 0, 255]), f = fark(p, [m[j], m[j + 1], m[j + 2]]); maske[j + 3] = f < 24 ? 0 : 255 * f / Math.max(1, tam);
      for (let z = 0; z < 3; z++) yazi[j + z] = k.y[z] * k.y[3] + p[z] * (1 - k.y[3]); yazi[j + 3] = 255;
    }
    const r = Math.max(2, Math.round(Math.min(k.px * .15, 3) * olcek)), dl = Math.max(8, Math.round(k.px * olcek)), o = enKotu(yazi, d, maske, w, h, r, dl) ?? enKotu(yazi, d, maske, w, h, r, dl, 100);
    sonuc.push(o === null ? null : [o, enKotu.yer]);
  }
  return sonuc;
}"""


# Savaş alanı gerçekten çizili mi: gök bütün tuvali kaplar, saydam nokta kalmışsa kare boştur
BOS = "() => { const c = document.querySelector('#c'), x = c.getContext('2d'); return [.1, .5, .9].some(f => x.getImageData(c.width * f | 0, c.height * .3 | 0, 1, 1).data[3] < 255) }"


class Olcum:
    def __init__(self, dil, duzen):
        self.dil, (self.duzen, en, by, self.dokun, self.gb) = dil, duzen
        self.boy, self.olcek, self.sorun, self.say = (en, by), 2 if self.dokun else 1, [], collections.Counter()
        self.ad = f"{dil} {self.duzen}"; self.tuvalde = collections.Counter()

    def kare(self, pg, ekran):
        if os.environ.get("KARE"): pg.screenshot(path=os.path.join(os.environ["KARE"], "".join(c if c.isalnum() else "-" for c in f"{self.ad} {ekran}") + ".png"))

    def hata(self, ekran, yazi, **k): self.sorun.append((ekran, dict(dict(yazi=yazi, oran=0, esik=1, renk="", zemin="", sinif=""), **k)))

    def olc(self, pg, ekran, en_az, kok, sart=None, kare=True):
        """kok: yalnız bu pencerenin/göstergenin içi sayılır, görünür ve en üstte olmalı. sart: ayrıca görünür olması gereken seçici. en_az: en az kaç yazı."""
        if kok not in ("#toast", "#top", "#bottom", "#banner", "#hint"): pg.evaluate("document.getElementById('toast').classList.remove('show')")   # önceki adımın bildirimi (gerçekte 2,6 sn) sonraki ekranın üstünde donup kalmasın; göstergelerle çakışması sayılır
        pg.wait_for_timeout(120); pg.evaluate("__kare(1)")   # yeniden boyutlanan tuval boş kalmasın: arkada gerçek sahne çizili olsun
        for s_ in (kok, sart):
            if s_ and not pg.locator(s_).first.is_visible(): return self.hata(ekran, "EKRAN AÇILMADI", zemin=s_)
        if kare: self.kare(pg, ekran)
        s = pg.evaluate(JS, kok); sorun = s["sorun"]
        if pg.evaluate(BOS): return self.hata(ekran, "SAHNE BOŞ: savaş alanı çizilmeden ölçülüyor", zemin="#c")
        if s["kapali"]: return self.hata(ekran, "ÜSTÜ KAPALI: pencere başka bir ekranın arkasında", zemin=kok)
        if s["piksel"]:
            stil = pg.add_style_tag(content=GIZLE); renk = lambda c: pg.evaluate("c => document.documentElement.style.setProperty('--okz', c)", c)
            kalan = list(range(len(s["piksel"])))
            for zorla in (False, True):   # önce ekranda görünenler tek çekimi paylaşır; görünmeyen tek tek ortaya kaydırılıp yeniden ölçülür
                cekim, kutular = [], []
                for i in kalan:
                    e = pg.query_selector(f'[data-okz="{i}"]'); k = e.bounding_box()
                    if zorla or not cekim or k["x"] < 0 or k["y"] < 0 or k["x"] + k["width"] > self.boy[0] or k["y"] + k["height"] > self.boy[1]:
                        if zorla: e.evaluate("e => e.scrollIntoView({ block: 'center', inline: 'center' })"); k = e.bounding_box()
                        cift = []
                        for c in ("#f0f", "transparent"): renk(c); cift.append(base64.b64encode(pg.screenshot(timeout=120000)).decode())
                        cekim.append(cift)
                    pay, o = 4, self.olcek; x, y = max(0, int(k["x"]) - pay), max(0, int(k["y"]) - pay); en, by = min(self.boy[0], int(k["x"] + k["width"]) + 1 + pay) - x, min(self.boy[1], int(k["y"] + k["height"]) + 1 + pay) - y
                    kutular.append([len(cekim) - 1, x * o, y * o, en * o, by * o] if en >= 1 and by >= 1 else None)
                sonuc = pg.evaluate(PIKSEL, [cekim, kutular, [s["piksel"][i] for i in kalan], self.olcek])
                for i, r in zip(kalan, sonuc):
                    k = s["piksel"][i]
                    if r and r[0] < k["esik"]: sorun.append({**k, "oran": round(r[0], 2), "zemin": "görsel " + r[1]})
                kalan = [i for i, r in zip(kalan, sonuc) if not r]
                if not kalan: break
            for i in kalan: self.hata(ekran, "GÖRÜNMÜYOR: " + s["piksel"][i]["yazi"], sinif=s["piksel"][i]["sinif"])
            if pg.evaluate(BOS): self.hata(ekran, "SAHNE BOŞ: savaş alanı ölçüm sırasında silindi", zemin="#c")
            stil.evaluate("e => { e.remove(); document.documentElement.style.removeProperty('--okz') }")
        self.say[ekran] += s["olculen"]
        if s["olculen"] < en_az: self.hata(ekran, "EKRAN ÖLÇÜLEMEDİ", esik=en_az, zemin=f"{s['olculen']} yazı")
        self.sorun += [(ekran, x) for x in sorun]

    def tuval(self, pg, ekran):
        for x in pg.evaluate("__olcKare()"):
            if x["oran"] is None: continue
            self.tuvalde["hasar" if x["yazi"][0] in "+-" else "ad"] += 1; self.say[ekran] += 1
            if x["oran"] < x["esik"]: self.sorun.append((ekran, dict(yazi=x["yazi"], oran=x["oran"], esik=x["esik"], renk=x["renk"], zemin=x["yer"], sinif=f"tuval {x['px']}px")))


# Mağaza sürümünün kabuğu yerine geçen taklit: satın alma ve bildirim köprüsü (hiçbir şey dışarı gitmez)
KABUK = """window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {
  NativePurchases: { getProducts: async () => ({ products: [{ priceString: '1,99 $' }] }), restorePurchases: async () => {}, getPurchases: async () => ({ purchases: [] }), purchaseProduct: async () => ({}) },
  LocalNotifications: { addListener() {}, cancel: async () => {}, schedule: async () => {}, checkPermissions: async () => ({ display: 'denied' }), requestPermissions: async () => ({ display: 'denied' }) } } };"""
# Beliren/sönen yazılar tam göründükleri anda durur; canlandırmalar bitmiş sayılır
DURGUN = "*, *::before, *::after { animation: none !important; transition: none !important } #banner.show, #toast.show { opacity: 1 !important }"


def sayfa(o, b, kabuk=False, dil=True):
    ctx = b.new_context(viewport={"width": o.boy[0], "height": o.boy[1]}, device_scale_factor=o.olcek, has_touch=o.dokun, locale="tr-TR" if o.dil == "tr" else "en-GB")
    ctx.set_default_timeout(120000)
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith((ADRES, "data:", "blob:")) else r.abort())
    ctx.add_init_script(TUVAL + (KABUK if kabuk else "") + f"localStorage.setItem('mranduv_grafik', '\"yuksek\"'); {'localStorage.setItem(`mranduv.dil`, `' + o.dil + '`);' if dil else ''} {'localStorage.setItem(`topcular-kumanda`, `{`+String.fromCharCode(34)+`gb`+String.fromCharCode(34)+`:true}`);' if o.gb and dil else ''}")
    pg = ctx.new_page(); pg.on("pageerror", lambda e: o.hata("sayfa hatası", str(e)[:200]))
    pg.goto(ADRES + "/index.html"); pg.add_style_tag(content=DURGUN); pg.evaluate("GrafikAyar.ayarla('yuksek')")
    js = lambda s, n=2, ms=60: (pg.evaluate("n => { " + s + "; __kare(n) }", n), pg.wait_for_timeout(ms))
    # yeniden boyutlanan tuval silinir; oyunda bir sonraki kare 16 ms sonra gelir, burada saat elle ilerlediği için hemen çizilir
    pg.evaluate("() => { const R = resize; resize = () => { R(); draw() }; addEventListener('resize', () => draw()) }")
    js(""); return ctx, pg, js


GOKLER = (0, 5, 10, 15)   # her seferin (gökyüzünün) ilk bölümü


def menuler(o, b):
    ctx, pg, js = sayfa(o, b, dil=False); m = lambda *a, **k: o.olc(pg, *a, **k)
    m("dil sorusu", 4, "#dilSoru"); js(f"document.querySelector('#dilSoru [data-k={o.dil}]').click()", ms=300)
    if o.boy[1] > o.boy[0]: m("telefonu çevir", 2, "#rotate")
    if o.gb: js("__tpKumanda.degistir()", ms=900)
    for i in GOKLER:
        js(f"S.open = {i + 1}; setup({i}); goMenu()"); m(f"ana menü, gökyüzü {i // 5 + 1}", 10, "#menu")
        for n in (900, 1500): js("", n); m(f"ana menü, gökyüzü {i // 5 + 1}, kaymış", 10, "#menu", kare=False)
    js("toast('Bağlantı kopyalandı, istediğin yere yapıştır.')"); m("bildirim, ana menüde", 1, "#toast")
    js("PK.bastan(); S.open = 1; S.stars = []; openMap()"); m("rehber: harita", 4, "#rh"); js("document.querySelector('#rh [data-rh=kapat]').click()"); m("bildirim, haritada", 1, "#toast"); js("PK.bastan(); rhGizle()")
    js("S.open = 43; S.stars = Array.from({ length: 42 }, (_, i) => 1 + i % 3); goMenu()"); m("ana menü, devam", 10, "#menu")
    for s in (0, 1, 2, 3, 8): js(f"openMap({s}); rhGizle()", ms=120); m(f"harita {s + 1}", 20, "#map")
    js("goMenu()"); kart(o, js, m, "goMenu()")
    for ad, ac, kok, n, kapa in (("Diğer oyunlarımız", "Vitrin.ac()", ".vtPerde", 12, "Vitrin.kapat()"), ("Tam Sürüm (web)", "TamSurum.ac(null, null, 38)", ".tsPerde", 5, "TamSurum.kapat()")): js(ac, ms=300); m(ad, n, kok); js(kapa)
    for i in (0, 2, 4, 10, 21, 1922): js(f"S.open = 1923; setup({i}); LI = {i}; TamSurum.tamAc('deneme'); startLevel({i})", ms=120); m(f"bölüm girişi {i + 1}", 6, "#card", "#bGo")
    ctx.close()


def kart(o, js, m, kapa):
    """Nasıl Oynanır (lisanslar içinde), Ayarlar, silme onayı"""
    js("PK.goruldu('nisan', 'ruzgar'); howCard()", ms=120); m("Nasıl Oynanır ve lisanslar", 45, "#card", ".rhListe"); js("document.querySelector('#hBas').click()", ms=120); m("bildirim, kartın üstünde", 1, "#toast")
    js("ayarCard()", ms=300); m("Ayarlar", 14, "#card", "#aSil"); js("silCard()", ms=120); m("silme onayı", 4, "#card", "#sYes"); js("hideCard(); " + kapa)


def nisan(o, b):
    ctx, pg, js = sayfa(o, b)
    basla = lambda i: js(f"hideCard(); S.open = 1923; TamSurum.tamAc('deneme'); PK.kapat(); startLevel({i}); document.querySelector('#bGo').click()", 75, 120)   # 1. sıra
    for i in (0, 7, 10):   # iki ve üç topçu, düz ve dik arazi: her topçu sırayla nişan alır
        basla(i); js("rhGizle(); setHint(null)")
        for u in pg.evaluate("units.filter(u => u.team === 0).map(u => units.indexOf(u))"):
            js(f"active = units[{u}]; state = 'aim'; turnT = 60; manualCam = false; wind = 0", 40, 0); r = pg.evaluate("__nisan()"); g = f"nişan, bölüm {i + 1}, topçu {u + 1}"; o.say[g] += r["adim"]
            if r["eksik"]: o.hata(g, "ÇİZİLMEDİ: " + ", ".join(r["eksik"]))
            if r["kotu"]: o.hata(g, f"AD NİŞANI ÖRTÜYOR: {len(r['kotu'])}/{r['adim']} adım; {'; '.join(r['kotu'][:4])}")
            h = r["sahip"]
            if os.environ.get("AYRINTI"): print(f"   {o.ad} {g}: {r['adim']} adım, karışık {h['n']}, görünen ad %{100 * h['gorunen'] // max(1, h['ad'])}, en büyük sıçrama {h['sicrama']:.0f} px ({h['yer']}), yeniden belirme {h['gizlenme']}", flush=True)
            if h["n"]: o.hata(g, f"AD KİMİN BELLİ DEĞİL: {h['n']} kez; {'; '.join(h['karisik'])}")
            if h["sicrama"] > 41 * r["birim"]: o.hata(g, f"AD SIÇRIYOR: {h['sicrama']:.0f} px, {h['yer']}")
            if h["gorunen"] < h["ad"] * .35: o.hata(g, f"ADLAR GÖRÜNMÜYOR: {h['gorunen']}/{h['ad']}")
            js("active.aim = 35; aimPow = .6"); o.kare(pg, g)
    ctx.close()


def savas(o, b):
    ctx, pg, js = sayfa(o, b); m = lambda *a, **k: o.olc(pg, *a, **k)
    hud = lambda ad: (m(ad + ", üst", 5, "#top"), m(ad + ", alt", 3 if o.gb else 9, "#bottom", kare=False))
    basla = lambda i: js(f"hideCard(); S.open = 1923; TamSurum.tamAc('deneme'); PK.kapat(); startLevel({i}); document.querySelector('#bGo').click()", 75, 120)   # 1. sıra
    js("S.open = 1; startLevel(0); document.querySelector('#bGo').click()", 75, 120); m("ilk bölüm yönlendirmesi", 2, "#hint"); m("sıra yazısı", 2, "#banner"); hud("göstergeler, ilk bölüm")
    js("state = 'aim'; aimFrom({ x: active.x + 200, y: active.y - 200 })"); m("ilk bölüm yönlendirmesi, nişan", 2, "#hint"); js("setHint(null)")
    for basili in ("", ", basılı") if o.gb else ():   # kabuğun ortası savaş ekranıdır: parçalar tek tek ölçülür
        if basili: js("document.querySelectorAll('.tp-dug, .tp-menu').forEach(e => e.classList.add('bas'))")
        for s_, n in ((".tp-ad", 1), (".tp-hac", 2), (".tp-dug.a", 2), (".tp-dug.b", 2), (".tp-ipucu", 1), (".tp-menu", 1), (".tp-imza", 1)): m(f"klasik kumanda {s_}{basili}", n, s_, kare=False)
        js("document.querySelectorAll('.bas').forEach(e => e.classList.remove('bas'))")
    js("PK.bastan()")
    for k in pg.evaluate("RH_SIRA"): js(f"rhGizle(); rhGoster('{k}')"); m("rehber: " + k, 4, "#rh", kare=k in ("nisan", "sandik"))
    js("rhGizle(); PK.kapat()")
    for i in GOKLER + (8,) if o.dil == 'tr' and not (o.gb and o.boy[0] > o.boy[1]) else (5, 8):   # 9. bölüm: dağ ve havan; öbür düzenlerde aynı çizim, ayrı dil ya da kutu: iki bölüm yeter
        basla(i); g = f"bölüm {i + 1}"; m("sıra yazısı, " + g, 2, "#banner"); js("document.getElementById('banner').className = ''"); hud("göstergeler, " + g); o.tuval(pg, "asker adları, " + g)
        js("turnT = 3; updateTimer(); wind = 60; updateHUD()"); m("göstergeler, süre bitiyor, " + g, 5, "#top", "#tmr.low", kare=False)
        js("banner('SULAR YÜKSELİYOR', 'Kuşatma uzadı!')"); m("sular yazısı, " + g, 2, "#banner"); js("document.getElementById('banner').className = ''; toast('Ordudan ikmal sandığı geliyor!')"); m("bildirim, " + g, 1, "#toast"); js("document.getElementById('toast').className = 'panel'")
        # gerçek atışlar: bot nişan alır; gülle, humbara, balyemez; düşman da karşılık verir; kamera kaleye ve topçulara gider
        for tur in range(6):
            js(f"if (state === 'aim') {{ for (const k in ammo) ammo[k] = 9; weapon = ['gulle', 'humbara', 'balyemez'][{tur} % 3]; const p = planShot(active, 0); active.aim = p.ang; aimPow = p.pow; playerFire() }}", 1, 0)
            for n in range(26):
                js("", 9, 0); o.tuval(pg, "savaş, " + g)
                if n == 1 and tur == 0: m("göstergeler, siper, " + g, 5, "#top", "#tmr.low", kare=False)
                if n in (7, 14) and tur == 1: o.kare(pg, f"savaş {g} {n}")
            js("for (const u of units) if (!u.dead) u.hp = u.max; for (const k in ammo) ammo[k] = 9; dropCrate()", 1, 0)
            if pg.evaluate("state === 'over'"): break
        o.kare(pg, "savaş sonu " + g)
        js("camX = clampCam(LV.cx - 200); manualCam = true", 1, 0); o.tuval(pg, "kaledekiler, " + g); o.kare(pg, "kale " + g)
        for u in pg.evaluate("units.filter(u => !u.dead && u.team === 1).map(u => units.indexOf(u))"):   # her askerin üstünde patlama ve duman
            js(f"const u = units[{u}]; u.hp = u.max; camX = clampCam(u.x - viewW / 2); manualCam = true; explode(u.x + 25, u.y - 90, 60, 7, .1)", 1, 0)
            for _ in range(4): o.tuval(pg, "patlama, " + g); js("", 7, 0)
            if u % 4 == 0: o.kare(pg, f"patlama {g} {u}")
    js("setPause(true)", ms=120); m("mola", 8, "#card", "#pRes"); kart(o, js, m, "paused = false")
    js("setup(3); show('game'); PK.bastan(); shots = 5; endGame(true)", 3, 1700); m("bölüm sonu: zafer", 10, "#card", "#rhIc.rhKart"); js("document.querySelector('#rhIc [data-rh=kapat]').click()"); m("bildirim, bölüm sonunda", 1, "#toast")
    js("setup(1922); LI = 1922; shots = 500; endGame(true)", 3, 1700); m("bölüm sonu: son zafer", 8, "#card", "#bShare"); js("startLevel(2); endGame(false)", 3, 1700); m("bölüm sonu: bozgun", 5, "#card", "#bAgain")
    for tur, n in o.tuvalde.items(): o.say["tuval " + tur] = 0
    for tur in ("ad", "hasar"):
        if o.tuvalde[tur] < 20: o.hata("savaş", f"TUVAL ÖLÇÜLEMEDİ: {tur}", esik=20, zemin=f"{o.tuvalde[tur]} yazı")
    ctx.close()


def magaza(o, b):
    ctx, pg, js = sayfa(o, b, kabuk=True); m = lambda ad, *a, **k: o.olc(pg, "mağaza sürümü " + ad, *a, **k)
    js("goMenu()", ms=300); m("ana menü", 10, "#menu", "#menu .tsEk"); js("ayarCard()", ms=300); m("Ayarlar", 18, "#card", ".bilOrtakSatir"); js("hideCard()")
    js("TamSurum.ac(null, null, 38)", ms=300); m("Tam Sürüm", 6, ".tsPerde"); js("document.querySelector('.tsGeri').click()", ms=400); m("Tam Sürüm, sonuç", 6, ".tsPerde", ".tsMsj"); js("TamSurum.kapat()")
    js("BildirimOrtak.sor()"); m("bildirim sorusu", 4, "#bilOrtak"); js("document.querySelector('#bilOrtakH').click()")
    js("setup(2); show('game'); shots = 5; S.stars = [3, 3]; endGame(true)", 3, 1700); m("bölüm sonu: puan sorusu", 12, "#card", "#puanKutu"); ctx.close()


if __name__ == "__main__":
    class Sessiz(SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Sessiz, directory=WWW)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    ADRES = f"http://127.0.0.1:{srv.server_port}"
    toplam, gorulen, yalniz = 0, set(), os.environ.get("YALNIZ")
    isler = [(d, z) for z in DUZEN for d in ("tr", "en") if not yalniz or yalniz == f"{d} {z[0]}"]
    if not isler: sys.exit(f"YALNIZ={yalniz}: böyle bir düzen yok")
    with sync_playwright() as p:
        yol = os.environ.get("CHROMIUM", "/opt/pw-browsers/chromium"); b = p.chromium.launch(**({"executable_path": yol} if os.path.isfile(yol) else {}), timeout=180000)
        for o in [Olcum(*i) for i in isler]:
            for bolum in (nisan,) if os.environ.get("BOLUM") == "nisan" else (menuler, savas, nisan, magaza): bolum(o, b)
            toplam += len(o.sorun); print(f"== {o.ad}: {len(o.say)} ekranda {sum(o.say.values())} yazı ölçüldü (tuvalde {o.tuvalde['ad']} ad, {o.tuvalde['hasar']} hasar sayısı), {len(o.sorun)} bulgu", flush=True)
            for ekran, x in o.sorun:
                a = (o.duzen, x["yazi"] if x["oran"] else ekran + x["yazi"], x["sinif"].split(" ")[0], x["renk"])
                if a not in gorulen: gorulen.add(a); print(f"   {ekran}: {x['oran']} < {x['esik']}  {x['sinif']}  \"{x['yazi']}\"  {x['renk']} / {x['zemin']}", flush=True)
        b.close()
    print("okunurluk:", "sorun yok" if not toplam else f"{toplam} bulgu ({len(gorulen)} ayrı)")
    sys.exit(1 if toplam else 0)
