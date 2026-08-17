# mhrs-otorandevu
MHRS'de randevuları otomatik kontrol eden ve randevu bulunduğunda alan sistem.

## Kullanım

Projeyi indirip masaüstünde bir klasöre çıkartın. [Bun](https://bun.sh/) kurulu olmalıdır.

Gerekli bağımlılıkları kurmak için klasörde bir terminal penceresi açıp `bun install` komutunu çalıştırın.

İsterseniz `.env.example` dosyasını `.env` olarak kopyalayıp seçimleri önceden ayarlayın:

```sh
cp .env.example .env
```

Ardından yazılımı `bun start` komutuyla çalıştırın. `bun run dev` geliştirme sırasında dosya değişikliklerini izler.

Program, gerekli değerleri `.env` dosyasından alır; eksik değerler için sizi yönlendirir. Cinsiyet tercihi isteğe bağlıdır: `E` erkek hekim, `K` kadın hekim, `F` veya boş değer fark etmez anlamına gelir. Hastane ve hekim seçimleri de isteğe bağlıdır; `F` tüm hastanelerde veya hekimlerde arama yapar.

`DEBUG=true` arama ve randevu akışını gösterir ancak gerçek randevu oluşturmaz. Hassas kimlik, parola ve token değerleri debug çıktısında maskelenir.
