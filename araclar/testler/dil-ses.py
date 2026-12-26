#!/usr/bin/env python3
"""İngilizce ve ses ayarı denetimi (kısa).
1) İngilizcede hiçbir ekranda Türkçe yazı kalmaz: bütün pencereler, 1923 bölümün adı ve brifingi, bildirimler, asker adları, paylaşım metni gezilir; sözlükte karşılığı bulunmayan her yazı hatadır.
3) Esc ve oyun kolunun B düğmesi kartları iki dilde de kapatır.
2) Ayarlar'da ortak çekirdeğin (SesAyar, G150) yalnız "Ses efektleri" satırı vardır: oyunda müzik ve konuşma yok. Seçim cihazda kalır, "Verilerimi sil" açığa döndürür, eski kayıttaki kapalı ses korunur.
4) Ortak pencereler (Diğer oyunlarımız, Tam Sürüm, bildirim) Esc ve kolla kapanır, A arkadaki oyunu başlatmaz; pano bildirimi oyuncunun dilindedir.
5) Açılışta, iCloud karşılaştırması bitmeden kayıt yazılmaz.
Kullanım: python3 araclar/testler/dil-ses.py   (YAZ=1 kalan yazıların hepsini döker, BOLUM="icloud pencere" yalnız o bölümler). Sorun varsa çıkış 1."""
import json, os, re, sys, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
WWW = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "www")
KABUK = """window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { Share: { share: async (x) => { window.__pay = x.text } },
  NativePurchases: { getProducts: async () => ({ products: [{ priceString: '1,99 $' }] }), restorePurchases: async () => {}, getPurchases: async () => ({ purchases: [] }), purchaseProduct: async () => ({}) },
  LocalNotifications: { addListener() {}, cancel: async () => {}, schedule: async () => {}, checkPermissions: async () => ({ display: 'denied' }), requestPermissions: async () => ({ display: 'denied' }) } } };"""
# İngilizcede de aynı kalan özel adlar ve dil sorusu
AD = re.compile("Topçular|TOPÇULAR|Bir Mr\\. Anduv! yapımıdır|DİL|Türkçe|Yaşam Rehberi|Dönen Sofra|Malazgirt Akıncıları|Yel Kanadı|Yokuş Yolu|Keloğlan|Nové Zámky")
TR_HARF = re.compile("[ğüşıöçĞÜŞİÖÇ]")
KELIME = re.compile(r"[^\W\d_]{3,}")


def turkce(x, sozluk):
    """Türkçe harfi olan ya da sözlüğün yalnız Türkçe yanında geçen bir kelimeyi taşıyan yazı"""
    x = AD.sub("", x); return bool(TR_HARF.search(x)) or any(w.lower() in sozluk for w in KELIME.findall(x))


KOL = "() => { const g = { connected: true, id: 'deneme', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; window.__kol = g; navigator.getGamepads = () => [g] }"
hatalar = []


def bak(kosul, ad):
    print(("tamam  " if kosul else "HATA   ") + ad, flush=True)
    if not kosul: hatalar.append(ad)


def sayfa(b, kayit, kabuk=False, boy=(844, 390)):
    ctx = b.new_context(viewport={"width": boy[0], "height": boy[1]}, locale="en-GB"); ctx.set_default_timeout(120000)
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith((ADRES, "data:", "blob:")) else r.abort())
    ctx.add_init_script("window.DIL_TOPLA = true;" + (KABUK if kabuk else "") + "if (!sessionStorage.dolu) { for (const [k, v] of Object.entries(" + json.dumps(kayit) + ")) localStorage.setItem(k, v); sessionStorage.dolu = 1 }")
    pg = ctx.new_page(); pg.on("pageerror", lambda e: bak(False, "sayfa hatası: " + str(e)[:200])); pg.goto(ADRES + "/index.html"); pg.wait_for_timeout(500); return ctx, pg


