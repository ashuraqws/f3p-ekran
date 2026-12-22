# F3P Model Uçak · Okul Ekranı

## Siteyi aç
**https://ashuraqws.github.io/f3p-ekran/**

Tam ekran için açıldıktan sonra **F11** tuşuna bas.

## Ne gösterir
Site dokunmadan kendi kendine döner:

1. **F3P tanıtım videosu** (yaklaşık 2 dakika, sessiz)
2. **Uçuş rotası saati ve YKS geri sayımı** (30 saniye): uçak her dakika ekranı bir kez geçer
3. **F3P afişi** (15 saniye)

Panelden eklenen slaytlar da bu sıraya girer. Son dakika duyurusu varsa altta kırmızı bant açılır.

Sonra başa döner. Ekranlar arasında kırmızı-lacivert çapraz perde geçişi var.

## Ok tuşları
- **Sağ ok:** sonraki ekran
- **Sol ok:** önceki ekran

## Dosyalar
- `index.html`: sitenin tamamı
- `media/f3p.mp4`: tanıtım videosu (sıkıştırılmış, sessiz)
- `media/afis.jpg`: videonun sonundaki afiş
- `js/`: şablonlar, slayt listesi, 3D uçak ve son dakika bandı
- `admin/`: kontrol paneli
- `supabase/`: veritabanı değişiklikleri
- `tests/dev-server.mjs`: canlı veriye dokunmadan bilgisayarda deneme sunucusu (`node tests/dev-server.mjs`)

## Ayarlar
Slaytların süresi ve sırası kontrol panelinden ayarlanır. Sayacın varsayılanı `js/playlist.js` içindeki `CLOCK_DEFAULTS`tır.

## Kontrol paneli

**https://ashuraqws.github.io/f3p-ekran/admin/**

Panele izin verilen kullanıcı adı ve ortak şifreyle giriş yapılır. Slaytların sırasını değiştirebilir, görsel, video veya medyasız duyuru yayınlayabilir ve özel slaytları düzenleyip silebilirsin.

- 11 şablon var: Kutu, Bant, Tam ekran, Yan yana, Galeri, Duyuru, Etkinlik, Geri sayım, Büyük sayı, Kutlama, Program.
- Slayta başlangıç ve bitiş tarihi verilebilir; zamanı gelince kendiliğinden başlar ve kalkar.
- **Son Dakika** sayfasındaki duyuru ekranda yaklaşık 1 dakika içinde görünür.
- Dosya başına sınır **50 MB**. JPEG, PNG, WebP, GIF, MP4 ve WebM desteklenir.
- Geçmiş, son 200 işlemin ne zaman yapıldığını ve ayrıntılarını gösterir.
- Saat, F3P videosu ve afiş de düzenlenip silinebilir; silineni **Yeni Slayt** bölümünden geri eklenir. Son kalan slayt silinemez.
- Saatin üç tasarımı var: Uçuş rotası, Kalkış tabelası, Kokpit göstergesi. Renk, sayaç yazısı ve hedef tarih panelden değişir.
- Okul ekranı listeyi dakikada bir kontrol eder ve değişiklikleri bir sonraki geçişte uygular.
