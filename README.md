# F3P Model Uçak · Okul Ekranı

## Siteyi aç
**https://ashuraqws.github.io/f3p-ekran/**

Tam ekran için açıldıktan sonra **F11** tuşuna bas.

## Ne gösterir
Site dokunmadan kendi kendine döner:

1. **F3P tanıtım videosu** (yaklaşık 2 dakika, sessiz)
2. **Saat ve YKS geri sayımı** (30 saniye)
3. **F3P afişi** (15 saniye)

Sonra başa döner. Ekranlar arasında kırmızı-lacivert çapraz perde geçişi var.

## Ok tuşları
- **Sağ ok:** sonraki ekran
- **Sol ok:** önceki ekran

## Dosyalar
- `index.html`: sitenin tamamı
- `media/f3p.mp4`: tanıtım videosu (sıkıştırılmış, sessiz)
- `media/afis.jpg`: videonun sonundaki afiş

## Ayarlar
Slaytların süresi ve sırası kontrol panelinden ayarlanır. YKS sınav tarihi `index.html` içindeki `YKS` sabitinde tanımlıdır.

## Kontrol paneli

**https://ashuraqws.github.io/f3p-ekran/admin/**

Adını ve panel şifresini girerek slaytların sırasını değiştirebilir, görsel, video veya medyasız duyuru yayınlayabilir, özel slaytları düzenleyip silebilir ve son 200 işlemi görebilirsin.

- Dosya başına sınır **50 MB**. JPEG, PNG, WebP, GIF, MP4 ve WebM desteklenir.
- “Kim ekledi” bilgisi ve işlem geçmişindeki ad, giriş ekranında yazılan ada dayanır.
- Saat ve afiş süreleri artık Supabase'deki sabit slayt satırlarından okunur. Panelde sabit slaytların sırası değiştirilebilir.
- Okul ekranı listeyi dakikada bir kontrol eder ve değişiklikleri bir sonraki geçişte uygular.
