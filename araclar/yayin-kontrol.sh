#!/usr/bin/env bash
# Yayın öncesi kontrol: biri tutmazsa derleme durur (CLAUDE.md "Yayın güvenliği").
# Kullanım: araclar/yayin-kontrol.sh <sürüm>
set -u
SURUM="${1:-}"
HATA=0
hata() { echo "::error::$1"; HATA=1; }
tamam() { echo "✓ $1"; }

# 1) Dal main mi
DAL="${GITHUB_REF_NAME:-$(git rev-parse --abbrev-ref HEAD)}"
[ "$DAL" = "main" ] && tamam "dal: main" || hata "Derleme yalnız main dalından alınır (şu an: $DAL)"

# 2) Test geri bildirim standardı kodda var mı
var() { grep -rqE "$2" www package.json && tamam "$1" || hata "Eksik: $1"; }
var "rehber (ilk karşılaşma ipuçları)" "function rhGoster"
var "Nasıl Oynanır ekranı ve 'Rehberi baştan göster'" "Rehberi baştan göster"
var "uygulama içi puan (in-app-review)" "@capacitor-community/in-app-review"
var "paylaş (@capacitor/share)" "@capacitor/share"
var "Bize yaz (görüş e-postası)" "emreanduvart@gmail.com"
var "Verilerimi sil" "Verilerimi sil"

# 3) İmza ana ekranda mı
grep -q 'src="dil.js"' www/index.html && [ -f www/dil-en.js ] \
  && tamam "dil seçimi (Türkçe/English) var" || hata "dil seçimi yok (www/dil.js + www/dil-en.js)"
grep -q "Bir Mr. Anduv! yapımıdır." www/index.html \
  && tamam "\"Bir Mr. Anduv! yapımıdır.\" ana ekranda" || hata "\"Bir Mr. Anduv! yapımıdır.\" ana ekranda yok"

# 4) Sürüm son yayınlanandan küçük mü; package.json ve oyun içi sürüm aynı mı
if [ -n "$SURUM" ] && [ -f store/SON-SURUM ]; then
  SON=$(tr -d '[:space:]' < store/SON-SURUM)
  EN=$(printf '%s\n%s\n' "$SON" "$SURUM" | sort -V | tail -1)
  [ "$EN" = "$SURUM" ] && tamam "sürüm $SURUM ≥ son yayınlanan $SON" || hata "Sürüm $SURUM, son yayınlanandan ($SON) küçük: geri giden sürüm olmaz"
  PKG=$(node -p "require('./package.json').version" 2>/dev/null)
  [ "$PKG" = "$SURUM" ] && tamam "package.json sürümü $PKG" || hata "package.json sürümü ($PKG) derleme sürümüyle ($SURUM) aynı değil"
  grep -q "const SURUM='$SURUM'" www/index.html && tamam "oyun içi sürüm $SURUM" || hata "www/index.html SURUM derleme sürümüyle ($SURUM) aynı değil"
else
  hata "Sürüm verilmedi ya da store/SON-SURUM yok"
fi

python3 araclar/turkce-yazi-kontrol.py www && tamam "Türkçe yazı ve iOS işaretleri" || hata "Türkçe yazı / iOS işaret denetimi tutmadı (araclar/turkce-yazi-kontrol.py)"

# Ses koruyucu (CLAUDE.md "Ses koruyucu"): arka plandan dönünce ses geri gelsin
if grep -q 'ses-kurtarici.js' www/index.html && grep -q 'W.sesKurtar = later' www/ses-kurtarici.js && grep -q 'SesKoruyucu.shared.baslat' ios/App/App/AppDelegate.swift && grep -q 'window.sesKurtar' android/app/src/main/java/com/anduv/topcular/MainActivity.java; then echo "✓ ses koruyucu (JS + iOS + Android)"; else echo "::error::Ses koruyucu eksik (ses-kurtarici.js, AppDelegate SesKoruyucu, MainActivity onResume)"; HATA=1; hata=1; fi
# G150 (Emre, 19 Ara 2026): Ayarlar'da Müzik / Ses efektleri / Konuşmalar aç-kapa (ortak ses-ayar.js; Spotify dinleyen müziği kapatır)
if grep -q 'ses-ayar.js' www/index.html && grep -q 'window.SesAyar' www/ses-ayar.js 2>/dev/null; then echo "✓ ses ayarları: Müzik / Ses efektleri aç-kapa (G150)"; else echo "::error::Ses ayarları eksik (G150: ses-ayar.js yüklenmiyor; Ayarlar'da Müzik / Ses efektleri aç-kapa olmalı)"; HATA=1; hata=1; fi
# G152 (Emre, 21 Ara 2026): Ayarlar'da Grafik: Otomatik / Düşük / Orta / Yüksek (ortak grafik-ayar.js)
_GK="$(git rev-parse --show-toplevel 2>/dev/null || echo .)"; if grep -rqs "grafik-ayar.js" --include=*.html --exclude-dir=node_modules "$_GK" && grep -rqs "window.GrafikAyar" --include=grafik-ayar.js --exclude-dir=node_modules "$_GK"; then echo "✓ grafik ayarı: Otomatik / Düşük / Orta / Yüksek (G152)"; else echo "::error::Grafik ayarı eksik (G152: grafik-ayar.js yüklenmiyor)"; exit 1; fi
# ses koruyucu sonu
# Tanımsız isim (10 Aralık 2026; Malazgirt dersi: 8 Aralık'ta silinen bir tanım 696 bölümü açılmaz yapmıştı, node --check görmez)
if bash araclar/tanimsiz-denetimi.sh www; then echo "✓ tanımsız isim yok"; else echo "::error::Tanımsız isim var (araclar/tanimsiz-denetimi.sh)"; HATA=1; hata=1; fi
# Marka denetimi (HUKUK 6, G162; Emre, 24 Aralık 2026): başka oyun/marka adı ve "X hissi" yok. Bulgu ya da araç hatası derlemeyi durdurur.
_MD=$(mktemp 2>/dev/null || echo marka-denetimi.txt); if python3 "$(dirname "$0")/marka-denetimi.py" --liste "$(dirname "$0")/YASAK-ADLAR.txt" . >"$_MD" 2>&1; then echo "✓ marka denetimi (G162)"; else tail -25 "$_MD"; echo "::error::Başka oyun/marka adı var ya da denetim çalışmadı (araclar/marka-denetimi.py)"; exit 1; fi
[ $HATA = 0 ] && echo "Yayın öncesi kontrol geçti." || { echo "Yayın öncesi kontrol TUTMADI, derleme durdu."; exit 1; }