# Her adım [ad, işlem, açılınca görünen seçici]: pencere açılmazsa hatadır
EKRANLAR = [
    ["ana menü", "goMenu()", "#menu"], ["ana menü, devam", "S.open = 43; S.stars = [3, 2, 1]; goMenu()", "#menu"],
    ["Nasıl Oynanır", "howCard()", "#hBas"], ["rehber baştan", "$('hBas').click()", "#hBas"], ["Ayarlar", "ayarCard()", "#aSil"], ["silme onayı", "silCard()", "#sYes"],
    ["Diğer oyunlarımız", "hideCard(); Vitrin.ac()", ".vtPerde"], ["Tam Sürüm", "Vitrin.kapat(); TamSurum.ac(null, null, 38)", ".tsPerde"], ["Tam Sürüm, sonuç", "(document.querySelector('.tsGeri') || document.body).click()", ".tsPerde"],
    ["haritalar", "TamSurum.kapat(); for (let i = 0; i < 12; i++) { openMap(i); await 0 }", "#map"], ["rehber: harita", "PK.bastan(); rhGoster('harita')", "#rh"], ["rehber kapandı", "document.querySelector('#rh [data-rh=kapat]').click(); PK.bastan()", "#map"],
    ["bölüm girişleri", "S.open = 1923; TamSurum.tamAc('deneme'); for (const i of [0, 2, 4, 10, 20, 1922]) { startLevel(i); await 0 }", "#bGo"],
    ["savaş", "startLevel(0); $('bGo').click(); turnTeam = 0; nextTurn(); await 0; nextTurn(); updateHUD()", "#top"],
    ["nişan", "state = 'aim'; active = units[0]; setHint('x'); aimFrom({ x: active.x + 200, y: active.y - 200 })", "#hint"],
    ["rehber kartları", "for (const k of RH_SIRA) { rhGizle(); PK.bastan(); rhGoster(k); await 0 }", "#rh"],
    ["sular", "rhGizle(); PK.kapat(); turnTeam = 1; playerTurns = sdStart(); sdRound = -1; nextTurn()", "#banner"], ["sular yaklaşıyor", "turnTeam = 1; playerTurns = sdStart() - 2; nextTurn()", "#top"],
    ["süre doldu", "state = 'aim'; active = units[0]; turnT = .001; update(.03)", "#top"],
    ["bildirimler ve hasar", "dropCrate(); for (const k of ['sifa', 'sacma', 'humbara', 'balyemez']) for (const u of units) { u.hp = u.max - 20; openCrate({ kind: k, x: u.x, y: u.y }, u) } for (const u of units) damage(u, 999); draw()", "#top"],
    ["mola", "startLevel(3); $('bGo').click(); setPause(true)", "#pRes"], ["Ayarlar (moladan)", "$('pSet').click()", "#aSil"],
    ["zafer, üç yıldız", "paused = false; setup(3); show('game'); shots = 5; endGame(true)", "#bShare"], ["zafer, az yıldız", "hideCard(); setup(3); shots = 500; endGame(true)", "#bShare"],
    ["Viyana", "hideCard(); setup(19); shots = 500; endGame(true)", "#bShare"], ["son zafer", "hideCard(); setup(1922); shots = 5; endGame(true)", "#bShare"], ["bozgun", "hideCard(); setup(3); endGame(false)", "#bAgain"],
    ["puan sorusu", "hideCard(); setup(2); shots = 5; S.stars = [3, 3]; endGame(true)", "#bShare"], ["bildirim sorusu", "hideCard(); BildirimOrtak.sor()", "body"],
]

