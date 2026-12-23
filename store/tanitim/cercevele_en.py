# İngilizce ham karelerden (store/tanitim/ham-en) başlıklı İngilizce mağaza kareleri üretir.
# python3 cercevele_en.py <repo> <ayar.json>  -> android-* store/screenshots/en/, diğerleri store/screenshots-ios/en/
import json,sys,os,glob,subprocess
from PIL import Image
repo,ayar=sys.argv[1],json.load(open(sys.argv[2])); os.chdir(repo)
S=json.load(open('store/tanitim/tanitim.json')); S['kareler']=[]; S['cikti']='store/tanitim/cikti-en'
def cihaz(w,h):
    if w>h: return 'ipad-13-yatay' if w/h<1.5 else ('play-yatay' if abs(w/h-16/9)<0.02 else 'iphone-6.9-yatay')
    return 'ipad-13' if h/w<1.5 else ('play' if abs(h/w-16/9)<0.02 else 'iphone-6.9')
hedef=[]
for f in sorted(glob.glob('store/tanitim/ham-en/*.png')):
    ad=os.path.basename(f); k=[k for k in ayar['basliklar'] if k in ad]
    if not k: continue
    w,h=Image.open(f).size; c=cihaz(w,h); kid=f"e{len(hedef):02d}"
    # play cihazı yalnız 'tr' kaynağı alır; başlık yine EN olsun diye tr başlığına EN yazılır
    dil='en'
    S['kareler'].append({"ad":kid,"tr":ayar['basliklar'][k[0]]['en'],"en":ayar['basliklar'][k[0]]['en'],"ham":{c:{dil:f}}})
    out=('store/screenshots/en/' if ad.startswith('android') else 'store/screenshots-ios/en/')+ad
    hedef.append((kid,c,dil,out,(w,h)))
json.dump(S,open('store/tanitim/tanitim-en.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
subprocess.run(['timeout','1500','python3','/tmp/cerceve/magaza-cerceve.py','store/tanitim/tanitim-en.json'],check=True,stdout=subprocess.DEVNULL)
for kid,c,dil,out,sz in hedef:
    os.makedirs(os.path.dirname(out),exist_ok=True)
    Image.open(f'store/tanitim/cikti-en/{c}/{dil}/{kid}.png').convert('RGB').resize(sz,Image.LANCZOS).save(out)
print(len(hedef),'EN kare')
