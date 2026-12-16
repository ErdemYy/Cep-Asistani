# Cep Asistanı

**A Little Companion for Your Desktop**

Cep Asistanı, Windows masaüstünde yaşayan Piko adlı çevrimdışı bir robot ve üretkenlik uygulamasıdır. Piko’yu çift tıklayarak kontrol merkezini aç, sağ tıklayarak hızlı işlemleri kullan veya sürükleyerek yerini değiştir. Pencereyi kapattığında uygulama varsayılan olarak sistem tepsisinde kalır. Tepsi menüsünden **Tamamen çık** seçeneğine ulaşabilirsin.

![Piko masaüstü arkadaşı](Release/screenshots/masaustu.png)

## Ürün görünümü

Cep Asistanı, sıcak seramik ve grafit cam malzemeleriyle tasarlanmış canlı bir 3B karakteri profesyonel bir kontrol merkeziyle birleştirir. Aşağıdaki ekran görüntüleri gerçek Windows release uygulamasından alınmıştır.

<table>
  <tr>
    <td width="50%"><img src="Release/screenshots/kontrol-merkezi.png" alt="Cep Asistanı kontrol merkezi ana sayfası"></td>
    <td width="50%"><img src="Release/screenshots/karakter.png" alt="Piko karakter kişiselleştirme ekranı"></td>
  </tr>
  <tr>
    <td align="center"><sub>Kontrol merkezi</sub></td>
    <td align="center"><sub>Karakter ve materyal kişiselleştirme</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="Release/screenshots/animasyon-studyosu.png" alt="Piko animasyon stüdyosu"></td>
    <td width="50%"><img src="Release/screenshots/odak.png" alt="Cep Asistanı odak zamanlayıcısı"></td>
  </tr>
  <tr>
    <td align="center"><sub>Animasyon stüdyosu</sub></td>
    <td align="center"><sub>Odaklanma ve Pomodoro zamanlayıcısı</sub></td>
  </tr>
</table>

## Çalıştırma

Windows masaüstündeki **Cep Asistanı** kısayolunu veya `Release/cep-asistani.exe` dosyasını aç. Uygulama 64 bit Windows 11 ve Microsoft Edge WebView2 Evergreen Runtime için hazırlandı. Canlı karakter WebGL 2 kullanır. Uygulamanın verileri yerel uygulama veri dizininde `com.cepasistani.piko/state-v1.json` altında saklanır. Ayarlar sayfasından JSON çıktısı alabilirsin. Hatırlatmalar uygulama veya tepsi süreci çalışırken teslim edilir.

## Kaynaktan derleme

Windows üzerinde Node.js 22.12 veya üzeri, MSVC hedefli güncel Rust, Windows SDK ve Visual Studio C++ Build Tools gerekir. Orijinal ikon kaynakta bulunur. Model değiştiğinde ikonu yeniden üretmek için yerel Microsoft Edge ile `npm run icons` çalıştır. Farklı bir Chromium tarayıcısı için `PIKO_BROWSER` kullanılabilir.

```powershell
npm ci
npm run tauri -- dev
npm run tauri -- build
```

Nihai EXE `src-tauri/target/release/cep-asistani.exe`, kullanıcı başına NSIS paketi ise `src-tauri/target/release/bundle/nsis/` altında oluşur. Yerel bir kopyaya kısayol oluşturmak için `scripts/Create-DesktopShortcut.ps1 -ApplicationPath <EXE yolu>` komutunu kullan.

Mimari ve doğrulama için [mimari](docs/ARCHITECTURE.md), [karakter tasarımı](docs/CHARACTER_DESIGN.md), [animasyon sistemi](docs/ANIMATION_SYSTEM.md) ve [teslim raporuna](docs/FINAL_REPORT.md) bak.
