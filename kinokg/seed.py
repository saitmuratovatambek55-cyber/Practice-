"""Demo datasynyy толтуруу: кыргыз фильмдери, кинотеатрлар, сеанстар."""
import json
import os
import random
from datetime import datetime, timedelta

from .db import ROOT, db, execute, one
from .security import hash_password

POSTER_DIR = os.path.join(ROOT, "static", "img", "posters")

GENRES = [
    ("drama", "Драма", "Драма", "Drama"),
    ("comedy", "Комедия", "Комедия", "Comedy"),
    ("history", "Тарыхый", "Исторический", "History"),
    ("adventure", "Укмуштуу окуя", "Приключения", "Adventure"),
    ("thriller", "Триллер", "Триллер", "Thriller"),
    ("family", "Үй-бүлөлүк", "Семейный", "Family"),
    ("documentary", "Документалдуу", "Документальный", "Documentary"),
    ("musical", "Мюзикл", "Мюзикл", "Musical"),
]

PEOPLE = [
    # slug, ky, ru, en, role, born
    ("tolomush-okeev", "Толомуш Океев", "Толомуш Океев", "Tolomush Okeyev", "director", 1935),
    ("bolot-shamshiev", "Болот Шамшиев", "Болот Шамшиев", "Bolot Shamshiev", "director", 1941),
    ("gennady-bazarov", "Геннадий Базаров", "Геннадий Базаров", "Gennady Bazarov", "director", 1942),
    ("melis-ubukeev", "Мелис Убукеев", "Мелис Убукеев", "Melis Ubukeyev", "director", 1931),
    ("larisa-shepitko", "Лариса Шепитько", "Лариса Шепитько", "Larisa Shepitko", "director", 1938),
    ("andrei-konchalovsky", "Андрей Кончаловский", "Андрей Кончаловский", "Andrei Konchalovsky", "director", 1937),
    ("algimantas-vidugiris", "Альгимантас Видугирис", "Альгимантас Видугирис", "Algimantas Vidugiris", "director", 1936),
    ("irina-poplavskaya", "Ирина Поплавская", "Ирина Поплавская", "Irina Poplavskaya", "director", 1927),
    ("sadyk-sher-niyaz", "Садык Шер-Нияз", "Садык Шер-Нияз", "Sadyk Sher-Niyaz", "director", 1968),
    ("aktan-arym-kubat", "Актан Арым Кубат", "Актан Арым Кубат", "Aktan Arym Kubat", "director", 1957),
    ("suimenkul-chokmorov", "Суймөнкул Чокморов", "Суйменкул Чокморов", "Suimenkul Chokmorov", "actor", 1939),
    ("muratbek-ryskulov", "Муратбек Рыскулов", "Муратбек Рыскулов", "Muratbek Ryskulov", "actor", 1909),
    ("tattybubu-tursunbaeva", "Таттыбүбү Турсунбаева", "Таттыбубу Турсунбаева", "Tattybubu Tursunbaeva", "actor", 1944),
    ("bolot-beishenaliev", "Болот Бейшеналиев", "Болот Бейшеналиев", "Bolot Beishenaliev", "actor", 1937),
    ("sabira-kumushalieva", "Сабира Кумушалиева", "Сабира Кумушалиева", "Sabira Kumushalieva", "actor", 1938),
    ("gulsara-azhibekova", "Гүлсара Ажибекова", "Гульсара Ажибекова", "Gulsara Azhibekova", "actor", 1947),
    ("nurlan-abdykadyrov", "Нурлан Абдыкадыров", "Нурлан Абдыкадыров", "Nurlan Abdykadyrov", "actor", 1975),
    ("elina-abazova", "Элина Абазова", "Элина Абазова", "Elina Abazova", "actor", 1992),
    ("temirbek-sadykov", "Темирбек Садыков", "Темирбек Садыков", "Temirbek Sadykov", "actor", 1980),
]