def ingilizce(b):
    for kabuk, kumanda in ((False, False), (True, True)):
        ctx, pg = sayfa(b, {"mranduv.dil": "en", **({"topcular-kumanda": '{"gb":true}'} if kumanda else {})}, kabuk); yer = "mağaza sürümü, klasik kumanda: " if kabuk else ""
        # aynı anda art arda gelen bildirim ve yazılar da sayılsın: hepsi sözlükten geçirilir
        pg.evaluate("() => { const tt = toast, bb = banner; toast = m => { DIL.t(m); tt(m) }; banner = (a, c) => { DIL.t(a); DIL.t(c || ''); bb(a, c) } }")
        kelime = lambda l: {w.lower() for x in l for w in KELIME.findall(x)}; sozluk = kelime(pg.evaluate('Object.keys(DIL_EN)')) - kelime(pg.evaluate('Object.values(DIL_EN)'))
        gorulen = set(pg.evaluate("DIL.eksik()")); ilk = {x: "açılış" for x in gorulen}
        for ad, js, kok in EKRANLAR:
            pg.evaluate("async () => { " + js + " }"); pg.wait_for_timeout(1700 if "endGame" in js else 250)
            if not pg.evaluate("k => { const e = document.querySelector(k); return !!e && e.getClientRects().length + (k === '#top' || k === '#banner') > 0 }", kok): bak(False, f"{yer}{ad}: EKRAN AÇILMADI ({kok})")
            for x in pg.evaluate("DIL.eksik()"):
                if x not in gorulen: gorulen.add(x); ilk[x] = ad
        pg.evaluate("() => { for (let i = 0; i < TOPLAM; i++) { const L = levelInfo(i); DIL.t(L.name); DIL.t(L.brief) } for (const v of Object.values(ETYPE)) DIL.t(v.name); for (const v of Object.values(WNAMES)) DIL.t(v); for (const v of ['oto', 'dusuk', 'orta', 'yuksek']) { GrafikAyar.ayarla(v); DIL.t(GrafikAyar.etiket()) } }")
        for x in pg.evaluate("DIL.eksik()"):
            if x not in gorulen: gorulen.add(x); ilk[x] = "bölüm adları ve brifingler"
        kalan = [x for x in gorulen if turkce(x, sozluk)]
        for x in kalan[:None if os.environ.get("YAZ") else 25]: print(f"       {ilk[x]}: \"{x[:140]}\"")
        bak(not kalan, f"{yer}İngilizcede Türkçe kalan yazı yok ({len(kalan)})")
        # paylaşılan metin sayfada görünmez, ayrıca bakılır
        if kabuk:
            for ad, js in (("oyunu öner", "PK.paylas()"), ("zaferi paylaş", "hideCard(); setup(3); show('game'); shots = 5; endGame(true)"), ("Viyana'yı paylaş", "hideCard(); setup(19); shots = 5; endGame(true)")):
                pg.evaluate("() => { window.__pay = null; " + js + " }")
                if "endGame" in js: pg.wait_for_timeout(1700); pg.evaluate("$('bShare').click()")
                pg.wait_for_timeout(200); m = pg.evaluate("window.__pay") or ""; bak(bool(m) and not re.search("[ğüşıöĞÜŞİÖÇ]|kale|bölüm", re.sub("Topçular|Shkodër", "", m)), f"{ad}: \"{m[:120]}\"")
        ctx.close()


SATIR = "() => [...document.querySelectorAll('#card .sesAyarSatir')].map(e => e.innerText.replace(/\\s+/g, ' ').trim())"


# Esc ve oyun kolunun B düğmesi kartı kapatır: düğmenin yazısı hangi dilde olursa olsun
def geri(b):
    for dil in ("tr", "en"):
        ctx, pg = sayfa(b, {"mranduv.dil": dil}); pg.evaluate(KOL); pg.wait_for_timeout(300); acik = lambda: pg.evaluate("document.getElementById('overlay').classList.contains('show')")
        def esc(): pg.keyboard.press("Escape", delay=350)   # tuş kare başına okunur: yavaş makinede kısa basış kaçmasın
        def kol(): pg.evaluate("() => { __kol.buttons[1] = { pressed: true, value: 1 } }"); pg.wait_for_timeout(350); pg.evaluate("() => { __kol.buttons[1] = { pressed: false, value: 0 } }")
        for tus, bas in (("Esc", esc), ("B", kol)):
            for ad, ac in (("Nasıl Oynanır", "goMenu(); howCard()"), ("Ayarlar", "goMenu(); ayarCard()")):
                pg.evaluate("() => { " + ac + " }"); pg.wait_for_timeout(250); once = acik(); bas(); pg.wait_for_timeout(500); bak(once and not acik(), f"{dil}: {tus} {ad} kartını kapatır")
            pg.evaluate("silCard()"); pg.wait_for_timeout(250); bas(); pg.wait_for_timeout(500); bak(pg.locator("#aSil").count() == 1 and acik(), f"{dil}: {tus} silme onayından Ayarlar'a döner, silmez"); pg.evaluate("hideCard()")
            pg.evaluate("() => { PK.kapat(); startLevel(0); $('bGo').click(); setPause(true) }"); pg.wait_for_timeout(300); bas(); pg.wait_for_timeout(500); bak(not acik() and not pg.evaluate("paused"), f"{dil}: {tus} moladan oyuna döner")
        ctx.close()


