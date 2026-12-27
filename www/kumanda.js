/* Topçular · Klasik kumanda (Gameboy modu) + gerçek oyun kolu + klavyeyle menü gezintisi.
   Kaptan Mecit'in ve Legend Heads'in kumanda.js'inden kopyalandı (sıfırdan yazılmadı); ölçü Emre'nin onayladığı
   Kurt Yolu 1.3.5 tarifi: savaş ekranı çerçeveye boşluksuz oturur, kumanda altta (yan ekranda iki yanda).
   - Ayarlar → "🎮 Klasik kumanda". Varsayılan: kapalı (dokunmatik: sürükleyerek nişan, ATEŞ düğmesi).
   - Savaşta: ▲︎▼︎ açı, ◀︎▶︎ güç, B basılıyken ◀︎▶︎ yürü, B'ye kısa bas = sıradaki cephane, A ateş, MENÜ mola.
   - Oyun kolu: aynısı; ayrıca L/R yürü, Y cephane, Start mola. Menülerde yön tuşları gezer, A basar, B geri.
   Bir Mr. Anduv! yapımıdır. */
(() => {
  'use strict';
  if (window.__tpKumanda) return;
  const $ = (s) => document.querySelector(s);
  const ANAHTAR = 'topcular-kumanda';
  let gbAcik = false;
  try { gbAcik = !!JSON.parse(localStorage.getItem(ANAHTAR) || '{}').gb; } catch (e) { /* */ }

  const YON = ['yukari', 'asagi', 'sol', 'sag'];
  const TUSLAR = [...YON, 'a', 'b', 'y', 'l', 'r', 'menu'];
  const kaynak = { pad: {}, klavye: {}, kol: {} };
  let onceki = {}, odak = null, kumandaIzi = false, bYonlu = false;

  /* ---------- hangi ekrandayız ---------- */
  const gorunur = (el) => !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden';
  const savasta = () => { const h = $('#hud'); return !!h && !h.classList.contains('hidden'); };
  function aktifKap() {
    const pn = [...document.querySelectorAll('.tsPerde,.vtPerde,#bilOrtak')].pop(); if (pn && gorunur(pn)) return pn;   // ortak pencereler (Tam Sürüm, Diğer oyunlarımız, bildirim sorusu) her şeyin üstünde
    const rh = $('#rh'); if (rh && !rh.classList.contains('hidden') && rh.querySelector('button')) return rh;
    if ($('#overlay')?.classList.contains('show')) return $('#overlay');
    if ($('#map')?.classList.contains('show')) return $('#map');
    if ($('#menu')?.classList.contains('show')) return $('#menu');
    return null;                                  // savaş
  }
  const dugmeler = (kap) => [...kap.querySelectorAll('button:not([disabled])')].filter((b) => gorunur(b) && !b.closest('.hidden'));
  const VARSAYILAN = '#sNo,[data-rh=ok],#playBtn,.node.next,.bigbtn,#aOk,button:not(#mapBack)';
  function varsayilan(kap) {
    const l = dugmeler(kap);
    for (const s of VARSAYILAN.split(',')) { const b = l.find((x) => x.matches(s)); if (b) return b; }
    return l[0] || null;
  }
  function geriDugmesi(kap) {
    const l = dugmeler(kap), pn = l.find((x) => x.matches('.tsPerde .tsSonra,.vtPerde .vtKapat,#bilOrtakH')); if (pn) return pn;
    if (kap.id === 'map') return l.find((x) => x.id === 'mapBack') || null;
    if (kap.id === 'rh') return l.find((x) => x.matches('[data-rh=ok]')) || null;
    if (kap.id === 'overlay') return l.find((x) => x.hasAttribute('data-geri')) || null;   // yazıya bakılmaz: İngilizcede düğmenin adı değişir
    return null;
  }

  /* ---------- odak ---------- */
  function odakla(b, yerinde) {
    document.querySelectorAll('.tp-odak').forEach((x) => x.classList.remove('tp-odak'));
    odak = b;
    if (b && kumandaIzi) { b.classList.add('tp-odak'); if (!yerinde) try { b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* */ } }
  }
  // uzun yazı (Nasıl Oynanır, Ayarlar): gidilecek düğme yoksa ya da odak ekran dışındaysa yukarı/aşağı sayfayı kaydırır
  function kaydir(kap, yon) {
    if (yon !== 'yukari' && yon !== 'asagi') return false;
    const asagi = yon === 'asagi', el = [kap, ...kap.querySelectorAll('*')].find((x) => (asagi ? x.scrollHeight - x.clientHeight - x.scrollTop : x.scrollTop) > 4 && x.scrollHeight > x.clientHeight + 8 && /auto|scroll/.test(getComputedStyle(x).overflowY));
    if (!el) return false;
    const k = el.getBoundingClientRect(), o = odak && odak.isConnected ? odak.getBoundingClientRect() : null, on = el.scrollTop;
    if (o && (yon === 'asagi' ? o.top < k.bottom - 8 : o.bottom > k.top + 8) && !kaydir.zorla) return false;
    el.scrollTop += (yon === 'asagi' ? 1 : -1) * el.clientHeight * 0.45;
    return el.scrollTop !== on;
  }
  function odakTasi(kap, yon) {
    kaydir.zorla = false; if (kaydir(kap, yon)) return;
    const l = dugmeler(kap);
    if (!odak || !l.includes(odak)) return odakla(varsayilan(kap));
    const r0 = odak.getBoundingClientRect(), x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2;
    let en = null, enP = Infinity;
    for (const b of l) {
      if (b === odak) continue;
      const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - x0, dy = r.top + r.height / 2 - y0;
      const ana = yon === 'sag' ? dx : yon === 'sol' ? -dx : yon === 'asagi' ? dy : -dy;
      const yan = yon === 'sag' || yon === 'sol' ? Math.abs(dy) : Math.abs(dx);
      if (ana <= 4) continue;
      const p = ana + yan * 2.2;
      if (p < enP) { enP = p; en = b; }
    }
    if (en) odakla(en); else { kaydir.zorla = true; kaydir(kap, yon); }
  }

  /* ---------- savaş tuşları ---------- */
  function sonrakiCephane() {
    try {
      if (state !== 'aim') return;
      const sira = ['gulle', 'sacma', 'humbara', 'balyemez'].filter((k) => ammo[k] > 0);
      if (sira.length < 2) return;
      weapon = sira[(sira.indexOf(weapon) + 1) % sira.length]; sndClick(); updateHUD();
    } catch (e) { /* */ }
  }
  function olay(t, v) {
    const kap = aktifKap();
    if (!kap) {
      if (!v) { if (t === 'b' && !bYonlu) sonrakiCephane(); if (t === 'b') bYonlu = false; return; }
      if (t === 'menu') { try { sndClick(); setPause(!paused); } catch (e) { /* */ } return; }
      if (t === 'a') { try { initAudio(); playerFire(); } catch (e) { /* */ } return; }
      if (t === 'y') { sonrakiCephane(); return; }
      return;
    }
    if (!v) return;
    if (YON.includes(t)) return odakTasi(kap, t);
    if (t === 'a') {
      if (!odak || !dugmeler(kap).includes(odak)) return odakla(varsayilan(kap));
      odak.click(); return;
    }
    if (t === 'b' || t === 'menu') {
      if (t === 'menu' && kap.id === 'overlay' && paused) { try { setPause(false); } catch (e) { /* */ } return; }
      const g = geriDugmesi(kap); if (g) g.click();
    }
  }
  function bas(k, t, v) {
    if (!!kaynak[k][t] === v) return;
    kaynak[k][t] = v;
    if (v) kumandaIzi = true;
    if (v && k === 'pad' && navigator.vibrate) try { navigator.vibrate(8); } catch (e) { /* */ }
  }

  /* ---------- klavye: yalnız menülerde (savaş tuşları index.html'de) ---------- */
  const KLAVYE = {
    ArrowUp: 'yukari', KeyW: 'yukari', ArrowDown: 'asagi', KeyS: 'asagi', ArrowLeft: 'sol', KeyA: 'sol', ArrowRight: 'sag', KeyD: 'sag',
    Enter: 'a', NumpadEnter: 'a', Space: 'a', KeyZ: 'a', KeyX: 'b', Backspace: 'b', Escape: 'b',
  };
  addEventListener('keydown', (e) => {
    const t = KLAVYE[e.code]; if (!t) return;
    if (!aktifKap()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) bas('klavye', t, true);
  }, true);
  addEventListener('keyup', (e) => {
    const t = KLAVYE[e.code]; if (!t) return;
    if (aktifKap()) e.preventDefault();
    bas('klavye', t, false);
  }, true);
  addEventListener('blur', () => { for (const k in kaynak) for (const t in kaynak[k]) kaynak[k][t] = false; });

  /* ---------- gerçek oyun kolu (Gamepad API, standart düzen) ---------- */
  /* Kol savaşta koparsa (oyun-kolu.js bildirir) basılı kalan yön bırakılır, mola açılır. Dönen kolu uyandıran basış molada seçim yapmaz: bütün düğmeler bırakılana kadar kol okunmaz. */
  let kolBekle = false;
  window.kolKoptu = () => { kaynak.kol = {}; kolBekle = true; if (!aktifKap()) try { setPause(true); } catch (e) { /* */ } };
  function kolOku() {
    const kollar = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    if (!kollar.length) return;
    const k = kollar[0], b = (i) => !!k.buttons[i]?.pressed, ax = k.axes[0] || 0, ay = k.axes[1] || 0;
    const d = {
      yukari: b(12) || ay < -0.5, asagi: b(13) || ay > 0.5, sol: b(14) || ax < -0.5, sag: b(15) || ax > 0.5,
      a: b(0), b: b(1), y: b(3) || b(2), l: b(4) || b(6), r: b(5) || b(7), menu: b(9) || b(8),
    };
    if (kolBekle) { if (Object.values(d).some(Boolean)) return; kolBekle = false; }
    for (const [t, v] of Object.entries(d)) bas('kol', t, v);
  }

  /* ---------- ana döngü ---------- */
  function dongu() {
    try { kolOku(); } catch (e) { /* */ }
    const tut = {};
    for (const t of TUSLAR) tut[t] = !!(kaynak.pad[t] || kaynak.klavye[t] || kaynak.kol[t]);
    for (const t of TUSLAR) if (!!tut[t] !== !!onceki[t]) olay(t, tut[t]);
    onceki = tut;
    // savaşta: ▲︎▼︎ açı, ◀︎▶︎ güç (B basılıyken ◀︎▶︎ yürü), L/R yürü — oyunun kendi "hold" girişine akar
    if (!aktifKap()) {
      const h = (t) => !!(kaynak.pad[t] || kaynak.kol[t]);
      const yatay = (h('sag') ? 1 : 0) - (h('sol') ? 1 : 0), dikey = (h('yukari') ? 1 : 0) - (h('asagi') ? 1 : 0);
      const bBasili = h('b');
      if (bBasili && yatay) bYonlu = true;
      try {
        hold.ang = dikey;
        hold.pow = bBasili ? 0 : yatay;
        hold.mv = (bBasili ? yatay : 0) + (h('r') ? 1 : 0) - (h('l') ? 1 : 0);
        sonHold = true;
        const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null, rx = g ? g.axes[2] || 0 : 0;   // sağ çubuk: savaş alanını kaydır
        if (Math.abs(rx) > 0.25) { camX = clampCam(camX + rx * 14 / scale); manualCam = true; }
      } catch (e) { /* */ }
    } else if (sonHold) { try { hold.ang = hold.pow = hold.mv = 0; } catch (e) { /* */ } sonHold = false; }
    if (gbAcik) kumandaIzi = true;
    const kap = aktifKap();
    if (kap && kumandaIzi) { if (!odak || !odak.isConnected || !dugmeler(kap).includes(odak)) odakla(varsayilan(kap), !!kap.querySelector('.rhListe')); else if (!odak.classList.contains('tp-odak')) odakla(odak); }
    else if (!kap && odak) odakla(null);
    const durum = (gbAcik ? 1 : 0) + (savasta() ? 2 : 0) + (innerHeight > innerWidth ? 4 : 0);
    if (durum !== sonDurum) { sonDurum = durum; kabukUygula(); }
    requestAnimationFrame(dongu);
  }
  let sonDurum = -1, sonHold = false;

  /* ---------- kabuk: Topçular (koyu meşe, kızıl, altın) ---------- */
  function stil() {
    const s = document.createElement('style');
    s.textContent = `
    .tp-odak{outline:3px solid var(--a)!important;outline-offset:3px;box-shadow:0 0 0 7px #000a!important}
    #tpEkran{position:fixed;inset:0;z-index:0}
    body.tp-gb #tpEkran{border:3px solid var(--a);border-radius:12px 12px 30px 12px;overflow:hidden;box-shadow:0 0 0 3px #3a240c,0 0 0 5px var(--a),0 8px 30px #000a;z-index:1}
    body.tp-gb #tpEkran #c,body.tp-gb #tpEkran #banner,body.tp-gb #tpEkran #top,body.tp-gb #tpEkran #bottom,body.tp-gb #tpEkran #hint{position:absolute}
    body.tp-gb:not(.portrait) #bannerBig{font-size:clamp(26px,3.9vw,54px)}
    body.tp-gb.portrait #toastWrap{top:calc(env(safe-area-inset-top) + 114px)}
    @media(max-height:380px){body.tp-gb:not(.portrait) #toastWrap{top:170px}body.tp-gb:not(.portrait) #bannerBig{font-size:20px;letter-spacing:2px}} /* küçük yan telefon: bildirim göstergeleri ve tur yazısını örtmez */
    body.tp-gb #tpEkran #top{top:6px;left:6px;right:6px}
    body.tp-gb #tpEkran #bottom{bottom:6px;left:6px;right:6px;flex-wrap:wrap;gap:6px}
    body.tp-gb #tpEkran #hint{bottom:56px}
    body.tp-gb #fireBtn,body.tp-gb .sbtn,body.tp-gb #title,body.tp-gb .wl,body.tp-gb #rotate{display:none!important}
    body.tp-gbayar #rotate{display:none!important}
    body.tp-gb #weapons .wbtn{padding:4px 6px}
    body.tp-gb #tpEkran #top{flex-wrap:wrap;font-size:12px}body.tp-gb #windBar{width:60px}body.tp-gb #windBox{padding:4px 8px}
    .tp-kabuk{position:fixed;inset:0;z-index:0;touch-action:none;-webkit-user-select:none;user-select:none;overflow:hidden;
      background:repeating-linear-gradient(0deg,rgba(0,0,0,.08) 0 3px,transparent 3px 11px),linear-gradient(170deg,#4a2f1a,#2e1c0f 60%,#1e140c)}
    .tp-kabuk[hidden]{display:none}
    .tp-ad{position:absolute;color:var(--a);font:bold 14px Georgia,serif;letter-spacing:6px;white-space:nowrap;pointer-events:none}
    .tp-imza{position:absolute;color:var(--a);font:italic 10px Georgia,serif;white-space:nowrap;pointer-events:none}
    .tp-hac{position:absolute;width:130px;height:130px}
    .tp-hac i{position:absolute;background:#1a100a;border:2px solid #7a5a2a;box-sizing:border-box}
    .tp-hac i.d{left:43px;top:0;width:44px;height:130px;border-radius:8px}
    .tp-hac i.y{left:0;top:43px;width:130px;height:44px;border-radius:8px}
    .tp-hac i.m{left:45px;top:45px;width:40px;height:40px;border:0;border-radius:0}
    .tp-hac b{position:absolute;width:0;height:0;border:8px solid transparent}
    .tp-hac .b1{left:57px;top:9px;border-bottom-color:var(--a)}.tp-hac .b2{left:57px;bottom:9px;border-top-color:var(--a)}
    .tp-hac .b3{left:9px;top:57px;border-right-color:var(--a)}.tp-hac .b4{right:9px;top:57px;border-left-color:var(--a)}
    .tp-hac.on-yukari .b1{border-bottom-color:#fff}.tp-hac.on-asagi .b2{border-top-color:#fff}.tp-hac.on-sol .b3{border-right-color:#fff}.tp-hac.on-sag .b4{border-left-color:#fff}
    .tp-hac small{position:absolute;font:bold 9px Georgia,serif;letter-spacing:1px;color:var(--p);white-space:nowrap}
    .tp-hac .e1{left:50%;top:-15px;transform:translateX(-50%)}.tp-hac .e2{left:50%;bottom:-16px;transform:translateX(-50%)}
    .tp-dug{position:absolute;width:66px;height:66px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;
      font:bold 24px Georgia,serif;color:#ffe9b8;border:3px solid var(--a);box-shadow:0 5px 0 #120a05}
    .tp-dug small{font-size:8px;letter-spacing:1px;margin-top:2px}
    .tp-dug.a{background:radial-gradient(circle at 35% 30%,#b93224,var(--k) 60%,#5a0e0e)}
    .tp-dug.b{background:radial-gradient(circle at 35% 30%,#72634c,#4a3a26 60%,#2a1e12)}
    .tp-dug.bas{transform:translateY(4px);box-shadow:0 1px 0 #120a05}
    .tp-menu{position:absolute;padding:7px 20px;border-radius:999px;background:#1a100a;border:2px solid #7a5a2a;color:var(--a);font:bold 12px Georgia,serif;letter-spacing:2px}
    .tp-menu.bas{background:#000}
    .tp-ipucu{position:absolute;color:var(--p);opacity:.9;font:10px Georgia,serif;white-space:nowrap;pointer-events:none}`;
    document.head.appendChild(s);
  }
  let kabuk = null;
  function kabukKur() {
    const k = document.createElement('div');
    k.className = 'tp-kabuk'; k.setAttribute('aria-label', 'Klasik kumanda');
    k.innerHTML = `<div class="tp-ad">◆ TOPÇULAR ◆</div>
      <div class="tp-hac"><i class="d"></i><i class="y"></i><i class="m"></i><b class="b1"></b><b class="b2"></b><b class="b3"></b><b class="b4"></b>
        <small class="e1">▲︎▼︎ AÇI</small><small class="e2">◀︎▶︎ GÜÇ</small></div>
      <div class="tp-dug b" data-t="b">B<small>CEPHANE</small></div>
      <div class="tp-dug a" data-t="a">A<small>ATEŞ</small></div>
      <div class="tp-ipucu">B basılı + ◀︎ ▶︎ = yürü</div>
      <div class="tp-menu" data-t="menu">MENÜ</div>
      <div class="tp-imza">Bir Mr. Anduv! yapımıdır.</div>`;
    const hac = k.querySelector('.tp-hac');
    const hacYaz = (e) => {
      const r = hac.getBoundingClientRect(), x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
      const o = Math.hypot(x, y) > 12;
      const d = { yukari: o && y < -Math.abs(x) * 0.5, asagi: o && y > Math.abs(x) * 0.5, sol: o && x < -Math.abs(y) * 0.5, sag: o && x > Math.abs(y) * 0.5 };
      for (const [t, v] of Object.entries(d)) bas('pad', t, v);
      hac.className = 'tp-hac ' + Object.keys(d).filter((t) => d[t]).map((t) => 'on-' + t).join(' ');
    };
    const hacBirak = () => { for (const t of YON) bas('pad', t, false); hac.className = 'tp-hac'; };
    hac.addEventListener('pointerdown', (e) => { e.preventDefault(); try { initAudio(); } catch (_) { /* */ } try { hac.setPointerCapture(e.pointerId); } catch (_) { /* */ } hacYaz(e); });
    hac.addEventListener('pointermove', (e) => { if (hac.hasPointerCapture?.(e.pointerId)) hacYaz(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => hac.addEventListener(ev, hacBirak));
    k.querySelectorAll('.tp-dug,.tp-menu').forEach((d) => {
      const t = d.dataset.t;
      d.addEventListener('pointerdown', (e) => { e.preventDefault(); try { d.setPointerCapture(e.pointerId); } catch (_) { /* */ } d.classList.add('bas'); bas('pad', t, true); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => d.addEventListener(ev, () => { d.classList.remove('bas'); bas('pad', t, false); }));
    });
    k.addEventListener('contextmenu', (e) => e.preventDefault());
    document.body.prepend(k);
    return k;
  }

  /* ---------- ekran kutusu: savaş tuvali ve göstergeler bunun içinde ---------- */
  let ekran = null;
  function ekranKur() {
    ekran = document.createElement('div'); ekran.id = 'tpEkran';
    ['#c', '#hud', '#banner'].forEach((s) => { const el = $(s); if (el) ekran.appendChild(el); });
    document.body.prepend(ekran);
  }

  /* ---------- yerleşim: JS ile piksel piksel (onaylı ölçü: Kurt Yolu 1.3.5) ---------- */
  let prob = null;
  function guvenli() {
    if (!prob) {
      prob = document.createElement('div');
      prob.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
        'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
      document.body.appendChild(prob);
    }
    const c = getComputedStyle(prob), n = (v) => parseFloat(v) || 0;
    const g = { ust: n(c.paddingTop), sag: n(c.paddingRight), alt: n(c.paddingBottom), sol: n(c.paddingLeft) };
    // iPhone açılışta güvenli alanı 0 bildirebilir (Legend Heads TestFlight, 21 Kas 2026: çerçeve saatin altına kaydı): gerçek değer saklanır, 0 gelirse saklanan ya da tahmin
    try { const dik = innerHeight > innerWidth, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || window.Capacitor?.getPlatform?.() === 'ios';
      if (dik && g.ust > 0) localStorage.setItem('mranduv-guvenli-ust', String(g.ust));
      if (dik && g.ust === 0 && ios) { const k = parseFloat(localStorage.getItem('mranduv-guvenli-ust')); g.ust = k > 0 ? k : (screen.height >= 812 ? 60 : 20); } } catch (e) { /* */ }
    return g;
  }
  const yer = (el, o) => { for (const p of ['left', 'right', 'top', 'bottom', 'transform']) el.style[p] = o[p] ?? ''; };
  window.__tpKutu = null;   // index.html resize() bunu okur: {w,h} ya da null (tam ekran)
  function yerles() {
    if (!ekran) ekranKur();
    const acik = gbAcik && savasta();
    document.body.classList.toggle('tp-gb', acik);
    if (kabuk) kabuk.hidden = !acik;
    if (!acik) { ekran.style.cssText = ''; window.__tpKutu = null; yenile(); return; }
    if (!kabuk) kabuk = kabukKur();
    const vw = innerWidth, vh = innerHeight, s = guvenli(), q = (x) => kabuk.querySelector(x);
    const hac = q('.tp-hac'), A = q('.tp-dug.a'), B = q('.tp-dug.b'), ad = q('.tp-ad'), menu = q('.tp-menu'), imza = q('.tp-imza'), ip = q('.tp-ipucu');
    let x, y, w, h;
    if (vh >= vw) {
      const KG = 226, KENAR = 6;
      x = KENAR + s.sol; y = s.ust + 6; w = vw - 2 * KENAR - s.sol - s.sag; h = vh - y - s.alt - KG - 6;
      const P = y + h + 8;
      yer(ad, { left: '50%', top: P + 2 + 'px', transform: 'translateX(-50%)' });
      yer(hac, { left: 28 + s.sol + 'px', top: P + 34 + 'px' });
      yer(A, { right: 22 + s.sag + 'px', top: P + 28 + 'px' });
      yer(B, { right: 100 + s.sag + 'px', top: P + 72 + 'px' });
      yer(ip, { right: 22 + s.sag + 'px', top: P + 150 + 'px' });
      yer(menu, { left: '50%', top: P + 176 + 'px', transform: 'translateX(-50%)' });
      yer(imza, { left: '50%', top: P + 210 + 'px', transform: 'translateX(-50%)' });
    } else {
      const S = Math.round(Math.min(180, Math.max(150, vw * 0.18)));
      x = S + s.sol; y = Math.max(6, s.ust); w = vw - 2 * S - s.sol - s.sag; h = vh - y - Math.max(6, s.alt);
      const ort = vh / 2;
      yer(ad, { left: s.sol + S / 2 + 'px', top: Math.max(10, s.ust + 6) + 'px', transform: 'translateX(-50%) scale(.62)' });
      yer(hac, { left: s.sol + (S - 130) / 2 + 'px', top: ort - 65 + 'px' });
      yer(A, { right: s.sag + 10 + 'px', top: ort - 80 + 'px' });
      yer(B, { right: s.sag + S - 76 + 'px', top: ort - 8 + 'px' });
      yer(ip, { right: s.sag + S / 2 + 'px', top: ort + 72 + 'px', transform: 'translateX(50%) scale(.85)' });
      yer(menu, { left: s.sol + S / 2 + 'px', bottom: Math.max(10, s.alt + 6) + 'px', transform: 'translateX(-50%)' });
      yer(imza, { right: s.sag + S / 2 + 'px', bottom: Math.max(12, s.alt + 8) + 'px', transform: 'translateX(50%)' });
    }
    Object.assign(ekran.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', right: 'auto', bottom: 'auto' });
    window.__tpKutu = { w: Math.round(w), h: Math.round(h) };
    yenile();
  }
  function yenile() { try { resize(); } catch (e) { /* */ } }
  function kabukUygula() { yerles(); requestAnimationFrame(yerles); [80, 300, 700].forEach((t) => setTimeout(yerles, t)); }

  // dikken ve klasik kumanda kapalıyken: "yan çevir ya da klasik kumandayı aç"
  function rotateDugmesi() {
    const r = $('#rotate > div'); if (!r || r.querySelector('button')) return;
    const b = document.createElement('button'); b.className = 'btn2'; b.style.marginTop = '18px'; b.textContent = '🎮 Klasik kumandayı aç';
    b.addEventListener('click', () => window.__tpKumanda.degistir());
    r.appendChild(document.createElement('br')); r.appendChild(b);
  }

  addEventListener('pointerdown', (e) => {
    if (gbAcik || e.target.closest?.('.tp-kabuk')) return;
    kumandaIzi = false; odakla(null);
  }, true);
  addEventListener('gamepadconnected', () => { kumandaIzi = true; });
  addEventListener('resize', () => kabukUygula());
  addEventListener('orientationchange', () => kabukUygula());

  window.__tpKumanda = {
    kol: () => !!(navigator.getGamepads && [...navigator.getGamepads()].some(Boolean)),
    acik: () => gbAcik,
    degistir() {
      gbAcik = !gbAcik;
      try { localStorage.setItem(ANAHTAR, JSON.stringify({ gb: gbAcik })); } catch (e) { /* */ }
      document.body.classList.toggle('tp-gbayar', gbAcik);
      kabukUygula(); return gbAcik;
    },
    bas, kaynak,   // test için
  };
  stil(); ekranKur(); rotateDugmesi(); document.body.classList.toggle('tp-gbayar', gbAcik); requestAnimationFrame(dongu);
})();
