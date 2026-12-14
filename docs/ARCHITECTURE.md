# Mimari

React ve TypeScript aynı paketten iki görünüm açar. `main` kontrol merkezidir. `companion` saydam ve kenarlıksız masaüstü penceresidir. Her iki görünüm aynı Three.js modelini ve animatörü kullanır. Ayrı WebGL bağlamları, her pencerenin kendi boyut ve görünürlük koşullarına uymasını sağlar. Model malzemeleri, geometrileri, dokular ve render bağlamı görünüm kaldırıldığında serbest bırakılır.

Rust veri modelinin tek sahibidir. Denetlenen komutlar ayarları ve kayıtları sınırlar. Başarılı değişiklikler tek bir sıra numarasıyla iki pencereye gönderilir. Sürümlü JSON, Tauri uygulama veri yolunda geçici dosyadan hedefe yeniden adlandırılır. Odak geri sayımı çalışan süreçte Windows monoton zaman sayacını, yeniden başlatmada kayıtlı bitiş zamanını kullanır. Hatırlatmalar sistem tarih-saatine göre çalışır.

Masaüstü hareketi küçük yerel pencerenin fiziksel piksel konumunu değiştirir. Seçili monitör, DPI, çalışma alanı ve Windows görev çubuğunun konumu hesaba katılır. Monitör kaybolduğunda başlangıç konumu yeniden hesaplanır. Tıklama geçişi bütün pencerenin girdisini devre dışı bırakır ve tepsiden kapatılabilir. Normal etkileşim modunda küçük pencere bazı saydam alanlarda da girdi alır.

Tek örnek eklentisi ikinci başlatmayı ilk sürece yönlendirir. Otomatik başlatma ve genel kısayol ayrı tercihlerdir. Sistem ölçümleri isteğe bağlıdır. Açık uygulamaların içerikleri, ekran, mikrofon veya klavye olayları toplanmaz.

Windows pencere seçenekleri ve tek örnek davranışı Tauri 2’nin belgelenmiş arayüzlerini kullanır. [Pencere ayarları](https://tauri.app/reference/config/#windowconfig) · [Tek örnek eklentisi](https://v2.tauri.app/plugin/single-instance/)
