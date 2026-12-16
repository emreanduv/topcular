# Topçular

<!-- mr-anduv:bas -->
> **Rumeli'den Viyana'ya Osmanlı topçularıyla sıra tabanlı kuşatma oyunu. iOS ve Android.**
>
> [Gizlilik](https://emreanduv.github.io/topcular/) · [Bütün oyunlarımız](https://emreanduv.github.io/)
>
> Fiyat: 1,99 $ (ücretsiz indirme + oyun içinde Tam Sürüm), reklamsız. *Bir Mr. Anduv! yapımıdır.*
<!-- mr-anduv:son -->


Osmanlı topçularıyla sıra tabanlı kuşatma oyunu (Worms / Angry Birds türü). Rumeli'den Viyana'ya 4 sefer, 20 tarihî kale. Rüzgâr, açı ve güç hesabı, yıkılabilen arazi ve surlar. Reklamsız, internetsiz, veri toplamaz.

## Klasörler
- `www/index.html` → Oyunun tamamı (tek dosya, HTML5 canvas, dış bağımlılık yok, internetsiz çalışır)
- `www/paket.js` → Mr. Anduv! ortak test önerileri paketi (rehber, Nasıl Oynanır, puan ver, paylaş, bize yaz, verilerimi sil); eklentiler `@capacitor-community/in-app-review` ve `@capacitor/share`
- `android/` → Android Studio projesi (Capacitor, paket `com.anduv.topcular`, yatay kilitli)
- `ios/` → Xcode projesi (Capacitor, yatay kilitli)
- `assets/` → İkon 1024, Android ön plan ikonu, açılış ekranı, Google Play öne çıkan görsel
- `store/` → Mağaza metinleri (TR/EN), form cevapları, gizlilik politikası, ekran görüntüleri
- `araclar/` → İkon çizici (`ikon.html`), görsel ve ekran görüntüsü üretici (`gorseller.js`)
- `.github/workflows/` → Hisar'daki gibi: iOS'u App Store Connect'e (TestFlight) yükler, Android `.aab` paketini üretir

## Bilgisayarda deneme
`www/index.html` dosyasını tarayıcıda aç. Ya da:
```
npm install
npm run serve        # http://localhost:8080
```

## Oyunu değiştirince
`www/index.html` içinde düzenle, sonra `npx cap sync`. GitHub'a gönderince iş akışlarını Actions sekmesinden elle başlat.

## Oyun ayarları (www/index.html)
- `LEVELS` → bölüm adı, yılı, arazi tipi (`nehir`, `tepe`, `dag`, `ova`, `deniz`), kale başlangıcı ve bloklar `[en, yükseklik, düşman]`
- `levelInfo` → rüzgâr, düşman canı/hasarı, düşman nişan hatası, top sayısı, mühimmat
- `KIND` → mermi türleri (patlama yarıçapı, hasar, rüzgâr etkisi, taşı oyma oranı)
- `ETYPE` → düşman türleri (okçu, tüfekçi, kale topu, havan)
- Yıldız: kaleyi en fazla düşman×2 atışta alırsan 3 yıldız, düşman×3+3 atışta 2 yıldız

## Mağazaya çıkış (Hisar ile aynı yol)
- **iOS:** App Store Connect'te önce Bundle ID `com.anduv.topcular` ile uygulama kaydı aç. Sonra GitHub → Actions → "iOS (App Store Connect / TestFlight)" → Run workflow. Depoda `ASC_KEY_P8` secret'ı olmalı (Hisar'daki Apple anahtarının aynısı).
- **Android:** Actions → "Android (Google Play paketi)" → Run workflow. Çıkan `.aab` `builds` dalına ve Artifacts'a konur. İmzalamayı Hisar'da nasıl yaptıysan aynı şekilde yap.
- Formlar: `store/form-cevaplari.md`, metinler: `store/magaza-metinleri.md`.
