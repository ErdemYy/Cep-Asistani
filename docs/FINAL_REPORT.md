# Cep Asistanı 1.0.0 Windows teslimi

## Dosyalar

| Teslim | Tam yol |
| --- | --- |
| Release EXE | `C:\Users\Erdem\Documents\CepAsistanı\Release\cep-asistani.exe` |
| NSIS kurulum paketi | `C:\Users\Erdem\Documents\CepAsistanı\Release\Cep Asistanı_1.0.0_x64-setup.exe` |
| Yerel EXE ve kısayol hedefi | `C:\Users\Erdem\AppData\Local\Programs\Cep Asistanı\cep-asistani.exe` |
| Masaüstü kısayolu | `C:\Users\Erdem\Desktop\Cep Asistanı.lnk` |

Release EXE ve kısayolun hedefi aynı SHA-256 değerine sahiptir. Kısayolun başlangıç dizini yerel EXE’nin klasörüdür. Kısayol, EXE’ye gömülü Piko ikonunu kullanır. Windows masaüstü klasörü bilinen klasör API’si üzerinden çözüldü. Kısayol çalıştırıldığında doğrulanan hedef süreç açıldı, kontrol merkezi ve masaüstü robotu görünür duruma geldi. [Kısayol oluşturma betiği](../scripts/Create-DesktopShortcut.ps1)

Windows x64 sürümü Microsoft Edge WebView2 Evergreen Runtime ve WebGL 2 kullanır. Uygulama ve verileri çevrimdışı çalışır.

## Uygulama

- Tauri 2 ve Rust, Windows şeffaf penceresini, sistem tepsisini, tek örnek çalışmayı, yerel ayarları, zamanlayıcıyı ve hatırlatmaları yönetir. Piko küçük penceresi içinde hareket eder ve son sürükleme konumunu saklar.
- Vite, React ve TypeScript kontrol merkezini oluşturur. Ana Sayfa, Karakter, Kişilik, Animasyon Stüdyosu, Odak, Görevler, Notlar, Hatırlatmalar, Masaüstü ve Ayarlar sayfaları Türkçe ve İngilizce kullanılabilir.
- Three.js ve GLSL, Piko’nun seramik kabuğunu, metal eklemlerini, cam vizörünü, yüz ifadelerini ve canlı animasyonlarını oluşturur. Yüz ve gövde iki pencerede de aynı modelden çizilir. Modelin gerçek stüdyo render’ından dokuz PNG boyutu, çok çözünürlüklü ICO ve küçük tepsi ikonu üretildi. [Karakter tasarımı](CHARACTER_DESIGN.md)
- Ayrı davranış motoru kişilik, kullanım profili, hareketsizlik, kullanıcı etkileşimi ve odak oturumuyla poz seçer. Yürüme, oturma, uyuma, uyanma, selamlama ve diğer klipler stüdyoda canlı incelenebilir. [Animasyon sistemi](ANIMATION_SYSTEM.md)
- Altı kabuk ve altı göz rengi, beş aksesuar, dört masaüstü boyutu ve özel ad anında eşzamanlanır. Tema, ses düzeyi, göz parlaklığı, azaltılmış hareket, grafik kalitesi ve FPS ayrı ayrı ayarlanabilir.
- Odak zamanlayıcısı kısa ve uzun molaları, özel süreyi, ara vermeyi, devam etmeyi ve geçmişi destekler. Görevlerde öncelik ve tamamlanma, notlarda yerel düzenleme, hatırlatmalarda saat veya gecikme ve erteleme bulunur. Ses motifleri Web Audio API ile yerel olarak üretilir.

## Doğrulama

- TypeScript, Vite üretim derlemesi, Rust denetimi ve x64 Tauri release derlemesi başarılı. EXE ve NSIS paketi üretildi.
- Gerçek Windows penceresinde şeffaflık, en üstte kalma, otomatik dolaşma, sürükleyerek yer değiştirme ve çalışma alanına sığdırma gözlendi. Sağ tıklama menüsü, menüden selamlama ve zamanlayıcı sayfasını açma denendi. Konum kaydı yeni süreçte geri yüklendi.
- Gerçek WebView2 oturumunda iki pencerenin görünürlük ve kişiselleştirme değişikliklerini paylaşması, uyku ve uyanma tepkileri, yürüyüş klibinin stüdyoda oynatılması, Türkçe ve İngilizce geçişi doğrulandı.
- Görev ekleme ve tamamlama, not kaydetme, kısa süreli bir hatırlatmanın teslimi, zamanlayıcı başlatma, duraklatma, devam etme ve sıfırlama denendi. İki pencere gizliyken tepside çalışan süreç bir dakikalık odak oturumunu tamamladı ve geçmişe kaydetti. Görev, not, odak geçmişi ve konum yeni süreçte okundu.
- İkinci başlatmanın ek örnek bırakmadığı ve uygulamanın tamamen kapanabildiği doğrulandı. İsteğe bağlı Windows sistem ölçümlerinde işlemci, bellek ve hareketsizlik alanları döndü.
- Dengeli grafik ve otomatik kare hızıyla gerçek Windows WebView2 penceresinde durum başına yaklaşık beş saniye ölçüldü. Saniyede 28,8 WebGL renk temizleme çağrısı beklemede, 12 çağrı uykuda ve 0 çağrı gizli durumdaydı. Bu ölçüm donanım hızı veya GPU/CPU tüketimi garantisi vermez.

Ekran görüntüleri gerçek release uygulamasından alındı. Masaüstü görüntüsünde kişisel içerik yerine geçici bir test zemini kullanıldı. [Masaüstü robotu](../Release/screenshots/masaustu.png) · [Kontrol merkezi](../Release/screenshots/kontrol-merkezi.png) · [Karakter](../Release/screenshots/karakter.png) · [Animasyon stüdyosu](../Release/screenshots/animasyon-studyosu.png) · [Odak](../Release/screenshots/odak.png)

## Doğrulama sınırları

- Farklı fiziksel monitörler, monitör sökme, %125 ve %150 DPI ile Windows’un uykuya girip dönmesi bu oturumda denenmedi. Kurtarma ve sınır hesapları kaynakta yer alıyor.
- Tıklama geçişi bütün küçük robot penceresine uygulanır. Normal etkileşimde bazı saydam alanlar fare girdisi alır. Tıklama geçişi kontrol merkezinden ve tepsiden kapatılabilir.
- Windows açılışında başlatma, genel kısayol çakışması ve NSIS kurulumunun temiz bir makinede çalışması bu oturumda denenmedi. Yerel EXE doğrudan yerleştirildi.
- Hatırlatmalar uygulama veya tepsi süreci çalışırken teslim edilir. Masaüstü balonu için Piko görünür olmalıdır.
