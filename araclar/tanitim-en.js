// İngilizce mağaza ham kareleri (store/tanitim/ham-en). Çalıştır: node araclar/tanitim-en.js
const { chromium } = require('playwright');
const path=require('path');const fs=require('fs');const R=path.resolve(__dirname,'..');
(async()=>{
  const b=await chromium.launch();fs.mkdirSync(R+'/store/tanitim/ham-en',{recursive:true});
  // oyun içi sahneler
  async function game(w,h,dsf,cb,out){
    const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:dsf});await p.addInitScript(()=>{try{localStorage.setItem('mranduv.dil','en')}catch(e){}});
    await p.goto('file://'+R+'/www/index.html');await p.addStyleTag({content:'#rh{display:none!important}'});await p.waitForTimeout(400);
    await p.evaluate(()=>{S.sound=false;});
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
    await game(1280,720,1.5,cb,R+`/store/tanitim/ham-en/android-${nm}.png`);                // 1920x1080
    await game(1398,645,2,cb,R+`/store/tanitim/ham-en/iphone-${nm}.png`);               // 2796x1290 (6.9")
    await game(1311,603,2,cb,R+`/store/tanitim/ham-en/iphone63-${nm}.png`);             // 2622x1206 (6.3")
    await game(1366,1024,2,cb,R+`/store/tanitim/ham-en/ipad-${nm}.png`);                // 2732x2048 (12.9")
  }
  await b.close();
})();
