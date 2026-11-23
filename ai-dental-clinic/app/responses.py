import json

with open("data/prices.json") as f:
    prices = json.load(f)


def price_response(treatment):
    if treatment not in prices:
        return general_response()

    p = prices[treatment]
    price_text = f"{p['min']}–{p['max']} TL" if "min" in p else f"{p['price']} TL"

    return (
        f"{treatment.replace('_', ' ').title()} işlemi için fiyatlarımız {price_text} arasında değişmektedir. "
        "Kesin tedavi planı muayene sonrası belirleneceği için toplam maliyeti şu an net paylaşamıyoruz. "
        "Daha iyi yardımcı olabilmemiz adına ağız içi fotoğraf iletebilir misiniz?"
    )


def emergency_response():
    return (
        "Şikayetinizi uzman ekibimize iletiyoruz, en kısa sürede size dönüş sağlayacaklar. "
        "Şu an çok şiddetli bir ağrı veya şişlik varsa lütfen bizi arayın."
    )


def appointment_response():
    return (
        "Sizi kliniğimizde ağırlayarak detaylı muayene planlayabiliriz. "
        "Uygun olduğunuz gün ve saat bilgisini paylaşabilir misiniz?"
    )


def general_response():
    return "Size daha iyi yardımcı olabilmem için biraz daha bilgi paylaşabilir misiniz?"


def whitening_response():
    return (
        "Dişlerde sararma için en sık tercih edilen yöntem diş beyazlatmadır. "
        "Sararmanın nedeni çay, kahve, sigara veya diş minesinin yapısına göre farklılık gösterebilir. "
        "Doktorlarımızın değerlendirmesi için ağız içi fotoğraf iletebilirseniz daha net bilgi verebiliriz."
    )
