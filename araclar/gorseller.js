// İkon, açılış ekranı, öne çıkan görsel ve mağaza ekran görüntülerini üretir.
const { chromium } = require('playwright');
const path=require('path');const R=path.resolve(__dirname,'..');
(async()=>{
  const b=await chromium.launch();
  async function shotCanvas(tur,out,size,omitBg){
    const p=await b.newPage({viewport:{width:size,height:size}});
    await p.goto('file://'+R+'/araclar/ikon.html?tur='+tur);await p.waitForTimeout(300);
    await (await p.$('canvas')).screenshot({path:out,omitBackground:!!omitBg});await p.close();
  }
  await shotCanvas('icon',R+'/assets/icon-only.png',1024);
  await shotCanvas('fg',R+'/assets/icon-foreground.png',1024,true);
  await shotCanvas('splash',R+'/assets/splash.png',2732);
  await shotCanvas('splash',R+'/assets/splash-dark.png',2732);
  const ip=await b.newPage({viewport:{width:512,height:512}});
  await ip.setContent(`<img src="file://${R}/assets/icon-only.png" style="width:512px;height:512px;display:block">`);await ip.waitForTimeout(200);
  await ip.screenshot({path:R+'/store/play-icon-512.png'});await ip.close();

  // oyun içi sahneler
  async function game(w,h,dsf,cb,out){
    const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:dsf});
    await p.addInitScript(()=>{try{localStorage.setItem('mranduv.dil','tr');}catch(e){}});   // dil sorusu görüntüde çıkmasın
    await p.goto('file://'+R+'/www/index.html');await p.waitForTimeout(400);
    await p.evaluate(()=>{S.sound=false;try{PK.kapat();}catch(e){}});   // rehber kartları görüntüde çıkmasın
    await cb(p);await p.screenshot({path:out});await p.close();
  }
  const battle=(lvl,shotsN,cam)=>async p=>{
    await p.evaluate(async ([lvl,shotsN,cam])=>{
      startLevel(lvl);hideCard();turnTeam=1;state='settle';nextTurn();window.__botFront=true;
      let n=0,g=0;
      while(n<shotsN&&g<20000){g++;if(state==='aim'){weapon=ammo.humbara>0&&n%2?'humbara':'gulle';const pl=planShot(active,0.8);active.aim=clamp(pl.ang,-5,85);aimPow=pl.pow;playerFire();n++;}update(1/30);}
      // sıradaki oyuncu turunu bekle
      g=0;while(state!=='aim'&&g<5000){g++;update(1/30);}
      for(const u of units)if(u.team===0)u.hp=Math.max(u.hp,70);
      updateHUD();setHint(null);
      if(cam==='mid'){manualCam=true;camX=clampCam(600);}
      active.aim=38;aimPow=0.86;updateAimHUD();
    },[lvl,shotsN,cam]);
    await p.waitForTimeout(2300);
  };
  const fireMoment=(lvl)=>async p=>{
    await p.evaluate(([lvl])=>{startLevel(lvl);hideCard();turnTeam=1;state='settle';nextTurn();},[lvl]);
    await p.waitForTimeout(2000);
    await p.evaluate(()=>{window.__botFront=true;weapon='humbara';const pl=planShot(active,0);active.aim=pl.ang;aimPow=pl.pow;playerFire();});
    await p.waitForTimeout(1350);
  };
  const scenes=[
    ['01-kusatma',battle(4,3,'mid')],
    ['02-atis',fireMoment(12)],
    ['03-harita',async p=>{await p.evaluate(()=>{S.open=13;S.stars=[3,3,2,3,2,3,1,2,3,3,2,3];openMap(2);});await p.waitForTimeout(400);}],
    ['04-viyana',battle(19,2,'castle')],
    ['05-menu',async p=>{await p.waitForTimeout(800);}]
  ];
  for(const [nm,cb] of scenes){
    await game(1280,720,1.5,cb,R+`/store/screenshots/android-${nm}.png`);                // 1920x1080
    await game(1398,645,2,cb,R+`/store/screenshots-ios/iphone-${nm}.png`);               // 2796x1290 (6.9")
    await game(1311,603,2,cb,R+`/store/screenshots-ios/iphone63-${nm}.png`);             // 2622x1206 (6.3")
    await game(1366,1024,2,cb,R+`/store/screenshots-ios/ipad-${nm}.png`);                // 2732x2048 (12.9")
  }
  // Öne çıkan görsel 1024x500
  await game(1024,500,1,async p=>{
    await battle(4,2,'castle')(p);
    await p.addStyleTag({content:'#hud{display:none!important}'});
    await p.evaluate(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;justify-content:center;padding-left:56px;background:linear-gradient(90deg,#1e140cf2 0%,#1e140ca0 45%,#1e140c00 70%)';
      d.innerHTML='<div style="font:bold 92px Georgia;letter-spacing:10px;color:#e0b04a;text-shadow:0 5px 0 #7d1210">TOPÇULAR</div><div style="font:italic 28px Georgia;color:#f3e4c0;margin-top:6px">Rumeli\'den Viyana\'ya · 20 kuşatma</div>';document.body.appendChild(d);});
    await p.waitForTimeout(200);
  },R+'/assets/feature-graphic.png');
  await b.close();
})();