# Silme sorusu: kolda öne seçili düğme Vazgeç; silince ayarlar da gider, satın alma kalır; açık ikinci sekme eski kaydı geri yazmaz
def silme(b):
    AYAR = {"mranduv_ses_ayar": '{"efekt":false}', "mranduv_grafik": "dusuk", "mrAnduvTitresim": "0", "mranduv_yazi": "buyuk"}
    ctx, pg = sayfa(b, {"mranduv.dil": "en", "topcular_v1": '{"open":9,"stars":[3,2]}', "topcular-tam": '{"tam":1}', **AYAR}); pg.evaluate(KOL)
    ikinci = ctx.new_page(); ikinci.goto(ADRES + "/index.html"); ikinci.wait_for_timeout(500); ikinci.evaluate("window.__eski = 1"); pg.bring_to_front()
    def a(): pg.evaluate("() => { __kol.buttons[0] = { pressed: true, value: 1 } }"); pg.wait_for_timeout(350); pg.evaluate("() => { __kol.buttons[0] = { pressed: false, value: 0 } }"); pg.wait_for_timeout(350)
    pg.evaluate("ayarCard()"); pg.wait_for_timeout(300); pg.evaluate("$('aSil').click()"); pg.wait_for_timeout(300); a(); a()
    bak(pg.evaluate("S.open === 9 && !!localStorage.topcular_v1"), "silme sorusunda A, A hiçbir şey silmez")
    pg.evaluate("() => { PK.kapat(); hideCard(); startLevel(0); $('bGo').click(); setPause(true) }"); pg.wait_for_timeout(300); pg.evaluate("document.querySelectorAll('.tp-odak').forEach(x => x.classList.remove('tp-odak'))"); a()
    if pg.evaluate("paused"): bak(pg.evaluate("document.querySelector('.tp-odak')?.id") == "pRes", "molada öne seçili düğme DEVAM ET"); a()
    bak(pg.evaluate("!paused && state !== 'map' && state !== 'brief'"), "molada A oyuna döndürür, kuşatmayı bırakmaz")
    pg.evaluate("silCard()"); pg.evaluate("$('sYes').click()"); pg.wait_for_timeout(500)
    kalan = pg.evaluate("k => k.filter(x => localStorage.getItem(x) !== null)", list(AYAR)); bak(not kalan, f"silince ayarlar da gider (kalan: {kalan})")
    bak(pg.evaluate("!!JSON.parse(localStorage.getItem('topcular-tam') || '{}').tam"), "silince satın alma kalır")
    ikinci.wait_for_timeout(1500); bak(ikinci.evaluate("!window.__eski && S.open === 1"), "ikinci sekme baştan açıldı"); ikinci.evaluate("save()")
    bak('"open":9' not in (pg.evaluate("localStorage.getItem('topcular_v1')") or ""), "ikinci sekme eski kaydı geri yazmaz"); ctx.close()


# Ortak pencereler: Esc ve B kapatır, A arkadaki oyunu başlatmaz
def pencere(b):
    for dil in ("tr", "en"):
        ctx, pg = sayfa(b, {"mranduv.dil": dil}, kabuk=True); pg.evaluate(KOL); pg.evaluate("window.open = (u) => { window.__acilan = u; return {} }"); pg.wait_for_timeout(300)
        def kol(i): pg.evaluate("i => { __kol.buttons[i] = { pressed: true, value: 1 } }", i); pg.wait_for_timeout(350); pg.evaluate("i => { __kol.buttons[i] = { pressed: false, value: 0 } }", i); pg.wait_for_timeout(350)
        menude = lambda: pg.evaluate("state === 'menu' && document.querySelector('#menu').classList.contains('show') && !document.querySelector('#map').classList.contains('show')")
        for ad, ac, kok in (("Diğer oyunlarımız", "Vitrin.ac()", ".vtPerde"), ("Tam Sürüm", "TamSurum.ac(null, null, 38)", ".tsPerde"), ("bildirim sorusu", "BildirimOrtak.sor()", "#bilOrtak")):
            for tus in ("Esc", "B"):
                pg.evaluate("() => { goMenu(); " + ac + " }"); pg.wait_for_timeout(300); once = pg.locator(kok).count()
                if tus == "Esc": pg.keyboard.press("Escape", delay=350); pg.wait_for_timeout(350)
                else: kol(1)
                bak(once == 1 and pg.locator(kok).count() == 0 and menude(), f"{dil}: {tus} {ad} penceresini kapatır, menüde kalır"); pg.evaluate("() => { Vitrin.kapat && Vitrin.kapat(); TamSurum.kapat(); document.querySelector('#bilOrtak')?.remove() }")
            pg.evaluate("() => { goMenu(); " + ac + " }"); pg.wait_for_timeout(300)
            for _ in range(2):   # pencere açıkken basılan her A
                if pg.locator(kok).count(): kol(0)
            bak(menude(), f"{dil}: {ad} açıkken A arkadaki oyunu başlatmaz")
            if kok != "#bilOrtak":
                pg.evaluate("() => { TamSurum.kapat(); document.querySelector('.vtKapat')?.click(); goMenu(); " + ac + " }"); pg.wait_for_timeout(300); kol(13); bak(pg.evaluate("k => !!document.querySelector(k + ' .tp-odak')", kok), f"{dil}: {ad} içinde yön tuşu gezer")
            pg.evaluate("() => { document.querySelector('.vtKapat')?.click(); TamSurum.kapat(); document.querySelector('#bilOrtak')?.remove() }")
        ctx.close()


