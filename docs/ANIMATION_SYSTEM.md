# Animasyon sistemi

Three.js rig’i gövde, boyun, baş, kollar, eller, bacaklar ve ayaklar için ayrı dönüş merkezleri kullanır. `Animator` her klip için bir hedef poz üretir. Süreye bağlı poz eğrileri ve adım fazı hareketi oluşturur. Üstel yumuşatma, kare hızından bağımsız geçiş sağlar. Ayaklar dönüş ve kaldırma fazlarını ayrı uygular. Masaüstü keşif hızı animasyonun adım temposuyla birlikte ayarlanır.

Animasyon stüdyosu bekleme, bakınma, eğilme, esneme, yürüme, koşu, dönüş, durma, geri adım, zıplama, oturma, kalkma, dinlenme, iki uyku pozu, uyanma, selamlama, el sallama, sevinç, şaşırma, utanma, başla onay ve ret, dokunma, sürüklenme, dengelenme, irkilme, odak, zamanlayıcı, hatırlatma, mola ve düşünmeyi oynatır. Model döndürülebilir ve yakınlaştırılabilir. İfade seçimi animasyonun yüz ifadesinin yerini alabilir.

`FaceEngine` göz açıklığı, genişliği, eğrisi, konumu, rengi ve ışığını yönetir. `CompanionBehaviorEngine` etkileşim önceliklerini, bekleme sürelerini, kişiliği, etkin profili ve odak durumunu birleştirir. Uyku ve sürükleme pozlarına geçişte önceki hareketin etkisi kademeli olarak azalır.
