/* his.js — Mr. Anduv! ortak oyun hissi çekirdeği (G117). Kaynak: emreanduv/emreanduv-tamga-yolu ortak/his.js; birebir kopyalanır.
 * gamedev "game-feel" tarifinden, evren kurallarımıza göre:
 *  - Sarsıntı travma² ile (hafif vuruş az, ağır vuruş çok), titreşim değil yumuşak sinüs toplamı; gerçek zamanla söner.
 *  - Vuruş duraklaması (hit-stop) üst üste gelen vuruşta erken bitmez; en çok 0,15 sn.
 *  - Ayar: localStorage 'mrAnduvHis' {sarsinti:0..1, durma:true}; işletim sistemindeki "hareketi azalt" açıksa sarsıntı 0.
 * Kullanım:
 *   His.sars(0.4)            // olay: travma ekle (küçük .15, orta .4, büyük .8)
 *   var o=His.ofset(12)      // çizimde: {x,y,r} piksel ofseti (12 = en büyük px)
 *   His.ofsetDeger(sayac,norm,px) // oyunun eski sarsıntı sayacından yumuşak ofset (sayac/norm = travma)
 *   His.dur(0.08)            // vuruş duraklaması
 *   if(His.durdu()) return;  // güncellemede: duraklamadaysa oyun mantığını o kare atla (çizim sürer)
 *   His.olcek()              // dt çarpanı (duraklamada 0.05, değilse 1)
 *   His.pop(t)               // 0..1 → taşan yay eğrisi (ölçek için 1+...)
 *   His.kur({sarsinti:0.5})  // ayar
 */
(function () {
  'use strict';
  var AN = 'mrAnduvHis';
  var ayar = { sarsinti: 1, durma: true };
  try { var k = JSON.parse(localStorage.getItem(AN) || 'null'); if (k) { if (typeof k.sarsinti === 'number') ayar.sarsinti = k.sarsinti; if (typeof k.durma === 'boolean') ayar.durma = k.durma; } } catch (e) {}
  var azalt = false;
  try { var mq = matchMedia('(prefers-reduced-motion: reduce)'); azalt = mq.matches; mq.addEventListener && mq.addEventListener('change', function (e) { azalt = e.matches; }); } catch (e) {}
  var simdi = function () { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; };
  var travma = 0, son = simdi(), t = 0, durBitis = 0;
  var SONUM = 1.25;           // saniyede sönen travma
  function guc() { return azalt ? 0 : Math.max(0, Math.min(1, ayar.sarsinti)); }
  function ilerle() {
    var n = simdi(), dt = Math.min(0.1, Math.max(0, n - son)); son = n;
    travma = Math.max(0, travma - SONUM * dt); t += dt * 30;
  }
  function dalga(tr, px) {
    var s = tr * tr * guc();
    if (s <= 0) return { x: 0, y: 0, r: 0 };
    return { x: px * s * Math.sin(t * 1.7), y: px * 0.7 * s * Math.sin(t * 2.3 + 1.3), r: 0.04 * s * Math.sin(t * 1.1) };
  }
  var His = {
    sars: function (m) { travma = Math.max(0, Math.min(1, travma + (m || 0.3))); },
    travma: function () { return travma; },
    ofset: function (px) { ilerle(); return dalga(travma, px == null ? 10 : px); },
    ofsetDeger: function (sayac, norm, px) { ilerle(); var tr = Math.max(0, Math.min(1, (sayac || 0) / (norm || 10))); return dalga(Math.max(tr, travma), px == null ? 6 : px); },
    guc: guc,
    dur: function (sn) {
      if (!ayar.durma || azalt) return;
      var b = simdi() + Math.min(0.15, Math.max(0, sn == null ? 0.06 : sn));
      if (b > durBitis) durBitis = b;          // üst üste gelen vuruşta yalnız en geç biten sayılır
    },
    durdu: function () { return simdi() < durBitis; },
    olcek: function () { return simdi() < durBitis ? 0.05 : 1; },
    pop: function (x) { x = Math.max(0, Math.min(1, x)); var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
    kur: function (a) { for (var k in a) ayar[k] = a[k]; try { localStorage.setItem(AN, JSON.stringify(ayar)); } catch (e) {} },
    ayar: function () { return { sarsinti: ayar.sarsinti, durma: ayar.durma, azalt: azalt }; },
    // Phaser: kamera sarsıntısı ayara uyar; vuruş duraklaması fiziği gerçek zamanla kısa süre durdurur
    kamera: function (sahne, ms, siddet) { var g = guc(); if (g > 0 && sahne && sahne.cameras) sahne.cameras.main.shake(ms, siddet * g); },
    durPhaser: function (sahne, sn) {
      if (!ayar.durma || azalt || !sahne || !sahne.physics || !sahne.physics.world) return;
      var w = sahne.physics.world, id = (w.__hisId = (w.__hisId || 0) + 1);
      if (!w.isPaused) { w.pause(); w.__hisDurdurdu = true; }
      setTimeout(function () { if (w.__hisId === id && w.__hisDurdurdu) { w.__hisDurdurdu = false; w.resume(); } }, Math.min(150, (sn == null ? 0.06 : sn) * 1000));
    },
    // Kademeli olay: 'kucuk' | 'orta' | 'buyuk'
    // (G110 + G117) Aynı anda telefon da titrer: büyük → ağır, orta → orta, küçük → hafif (Titresim ayarına uyar, 90 ms'de bir)
    olay: function (kademe) {
      var T = window.Titresim, n = Date.now();
      if (T && n - (His._tit || 0) > 90) { His._tit = n; try { (kademe === 'buyuk' ? T.agir : kademe === 'orta' ? T.orta : T.hafif)(); } catch (e) {} }
      if (kademe === 'buyuk') { His.sars(0.8); His.dur(0.12); }
      else if (kademe === 'orta') { His.sars(0.4); His.dur(0.05); }
      else His.sars(0.15);
    }
  };
  window.His = His;
})();
