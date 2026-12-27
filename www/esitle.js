/* Mr. Anduv! eşitleme v2 (G84): oyun/uygulama kaydı cihazlar arasında kaldığı yerden devam eder.
   Tek kaynak: emreanduv/emreanduv-tamga-yolu ortak/esitle.js; bütün ürünlere birebir kopyalanır. Denetim: ortak/testler/esitle-denetimi.mjs
   iPhone, iPad, Mac: Apple'ın iCloud anahtar-değer deposu (yerel eklenti "Esitle": oku, yaz, 'degisti' olayı; kurulum araclar/esitle_kur.py).
   Sunucu yok, üyelik yok; veri kullanıcının kendi iCloud hesabında durur. Android: Google'ın kendi yedeği (android:allowBackup).
   Kullanım (oyun betiklerinden ÖNCE):
     <script src="esitle.js"></script>                       → bütün kayıtlar eşitlenir (cihaza özgü olanlar hariç)
     window.ESITLE_ANAHTARLAR = ['kayit-v1'];                → yalnız bu anahtarlar (isteğe bağlı, betikten önce)
     window.ESITLE_HARIC = /not|.../ ya da ['a', 'b']        → cihazdan hiç çıkmayacak anahtarlar; yerleşik listeye EKLENİR, onun yerine geçmez
     window.ESITLE_BULUTTAN_SIL = ['a'] ya da /^a/           → cihazdan çıkmaz ve iCloud'a önceden gitmiş kopyası da boşaltılır; hiçbir cihazın
                                                               kendi kaydı silinmez (bulutta kalmış tek kopya önce bu cihaza alınır).
                                                               Ürün boşaltmayı kendisi yapıyorsa yalnız ESITLE_HARIC yeter; ikisi aynı işareti kullanır
     window.ESITLE_SORULAN = /kayit|.../                     → çakışınca oyuncuya sorulacak kayıtlar (isteğe bağlı)
     window.ESITLE_DIL = function () { return 'tr' ya da 'en'; }   → oyunda seçili dil (yoksa <html lang>); pencere açılırken ve açıkken okunur
     window.ESITLE_OZET = function (kayitlar, dil) { return { metin: 'Bölüm 12 · 30 yıldız', puan: 12030 }; }
                                                             → kayitlar: {anahtar: yazı}, bir kez bu cihazınki, bir kez iCloud'daki. metin pencerede
                                                               görünür, puanı büyük olan seçili gelir (eşit ya da belirsizse "Bu cihaz")
     window.ESITLE_MOLA = function (acik) {...}              → pencere açılınca true, kapanınca false. Yoksa oyuna "arka plana gidildi" denir
                                                               (document.hidden + visibilitychange): ürün kendi molasına girer, ses kapanınca döner.
                                                               Her durumda window'a 'mranduv-esitle-soru' olayı gider (detail.acik)
   KURAL: saat tek başına karar vermez. Buluttaki her kayıt hangi cihazın kaçıncı yazışını içerdiğini taşır ("c": {cihaz: sayaç}).
     - Bulut bizim durumumuzu içeriyorsa alınır; biz bulutu içeriyorsak bizimki gönderilir.
     - İki taraf da ayrı ayrı ilerlediyse hiçbiri ezilmez: oyuncuya sorulur, seçilmeyen "anahtar·eski" (·eski2, ·eski3) olarak saklanır.
       Bu cihazda gönderilmemiş bir şey yoksa ve açılıştan ya da dönüşten beri dokunulmadıysa sorulmadan yüklenir (önceki hali "·eski0").
       Bulut cevap vermeden eski kayıtla oynanmaya başlanması da buna girer.
     - Açılışta oyunun kendi yazdığı (sürüm göçü, varsayılan kayıt) oyuncunun ilerlemesi sayılmaz: buluta gitmez, buluttakini ezmez.
     - Silme, bulut onaylayana kadar mezar taşı olarak saklanır (yeniden açılışta ve internetsiz de).
   Buluttaki biçim: {t, v, c}. v1 yalnız t ve v'yi okur; v1'in yazdığı kayıtta c yoktur, o zaman içerik karşılaştırılır. */
