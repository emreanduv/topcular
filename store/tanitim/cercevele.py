# Repodaki mevcut mağaza görsellerini (aynı ad, aynı ölçü) açıklamalı karelere çevirir.
# python3 cercevele.py <repo> <ayar.json>   ayar: tema, gruplar[glob], basliklar{anahtar:{tr:[..],en:[..]}}
import json,sys,os,glob,shutil,subprocess
from PIL import Image
repo,ayar=sys.argv[1],json.load(open(sys.argv[2]))
os.chdir(repo)
CER='/tmp/cerceve/magaza-cerceve.py'
def cihaz(w,h):
    if w>h: return 'ipad-13-yatay' if w/h<1.5 else ('play-yatay' if abs(w/h-16/9)<0.02 else 'iphone-6.9-yatay')
    return 'ipad-13' if h/w<1.5 else ('play' if abs(h/w-16/9)<0.02 else 'iphone-6.9')
os.makedirs('store/tanitim/ham',exist_ok=True); os.makedirs('store/tanitim/yazi',exist_ok=True)
for f in glob.glob('/home/claude/p19/yazi/*'): shutil.copy(f,'store/tanitim/yazi/')
Y='store/tanitim/yazi/barlow-condensed-'
S={"kok":"../..","cikti":"store/tanitim/cikti","tema":ayar["tema"],
 "yazi":[["Barlow Condensed",800,Y+"latin-800-normal.woff2"],["Barlow Condensed",800,Y+"latin-ext-800-normal.woff2"],["Barlow Condensed",600,Y+"latin-500-normal.woff2"],["Barlow Condensed",600,Y+"latin-ext-500-normal.woff2"]],"kareler":[]}
S["tema"].setdefault("baslikYazi","Barlow Condensed"); S["tema"].setdefault("metinYazi","Barlow Condensed"); S["tema"].setdefault("baslikKalin",800)
hedef=[]
for g in ayar["gruplar"]:
    for f in sorted(glob.glob(g)):
        ad=os.path.basename(f); anah=[k for k in ayar["basliklar"] if k in ad]
        if not anah: print('başlık yok, atlandı:',f); continue
        k=anah[0]; dil='en' if ('en-' in ad or '-en-' in ad) and 'en-' in ad[:4]+ad else 'tr'
        dil='en' if (ad.startswith('en-') or '-en-' in ad) else 'tr'
        w,h=Image.open(f).size; c=cihaz(w,h)
        ham='store/tanitim/ham/'+f.replace('/','__')
        if not os.path.exists(ham):
            if f.endswith('.png'): subprocess.run(['git','mv',f,ham],check=True)
            else: subprocess.run(['git','mv',f,ham],check=True)
        kid=f"k{len(hedef):02d}"
        S["kareler"].append({"ad":kid,"tr":ayar["basliklar"][k]["tr"],"en":ayar["basliklar"][k].get("en",ayar["basliklar"][k]["tr"]),"ham":{c:{dil:ham}}})
        hedef.append((kid,c,dil,f,(w,h)))
json.dump(S,open('store/tanitim/tanitim.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
subprocess.run(['timeout','1500','python3',CER,'store/tanitim/tanitim.json'],check=True,stdout=subprocess.DEVNULL)
for kid,c,dil,f,sz in hedef:
    im=Image.open(f'store/tanitim/cikti/{c}/{dil}/{kid}.png').convert('RGB').resize(sz,Image.LANCZOS)
    if f.endswith('.jpg'): im.save(f,quality=92)
    else: im.save(f)
print(len(hedef),'kare yazıldı')