# Жанрлар, режиссёрлор, актёрлор жана алардын ролдору боюнча маалымат.
# (slug, ky, ru, en, year, runtime, genre, director, poster_a, poster_b, featured, cinema, age, awards_ky, synopsis_ky, synopsis_ru, synopsis_en, cast[])
FILMS = [
    dict(slug="ak-keme", ky="Ак кеме", ru="Белый пароход", en="The White Ship", year=1975, runtime=98,
         genre="drama", director="bolot-shamshiev", featured=1, cinema=1, age="12+", colors=("#1c3f5e", "#d9a441"),
         awards_ky="Ч. Айтматовдун повести боюнча тартылган, автордун өзү сценарийин жазган.",
         synopsis_ky="Ысык-Көлдүн жээгинде тоо үйүрүнүн жанындагы бала өзүнөн башка дүйнөнү элестетет: ага ак кеме келип, атасы экөө көрүшөт. Бирок чоңдордун катаал дүйнөсү балдардын кыялын талкалайт.",
         synopsis_ru="Мальчик, живущий на кордоне у Иссык-Куля, придумывает себе мир, где к нему приплывает белый пароход и он встречает отца. Жестокий мир взрослых рушит детскую мечту.",
         synopsis_en="A lonely boy on a remote shore of Issyk-Kul invents a world where a white ship brings him his father — until the harsh adult world destroys the dream.",
         cast=[("sabira-kumushalieva", ""), ("nurlan-abdykadyrov", "")]),
    dict(slug="kyzyl-alma", ky="Кызыл алма", ru="Красное яблоко", en="The Red Apple", year=1975, runtime=92,
         genre="drama", director="tolomush-okeev", featured=1, cinema=1, age="12+", colors=("#7a1f1f", "#e0b24a"),
         awards_ky="Т. Океевдин «кыргыз керемети» мезгилиндеги эң белгилүү тасмаларынын бири.",
         synopsis_ky="Сүрөтчү Темир менен анын жубайы шаар турмушунун ичинде өздөрүнүн махабатын жана чыгармачылыгын сактап калууга аракет кылышат. Үй-бүлөлүк тамашалуулук менен жалгандын ортосундагы сызык.",
         synopsis_ru="Художник Темир и его жена пытаются сохранить любовь и творчество в суете городской жизни. Тонкая история о границе между семейной нежностью и ложью.",
         synopsis_en="Painter Temir and his wife struggle to keep love and art alive amid city routine — a subtle story about tenderness, jealousy and truth.",
         cast=[("suimenkul-chokmorov", "Темир"), ("gulsara-azhibekova", "Темирдин жубайы")]),
    dict(slug="karash-dabyl", ky="Караш-Караш окуясы", ru="Выстрел на перевале Караш", en="The Shot at the Karash Pass", year=1969, runtime=94,
         genre="drama", director="bolot-shamshiev", featured=1, cinema=1, age="12+", colors=("#2b2b33", "#c8643b"),
         awards_ky="Мухтар Ауэзовдун повести боюнча тартылган истерн.",
         synopsis_ky="Тоо ашуусунда эки дүйнө кагылышат: ыйман жана акыйкат үчүн жалгыз аттанган мергенчи жана анын артындагы коркунучтуу сыр.",
         synopsis_ru="На горном перевале сталкиваются два мира: охотник, вставший на защиту правды, и опасная тайна, идущая за ним по следу.",
         synopsis_en="At a mountain pass two worlds collide — a hunter defending truth and the dangerous secret that follows him.",
         cast=[("suimenkul-chokmorov", "")]),
    dict(slug="balalyk-asmandyn", ky="Балдырган асманы", ru="Небо нашего детства", en="The Sky of Our Childhood", year=1966, runtime=88,
         genre="drama", director="tolomush-okeev", featured=0, cinema=1, age="12+", colors=("#396b8f", "#f0d26b"),
         awards_ky="Океевдин кыргыз кинематографиясына алып келген алгачкы ири эмгектеринин бири.",
         synopsis_ky="Согуш жылдарындагы кыштак балдарынын көзү менен көрүнгөн дүйнө: оор күндөргө карабай жашоонун жарыктыгы жана достук.",
         synopsis_ru="Мир военных лет глазами деревенских мальчишек: свет жизни и дружба вопреки тяжёлым дням.",
         synopsis_en="A wartime village seen through children's eyes — light and friendship in spite of hardship.",
         cast=[("muratbek-ryskulov", "")]),
    dict(slug="birinch-mugalim", ky="Биринчи мугалим", ru="Первый учитель", en="The First Teacher", year=1965, runtime=102,
         genre="drama", director="andrei-konchalovsky", featured=1, cinema=0, age="12+", colors=("#4a3b2a", "#d8b26e"),
         awards_ky="Ч. Айтматовдун повести боюнча, режиссёр Кончаловскийдин дебюту. Дүйнөлүк кинофестивалдарда көрсөтүлгөн.",
         synopsis_ky="Кызыл аскерден келген жаш мугалим алыскы айылдын балдарын окутууга бел байлайт. Ал жергиликтүү кыз Алтынайдын тагдыры үчүн күрөшөт.",
         synopsis_ru="Молодой учитель-красноармеец приезжает в далёкий аул, чтобы учить детей, и вступает в борьбу за судьбу девочки Алтынай.",
         synopsis_en="A young former Red Army soldier comes to a remote aul to teach children and fights for the fate of a girl named Altynai.",
         cast=[("bolot-beishenaliev", "Дюйшен"), ("tattybubu-tursunbaeva", "")]),
    dict(slug="yssyk", ky="Ысык", ru="Зной", en="Heat", year=1963, runtime=83,
         genre="drama", director="larisa-shepitko", featured=0, cinema=0, age="12+", colors=("#8a4b2a", "#f2c879"),
         awards_ky="Лариса Шепитького ВГИКтеги дипломдук иши, Ч. Айтматовдун «Төө көз» повести боюнча.",
         synopsis_ky="Чөлдөгү ысык күндөрдө жаш жумушчу Кемел менен жергиликтүү кыздын ортосундагы кыска, бирок унутулгус окуя.",
         synopsis_ru="Короткая, но незабываемая история между молодым рабочим Кемелем и местной девушкой в раскалённой пустыне.",
         synopsis_en="A brief but unforgettable encounter between a young worker and a local girl in the scorching steppe.",
         cast=[("bolot-shamshiev", "")]),
    dict(slug="kydyrma-keechu", ky="Кыйын кечүү", ru="Трудная переправа", en="The Hard Crossing", year=1964, runtime=78,
         genre="drama", director="melis-ubukeev", featured=0, cinema=0, age="12+", colors=("#274a3f", "#cfa96b"),
         awards_ky="Мелис Убукеевдин согуш темасындагы таасирдүү тасмасы.",
         synopsis_ky="Согуш учурунда өспүрүмдөр тоо кыркалары аркылуу мал айдап, кыйын кечүүдөн өтүшөт. Ар бир кадам — сыноо.",
         synopsis_ru="В военные годы подростки перегоняют скот через горные реки. Каждый шаг — испытание.",
         synopsis_en="During the war teenagers drive livestock across mountain rivers. Every step is a trial.",
         cast=[("muratbek-ryskulov", "")]),
    dict(slug="al-mekter", ky="Ысык-Көлдүн ал кызгалдактары", ru="Алые маки Иссык-Куля", en="The Scarlet Poppies of Issyk-Kul", year=1972, runtime=95,
         genre="adventure", director="bolot-shamshiev", featured=0, cinema=1, age="16+", colors=("#5a1c1c", "#e0a93f"),
         awards_ky="Кыргыз истернинин классикасы.",
         synopsis_ky="Ысык-Көлдүн жээгиндеги чакан отрядга куткаруу миссиясы берилет. Тоолуу жерде ар бир чечим өмүргө байланыштуу.",
         synopsis_ru="Небольшому отряду на берегу Иссык-Куля поручают спасательную миссию, где каждое решение связано с жизнью.",
         synopsis_en="A small detachment on the shore of Issyk-Kul takes on a rescue mission where every decision costs lives.",
         cast=[("suimenkul-chokmorov", "")]),
    dict(slug="kaarynyn-ooru", ky="Карышкырдын ою", ru="Волчья яма", en="The Wolf Pit", year=1983, runtime=140,
         genre="drama", director="bolot-shamshiev", featured=0, cinema=1, age="18+", colors=("#232a2f", "#b0452e"),
         awards_ky="Ч. Айтматовдун «Плаха» романынын темалары менен үндеш, коомдук сынды камтыган тасма.",
         synopsis_ky="Табият менен адамдын кагылышуусу жөнүндөгү оор жана чынчыл баян. Күнөө, жоопкерчилик жана кечирим.",
         synopsis_ru="Тяжёлый и честный рассказ о столкновении природы и человека: вина, ответственность и прощение.",
         synopsis_en="A hard, honest story of the clash between nature and man: guilt, responsibility and forgiveness.",
         cast=[("suimenkul-chokmorov", "")]),
    dict(slug="ak-bars-urpagy", ky="Ак барстын урпагы", ru="Потомок белого барса", en="Descendant of the White Leopard", year=1984, runtime=140,
         genre="drama", director="tolomush-okeev", featured=0, cinema=0, age="12+", colors=("#203b4a", "#c7b27a"),
         awards_ky="Т. Океевдин салт менен замандын ортосундагы үнү.",
         synopsis_ky="Тоолордогу эски салттар жаңы доор менен кагылышканда, бир уруунун тагдыры өзгөрөт. Урпактардын эскерүүсү жана келечек үмүтү.",
         synopsis_ru="Когда древние горные традиции сталкиваются с новой эпохой, меняется судьба целого рода: память предков и надежда на будущее.",
         synopsis_en="As ancient mountain traditions meet a new era, the fate of a clan changes — memory of ancestors and hope for the future.",
         cast=[("suimenkul-chokmorov", "")]),
    dict(slug="ayalsyz-erkekter", ky="Аялсыз эркектер", ru="Мужчины без женщин", en="Men Without Women", year=1981, runtime=84,
         genre="drama", director="algimantas-vidugiris", featured=0, cinema=0, age="16+", colors=("#3d3548", "#c99f6a"),
         awards_ky="Кыска новеллалардан турган тасма, согуштан кийинки муун жөнүндө.",
         synopsis_ky="Согуштан келген үч эркектин жашоосу аялдар жок дүйнөдө кайра курулат. Жөнөкөй күндөрдөгү чоң трагедия.",
         synopsis_ru="Жизнь трёх вернувшихся с войны мужчин в мире без женщин. Большая трагедия в простых буднях.",
         synopsis_en="Three men return from war into a world without women, and rebuild their lives. A large tragedy in ordinary days.",
         cast=[("bolot-beishenaliev", "")]),
    dict(slug="kurmanzhan-datka", ky="Курманжан датка", ru="Курманжан Датка", en="Queen of the Mountains", year=2014, runtime=135,
         genre="history", director="sadyk-sher-niyaz", featured=1, cinema=1, age="12+", colors=("#4a2c1e", "#e2b458"),
         awards_ky="Кыргызстандын тарыхындагы эң кымбат жана эң кеңири тараган тасмалардын бири.",
         synopsis_ky="Алай падышасы Курманжан датка өз элинин келечеги үчүн эркектердин дүйнөсүндө күрөшөт. Бийлик, сүйүү жана энелик милдет.",
         synopsis_ru="Алайская правительница Курманжан-датка борется за будущее своего народа в мире мужчин. Власть, любовь и материнский долг.",
         synopsis_en="The Alai queen Kurmanjan Datka fights for her people's future in a man's world — power, love and a mother's duty.",
         cast=[("elina-abazova", "Курманжан"), ("temirbek-sadykov", "")]),
    dict(slug="beshkempir", ky="Бешкемпир", ru="Бешкемпир", en="Beshkempir: The Adopted Son", year=1998, runtime=105,
         genre="comedy", director="aktan-arym-kubat", featured=0, cinema=1, age="12+", colors=("#6b5233", "#e8d08a"),
         awards_ky="Эл аралык фестивалдарда бир нече сыйлык алган, кыргыз жаңы толкунунун башкы тасмаларынын бири.",
         synopsis_ky="Бешкемпир башка үй-бүлөдө чоңоюп, өзүнүн чыныгы тегин билгиси келет. Балалык, достук жана айыл жашоосунун жылуу баяны.",
         synopsis_ru="Бешкемпир растёт в чужой семье и хочет узнать своё настоящее происхождение. Тёплый рассказ о детстве, дружбе и жизни аула.",
         synopsis_en="Beshkempir grows up in an adoptive family and longs to know his true origins. A warm tale of childhood, friendship and village life.",
         cast=[("temirbek-sadykov", "")]),
    dict(slug="zhamiyla", ky="Жамийла", ru="Джамиля", en="Jamilya", year=1968, runtime=85,
         genre="drama", director="irina-poplavskaya", featured=0, cinema=0, age="12+", colors=("#5b3a2a", "#e5bd72"),
         awards_ky="Ч. Айтматовдун белгилүү повести боюнча тартылган экранизация.",
         synopsis_ky="Согуш мезгилиндеги кыштакта Жамийла өзүнүн чыныгы сүйүүсүн табат. Нарк-насил жана жүрөктүн үнү кагылышат.",
         synopsis_ru="В военном ауле Джамиля встречает настоящую любовь. Традиция и голос сердца сталкиваются.",
         synopsis_en="In a wartime village Jamilya finds true love, as tradition collides with the voice of the heart.",
         cast=[("tattybubu-tursunbaeva", "Жамийла")]),
    # ---- Келе жаткан премьералар (демо-маалымат) ----
    dict(slug="too-kyzy", ky="Тоо кызы", ru="Дочь гор", en="Daughter of the Mountains", year=2026, runtime=112,
         genre="adventure", director="aktan-arym-kubat", featured=0, cinema=0, age="12+", status="coming_soon",
         release="2027-02-12", colors=("#1f3a45", "#d8b365"),
         awards_ky="",
         synopsis_ky="Тоолордо чоңойгон жаш кыз шаарга окууга барып, өз жерине кайтып келип, айылдын суу маселесин чечүүгө бел байлайт.",
         synopsis_ru="Девушка, выросшая в горах, уезжает учиться в город, а вернувшись, берётся решить проблему воды в родном селе.",
         synopsis_en="A girl raised in the mountains leaves to study in the city and returns determined to solve her village's water problem.",
         cast=[("elina-abazova", "")]),
    dict(slug="akyrky-jailoo", ky="Акыркы жайлоо", ru="Последнее джайлоо", en="The Last Jailoo", year=2026, runtime=96,
         genre="family", director="sadyk-sher-niyaz", featured=0, cinema=0, age="6+", status="coming_soon",
         release="2027-04-30", colors=("#355c46", "#e9d7a1"),
         awards_ky="",
         synopsis_ky="Үч муун — чоң эне, кызы жана небереси — акыркы жолу жайлоого чыгышат. Салттын уланышы жөнүндө жылуу окуя.",
         synopsis_ru="Три поколения — бабушка, дочь и внучка — в последний раз поднимаются на джайлоо. Тёплая история о преемственности традиций.",
         synopsis_en="Three generations — grandmother, mother and granddaughter — climb to the summer pasture one last time. A warm story of tradition.",
         cast=[("sabira-kumushalieva", "")]),
]

