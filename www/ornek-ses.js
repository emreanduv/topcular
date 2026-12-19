/* Mr. Anduv! ortak ses çekirdeği: ornek-ses.js (G120)
 * Gerçek ses dosyalarını (CC0, kaynakları LISANSLAR-SES.md) oyunun KENDİ AudioContext'iyle çalar.
 * Oyunun sentez sesleri yedek olarak kalır: dosya yüklenmediyse cal() false döner, oyun eskisi gibi tone()/noise() çalar.
 * Birebir kopyalanır; kaynak: emreanduv/emreanduv-tamga-yolu ortak/ornek-ses.js
 *
 * Kullanım:
 *   OrnekSes.kur({ ac: () => AC, sfx: () => SFXG, muzik: () => MUSG, kok: 'sesler/',
 *                  takim: { kilic: ['kilic1','kilic2','kilic3'], akce: ['akce1','akce2'] } });
 *   if (!OrnekSes.cal('kilic', { ses: 0.5 })) eskiSentez();
 *   (isteğe bağlı onYukle: ['muzik-savas'] ses dosyalarını önceden yükler)
 *   OrnekSes.muzik('muzik-col', 0.6)  // döngü, yumuşak geçiş; OrnekSes.muzik(null) susturur
 * Her çalışta perde ±%6 ve takımdaki dosyalar sırayla değişir (aynı ses üst üste tekrar duyulmaz).
 *
 * v2 (16 Ara 2026, Gelişim Defteri G140 "kendi müziğinle oyna"): oyuncu Spotify/YouTube dinliyorsa
 * (ses-kurtarici.js v4 SesKurtarici.disMuzik()) müzik çalmaz, çalıyorsa yumuşakça susar; dış müzik bitince
 * oyunun istediği müzik kendiliğinden geri gelir. Efektler (cal) her zaman karışarak çalar.
 * v3 (19 Ara 2026, G150): Ayarlar'da Müzik / Ses efektleri / Konuşmalar ayrı ayrı kapanır (ortak/ses-ayar.js).
 * Müzik kapalıyken müzik çalmaz; efekt ya da konuşma kapalıyken cal() çalmadan true döner (sentez yedeği çalmaz).
 */
