// Topçular: ocaktan haberler (G109; çekirdek bildirim-ortak.js)
BildirimOrtak.kur({
  urun: 'topcular',
  dil: () => (window.DIL && DIL.kod) || 'tr',
  mesajlar: {
    tr: [
      ['Döküm tamam', 'Tophane’de yeni bir top döküldü. Topçubaşı nişan almak için seni bekliyor.'],
      ['Barut kuru, fitil hazır', 'Mevziler kuruldu. Sıradaki kale ufukta görünüyor.'],
      ['Gözcüden haber', 'Sur dibinde yeni bir burç yükseltilmiş. Atışını iyi hesapla.'],
      ['Rüzgâr döndü', 'Lodos başladı, gülleler yolunu değiştirecek. Nişancılar hazır.'],
      ['Ordugâhta sabah', 'Mehter davulunu kurdu. Ocak ateşi yanıyor, toplar sıraya dizildi.'],
      ['Topçubaşı seslendi', '“Bu kale üç atışta düşer” diyor. Gösterme sırası sende.'],
      ['Kızıl Elma uzakta değil', 'Haritada yeni bir kale belirdi. Gülleler yüklendi.']
    ],
    en: [
      ['The casting is done', 'A new cannon was cast at the foundry. The chief gunner is waiting for you to aim.'],
      ['Powder dry, fuse ready', 'The batteries are set. The next fortress is on the horizon.'],
      ['Word from the lookout', 'A new tower has been raised at the wall. Plan your shot well.'],
      ['The wind has turned', 'A southwesterly is blowing; the cannonballs will drift. The gunners are ready.'],
      ['Morning in the camp', 'The drums are set, the fires are lit, the cannons stand in line.'],
      ['The chief gunner calls', '“This fortress falls in three shots,” he says. Your turn to prove it.'],
      ['The Red Apple is near', 'A new fortress appeared on the map. The cannonballs are loaded.']
    ]
  },
  ayarSatiri: '#aKum',
  kayitAnahtari: /^topcular/,
  renk: { zemin: '#1e1712', yazi: '#f5ecd8', vurgu: '#e0a23a' }
});
if (window.Vitrin) /* Vitrin (P06): Diğer oyunlarımız */ Vitrin.kur({ urun: 'topcular', dil: () => (window.DIL && DIL.kod) || 'tr', menuDugmesi: '#shareBtn', ayarSatiri: '#aKum', renk: { zemin: '#1e1712', yazi: '#f5ecd8', vurgu: '#e0a23a' } });
if (window.TamSurum) /* Tam Sürüm (G70) */ TamSurum.kur({ urun: 'com.anduv.topcular.tamsurum', anahtar: 'topcular-tam', dil: () => (window.DIL && DIL.kod) || 'tr', menuDugmesi: '#shareBtn', ayarSatiri: '#aKum', goc: () => { try { const s = JSON.parse(localStorage.getItem('topcular_v1') || '{}'); return (s.open || 1) > 5 || (Array.isArray(s.stars) && (s.stars[4] || 0) > 0); } catch (e) { return false; } }, renk: { zemin: '#1e1712', yazi: '#f5ecd8', vurgu: '#e0a23a' } });