CINEMAS = [
    dict(slug="alatoo", name="Alatoo Cinema", city="Бишкек", address="Чүй проспекти, 155",
         phone="+996 312 90 12 12", halls=[("IMAX зал", 12, 16, "IMAX", 550), ("Зал 1", 10, 14, "2D", 400)]),
    dict(slug="manas", name="Манас кинотеатры", city="Бишкек", address="Манас проспекти, 40",
         phone="+996 312 66 44 22", halls=[("Чоң зал", 12, 12, "2D", 350), ("VIP зал", 6, 8, "VIP", 900)]),
    dict(slug="issyk-kul-arena", name="Ысык-Көл Арена", city="Каракол", address="Токтогул көчөсү, 12",
         phone="+996 3922 5 05 05", halls=[("Зал A", 10, 12, "2D", 300), ("3D зал", 8, 10, "3D", 380)]),
]

PROMOS = [("KINO10", 10), ("KYRGYZ20", 20), ("STUDENT15", 15)]

REVIEWS = [
    ("aibek@kinokg.kg", "Айбек", "ak-keme", 10, "Бул тасманын ар бир кадры сүрөт сыяктуу. Айтматовдун руху толук сакталган."),
    ("aigerim@kinokg.kg", "Айгерим", "ak-keme", 9, "Баланын көзү менен көрүнгөн дүйнө жүрөктү титиретти. Классика!"),
    ("aibek@kinokg.kg", "Айбек", "kurmanzhan-datka", 8, "Курулушу жана актёрлору сонун. Тарыхыбыз экранда тирилгендей."),
    ("daniiar@kinokg.kg", "Данияр", "beshkempir", 9, "Жылуу, чынчыл, жөнөкөй. Кыргыз киносун ушундай баалайм."),
    ("aigerim@kinokg.kg", "Айгерим", "kyzyl-alma", 10, "Океев — улуу. Түс, жарык, үнсүз тыныгуулар — баары бир ыр."),
    ("daniiar@kinokg.kg", "Данияр", "al-mekter", 7, "Экшн жетиштүү, пейзаждар укмуш. Бир аз эскирген, бирок атмосферасы бар."),
]