(function () {
  'use strict';
  var C = window.Capacitor, yerli = !!(C && C.isNativePlatform && C.isNativePlatform());
  var P = yerli ? ((C.Plugins && C.Plugins.Esitle) || (C.isPluginAvailable && C.isPluginAvailable('Esitle') && C.registerPlugin ? C.registerPlugin('Esitle') : null)) : null;
  // iCloud anahtarı en çok 64 bayttır, çok uzunu uygulamayı çökertir: uzun anahtar hiç eşitlenmez. Türetilen anahtarlar (işaret, yedek) buluta gitmez.
  function kisa(k) { return unescape(encodeURIComponent(k)).length <= 64; }
  var LISTE = window.ESITLE_ANAHTARLAR ? window.ESITLE_ANAHTARLAR.filter(kisa) : null;
  // Cihaza özgü olanlar eşitlenmez: kumanda ölçüsü, VR görünüşü, ekran/ses aygıt ayarları, eşitlemenin kendi işaretleri
  var HARIC = /kumanda|gbW|gorunum|vr[_-]|ekran|olcu|·\w+$|^esitle|^_|capacitor|^CapacitorStorage/i;
  function uyar(kural, k) { return !!kural && (kural.test ? k.search(kural) >= 0 : kural.indexOf(k) >= 0); }
  function silinecek(k) { return typeof k === 'string' && k.indexOf('esitle·') !== 0 && uyar(window.ESITLE_BULUTTAN_SIL, k); }
  var E = window.ESITLE = { surum: 2, durum: P ? 'bekliyor' : 'yok', son: 0, bekleyen: false };
  if (!P) return;

  var LS = window.localStorage, SP = Storage.prototype, setI = SP.setItem, remI = SP.removeItem, getI = SP.getItem, clr = SP.clear;
  var ONEK = 'esitle·', META = ONEK + 'm·';
  var ILK_BEKLE = 60000, BOS_TEKRAR = 600000, BOS_GUN = 864e5, ACILIS = 10000, SORU_PAYI = 15000, CEVAP = 15000, SINIR = 1000000;
  var dogus = Date.now(), hareket = false, temas = false, donus = 0;   // hareket: oyuncu bu açılışta bir şeye dokundu mu; temas: açılıştan ya da son dönüşten beri
  // Açılış süresi sayfa yüklendikten sonra başlar: yavaş cihazda uzun yükleme oyun oynanmış sayılmaz
  var yuklendi = document.readyState === 'complete' ? dogus : 0;
  window.addEventListener('load', function () { yuklendi = yuklendi || Date.now(); });
  function gecen() { return yuklendi ? Date.now() - yuklendi : 0; }
  var hazir = false, bayat = true, bilinen = {}, okuNo = 0, okunan = 0, acikTur = 0, yine = false, tekrar = 0, tekrarZ = 0, zamanlayici = 0, bosZ = 0, kilit = false, pencere = null;
  var bekleyenIs = {}, ertelenen = {}, sonYaz = {}, sonIs = [[], []];              // karar bekleyen anahtarlar; bu açılışta "sonra" denenler

  function oku(k) { return getI.call(LS, k); }
  function koy(k, v) { try { setI.call(LS, k, v); return true; } catch (e) { return false; } }
  function kaldir(k) { try { remI.call(LS, k); } catch (e) {} }
  function json(s) { try { return JSON.parse(s); } catch (e) { return null; } }
  function izli(k) { return typeof k === 'string' && k.indexOf(ONEK) !== 0 && !silinecek(k) && !uyar(window.ESITLE_HARIC, k) && (LISTE ? LISTE.indexOf(k) >= 0 : !HARIC.test(k) && kisa(k)); }
  function ozet(v) { if (v == null) return 'yok'; var h = 5381; for (var i = 0; i < v.length; i++) h = ((h << 5) + h + v.charCodeAt(i)) | 0; return v.length + ':' + h; }
  function bayt(s) { var n = 0; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); n += c < 128 ? 1 : c < 2048 ? 2 : c >= 0xd800 && c < 0xe000 ? 2 : 3; } return n; }
  // İzlenen bütün anahtarlar: yerelde duranlar ve yalnız işareti kalanlar (silinmiş)
  function anahtarlar() { var r = {}; for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (k.indexOf(META) === 0) k = k.slice(META.length); if (izli(k)) r[k] = 1; } return r; }

  var CIKTI = ONEK + 'c·', BOSALDI = '{"t":"-","v":null,"haric":1}', acilisAnahtar = [];
  for (var ai = 0; ai < LS.length; ai++) acilisAnahtar.push(LS.key(ai));

  // Biçime bakılır, yazıya değil: v'si null, t'si sayı olmayan her değer "boşaltılmış" sayılır; üstüne yazılmaz, o kayıt yüklenmez
  function bosalmis(ham) { var x = json(ham); return !!x && x.v === null && typeof x.t !== 'number'; }

  // ---- Bu cihazın kimliği ve yazış sayacı
  var ben = json(oku(ONEK + 'cihaz'));
  if (!ben || !ben.id) ben = { id: 'c' + Math.random().toString(36).slice(2, 8) + (Date.now() % 46656).toString(36), n: 0 };

  /* Anahtar başına durum: c içerilen yazışlar, b son ortak değerin özeti (yoksa hiç eşitlenmedi), t son gerçek değişiklik,
     d '' temiz | 'y' yalnız açılış yazışı | 'g' gerçek değişiklik | 'x' silindi, henüz gönderilmedi;
     x silme anı (bulut onaylayana kadar), f kaydın bu cihazda sıfırdan doğduğu açılış (bulutla buluşunca kalkar) */
  function meta(k) {
    var m = json(oku(META + k)); if (m && m.c) return m;
    m = { c: {}, b: null, t: +(oku(k + '·t') || 0), d: '', f: 0 };
    var h = oku(k + '·h'), v = oku(k);
    if (h) { m.b = h; if (v != null && h !== ozet(v)) m.d = 'g'; }   // v1'den kalan işaretler
    else if (v != null) m.d = 'g';                                    // eşitlemeden önceki kayıt: gerçek ilerleme sayılır
    return m;
  }
  function metaYaz(k, m) { return koy(META + k, JSON.stringify(m)); }
  // Kancanın dışında (iframe, oyun motoru) değişen değer gerçek değişikliktir. Kendiliğinden kaybolan değer silme sayılmaz.
  function guncel(k) { var m = meta(k), v = oku(k); if (!m.d && v != null && m.b !== ozet(v)) { m.d = 'g'; m.t = Date.now(); metaYaz(k, m); } return m; }

  // ---- Önem: çakışınca oyuncuya sorulacak kayıt mı, küçük ayar mı
  var AYAR = /^mr_?anduv|(^|[._-])(ayar|ayarlar|settings|ses|dil|lang|tema|theme|grafik|bildirim|titresim|rehber|puan|tips|tab)([._-]|\d|$)/i;
  var HAK = /(^|[._-])(tam|satin|full|premium)([._-]|\d|$)/i;
  function onemli(k, a, b) {
    if (window.ESITLE_SORULAN) return window.ESITLE_SORULAN.test(k);
    if (AYAR.test(k) || HAK.test(k)) return false;
    return [a, b].some(function (v) { return v != null && v.length >= 80 && /^\s*[[{]/.test(v); });
  }
  /* İki kaydın içeriğini karşılaştırır: [a'nın ileride olduğu, b'nin ileride olduğu yer sayısı]. Sayı büyükse, işaret açıksa,
     liste uzunsa, alan fazlaysa ileridedir. Zaman damgaları (1e11 üstü sayılar) ve yazılar sayılmaz. */
  function kars(a, b) {
    var r = [0, 0], butce = 40000;
    function dolu(z) { if (!z) return false; if (typeof z === 'object') { for (var i in z) return true; return false; } return typeof z !== 'number' || Math.abs(z) <= 1e11; }
    function bak(x, y, d) {
      if (butce-- < 0 || d > 12) return;
      var xd = x !== null && typeof x === 'object', yd = y !== null && typeof y === 'object', k;
      if (xd && yd) {
        for (k in x) { if (k in y) bak(x[k], y[k], d + 1); else if (dolu(x[k])) r[0]++; }
        for (k in y) if (!(k in x) && dolu(y[k])) r[1]++;
        return;
      }
      if (xd || yd) { if (dolu(x) && !dolu(y)) r[0]++; if (dolu(y) && !dolu(x)) r[1]++; return; }
      if (typeof x === 'string' || typeof y === 'string') return;
      x = +x || 0; y = +y || 0; if (Math.abs(x) > 1e11 || Math.abs(y) > 1e11) return;
      if (x > y) r[0]++; else if (y > x) r[1]++;
    }
    bak(json(a), json(b), 0); return r;
  }

  // ---- Oyunun yazışları
  var gpAl = navigator.getGamepads;
  function kollar() { try { return Array.prototype.filter.call(gpAl ? gpAl.call(navigator) : [], function (g) { return g && g.connected !== false; }); } catch (e) { return []; } }
  function basiliMi() { return kollar().some(function (g) { return g.buttons.some(function (b) { return b.pressed; }) || g.axes.some(function (a) { return Math.abs(a) > 0.5; }); }); }
  function kol() { return kollar().length > 0; }
  // Kolun basışı olay üretmez: kol takılıysa yalnız dönüşün ilk 3 saniyesinde, hiçbir düğme basılı değilken dokunulmamış sayılır
  function dokunuldu() { return temas || (kol() && (!donus || Date.now() - donus > 3000 || basiliMi())); }
  function oynuyor() { return hareket || (hareket = kol()); }
  // İlk karşılaştırma bitmeden, oyuncu dokunmadan yapılan yazış açılış yazışıdır (sürüm göçü, varsayılan)
  // Hiç eşitlenmemiş yeni kayıt, bulut cevap vermiş olsa da oyuncu dokunmadan ilerleme sayılmaz: dokunulmamış varsayılan buluta gitmez
  function gercekMi(yeni) { return (hazir && !yeni) || oynuyor() || gecen() > ACILIS; }
  // İşaret değerden ÖNCE yazılır: arada kapanırsa açılış yazışı ilerleme sanılmaz, gerçek değişiklik de unutulmaz
  function isaretle(k, silme) {
    var m = guncel(k), eski = m.d, g = gercekMi(m.b == null && !m.x && (oku(k) == null || m.d === 'y')), simdi = Date.now();
    if (silme) {
      if (!g && !onemli(k, oku(k), null)) { if (!m.d) { m.d = 'y'; metaYaz(k, m); } return; }
      m.d = 'x'; m.t = m.x = simdi; metaYaz(k, m); delete bekleyenIs[k]; yedekSil(k);
      return;
    }
    if (oku(k) == null && m.b == null && !m.x && !m.d) m.f = dogus;
    if (g) { m.t = simdi; m.d = 'g'; if (eski !== 'g' || !(simdi - sonYaz[k] < 5000)) { sonYaz[k] = simdi; metaYaz(k, m); } }
    else if (!m.d) { m.d = 'y'; metaYaz(k, m); }
  }
  function yedekSil(k) { ['·eski', '·eski2', '·eski3', '·eski0'].forEach(function (s) { kaldir(k + s); }); }   // silinen kaydın yedeği de kalmaz
  /* Kaydı kaldırmadan yerine yenisini koyan silme (Kervan Yolu js/silme.js): yeni kayıt yeni bir "silIz" taşır ya da oyun
     "anahtar·h" işaretine 'silindi' yazar. İkisi de silmedir: buluttaki eski kayıt geri gelmez, sorulmaz. */
  function silIzi(v) { var i = v == null ? -1 : v.indexOf('"silIz":"'); return i < 0 ? '' : v.slice(i + 9, v.indexOf('"', i + 9)); }
  function yerineSilindi(k) { var m = guncel(k); m.x = m.t = Date.now(); m.d = 'g'; m.f = 0; metaYaz(k, m); delete bekleyenIs[k]; yedekSil(k); }
  // Oyun "anahtar·t" damgasını kendisi yazarsa (v1 arayüzü) değişiklik ya da silme gerçektir, bulut henüz cevap vermemiş olsa da
  function damgalandi(k) { var m = guncel(k); if (m.d === 'x') return; m.t = Date.now(); if (oku(k) == null) { m.d = 'x'; m.x = m.t; } else m.d = 'g'; metaYaz(k, m); }
  function planla(ms) { if (!zamanlayici) zamanlayici = setTimeout(function () { zamanlayici = 0; gonder(); }, ms); }

  SP.setItem = function (k, v) {
    k = String(k); if (this !== LS) return setI.call(this, k, v);
    if (!izli(k)) { var a = k.slice(0, -2); if (/·[th]$/.test(k) && izli(a) && !kilit) { if (k.slice(-1) === 't') damgalandi(a); else if (String(v) === 'silindi') yerineSilindi(a); } return setI.call(this, k, v); }
    if (kilit) return;                                             // buluttaki kayıt yerleşti, sayfa yenileniyor: bellekteki eski kayıt üstüne yazamaz
    v = String(v); var once = oku(k); if (once === v) return;
    isaretle(k, false); if (silIzi(v) && silIzi(v) !== silIzi(once)) yerineSilindi(k);
    setI.call(LS, k, v);
    if (hazir) planla(v.length > 100000 ? 10000 : 1500);
  };
  // Silme ("Verilerimi sil") hemen buluta da gider: kayıt bütün cihazlardan silinir
  SP.removeItem = function (k) {
    k = String(k); if (this !== LS) return remI.call(this, k);
    if (k.indexOf(ONEK) === 0) return;                             // bütün anahtarları gezen silme, silme kaydını götürmesin
    if (!izli(k)) { if (silinecek(k) && !kilit) koy(CIKTI + k, '1'); return remI.call(this, k); }
    if (kilit || oku(k) == null) return;
    isaretle(k, true); remI.call(LS, k); if (hazir) gonder(); else tur();
  };
  SP.clear = function () {
    if (this !== LS) return clr.call(this);
    if (kilit) return;
    var ks = [], sakla = {}, i, k;
    for (i = 0; i < LS.length; i++) ks.push(LS.key(i));
    ks.forEach(function (a) { if (izli(a)) isaretle(a, true); else if (silinecek(a)) koy(CIKTI + a, '1'); });
    for (i = 0; i < LS.length; i++) { k = LS.key(i); if (k.indexOf(ONEK) === 0) sakla[k] = oku(k); }
    clr.call(LS); for (k in sakla) koy(k, sakla[k]);
    if (hazir) gonder(); else tur();
  };

  // ---- Bulutla konuşma
  function yenidenDene() {
    E.durum = 'hata'; bayat = true; if (tekrarZ) return;
    tekrarZ = setTimeout(function () { tekrarZ = 0; tur(); }, [5000, 15000, 60000, 300000][Math.min(tekrar++, 3)]);
  }
  function kayit(k) { var b = bilinen[k] ? json(bilinen[k]) : null; return b && typeof b === 'object' && (b.v === null || typeof b.v === 'string') ? b : null; }
  function sayaclar(b) { return b.c && typeof b.c === 'object' ? b.c : { 1: +b.t || 0 }; }   // '1': eski sürümün yazdığı
  function icerir(a, b) { for (var k in b) if (!(a[k] >= b[k])) return false; return true; }
  function birlestir(a, b) { var c = Object.assign({}, a); for (var k in b) c[k] = Math.max(c[k] || 0, +b[k] || 0); return c; }

  /* Gerçek değişiklikler ve "zorla" verilenler (1: yeniden, 2: yeni yazış olarak) buluta gider. Önce yerel işaret, sonra yazış:
     yazış ulaşmazsa bulut bizden eski görünür ve bir sonraki okuyuşta yeniden gönderilir. */
  function gonder(zorla) {
    if (zamanlayici) { clearTimeout(zamanlayici); zamanlayici = 0; }
    if (!hazir || kilit) return;
    if (bayat || acikTur) { tur(); return; }                                // bulut bu arada değişmiş olabilir: önce bakılır
    zorla = zorla || {};
    var d = {}, ks = anahtarlar(), n = 0, k, toplam = 0, adet = 0, sigmadi = false;
    for (k in bilinen) { toplam += bayt(k) + bayt(bilinen[k]); adet++; }
    for (k in ks) {
      if (bekleyenIs[k] || bosalmis(bilinen[k])) continue;        // başka cihazda "buluta gitmez" denmiş kayıt yeniden yüklenmez
      var m = guncel(k), z = zorla[k], b = kayit(k);
      if (!z && m.d !== 'g' && m.d !== 'x') continue;
      var v = m.d === 'x' || (m.x && m.d === 'y') ? null : oku(k), h = ozet(v);
      if (v == null && !m.x && m.b !== 'yok') continue;
      if (b && m.x) m.c = birlestir(m.c, sayaclar(b));
      if (b && !z && !m.x && ozet(b.v) === h) { m.d = ''; m.b = h; m.c = birlestir(m.c, sayaclar(b)); metaYaz(k, m); continue; }
      var t = Math.max(m.t || Date.now(), b ? (+b.t || 0) + 1 : 0), c = Object.assign({}, m.c), yeniYazis = h !== m.b || z === 2 || !c[ben.id];
      if (yeniYazis) c[ben.id] = ben.n + 1;
      var s = JSON.stringify({ t: t, v: v, c: c }), yer = toplam - (bilinen[k] ? bayt(k) + bayt(bilinen[k]) : 0) + bayt(k) + bayt(s);
      if (yer > SINIR || (!bilinen[k] && adet >= 1024)) { sigmadi = true; continue; }   // iCloud'a sığmaz: yerel kayıt olduğu gibi kalır
      if (yeniYazis) { ben.n++; if (!koy(ONEK + 'cihaz', JSON.stringify(ben))) { sigmadi = true; break; } }
      var yeni = { c: c, b: h, t: t, d: v == null && oku(k) != null ? 'y' : '', f: m.f }; if (m.x) yeni.x = m.x;
      if (!metaYaz(k, yeni)) { sigmadi = true; continue; }
      toplam = yer; if (!bilinen[k]) adet++; bilinen[k] = d[k] = s; n++;
    }
    if (sigmadi) E.durum = 'buyuk';
    if (!n) return;
    var bitti = false, zs = setTimeout(function () { if (!bitti) { bitti = true; yenidenDene(); } }, CEVAP);
    P.yaz({ degerler: d }).then(function () { clearTimeout(zs); bitti = true; E.son = Date.now(); if (!sigmadi) E.durum = 'esit'; },
      function () { clearTimeout(zs); if (!bitti) { bitti = true; yenidenDene(); } });
  }

  // Bulutu oku ve karşılaştır. Aynı anda tek okuyuş; cevap gecikirse yenisi denenir ama geç gelen cevap da kullanılır.
  function tur() {
    if (kilit) return; if (acikTur) { yine = true; return; }
    var no = acikTur = ++okuNo; yine = false; bayat = false;
    var zs = setTimeout(function () { if (acikTur === no) { acikTur = 0; yenidenDene(); } }, CEVAP);
    P.oku({ anahtarlar: (!window.ESITLE_BULUTTAN_SIL && LISTE) || [] }).then(function (r) {
      clearTimeout(zs); if (no < okunan || kilit) return; okunan = no;
      acikTur = 0; tekrar = 0; if (tekrarZ) { clearTimeout(tekrarZ); tekrarZ = 0; }
      var b = (r && r.degerler) || {}, dolu = false, k, eskiB = bilinen; bilinen = {}; E.icloud = !!(r && r.icloud);
      for (k in b) if (izli(k) && typeof b[k] === 'string') { bilinen[k] = b[k]; dolu = true; }
      if (bosalt(b)) return;
      if (!hazir) {
        // Boş cevap "kayıt yok" demek değildir: iCloud ilk indirmeyi bitirmemiş olabilir. 'degisti' olayı beklenir; bu cihaz daha önce
        // eşitlenmişse boş cevap büsbütün şüphelidir, bir gün boyunca hiçbir şey gönderilmez.
        var ilk = +(oku(ONEK + 'bos') || 0), simdi = Date.now();
        if (!(ilk > 0 && ilk <= simdi)) ilk = 0;
        if (dolu) { hazir = true; kaldir(ONEK + 'bos'); }
        else if (ilk && simdi - ilk > (esitlenmisti() ? BOS_GUN : BOS_TEKRAR)) hazir = true;
        else if (!esitlenmisti() && simdi - dogus >= ILK_BEKLE) hazir = true;
        else {
          if (!ilk) koy(ONEK + 'bos', String(simdi));
          if (!bosZ && simdi - dogus < ILK_BEKLE) bosZ = setTimeout(function () { bosZ = 0; tur(); }, ILK_BEKLE - (simdi - dogus) + 50);
          if (yine) tur(); return;
        }
      }
      if (yine) { bilinen = eskiB; tur(); return; }                // bu arada yeni haber geldi: karar en son cevaba göre
      E.durum = 'esit'; E.son = Date.now(); karsilastir();
    }, function () { clearTimeout(zs); if (acikTur === no) { acikTur = 0; yenidenDene(); } });
  }
  /* Artık cihazdan çıkmayacak kaydın buluttaki kopyası boşaltılır. Eklenti anahtar kaldıramaz; {v: null} yazılsa v1 kendi yerel kaydını
     silerdi, boş yazı yazılsa v1 yeniden yüklerdi. Sayı olmayan "t" ile v1 ikisini de yapmaz (hiçbir karşılaştırma doğru çıkmaz).
     v1'li cihazda kayıt sonradan değişirse v1 onu yine yükler: v2 her okuyuşta yeniden boşaltır. */
  function bosalt(b) {
    var d = {}, n = 0, yerlesti = 0, bekle = false;
    for (var k in b) {
      if (!silinecek(k) || bosalmis(b[k]) || !kisa(k)) continue;
      var x = json(b[k]), v = x && typeof x.v === 'string' ? x.v : null, y = oku(k);
      if (v != null && !oku(CIKTI + k) && y !== v) {                // ilk karşılaşma: kaydın tek kopyası bulutta olabilir
        if (acilisAnahtar.indexOf(k) < 0 && !oynuyor()) { if ((y != null && !yedekle(k, y, v)) || !koy(k, v)) continue; yerlesti++; }
        else if (y == null) { bekle = true; continue; }             // oyuncu uygulamadayken yerleştirilmez, bulutta durur: sonraki açılışta
        else if (!yedekle(k, v, y)) continue;
      }
      if (!koy(CIKTI + k, '1')) continue;
      d[k] = BOSALDI; n++;
    }
    if (n) P.yaz({ degerler: d }).then(function () {}, function () { bayat = true; });
    if (!yerlesti) return false;
    kilit = true; setTimeout(function () { location.reload(); }, 50); return true;
  }
  function esitlenmisti() { for (var k in anahtarlar()) { var m = meta(k); if (m.c[ben.id] || (m.b && m.b !== 'yok')) return true; } return false; }

  // Anahtar için karar: '' yapacak iş yok | 'ayni' | 'gonder' | 'al' | 'sor' | 'kal' (sormadan bu cihazdaki)
  function karar(k, m, v, b) {
    var bh = ozet(b.v), c = b.c && typeof b.c === 'object' ? b.c : null, gercek = m.d === 'g' || m.d === 'x', buyuk = onemli(k, v, b.v), r;
    if (ozet(v) === bh) return 'ayni';
    if (v == null && !m.d && m.b !== 'yok') return 'al';            // bu cihazda hiç yok ya da yerel depo boşalmış
    if (c) {
      var o = icerir(c, m.c), biz = icerir(m.c, c);
      if (o && biz && bh === m.b) return gercek ? 'gonder' : '';    // bulut bıraktığımız gibi
      if (biz && !o) return 'gonder';                               // bulut bizden eski (yazış ulaşmamış ya da eski kopya gelmiş)
      if (o && !biz && !gercek && !m.x) return 'al';                // bulut bizim üstümüze ilerlemiş
    } else if (bh === m.b) return gercek ? 'gonder' : '';
    // Silme, silindiği anda bulutta olan her şeyi kapsar; silmeden sonra başka cihazda oynanmışsa sorulur
    if (m.x) return +b.t > m.x && buyuk ? 'sor' : 'kal';
    if (m.b == null && !gercek) return 'al';                        // yalnız açılışta doğan varsayılan
    // Buraya gelen iki kayıt birbirini içermiyor, ya da birini v1 yazmış
    r = kars(v, b.v);
    if (!gercek && (!c || (+c['1'] || 0) > (+m.c['1'] || 0))) {
      if (b.v == null) return +b.t > m.t || !buyuk ? 'al' : 'sor';
      if (HAK.test(k) && r[0] !== r[1]) return r[0] > r[1] ? 'kal' : 'al';
      if (!buyuk || r[0] === r[1]) return +b.t > m.t ? 'al' : buyuk && r[0] ? 'sor' : 'kal';
      if (r[1] > r[0]) return 'al';
      return +b.t > m.t ? 'sor' : 'kal';                            // eski sürüm daha geride bir kaydı daha yeni diye yazmışsa sorulur
    }
    if (m.f && (m.f === dogus || m.b == null) && b.v != null && !r[0] && r[1]) return 'al';   // bu cihazda sıfırdan yeni başlanmış ve hiçbir yerde ileride değil: buluttaki devam eder (yedeği kalır)
    if (buyuk) return 'sor';
    if (v != null && b.v != null && r[0] !== r[1]) return r[0] > r[1] ? 'kal' : 'al';
    return +b.t > m.t ? 'al' : 'kal';
  }

  function karsilastir() {
    var zorla = {}, alinan = [], soru = [], k, ks = anahtarlar();
    bekleyenIs = {}; for (k in bilinen) ks[k] = 1;
    for (k in ks) {
      var m = guncel(k), v = m.d === 'x' || (m.x && m.d === 'y') ? null : oku(k), b = kayit(k);
      if (bosalmis(bilinen[k])) continue;
      // Bulutta yok (hesap değişmiş, yazış ulaşmamış): yerel kayda dokunulmaz, eşitlenmiş olan yeniden gönderilir
      if (!b) { if (!bilinen[k] && (m.x || (v != null && m.b != null))) zorla[k] = 1; continue; }
      var ne = karar(k, m, v, b);
      if (ne === 'ayni') {
        var yeni = { c: birlestir(m.c, b.c || {}), b: ozet(v), t: Math.max(m.t, +b.t || 0), d: v == null && oku(k) != null ? 'y' : '', f: 0 };
        if (JSON.stringify(yeni) !== JSON.stringify(m)) metaYaz(k, yeni);
      } else if (ne === 'gonder') zorla[k] = 1;
      else if (ne === 'kal') { if (!m.x) yedekle(k, b.v); m.c = birlestir(m.c, sayaclar(b)); metaYaz(k, m); zorla[k] = 2; }
      else if (ne === 'al') alinan.push(k);
      else if (ne === 'sor') soru.push(k);
    }
    alinan.concat(soru).forEach(function (a) { bekleyenIs[a] = 1; });
    E.bekleyen = !!(alinan.length || soru.length);
    gonder(zorla);
    sonIs = [alinan, soru]; if (E.bekleyen) coz(alinan, soru);
  }

  // ---- Buluttaki kayıt ne zaman yerleşir: oyuncu dokunmadıysa hemen; dokunduysa yalnız açılışta ya da uygulamaya dönüşte, sorularak
  function coz(alinan, soru) {
    var simdi = Date.now(), dokundu = oynuyor(), sirasi = !dokundu || gecen() < SORU_PAYI || simdi - donus < SORU_PAYI;
    if (document.visibilityState === 'hidden' || pencere) return;
    // Bu cihazda bekleyen değişiklik yok ve oyuncu döndüğünden beri dokunmadı: sormadan yüklenir
    if (!soru.length && (!dokundu || (!dokunuldu() && alinan.every(function (k) { return guncel(k).d === ''; })))) { yerlestir(alinan); return; }
    var buyuk = soru.length ? soru : alinan.filter(function (k) { return onemli(k, oku(k), (kayit(k) || {}).v); });
    if (!buyuk.length || !sirasi) return;                           // küçük ayar ya da oyunun ortası: dönüşte ya da sonraki açılışta
    var imza = buyuk.map(function (k) { return k + ozet((kayit(k) || {}).v); }).join();
    if (ertelenen[imza]) return;
    sor(buyuk, !!soru.length, function (secim) {
      if (secim === 'bulut') yerlestir(alinan.concat(soru));
      else if (secim === 'cihaz') {
        var z = {};
        soru.forEach(function (k) {
          var m = guncel(k), b = kayit(k); delete bekleyenIs[k]; if (!b) return;
          if (!m.x) yedekle(k, b.v);
          m.c = birlestir(m.c, sayaclar(b)); m.f = 0; m.t = Date.now(); if (m.x) m.x = Math.max(m.x, +b.t || 0); else m.d = 'g';
          metaYaz(k, m); z[k] = 2;
        });
        E.bekleyen = alinan.length > 0; gonder(z);
      } else ertelenen[imza] = 1;                                   // sonra: iki kayıt da yerinde durur, sonraki açılışta yine sorulur
    });
  }
  // Seçilmeyen kayıt saklanır (üç yer). Yer dolunca önce, başka bir kopyanın her bakımdan geçtiği yedek düşer; yoksa en eskisi.
  function yedekle(k, v, gelen) {
    if (v == null) return true;
    var ad = [k + '·eski', k + '·eski2', k + '·eski3'], y = ad.map(oku).filter(function (x) { return x != null; }), i, j;
    if (y.indexOf(v) >= 0) return true;
    if (y.length > 2) {
      var hepsi = y.concat([v, gelen == null ? oku(k) : gelen]), dus = 2;
      for (i = 2; i >= 0; i--) { for (j = 0; j < hepsi.length; j++) { if (j === i || hepsi[j] == null) continue; var r = kars(hepsi[j], y[i]); if (r[0] && !r[1]) break; } if (j < hepsi.length) { dus = i; break; } }
      y.splice(dus, 1);
    }
    y.unshift(v);
    // Sondan başa yazılır: arada kapanırsa hiçbir yedek kaybolmaz
    for (i = y.length - 1; i >= 0; i--) if (oku(ad[i]) !== y[i] && !koy(ad[i], y[i])) { kaldir(ad[2]); return koy(ad[0], v); }
    return true;
  }
  function yerlestir(ks) {
    var s = window.sessionStorage, im = 'esitle-yenilendi', n = 0;
    try { var gecen = Date.now() - (+s.getItem(im) || 0); if (gecen >= 0 && gecen < 5000) { setTimeout(tur, 5200 - gecen); return; } } catch (e) {}   // yenileme döngüsü olmaz
    ks.forEach(function (k) {
      var b = kayit(k), m = guncel(k), v = oku(k); if (!b) return;
      if (v != null && v !== b.v && (m.d || !b.c || !icerir(b.c, m.c))) { if (!yedekle(k, v, b.v)) return; }   // yedeği alınamayan kaydın üstüne yazılmaz
      else if (v != null && v !== b.v) koy(k + '·eski0', v);        // buluttaki bunu zaten içeriyor: yine de son hali ayrı yerde durur (sığarsa)
      if (b.v == null) kaldir(k); else if (!koy(k, b.v)) return;
      metaYaz(k, { c: Object.assign({}, sayaclar(b)), b: ozet(b.v), t: +b.t || 0, d: '', f: 0 }); n++;
    });
    bekleyenIs = {}; E.bekleyen = false; if (!n) return;
    kilit = true; try { s.setItem(im, String(Date.now())); } catch (e) {}
    location.reload();
  }

  // ---- Pencere açıkken oyun durur
  var sahte = false, eskiTanim = null;
  function mola(acik) {
    try { window.dispatchEvent(new CustomEvent('mranduv-esitle-soru', { detail: { acik: acik } })); } catch (e) {}
    // Pencereye basılan kol düğmesi arkadaki oyuna gitmez; kapanınca düğmeler bırakılana kadar da gitmez
    if (gpAl) try {
      if (acik) Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: function () { return []; } });
      else { var n = 0, z = setInterval(function () { if (pencere) clearInterval(z); else if (!basiliMi() || ++n > 25) { clearInterval(z); delete navigator.getGamepads; } }, 80); }
    } catch (e) {}
    if (typeof window.ESITLE_MOLA === 'function') { try { window.ESITLE_MOLA(acik); } catch (e) {} return; }
    if (acik === sahte) return;
    try {
      if (acik) {
        eskiTanim = ['hidden', 'visibilityState'].map(function (a) { return Object.getOwnPropertyDescriptor(document, a); }); sahte = true;
        Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return true; } });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return 'hidden'; } });
        document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
      } else {
        ['hidden', 'visibilityState'].forEach(function (a, i) { delete document[a]; if (eskiTanim[i]) Object.defineProperty(document, a, eskiTanim[i]); });
        document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); sahte = false;
      }
    } catch (e) { sahte = false; }
  }

  // ---- Soru penceresi (TR/EN; dokunma, klavye, oyun kolu). Öne seçili: ileride olan; eşit ya da belirsizse bu cihaz. Esc: sonra.
  function turkce() { var d = window.ESITLE_DIL; try { if (typeof d === 'function') d = d(); } catch (e) { d = ''; } return /^tr/i.test(d || document.documentElement.lang || navigator.language || 'tr'); }
  function taraf(bulutta, tr) {
    var o = {}, k, v, ks = anahtarlar(), r = null; for (k in bilinen) ks[k] = 1;
    for (k in ks) { v = bulutta ? (kayit(k) || {}).v : oku(k); if (v != null) o[k] = v; }
    try { r = window.ESITLE_OZET && window.ESITLE_OZET(o, tr ? 'tr' : 'en'); } catch (e) {}
    return { metin: r && r.metin ? String(r.metin).slice(0, 90) : '', puan: r && typeof r.puan === 'number' && isFinite(r.puan) ? r.puan : null };
  }
  function sor(ks, cakisma, bitti) {
    pencere = {};
    if (!document.body) { document.addEventListener('DOMContentLoaded', function () { pencere = null; sor(ks, cakisma, bitti); }); return; }
    var m = guncel(ks[0]), b = kayit(ks[0]) || {}, tr = null;
    var d = document.createElement('div'), kart = document.createElement('div');
    d.id = 'esitle-soru'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;background:rgba(0,0,0,.72);font:16px/1.4 system-ui,-apple-system,sans-serif;touch-action:manipulation';
    kart.style.cssText = 'max-width:440px;width:100%;max-height:100%;overflow:auto;box-sizing:border-box;background:#fff;color:#1b1b1b;border-radius:16px;padding:18px;text-align:left';
    function ekle(et, css) { var e = document.createElement(et); e.style.cssText = css; kart.appendChild(e); return e; }
    var css = 'display:block;width:100%;box-sizing:border-box;min-height:52px;margin:8px 0 0;padding:8px 12px;border-radius:12px;outline:none;border:4px solid transparent;font:600 16px/1.3 system-ui,-apple-system,sans-serif;text-align:left;cursor:pointer;white-space:pre-line;';
    var bas = ekle('div', 'font-weight:700;font-size:19px;margin:0 0 6px;color:#1b1b1b'), acik = ekle('div', 'margin:0 0 12px;color:#1b1b1b');
    var b1 = ekle('button', css), b2 = ekle('button', css);
    b1.setAttribute('data-secim', cakisma ? 'cihaz' : 'sonra'); b2.setAttribute('data-secim', 'bulut');
    function yaz() {                                                // oyunun dili pencere açıkken değişirse yazılar da değişir
      var y = turkce(); if (y === tr) return; tr = y;
      var dugme = function (ad, t, yok, metin) {
        var s = !(t > 1e12) || t > Date.now() + 864e5 ? (tr ? 'tarih bilinmiyor' : 'date unknown') : new Date(t).toLocaleString(tr ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        return ad + '\n' + (yok || !metin ? '' : metin + '\n') + s + (yok ? (tr ? ' · silindi' : ' · deleted') : '');
      };
      bas.textContent = cakisma ? (tr ? 'İki farklı kayıt var' : 'Two different saves') : (tr ? 'Daha yeni bir kayıt var' : 'A newer save is available');
      acik.textContent = cakisma ? (tr ? 'Bu cihazda ve iCloud\'da ayrı ayrı oynanmış. Hangisiyle devam edelim? Öteki yedek olarak saklanır.' : 'You played on this device and on another one separately. Which save should we continue with? The other is kept as a backup.')
        : (tr ? 'Başka cihazındaki ilerleme iCloud\'dan geldi. Yüklensin mi?' : 'Progress from your other device arrived from iCloud. Load it?');
      b1.textContent = dugme(tr ? 'Bu cihaz' : 'This device', m.t, m.d === 'x', taraf(false, tr).metin); b2.textContent = dugme('iCloud', +b.t, b.v == null, taraf(true, tr).metin);
    }
    yaz(); d.appendChild(kart); document.body.appendChild(d);
    var ac = Date.now(), secili = b1, basili = true, z = setInterval(kolBak, 80), z2 = setInterval(yaz, 400);
    function odak(e) { secili = e; [b1, b2].forEach(function (x) { x.style.borderColor = x === e ? '#f0a020' : 'transparent'; x.style.background = x === e ? '#1d5c3a' : '#e6e8ec'; x.style.color = x === e ? '#fff' : '#1b1b1b'; x.setAttribute('aria-current', x === e ? 'true' : 'false'); }); try { e.focus(); } catch (h) {} }
    function kapat(s) {
      if (Date.now() - ac < 400) return;                            // oyunda yapılan dokunuş yanlışlıkla seçim yapmasın
      clearInterval(z); clearInterval(z2); if (d.parentNode) d.parentNode.removeChild(d); pencere = null; bitti(s);
      if (!kilit) mola(false);                                      // buluttaki yerleştiyse sayfa zaten yenileniyor
    }
    function kolBak() {
      var a = 0, y = 0;
      kollar().forEach(function (g) { var p = function (n) { return g.buttons[n] && g.buttons[n].pressed; }; if (p(0)) a = 1; if (p(12) || g.axes[1] < -0.5) y = -1; if (p(13) || g.axes[1] > 0.5) y = 1; });
      if (!basili && y) odak(y < 0 ? b1 : b2); var bas = !basili && a; basili = !!(a || y); if (bas) kapat(secili.getAttribute('data-secim'));
    }
    pencere.olay = function (e) {
      e.stopImmediatePropagation();                                 // pencere açıkken oyun dokunuş ve tuş almaz
      if (e.type === 'keydown') {
        if (/^(Escape|Arrow|Tab|Enter| )/.test(e.key)) e.preventDefault();
        if (e.key === 'Escape') kapat('sonra'); else if (/^Arrow|^Tab/.test(e.key)) odak(secili === b1 ? b2 : b1); else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) kapat(secili.getAttribute('data-secim'));
      } else if (e.type === 'click') { var h = e.target; while (h && h !== d) { if (h.getAttribute && h.getAttribute('data-secim')) { kapat(h.getAttribute('data-secim')); return; } h = h.parentNode; } }
    };
    var p1 = taraf(false, tr).puan, p2 = taraf(true, tr).puan, tam = ks.every(function (k) { return oku(k) != null && (kayit(k) || {}).v != null; });
    odak(tam && p1 != null && p2 != null && p2 > p1 ? b2 : b1);
    mola(true);
  }

  // ---- Olaylar
  ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'pointerup', 'mouseup', 'touchend', 'keyup', 'click'].forEach(function (o) {
    window.addEventListener(o, function (e) { if (pencere && pencere.olay) { pencere.olay(e); return; } hareket = temas = true; }, true);
  });
  P.addListener('degisti', function () { bayat = true; tur(); });
  document.addEventListener('visibilitychange', function () {
    if (sahte) return;                                              // pencerenin oyuna verdiği mola
    if (document.visibilityState === 'hidden') { gonder(); return; }
    donus = Date.now(); temas = false; if (hazir && E.bekleyen && !kilit) coz(sonIs[0], sonIs[1]);   // bilinen karar yeni cevabı beklemeden sorulur
    bayat = true; tur();
  });
  window.addEventListener('pagehide', function () { gonder(); });

  // ---- Yedekler (Ayarlar'a bağlamak isteyen ürün için)
  E.yedekler = function () { var r = []; for (var i = 0; i < LS.length; i++) { var k = LS.key(i), e = /^(.*)·eski\d?$/.exec(k); if (e && (izli(e[1]) || silinecek(e[1]))) r.push({ ad: k, anahtar: e[1] }); } return r; };
  E.yedekYukle = function (ad) {
    var e = /^(.*)·eski\d?$/.exec(ad), v = e && oku(ad); if (v == null || !(izli(e[1]) || silinecek(e[1]))) return false;
    var k = e[1]; if (!izli(k)) { var su = oku(k); kaldir(ad); if (!yedekle(k, su) || !koy(k, v)) { koy(ad, v); return false; } kilit = true; location.reload(); return true; }
    var m = guncel(k); kaldir(ad); if (!yedekle(k, oku(k))) { koy(ad, v); return false; }
    m.d = 'g'; m.t = Date.now(); m.f = 0; delete m.x; metaYaz(k, m); if (!koy(k, v)) return false;
    gonder(); kilit = true; location.reload(); return true;
  };

  koy(ONEK + 'cihaz', JSON.stringify(ben));
  tur();
})();