(function () {
  'use strict';
  var A = { ac: null, sfx: null, muzik: null, kok: 'sesler/', takim: {} };
  var tampon = {}, yukleniyor = {}, sira = {}, sonCal = {}, aktif = 0;
  var muz = { ad: null, kaynak: null, kazanc: null, istek: null, ctx: null, canli: false };

  // Dış müzik (Spotify…) ya da Ayarlar › Müzik: Kapalı (ses-ayar.js, G150) → oyun müziği çalmaz
  function dis() { try { return !!((window.SesKurtarici && SesKurtarici.disMuzik && SesKurtarici.disMuzik()) || (window.SesAyar && !SesAyar.muzik())); } catch (e) { return false; } }
  // Ayarlar › Ses efektleri / Konuşmalar kapalıysa o ses çalmaz ('vox-' ile başlayanlar ya da o.konusma konuşmadır)
  function izin(ad, o) { try { if (!window.SesAyar) return true; return (o && o.konusma) || /^vox/.test(ad) ? SesAyar.konusma() : SesAyar.efekt(); } catch (e) { return true; } }
  function ctx() { try { return A.ac && A.ac(); } catch (e) { return null; } }
  function yukle(ad) {
    if (tampon[ad] || yukleniyor[ad]) return;
    var c = ctx(); if (!c) return;
    yukleniyor[ad] = true;
    // iOS (Capacitor) ses uzantılı dosyaları HTTP olmayan yanıtla verir: fetch'te r.ok false, status 0 olur ama gövde tamdır.
    // Bu yüzden r.ok'a değil gelen veriye bakılır (Malazgirt 2.1.0 TestFlight: müzik çalmıyordu).
    fetch(A.kok + ad + (A.uzanti || '.m4a')).then(function (r) { if (!r.ok && r.status !== 0) throw 0; return r.arrayBuffer(); })
      .then(function (b) { if (!b || b.byteLength < 64) throw 0; return b; })
      .then(function (b) {
        return new Promise(function (ok, no) { var p = c.decodeAudioData(b, ok, no); if (p && p.then) p.then(ok, no); });
      })
      .then(function (t) { tampon[ad] = t; if (muz.istek && muz.istek.ad === ad) muzikBaslat(); })
      .catch(function () { yukleniyor[ad] = false; });
  }
  function hepsiniYukle() {
    Object.keys(A.takim).forEach(function (k) { A.takim[k].forEach(yukle); });
    if (muz.istek) yukle(muz.istek.ad);
    (A.onYukle || []).forEach(yukle);
  }

  function cal(ad, o) {
    o = o || {};
    if (!o.muzik && !izin(ad, o)) return true;   // kapalı: çalmış say (oyun sentez yedeğine düşmesin)
    var c = ctx(); if (!c) return false;
    var liste = A.takim[ad] || [ad];
    var i = (sira[ad] = ((sira[ad] || 0) + 1) % liste.length);
    var dosya = liste[i], t = tampon[dosya];
    if (!t) { liste.forEach(yukle); return false; }
    var simdi = c.currentTime;
    if (o.ara && sonCal[ad] && simdi - sonCal[ad] < o.ara) return true;   // sık tekrarı seyrelt
    if (aktif > 14) return true;                                         // aynı anda en çok 14 ses
    sonCal[ad] = simdi;
    try {
      var s = c.createBufferSource(); s.buffer = t;
      var sapma = o.perde === 0 ? 0 : (o.perde || 0.06);
      s.playbackRate.value = (o.hiz || 1) * (1 + (Math.random() * 2 - 1) * sapma);
      var g = c.createGain(); g.gain.value = o.ses == null ? 0.6 : o.ses;
      s.connect(g); g.connect((o.muzik ? A.muzik && A.muzik() : A.sfx && A.sfx()) || c.destination);
      aktif++; s.onended = function () { aktif--; };
      s.start(simdi + (o.gecikme || 0));
      return true;
    } catch (e) { return false; }
  }

  function muzikDurdur(sure) {
    var c = ctx(); if (!muz.kaynak || !c) { muz.kaynak = null; return; }
    var k = muz.kaynak, g = muz.kazanc; muz.kaynak = null; muz.ad = null;
    try { g.gain.setTargetAtTime(0.0001, c.currentTime, (sure || 0.8) / 3); k.stop(c.currentTime + (sure || 0.8) + 0.1); } catch (e) {}
  }
  function muzikBaslat() {
    var c = ctx(), r = muz.istek; if (!c || !r) return;
    if (dis()) { if (muz.kaynak) muzikDurdur(0.8); return; }
    if (muz.ad === r.ad && muz.kaynak) { try { muz.kazanc.gain.setTargetAtTime(r.ses, c.currentTime, 0.3); } catch (e) {} return; }
    var t = tampon[r.ad]; if (!t) { yukle(r.ad); return; }
    muzikDurdur(1.2);
    try {
      var s = c.createBufferSource(); s.buffer = t; s.loop = true;
      var g = c.createGain(); g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.setTargetAtTime(r.ses, c.currentTime, 0.5);
      s.connect(g); g.connect((A.muzik && A.muzik()) || c.destination); s.start();
      muz.kaynak = s; muz.kazanc = g; muz.ad = r.ad; muz.ctx = c; muz.canli = c.state === 'running';
    } catch (e) {}
  }
  /* İlk açılışta iOS ses motorunu askıda (suspended/interrupted) başlatır; o sırada başlatılan müzik
   * motor açılınca da sessiz kalabiliyordu (Malazgirt 2.1.0: menü müziği ancak ses kapatılıp açılınca geliyordu).
   * Oyun her karede denetle() çağırır: müzik askıdaki ya da eski bir motorda başladıysa, motor çalışınca yeniden başlatılır. */
  function denetle() {
    var c = ctx(); if (!c || !muz.istek || dis()) return;
    if (c.state !== 'running') return;
    if (muz.kaynak && muz.ctx === c && muz.canli) return;
    if (!tampon[muz.istek.ad]) { yukle(muz.istek.ad); return; }
    var eski = muz.kaynak; muz.kaynak = null; muz.ad = null;
    try { if (eski) eski.stop(); } catch (e) {}
    muzikBaslat();
  }
  function muzik(ad, ses) {
    if (!ad) { muz.istek = null; muzikDurdur(); return; }
    muz.istek = { ad: ad, ses: ses == null ? 0.5 : ses };
    muzikBaslat();
  }

  /* Dış müzik başlayınca oyun müziği susar, bitince istenen müzik geri gelir (istek silinmez) */
  window.addEventListener('mranduv-dismuzik', function () { if (dis()) muzikDurdur(0.8); else muzikBaslat(); });

  window.OrnekSes = {
    kur: function (o) { for (var k in o) A[k] = o[k]; hepsiniYukle(); },
    cal: cal,
    muzik: muzik,
    denetle: denetle,
    durum: function () { return { dis: dis(), muzik: muz.ad, istek: muz.istek && muz.istek.ad, aktif: aktif, yuklu: Object.keys(tampon).length }; },
    hazir: function (ad) { var l = A.takim[ad] || [ad]; return l.some(function (d) { return !!tampon[d]; }); },
    /* AudioContext yeniden kurulunca (SesKurtarici) müzik yeni bağlama taşınır; tamponlar bağlamdan bağımsızdır */
    yenile: function () { muz.kaynak = null; muz.ad = null; hepsiniYukle(); muzikBaslat(); }
  };
})();