# Paylaşım menüsü olmayan tarayıcıda bağlantı panoya kopyalanır; bildirim oyuncunun dilindedir
def pano(b):
    for dil, metin in (("tr", "Bağlantı kopyalandı"), ("en", "Link copied")):
        ctx, pg = sayfa(b, {"mranduv.dil": dil}); pg.evaluate("() => { Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (x) => { window.__pano = x } } }); goMenu(); $('shareBtn').click() }")
        pg.wait_for_timeout(400); m = pg.evaluate("document.querySelector('#toast').textContent"); bak(m.startswith(metin) and bool(pg.evaluate("window.__pano")), f"{dil}: paylaşım menüsü yokken bildirim: \"{m}\""); ctx.close()


# iCloud (esitle.js): açılışta, karşılaştırma bitmeden kayıt yazılmaz; buluttaki daha yeni kayıt ezilmez. Bulut sahtedir.
def icloud(b):
    ozet = "(v => { let h = 5381; for (let i = 0; i < v.length; i++) h = ((h << 5) + h + v.charCodeAt(i)) | 0; return v.length + ':' + h })"
    yerel = '{"open":3,"stars":[3,2],"sound":false}'; uzak = '{"open":12,"stars":[3,2,1,3,3,2,1,3,3,2,1]}'
    for ms in (5, 300, 3000, None):
        ctx = b.new_context(viewport={"width": 844, "height": 390}); ctx.set_default_timeout(120000); bulut = {"topcular_v1": json.dumps({"t": 2000, "v": uzak})}
        ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith((ADRES, "data:", "blob:")) else r.abort())
        ctx.expose_function("bulutOku", lambda: dict(bulut)); ctx.expose_function("bulutYaz", lambda d: bulut.update(d))
        ctx.add_init_script("if (!localStorage.dolu) { const y = " + json.dumps(yerel) + "; localStorage.setItem('topcular_v1', y); localStorage.setItem('topcular_v1·t', '1000'); localStorage.setItem('topcular_v1·h', " + ozet + "(y)); localStorage.setItem('mranduv.dil', 'tr'); localStorage.dolu = 1 }"
            "window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { Esitle: { addListener() {}, yaz: (x) => bulutYaz(x.degerler), oku: () => " + ("new Promise(() => {})" if ms is None else f"new Promise(r => setTimeout(async () => r({{ icloud: true, degerler: await bulutOku() }}), {ms}))") + " } } };")
        pg = ctx.new_page(); pg.goto(ADRES + "/index.html"); pg.wait_for_timeout(200)
        ad = f"iCloud yanıtı {ms} ms" if ms else "iCloud yanıt vermiyor"; bak(not pg.evaluate("efAcik()") or pg.evaluate("S.open") == 12, f"{ad}: eski kayıttaki kapalı ses beklerken de kapalı")
        pg.wait_for_timeout((ms or 5000) + 3500); y = pg.evaluate("localStorage.getItem('topcular_v1')"); u = json.loads(bulut["topcular_v1"])["v"]
        bak(json.loads(u)["open"] == 12, f"{ad}: buluttaki kayıt ezilmedi (açık bölüm {json.loads(u)['open']})")
        bak(y == (yerel if ms is None else uzak), f"{ad}: cihazdaki kayıt {'olduğu gibi duruyor' if ms is None else 'buluttakini aldı'} (açık bölüm {json.loads(y)['open']})")
        if ms is None: bak(pg.evaluate("!efAcik() && !SesAyar.efekt()"), f"{ad}: kapalı ses yine de taşındı")
        ctx.close()