STUDIOS = ["Кыргызфильм", "Кыргызфильм", "Кыргызфильм", "Кыргызфильм им. Т. Океева", "Кинокомпания «Кыргызфильм»"]


def _esc(text: str) -> str:
    return (str(text).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


def _wrap(text: str, width: int) -> list[str]:
    words, lines, cur = text.split(), [], ""
    for w in words:
        if not cur:
            cur = w
        elif len(cur) + 1 + len(w) <= width:
            cur += " " + w
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def make_poster(slug: str, title: str, year: int, genre: str, colors: tuple, coming=False) -> str:
    """Тасма үчүн стилдештирилген постер SVG файлын түзөт (2:3)."""
    os.makedirs(POSTER_DIR, exist_ok=True)
    c1, c2 = colors
    title_lines = _wrap(title, 13)[:4]
    start_y = 520 - (len(title_lines) - 1) * 34
    text_svg = "".join(
        f'<text x="34" y="{start_y + i * 40}" font-family="Georgia, serif" font-size="34" font-weight="bold" fill="#f7f2e7">{_esc(line)}</text>'
        for i, line in enumerate(title_lines)
    )
    badge = "ЖАКЫНДА" if coming else f"{year}"
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900">
<defs>
  <linearGradient id="g" x1="0" y1="0" x2="0.7" y2="1">
    <stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="#0b0d10"/>
  </linearGradient>
  <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0.35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.85"/>
  </linearGradient>
  <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="{c2}" stop-opacity="0.9"/><stop offset="1" stop-color="{c2}" stop-opacity="0"/>
  </radialGradient>
  <pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse">
    <circle cx="1" cy="1" r="0.7" fill="#fff" opacity="0.05"/>
  </pattern>
</defs>
<rect width="600" height="900" fill="url(#g)"/>
<circle cx="430" cy="230" r="220" fill="url(#sun)"/>
<path d="M0 430 L150 250 L260 400 L340 300 L470 450 L600 330 L600 620 L0 620 Z" fill="#000" opacity="0.45"/>
<path d="M0 520 L120 390 L230 520 L330 430 L450 545 L600 450 L600 900 L0 900 Z" fill="#000" opacity="0.55"/>
<rect width="600" height="900" fill="url(#dots)"/>
<rect width="600" height="900" fill="url(#shade)"/>
<text x="34" y="70" font-family="Arial, sans-serif" font-size="18" letter-spacing="6" fill="{c2}">KINO.KG</text>
<text x="34" y="{start_y - 58}" font-family="Arial, sans-serif" font-size="16" letter-spacing="3" fill="#ffffffaa">{_esc(genre.upper())}</text>
{text_svg}
<text x="34" y="805" font-family="Arial, sans-serif" font-size="20" fill="#ffffffcc">{badge} · КЫРГЫЗСТАН</text>
<rect x="34" y="830" width="70" height="3" fill="{c2}"/>
<text x="34" y="866" font-family="Arial, sans-serif" font-size="15" letter-spacing="2" fill="#ffffff88">КЫРГЫЗ ФИЛЬМДЕРИ</text>
</svg>'''
    path = os.path.join(POSTER_DIR, f"{slug}.svg")
    with open(path, "w", encoding="utf-8") as f:
        f.write(svg)
    return f"/static/img/posters/{slug}.svg"


def seed_all() -> None:
    _seed_genres()
    _seed_people()
    _seed_users()
    if one("SELECT COUNT(*) AS n FROM films")["n"] == 0:
        _seed_films()
        _seed_promos()
        _seed_cinemas()
        _seed_showtimes()
        _seed_reviews()
    _ensure_showtimes_window()


def _seed_genres() -> None:
    with db() as c:
        for slug, ky, ru, en in GENRES:
            c.execute("INSERT OR IGNORE INTO genres(slug,name_ky,name_ru,name_en) VALUES(?,?,?,?)", (slug, ky, ru, en))


def _seed_people() -> None:
    with db() as c:
        for slug, ky, ru, en, role, born in PEOPLE:
            c.execute("INSERT OR IGNORE INTO people(slug,name_ky,name_ru,name_en,role,born_year) VALUES(?,?,?,?,?,?)",
                      (slug, ky, ru, en, role, born))


def _seed_users() -> None:
    users = [
        ("Демо колдонуучу", "demo@kinokg.kg", "demo1234", "user"),
        ("Администратор", "admin@kinokg.kg", "admin1234", "admin"),
        ("Айбек", "aibek@kinokg.kg", "aibek1234", "user"),
        ("Айгерим", "aigerim@kinokg.kg", "aigerim1234", "user"),
        ("Данияр", "daniiar@kinokg.kg", "daniiar1234", "user"),
    ]
    with db() as c:
        for name, email, pwd, role in users:
            c.execute("INSERT OR IGNORE INTO users(name,email,password_hash,role) VALUES(?,?,?,?)",
                      (name, email, hash_password(pwd), role))


def _seed_films() -> None:
    genre_ids = {r["slug"]: r["id"] for r in
                 [dict(x) for x in _all_genres()]}
    people = {r["slug"]: r["id"] for r in [dict(x) for x in _all_people()]}
    with db() as c:
        for i, f in enumerate(FILMS):
            g = next(x for x in GENRES if x[0] == f["genre"])
            poster = make_poster(f["slug"], f["ky"], f["year"], g[1], f["colors"],
                                 coming=f.get("status") == "coming_soon")
            cur = c.execute(
                """INSERT INTO films(slug,title_ky,title_ru,title_en,year,runtime,genre_id,director_id,studio,
                   poster,backdrop,synopsis_ky,synopsis_ru,synopsis_en,awards_ky,awards_ru,awards_en,status,
                   release_date,featured,shows_in_cinema,views,age_rating,language)
                   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (f["slug"], f["ky"], f["ru"], f["en"], f["year"], f["runtime"],
                 genre_ids.get(f["genre"]), people.get(f["director"]), STUDIOS[i % len(STUDIOS)],
                 poster, "/static/img/hero.jpg", f["synopsis_ky"], f["synopsis_ru"], f["synopsis_en"],
                 f.get("awards_ky", ""), "", "",
                 f.get("status", "released"), f.get("release", ""),
                 f["featured"], f.get("cinema", 1 if f.get("status") != "coming_soon" else 0),
                 random.randint(1200, 48000), f["age"], "Кыргызча"))
            film_id = cur.lastrowid
            for pos, (pslug, char) in enumerate(f["cast"]):
                pid = people.get(pslug)
                if pid:
                    c.execute("INSERT OR IGNORE INTO film_cast(film_id,person_id,character_name,position) VALUES(?,?,?,?)",
                              (film_id, pid, char, pos))
            # Режиссёр да «people» катары көрсөтүлөт
            did = people.get(f["director"])
            if did:
                c.execute("INSERT OR IGNORE INTO film_cast(film_id,person_id,character_name,position) VALUES(?,?,?,?)",
                          (film_id, did, "Режиссёр", 99))


def _all_genres():
    from .db import rows
    return rows("SELECT * FROM genres")


def _all_people():
    from .db import rows
    return rows("SELECT * FROM people")


def slugify(text: str) -> str:
    table = {"а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e", "ж": "j", "з": "z",
             "и": "i", "й": "y", "к": "k", "л": "l", "м": "m", "н": "n", "о": "o", "ө": "o", "п": "p",
             "р": "r", "с": "s", "т": "t", "у": "u", "ү": "u", "ф": "f", "х": "h", "ц": "ts", "ч": "ch",
             "ш": "sh", "щ": "sh", "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya",
             "ң": "ng", "Ү": "u"}
    out = "".join(table.get(ch, ch) for ch in text.lower())
    out = "".join(ch if ch.isalnum() else "-" for ch in out)
    while "--" in out:
        out = out.replace("--", "-")
    return out.strip("-") or "film"


def _seed_promos() -> None:
    with db() as c:
        for code, pct in PROMOS:
            c.execute("INSERT OR IGNORE INTO promos(code,percent) VALUES(?,?)", (code, pct))


def _seed_cinemas() -> None:
    with db() as c:
        for cin in CINEMAS:
            cur = c.execute("INSERT OR IGNORE INTO cinemas(slug,name,city,address,phone) VALUES(?,?,?,?,?)",
                            (cin["slug"], cin["name"], cin["city"], cin["address"], cin["phone"]))
            cid = cur.lastrowid or c.execute("SELECT id FROM cinemas WHERE slug=?", (cin["slug"],)).fetchone()[0]
            for name, rows_, spr, fmt, price in cin["halls"]:
                exists = c.execute("SELECT 1 FROM halls WHERE cinema_id=? AND name=?", (cid, name)).fetchone()
                if not exists:
                    c.execute("INSERT INTO halls(cinema_id,name,rows,seats_per_row,format,base_price) VALUES(?,?,?,?,?,?)",
                              (cid, name, rows_, spr, fmt, price))


def _seed_showtimes() -> None:
    """Бүгүндөн баштап 7 күнгө сеанстарды түзөт."""
    with db() as c:
        films = c.execute("SELECT id FROM films WHERE shows_in_cinema=1 AND status='released'").fetchall()
        halls = c.execute("SELECT id,base_price,format FROM halls").fetchall()
        if not films:
            return
        today = datetime.now().replace(minute=0, second=0, microsecond=0)
        slots = [["10:30", "13:10", "15:50", "18:40", "21:20"],
                 ["11:40", "14:30", "17:20", "20:10", "22:40"],
                 ["12:00", "15:00", "18:00", "21:00"]]
        for day in range(8):
            date = today + timedelta(days=day)
            for hi, hall in enumerate(halls):
                times = slots[hi % len(slots)]
                for ti, t in enumerate(times):
                    hh, mm = map(int, t.split(":"))
                    starts = date.replace(hour=hh, minute=mm)
                    if starts < datetime.now():
                        continue
                    film = films[(day * 3 + hi + ti) % len(films)]
                    price = int(hall["base_price"]) + (60 if hh >= 18 else 0)
                    c.execute("INSERT INTO showtimes(film_id,hall_id,starts_at,price,subtitle_lang) VALUES(?,?,?,?,?)",
                              (film["id"], hall["id"], starts.strftime("%Y-%m-%dT%H:%M"), price, "Кыргызча"))
        # Реализм үчүн айрым орундарды «сатылды» деп белгилейбиз
        rnd = random.Random(7)
        for st in c.execute("SELECT id,hall_id FROM showtimes").fetchall():
            hall = c.execute("SELECT rows,seats_per_row FROM halls WHERE id=?", (st["hall_id"],)).fetchone()
            for _ in range(rnd.randint(0, 9)):
                r = rnd.randint(1, hall["rows"])
                s = rnd.randint(1, hall["seats_per_row"])
                try:
                    c.execute("INSERT INTO seats(showtime_id,seat,status) VALUES(?,?, 'sold')", (st["id"], f"{r}-{s}"))
                except Exception:
                    pass


def _seed_reviews() -> None:
    with db() as c:
        for email, name, fslug, rating, body in REVIEWS:
            u = c.execute("SELECT id FROM users WHERE email=?", (email,)).fetchone()
            f = c.execute("SELECT id FROM films WHERE slug=?", (fslug,)).fetchone()
            if u and f:
                c.execute("INSERT OR IGNORE INTO reviews(film_id,user_id,rating,body) VALUES(?,?,?,?)",
                          (f["id"], u["id"], rating, body))


def _ensure_showtimes_window() -> None:
    """Убакыт өткөн сайын сеанстар бүтүп калбашы үчүн 8 күндүк терезени узартат."""
    last = one("SELECT MAX(starts_at) AS m FROM showtimes")
    if not last or not last["m"]:
        return
    last_dt = datetime.strptime(last["m"], "%Y-%m-%dT%H:%M")
    if last_dt > datetime.now() + timedelta(days=3):
        return
    _seed_showtimes()


def reset_demo_poster_files() -> None:
    """Постерлер жок болсо кайра жаратат."""
    for f in FILMS:
        path = os.path.join(POSTER_DIR, f"{f['slug']}.svg")
        if not os.path.exists(path):
            g = next(x for x in GENRES if x[0] == f["genre"])
            make_poster(f["slug"], f["ky"], f["year"], g[1], f["colors"],
                        coming=f.get("status") == "coming_soon")
