/* Mr. Anduv! ortak Tam Sürüm (Gelişim Defteri G70; Emre'nin kuralı, 17 ve 30 Kasım, 7 Aralık 2026)
   Yaşam Rehberi ve Nutuk Salonu dışında her oyun 1,99 $: ücretsiz indirme + ilk bölümden sonra oyun içinde tek seferlik
   Tam Sürüm (Apple IAP / Google Play Billing, eklenti @capgo/native-purchases). Tek kaynak: emreanduv-tamga-yolu
   ortak/tam-surum.js (birebir kopyalanır). Kurulum, oyunun kendi dosyasında:
     TamSurum.kur({ urun: 'com.anduv.oyun.tamsurum', anahtar: 'oyun-tam', dil: () => 'tr',
                    menuDugmesi: '#bShare', ayarSatiri: '#setHelp', goc: () => eskiOyuncuIlerideMi });
   Bölüm sınırında (oyunun ortasında değil); n = açılacak bölüm, h = oyuncunun ulaştığı en yüksek bölüm:
     if (TamSurum.kilitVar(n, h)) { TamSurum.ac(devamEt, vazgec, TamSurum.sinir(h)); return; }
   - 38 kuralı (Emre, 19 Aralık 2026; Gelişim Defteri G142): ilk 38 bölüm ücretsiz. 38'i çoktan geçmiş, Tam Sürüm'ü
     almamış oyuncunun sınırı bir sonraki 38 katıdır (40. bölümdeki oyuncu 76'da, 80'deki 114'te durur). Sınır ilk
     hesaplandığında kaydedilir, sonra büyümez. kilitVar() argümansız çağrılırsa eski davranış (yalnız tam mı) sürer.
   - Ana menüde ★ Tam Sürüm, Ayarlar'da ★ Tam Sürüm ve "Satın alımı geri yükle" (Apple 2.1(b) dersi) kendiliğinden eklenir:
     oyunun kendi düğmesi kopyalanır, yanına konur; alınınca gizlenir.
   - Satış yalnız telefon mağaza uygulamasında (iOS / Android). Steam, Quest ve masaüstü uygulamasında kilit yok.
   - Web (Emre'nin kararı, 19 Aralık 2026): başka bilgisayarlardaki web sürümünde de 38 kuralı geçerli; web'de satın
     alma olmadığı için kilit ekranında App Store, Google Play ve MrAnduvOS bağlantıları çıkar. MrAnduvOS'ta (yerel
     sunucunun eklediği window.MRANDUVOS işaretiyle) bütün oyunlar tam ve ücretsizdir; kilit yok.
   - goc(): bu sürümden önce ücretsiz kısmı geçmiş oyuncu kilitle karşılaşmaz (bir kez, hediye).
   - Hak kaydı ayrı anahtarda: oyunun "Verilerimi sil"i kendi kaydını siler, bunu silmez; silinse de açılışta mağazadan döner.
   - Açılışta sessiz kontrol yalnız mevcut satın alımlara bakar (Apple kimliği sormaz). Veri gönderilmez. */