def ses(b):
    for dil, ac, kap in (("tr", "Ses efektleri Açık", "Ses efektleri Kapalı"), ("en", "Sound effects On", "Sound effects Off")):
        ctx, pg = sayfa(b, {"mranduv.dil": dil}); satir = lambda: pg.evaluate(SATIR)
        cal = lambda: pg.evaluate("() => { initAudio(); let n = 0; const P = AudioContext.prototype, a = P.createOscillator, c = P.createBufferSource; P.createOscillator = function () { n++; return a.call(this) }; P.createBufferSource = function () { n++; return c.call(this) }; sndBoom(1); sndWin(); sndClick(); P.createOscillator = a; P.createBufferSource = c; return n }")
        pg.evaluate("ayarCard()"); pg.wait_for_timeout(300)
        bak(satir() == [ac], f"{dil}: Ayarlar'da tek ses satırı: {satir()}")
        bak(pg.locator("#card button", has_text=re.compile("Grafik|Graphics")).count() == 1, f"{dil}: Grafik satırı bir kez")
        bak(cal() > 0, f"{dil}: açıkken efekt çalar")
        pg.evaluate("() => { const d = document.querySelector('#card .sesAyarDugme'); d && d.click() }"); pg.wait_for_timeout(100)
        bak(satir() == [kap], f"{dil}: dokununca kapandı"); bak(cal() == 0, f"{dil}: kapalıyken hiçbir efekt çalmaz")
        pg.reload(); pg.wait_for_timeout(500); pg.evaluate("ayarCard()"); pg.wait_for_timeout(200); bak(satir() == [kap], f"{dil}: seçim cihazda kaldı")
        bak(pg.inner_text("#sndBtn") == {"tr": "Ses: Kapalı", "en": "Sound: Off"}[dil], f"{dil}: ana menü düğmesi aynı ayarı gösterir")
        pg.evaluate("silCard()"); pg.evaluate("$('sYes').click()"); pg.wait_for_timeout(500); pg.evaluate("ayarCard()"); pg.wait_for_timeout(200)
        bak(satir() == [ac] and not pg.evaluate("localStorage.getItem('mranduv_ses_ayar')"), f"{dil}: Verilerimi sil açığa döndürdü"); bak(cal() > 0, f"{dil}: silince efekt yine çalar")
        pg.evaluate("hideCard(); startLevel(0); $('bGo').click(); setPause(true)"); pg.evaluate("$('pSnd').click()"); pg.wait_for_timeout(100)
        bak(pg.evaluate("!SesAyar.efekt()") and pg.inner_text("#pSnd") == pg.evaluate("$('sndBtn').textContent"), f"{dil}: moladaki düğme aynı ayarı değiştirir")
        ctx.close()
    ctx, pg = sayfa(b, {"mranduv.dil": "tr", "topcular_v1": '{"open":5,"stars":[3],"sound":false}'}); bak(pg.evaluate("!SesAyar.efekt() && S.open === 5"), "eski kayıttaki kapalı ses korundu")
    pg.evaluate("SesAyar.ayarla('efekt', true)"); pg.reload(); pg.wait_for_timeout(400); bak(pg.evaluate("SesAyar.efekt()"), "eski kayıt sonradan açılan sesi geri kapatmaz"); ctx.close()


if __name__ == "__main__":
    class Sessiz(SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Sessiz, directory=WWW)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    ADRES = f"http://127.0.0.1:{srv.server_port}"
    with sync_playwright() as p:
        yol = os.environ.get("CHROMIUM", "/opt/pw-browsers/chromium"); b = p.chromium.launch(**({"executable_path": yol} if os.path.isfile(yol) else {}), timeout=180000)
        BOLUM = os.environ.get("BOLUM")
        for f in (ingilizce, ses, geri, pencere, pano, icloud, silme):
            if not BOLUM or f.__name__ in BOLUM.split(): f(b)
        b.close()
    print("dil-ses:", f"{len(hatalar)} hata" if hatalar else "sorun yok"); sys.exit(1 if hatalar else 0)
