# Spektra

Bu proje, [Reels’te gösterilen](https://www.instagram.com/reel/DhKenOKpuJI/) röntgen efektinin bağımsız bir uygulamasıdır. Gerçek bir röntgen çekmez. Kamera görüntüsünde bulunan yüz ve el işaretlerine göre kemik modellerini yerleştirir. Aynı anda bir yüzü ve iki eli takip edebilir.

## Çalıştırma

Hazır HTML dosyan varsa onu doğrudan güncel Chrome veya Edge ile açabilirsin. Kaynak arşivini kullanıyorsan klasörü çıkar. Bu klasörde terminal aç ve aşağıdaki komutu çalıştır.

```sh
python build.py --serve
```

Windows'ta Python başlatıcısı kuruluysa `py build.py --serve`, Linux ve macOS'ta `python3 build.py --serve` komutunu da kullanabilirsin. Python 3.9 veya üzeri yeterli. Ek paket indirilmez. Komut, HTML dosyasını derler ve yalnızca bu bilgisayardan erişilebilen yerel bir sayfada açar. Kapatmak için terminalde Ctrl+C kullan.

Sadece tek dosya oluşturmak için `python build.py` çalıştır. Düzenlemeleri yaptıktan sonra bu komutu yinele. `index.html` dosyası derleme şablonudur.

## Kullanım

- Örnek fotoğrafta kutuları sürükleyerek başla. Boş bir yere basıp sürükleyerek yeni bir alan çiz. Köşelerden boyutlandır. Bir kutuyu silmek için içine çift tıkla veya iki kez dokun.
- **Kamerayı aç** düğmesine basarak kamera izni ver. **Dosya aç** yerel bir fotoğrafı veya videoyu kullanır. Kaynak ilk algılandığında kutular yüz ve el konumlarına yerleşir. Kutular sonrasında sabit kalır. Başlangıç düzenine dönen dairesel ok, kutuları güncel konumlara uygun şekilde yeniden yerleştirir.
- **Tara** hareketli bir bant gösterir. Hemen yanındaki simge efekti tüm görüntüye uygular. Düğmeye tekrar basarak kendi alanlarına dön.
- Fotoğraf simgesi PNG indirir. **Kayıt** ile başlayıp **Durdur** ile sessiz bir video indir. Tarayıcı desteğine göre WebM veya MP4 üretilir. Kayıt sırasında kaynak değişirse o ana kadarki klip sonlandırılır.
- Görüntü ve modeller tarayıcıda işlenir. Uygulama kamera ve dosya görüntülerini dışarı göndermez. Mikrofon kullanılmaz.

## Kısayollar

| Tuş | İşlev |
| --- | --- |
| 1, 2, 3 | Röntgen, ağ, orijinal |
| S, A | Otomatik tarama, tüm alan |
| R, Ctrl+Z | Alanları yeniden yerleştirme, geri alma |
| Delete | Seçili alanı silme |
| F | Tam ekran |
| P, V | Fotoğraf, video kaydını başlatma veya durdurma |

## Kodun yapısı

- `main.js` kamera, fotoğraf ve video akışını yönetir. `defaults()` başlangıç kutularını hesaplar. `paint()` efekti kutularla sınırlar ve `recognize()` kamera karesini takip sonucuyla eşler.
- `tracker.js` MediaPipe modellerini yükler. Uygun tarayıcılarda hesaplamayı Web Worker'a taşır.
- `render.js` içindeki `skullRenderer()` WebGL 2 ile kafatası geometrisini işler. `head()` dönüşü ve ölçeği hesaplar. `hand()` parmak kemiklerini çizer. `drawFrame()` ölçü çizgilerini ekler.
- `style.css`, `icons.js` ve `index.html` arayüzü tanımlar.
- `assets/` ve `fonts/` çevrimdışı çalışmak için gereken dosyaları içerir. `example.json` örnek fotoğrafa ait takip verisidir.

## Uyumluluk ve sınırlar

Güncel, WebGL 2 ve WebAssembly SIMD destekli bir tarayıcı kullan. Sohbet önizlemesi veya telefonun dosya görüntüleyicisi kamera iznini engelleyebilir. Bu durumda tarayıcıda aç veya bilgisayarda yukarıdaki yerel sunucuyu kullan. Uzak bir sitede kamera kullanılacaksa HTTPS gerekir. Telefonun kamerası veya dizüstü bilgisayarın kamerası kapalıysa dosya ile deneme yapılabilir.

Hızlı hareket, örtüşen parmaklar ve yetersiz ışık hizalamayı etkileyebilir. Kemik şekilleri yaklaşık grafiklerdir. Gerçek anatomik ölçüm yapılmaz.

## Bileşenler

[MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.22-rc.20250304) ile Google’ın [yüz](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) ve [el](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) modelleri pakette yer alır. Apache 2.0 lisans metni `assets/LICENSE.txt` içindedir.

[CC0 kafatası modeli](https://commons.wikimedia.org/wiki/File:Skull_-_Realistic_by_Paul_Kotelevets,_Tonatiuh_de_San_Juli%C3%A1n_(CC0).stl) Blender Studio, Dan Ulrich, Paul Kotelevets, Tonatiuh de San Julián ve Julien Kaspar tarafından sağlandı. Ağ sadeleştirildi ve tarayıcı için ikili biçime dönüştürüldü. Örnek portre bu uygulama için yapay zekâyla üretildi. Inter, Space Grotesk ve DM Mono yazı tiplerinin lisans metinleri `fonts/` klasöründe bulunur.