(function () {
  'use strict';
  var O = {
    urun: '', anahtar: '', dil: function () { return 'tr'; }, menuDugmesi: null, ayarSatiri: null, goc: null,
    renk: { zemin: '#15171d', yazi: '#f4efe2', vurgu: '#e0b04a' }, yazi: {}
  };
  var Y = {
    tr: { dugme: '★ Tam Sürüm', baslik: 'Tam Sürüm', al: 'Tam Sürümü al', geri: 'Satın alımı geri yükle', sonra: 'Şimdi değil',
      metin: 'Oyunun tamamı tek seferlik ödemeyle açılır. Reklam yok, abonelik yok.',
      bolumSonu: 'İlk bölümü bitirdin! Devamı Tam Sürüm\'le açılır; ilerlemen kayıtlı, kaldığın yerden sürer.',
      bolumNo: '{n} bölüm ücretsizdi, hepsini bitirdin! Devamı Tam Sürüm\'le açılır; ilerlemen kayıtlı, kaldığın yerden sürer.',
      tamam: 'Tam Sürüm açıldı. Teşekkürler!', geriTamam: 'Tam Sürüm geri yüklendi.', olmadi: 'Satın alma tamamlanmadı.',
      yok: 'Bu hesapta Tam Sürüm bulunamadı.', baglan: 'Mağazaya bağlanılıyor…', imza: 'Bir Mr. Anduv! yapımıdır.',
      webMetin: '{n} bölüm ücretsizdi, hepsini bitirdin! Devamı için oyunu mağazadan indir; MrAnduvOS\'ta ise hepsi tam ve ücretsiz.',
      appStore: 'App Store\'da aç', googlePlay: 'Google Play\'de aç', mranduvos: 'MrAnduvOS\'u indir' },
    en: { dugme: '★ Full Version', baslik: 'Full Version', al: 'Get the Full Version', geri: 'Restore purchase', sonra: 'Not now',
      metin: 'Unlock the whole game with a one-time payment. No ads, no subscription.',
      bolumSonu: 'You finished the first chapter! The rest unlocks with the Full Version; your progress is saved.',
      bolumNo: 'You finished all {n} free chapters! The rest unlocks with the Full Version; your progress is saved.',
      tamam: 'Full Version unlocked. Thank you!', geriTamam: 'Full Version restored.', olmadi: 'The purchase was not completed.',
      yok: 'No Full Version found on this account.', baglan: 'Connecting to the store…', imza: 'A Mr. Anduv! production.',
      webMetin: 'You finished all {n} free chapters! To keep playing, get the game from the store; on MrAnduvOS every game is complete and free.',
      appStore: 'Open on the App Store', googlePlay: 'Open on Google Play', mranduvos: 'Get MrAnduvOS' }
  };
  var FIYAT = '1,99 $', fiyat = FIYAT, mesgul = false, perde = null, eklenenler = [];

  function D() { var d = 'tr'; try { d = O.dil() === 'en' ? 'en' : 'tr'; } catch (e) { /* */ } return d; }
  function T(k) { var d = D(); return (O.yazi[d] && O.yazi[d][k]) || Y[d][k]; }
  function oku() { try { return JSON.parse(localStorage.getItem(O.anahtar)) || {}; } catch (e) { return {}; } }
  function yaz(v) { try { localStorage.setItem(O.anahtar, JSON.stringify(v)); } catch (e) { /* */ } }
  function NP() { var C = window.Capacitor; return C && C.Plugins && C.Plugins.NativePurchases; }
  function platform() { try { return window.Capacitor && Capacitor.getPlatform ? Capacitor.getPlatform() : 'web'; } catch (e) { return 'web'; } }
  var quest = /OculusBrowser|Quest/i.test(navigator.userAgent || '');
  function satisVar() { return !!window.__TAM_TEST || (!quest && (platform() === 'ios' || platform() === 'android') && !!NP()); }
  // Başka bilgisayardaki web sürümü: 38 kuralı geçerli, satın alma yok (kilit ekranı mağaza ve MrAnduvOS'a yönlendirir)
  function webKilidi() {
    return !window.__TAM_TEST && platform() === 'web' && !quest && !window.MRANDUVOS && !window.__STEAM &&
      !/Electron/i.test(navigator.userAgent || '');
  }
  function kilitli() { return satisVar() || webKilidi(); }
  function tamMi() { return !kilitli() || !!oku().tam; }
  function urunBilgisi() {
    var paket = String(O.urun || '').replace(/\.tamsurum$/, ''), k = O.vitrin || paket.split('.').pop(), u = null;
    try { ((window.Vitrin && Vitrin.URUNLER) || []).forEach(function (x) { if (x.k === k) u = x; }); } catch (e) { /* */ }
    return { ios: u && u.ios, play: u && u.play };
  }
  function tamAc(neden) { var t = oku(); t.tam = true; t.neden = t.neden || neden || 'satin'; yaz(t); yenile(); }

  function fiyatYenile() {
    var P = NP();
    if (!satisVar() || !P || window.__TAM_TEST) return Promise.resolve(fiyat);
    return P.getProducts({ productIdentifiers: [O.urun], productType: 'inapp' }).then(function (r) {
      var f = r && r.products && r.products[0] && r.products[0].priceString; if (f) fiyat = f; yenile(); return fiyat;
    }).catch(function () { return fiyat; });
  }
  function satinAl() {
    var P = NP();
    if (oku().tam) return Promise.resolve(true);
    if (window.__TAM_TEST) { tamAc('deneme'); return Promise.resolve(true); }
    if (!satisVar() || !P || mesgul) return Promise.resolve(false);
    mesgul = true;
    return P.purchaseProduct({ productIdentifier: O.urun, productType: 'inapp', quantity: 1 }).then(function (r) {
      if (r && r.transactionId) { tamAc('satin'); return true; } return false;
    }).catch(function () { return false; }).then(function (ok) { mesgul = false; return ok; });
  }
  function geriYukle(sessiz) {
    var P = NP();
    if (oku().tam) return Promise.resolve(true);
    if (!satisVar() || !P || mesgul || window.__TAM_TEST) return Promise.resolve(false);
    mesgul = true;
    return Promise.resolve().then(function () { if (!sessiz) return P.restorePurchases().catch(function () {}); })
      .then(function () { return P.getPurchases({ productType: 'inapp' }); })
      .then(function (r) {
        var v = ((r && r.purchases) || []).some(function (p) {
          return p.productIdentifier === O.urun && (p.purchaseState === undefined || p.purchaseState === 'PURCHASED' || p.purchaseState === '1' || p.purchaseState === 1);
        });
        if (v) tamAc('geri-yukle'); return v;
      }).catch(function () { return false; }).then(function (ok) { mesgul = false; return ok; });
  }

  /* ---------- kilit penceresi ---------- */
  function stil() {
    if (document.getElementById('tsStil')) return;
    var r = O.renk, s = document.createElement('style'); s.id = 'tsStil';
    s.textContent = '.tsPerde{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.62);font-family:system-ui,-apple-system,"Segoe UI",sans-serif}' +
      '.tsPerde *{box-sizing:border-box;margin:0;letter-spacing:normal;text-transform:none}' +
      '.tsKutu{width:100%;max-width:400px;max-height:100%;overflow:auto;border-radius:18px;padding:22px 20px 16px;background:' + r.zemin + ';color:' + r.yazi + ';border:1px solid ' + r.vurgu + '55;box-shadow:0 18px 50px rgba(0,0,0,.5);text-align:center}' +
      '.tsKutu h2{font-size:22px;font-weight:800;color:' + r.vurgu + ';margin-bottom:10px}' +
      '.tsKutu p{font-size:15px;line-height:1.45;margin-bottom:16px;opacity:.95}' +
      '.tsKutu button{display:block;width:100%;min-height:48px;border:0;border-radius:12px;font:700 16px/1.2 system-ui,-apple-system,sans-serif;margin-top:10px;cursor:pointer}' +
      '.tsAl{background:' + r.vurgu + '!important;color:#141414!important;font-size:17px!important}' +
      '.tsGeri,.tsSonra{background:rgba(255,255,255,.1)!important;color:' + r.yazi + '!important}' +
      '.tsSonra{background:transparent!important;opacity:.8}' +
      '.tsMsj{min-height:20px;font-size:14px;font-weight:700;margin-top:10px;color:' + r.vurgu + '}' +
      '.tsImza{font-size:12px;opacity:.6;margin-top:12px}';
    document.head.appendChild(s);
  }
  function kapat(acildi) {
    if (!perde) return;
    var p = perde; perde = null; p.remove();
    var f = acildi ? p._sonra : p._vaz; if (typeof f === 'function') f();
  }
  function ac(sonra, vazgec, bolumSonu) {
    if (tamMi()) { if (typeof sonra === 'function') sonra(); return; }
    if (perde) return;
    stil();
    perde = document.createElement('div'); perde.className = 'tsPerde'; perde._sonra = sonra; perde._vaz = vazgec;
    perde.innerHTML = '<div class="tsKutu" role="dialog" aria-modal="true"><h2></h2><p></p><button class="tsAl" type="button"></button>' +
      '<button class="tsGeri" type="button"></button><button class="tsSonra" type="button"></button><div class="tsMsj"></div><div class="tsImza"></div></div>';
    var q = function (c) { return perde.querySelector(c); };
    q('h2').textContent = T('baslik'); q('p').textContent = typeof bolumSonu === 'number' ? T('bolumNo').replace('{n}', bolumSonu) : bolumSonu ? T('bolumSonu') : T('metin');
    q('.tsAl').textContent = T('al') + ' · ' + fiyat; q('.tsGeri').textContent = T('geri'); q('.tsSonra').textContent = T('sonra'); q('.tsImza').textContent = T('imza');
    var is = function (al) {
      if (mesgul) return; q('.tsMsj').textContent = T('baglan');
      (al ? satinAl() : geriYukle()).then(function (ok) {
        if (!perde) return;
        if (ok) { q('.tsMsj').textContent = al ? T('tamam') : T('geriTamam'); setTimeout(function () { kapat(true); }, 900); }
        else q('.tsMsj').textContent = al ? T('olmadi') : T('yok');
      });
    };
    q('.tsAl').addEventListener('click', function (e) { e.stopPropagation(); is(true); });
    q('.tsGeri').addEventListener('click', function (e) { e.stopPropagation(); is(false); });
    q('.tsSonra').addEventListener('click', function (e) { e.stopPropagation(); kapat(false); });
    perde.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.code === 'Escape' || e.code === 'KeyP') kapat(false); }, true);
    ['keydown', 'keyup'].forEach(function (t) { window.addEventListener(t, function f(e) { if (!perde) { window.removeEventListener(t, f, true); return; } if (e.code === 'Escape') kapat(false); e.stopPropagation(); }, true); });
    if (!satisVar()) {  // web: satın alma yok, yönlendirme
      var b = urunBilgisi(), n = typeof bolumSonu === 'number' ? bolumSonu : ADIM;
      q('p').textContent = T('webMetin').replace('{n}', n);
      var bag = function (sinif, metin, adres) {
        var a = document.createElement('button'); a.type = 'button'; a.className = sinif; a.textContent = metin;
        a.addEventListener('click', function (e) { e.stopPropagation(); window.open(adres, '_blank', 'noopener'); });
        return a;
      };
      var yer = q('.tsSonra');
      if (b.ios) yer.parentNode.insertBefore(bag('tsAl', T('appStore'), 'https://apps.apple.com/tr/app/id' + b.ios), yer);
      if (b.play) yer.parentNode.insertBefore(bag('tsGeri', T('googlePlay'), 'https://play.google.com/store/apps/details?id=' + b.play), yer);
      yer.parentNode.insertBefore(bag(b.ios ? 'tsGeri' : 'tsAl', T('mranduvos'), 'https://github.com/emreanduv/mranduvos/releases/latest'), yer);
      q('.tsAl').remove(); q('.tsGeri').remove();
      document.body.appendChild(perde);
      setTimeout(function () { var f = perde && perde.querySelector('button'); if (f) f.focus(); }, 30);
      return;
    }
    document.body.appendChild(perde);
    fiyatYenile().then(function () { if (perde) q('.tsAl').textContent = T('al') + ' · ' + fiyat; });
    setTimeout(function () { if (perde) q('.tsAl').focus(); }, 30);
  }

  /* ---------- menü ve Ayarlar'a düğme (oyunun kendi düğmesinin kopyası) ---------- */
  function temizle(k) {
    [k].concat(Array.prototype.slice.call(k.querySelectorAll('*'))).forEach(function (e) {
      ['id', 'data-t', 'data-act', 'data-a', 'data-v', 'data-rh', 'onclick', 'href', 'disabled', 'hidden'].forEach(function (a) { e.removeAttribute(a); });
    });
  }
  function yenile() {
    eklenenler = eklenenler.filter(function (x) { return (x.kap || x.d).isConnected; });
    var gizli = !kilitli() || !!oku().tam;
    eklenenler.forEach(function (x) {
      var t = x.geri ? T('geri') : T('dugme');
      if (x.d.textContent !== t) x.d.textContent = t;
      var g = x.kap || x.d, gz = gizli || (x.geri && !satisVar());
      if (g.hidden !== gz) g.hidden = gz;
      g.style.display = gz ? 'none' : '';
    });
  }
  function ekle(sec, menu) {
    if (!sec) return;
    Array.prototype.forEach.call(document.querySelectorAll(sec), function (b) {
      if (b.classList.contains('tsEk') || b.classList.contains('vtEk')) return;
      // bu çapaya eklediklerimiz hâlâ yerindeyse bir şey yapma (başka eklentilerin düğmeleri araya girebilir)
      if (b._tsEk && b._tsEk.every(function (e) { return e.isConnected; })) return;
      if (b._tsEk) b._tsEk.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); });
      // Ayarlar'da çapa kendi satırında tek başınaysa (Vitrin'in kuralı) satırın kopyasını ekle, satırın içine girme
      var satir = b.parentElement, tek = true;
      if (!menu && satir && satir !== document.body) {
        var dugmeler = satir.querySelectorAll('button,a,[role=button]').length;
        tek = dugmeler > 1 || !satir.children.length || satir.children.length > 3;
      }
      var cap = tek ? b : satir;
      var yap = function (geri) {
        var kap = cap.cloneNode(!tek); temizle(kap); kap.classList.add('tsEk');
        var k = tek ? kap : (kap.querySelector('button,a,[role=button]') || kap);
        if (!tek) Array.prototype.forEach.call(kap.querySelectorAll('button,a,[role=button]'), function (x) { if (x !== k) x.remove(); });
        k.addEventListener('click', function (e) {
          e.preventDefault(); e.stopImmediatePropagation();
          if (geri && !satisVar()) return;
          if (geri) { k.textContent = T('baglan'); geriYukle().then(function (ok) { k.textContent = ok ? T('geriTamam') : T('yok'); setTimeout(yenile, 2200); }); }
          else ac(null, null, false);
        }, true);
        eklenenler.push({ d: k, kap: kap, geri: geri }); return kap;
      };
      // Vitrin'in (Diğer oyunlarımız) düğmeleri çapaya yapışık durur; onların düzenini bozmamak için arkalarına/önlerine gir
      if (menu) { var son = b; while (son.nextElementSibling && son.nextElementSibling.classList.contains('vtEk')) son = son.nextElementSibling; var m = yap(false); b.parentNode.insertBefore(m, son.nextSibling); b._tsEk = [m]; }
      else {
        var ilk = cap; while (ilk.previousElementSibling && ilk.previousElementSibling.classList.contains('vtEk')) ilk = ilk.previousElementSibling;
        var a1 = yap(false), a2 = yap(true); ilk.parentNode.insertBefore(a1, ilk); ilk.parentNode.insertBefore(a2, ilk); b._tsEk = [a1, a2];
      }
    });
    yenile();
  }
  function kur(o) {
    for (var k in o) O[k] = o[k];
    // bir kez: eski oyuncuya hediye
    var t = oku();
    if (!t.goc) { t.goc = 1; try { if (typeof O.goc === 'function' && O.goc()) { t.tam = true; t.neden = 'eski-oyuncu'; } } catch (e) { /* */ } yaz(t); }
    var basla = function () {
      var hepsi = function () { ekle(O.menuDugmesi, true); ekle(O.ayarSatiri, false); };
      hepsi();
      var bek = 0;
      new MutationObserver(function (m) {
        if (bek || m.every(function (r) { return perde && perde.contains(r.target); })) return;
        bek = 1; setTimeout(function () { bek = 0; hepsi(); }, 40);
      }).observe(document.body, { childList: true, subtree: true });
      setInterval(yenile, 1500);
    };
    if (document.body) basla(); else document.addEventListener('DOMContentLoaded', basla);
    if (typeof O.ilerleme === 'function' && !oku().sinir38) { try { sinir(O.ilerleme()); } catch (e) { /* */ } }
    if (satisVar() && !tamMi()) setTimeout(function () { geriYukle(true); }, 2500);
    fiyatYenile();
  }
  var ADIM = 38;
  // 38 kuralı: h = oyuncunun ulaştığı en yüksek bölüm. İlk çağrıda sınır kaydedilir.
  function sinir(h) {
    var t = oku();
    if (!t.sinir38) {
      var g = Math.max(0, Number(h) || 0);
      try { if (!g && typeof O.ilerleme === 'function') g = Math.max(0, Number(O.ilerleme()) || 0); } catch (e) { /* */ }
      t.sinir38 = ADIM * Math.max(1, Math.ceil(g / ADIM)); yaz(t);
    }
    return t.sinir38;
  }
  function kilitVar(n, h) {
    if (tamMi()) return false;
    // argümansız eski çağrı (38 kuralına henüz geçmemiş oyun): yalnız mağaza uygulamasında kilitler; web'de açık kalır
    if (n == null) return satisVar();
    return Number(n) > sinir(h == null ? n - 1 : h);
  }
  window.TamSurum = {
    kur: kur, ac: ac, kapat: kapat, tamMi: tamMi, kilitVar: kilitVar, sinir: sinir, ADIM: ADIM, satisVar: satisVar, webKilidi: webKilidi,
    satinAl: satinAl, geriYukle: geriYukle, tamAc: tamAc, acikMi: function () { return !!perde; }, fiyat: function () { return fiyat; }, yazi: T
  };
})();
