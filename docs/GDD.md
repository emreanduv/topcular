# Topçular — Oyun Tasarım Belgesi (GDD)

**Version:** 1.0 · **Updated:** 2026-12-06 · [Features](#feature-index) · [Decisions](#decisions) · [Change log](#change-log)

Tek sayfa: oyun bütün olarak. Kurallar önce evrendedir (emreanduv/emreanduv-tamga-yolu `evren/`), bu belge oyuna özgü olanı tutar. Sayılar koddadır; burada yalnız özet.

## Summary
Osmanlı topçularıyla Tuna kıyısından Viyana'ya 20 tarihî kale kuşatması. Açı ve güç ayarla, rüzgârı hesapla; kale ve arazi tamamen yıkılır, kale de karşılık verir.

| | |
|---|---|
| Genre and camera | Sıra tabanlı topçu / kuşatma stratejisi |
| Audience | Her yaş, gündelik oyuncu; Türkçe + İngilizce |
| Platforms and input | iOS, Android, (Steam, Quest uygun olanlarda) · Dokunmatik sürükle-nişan; klasik kumanda; WASD/oklar |
| Session | Kuşatma birkaç dakika; 1923 bölüm (20 tarihî kuşatma + 1903 hamle, 38 kuralı) |
| Engine | Web (tuval) tek dosya + Capacitor; ayrıca `unity/` ve `unreal/` iskeleti (G115) |
| Scope | Yayında / yayına hazırlanıyor; 1,99 $ (ücretsiz indirme + oyun içinde Tam Sürüm) |
| References | Topçu oyunları (açı, güç, rüzgâr); gerçek kuşatma tarihi |

## Pillars
1. **Gerçek topçu hesabı.** Rüzgâr, menzil, açı; şans değil beceri.
2. **Her şey yıkılır.** Sur, toprak, sandık; yıkım sonuç doğurur.
3. **Az atış, çok yıldız.** Verimlilik ödüllendirilir.

## Core loop
```
nişan al → ateş → yıkım ve karşı ateş → sonraki tur → kale düşer → yıldız
```

## Feature index

| Feature | Status | Scope | Summary | Docs |
|---|---|---|---|---|
| Dört mühimmat | implemented | MVP | Gülle, saçma, humbara, balyemez | — |
| Yıkılabilir kale | implemented | MVP | Toprak ve taş oyulur | — |
| Rüzgâr | implemented | MVP | Her tur değişir | — |
| Dört sefer | implemented | MVP | Rumeli, Macaristan, Adalar, Orta Avrupa | — |
| Dil sorusu ve rehber | implemented | MVP | İlk açılışta dil; ilk karşılaşmada ipucu kartı; Nasıl Oynanır (Standart 1-2, 9) | — |
| Puan, paylaş, bize yaz, verilerimi sil | implemented | MVP | Test geri bildirim standardı (Standart 3-6) | — |
| Ses koruyucu, ekran uyanık, kayıt eşitleme, bildirim | implemented | MVP | Ortak çekirdek dosyalar (G75, G84, G90, G109) | — |
| Oyun hissi (his.js) | implemented | later | Yumuşak sarsıntı, vuruş duraklaması (G117) | — |

## Decisions

| ID | Date | Decision | Alternatives considered | Why | Affects |
|---|---|---|---|---|---|
| D-001 | 2026-12-06 | Fiyat: ücretsiz indirme + ilk bölüm sonunda oyun içinde tek seferlik Tam Sürüm 1,99 $ | Peşin ücret; reklam | Önce dene, sonra al; reklamsız kalır (Emre, 17 ve 30 Kas 2026) | Tam Sürüm, mağaza |
| D-002 | 2026-12-06 | Mr. Anduv! evreninde yaşar: Türk / Türk-İslam kaynağı, ortak karakterler, 1923 ve imza | Bağımsız tema | Her ürün ötekinin kapısı (EVREN.md) | İçerik, metin, çizim |
| D-003 | 2026-12-06 | Önce evren ve kurallarımız, sonra yardımcılar (ChatGPT, Gemini, gamedev tarifleri) | — | HUKUK.md 15. madde | Bütün işler |

## Open questions
- **Risks:** Test geri bildirimi gelince bu belgede ilgili satır güncellenir.

## Change log
**1.0 (2026-12-06):** ilk tek sayfalık belge, mağaza metni ve koddan (gamedev game-docs, G118).
