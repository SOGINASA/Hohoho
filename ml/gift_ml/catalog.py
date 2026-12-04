"""Каталог подарков для синтетического датасета и zero-shot распознавания.

Каждая категория содержит:
- ``prototypes`` — короткие фразы, описывающие категорию (для zero-shot);
- ``avoid`` — как люди пишут эту категорию в поле «что не дарить»;
- ``interests`` — как люди описывают интерес к категории;
- ``items`` — конкретные товары: (название ru, название en, цена от, цена до) в тенге.

Цены ориентировочные (KZT). Модель использует только отношение цены к бюджету,
поэтому валюта на признаки не влияет, если цена и бюджет в одной валюте.
"""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Item:
    ru: str
    en: str
    price_lo: int
    price_hi: int
    category: str


@dataclass(frozen=True)
class Category:
    key: str
    name: str
    prototypes: tuple[str, ...]
    avoid: tuple[str, ...]
    interests: tuple[str, ...]
    items: tuple[Item, ...] = field(default_factory=tuple)


_RAW: dict[str, dict] = {
    "books": dict(
        name="Книги",
        prototypes=("книга", "роман", "художественная литература", "бумажная книга"),
        avoid=("книги", "литературу", "бумажные книги"),
        interests=("люблю читать", "читаю фантастику и детективы", "книжный червь"),
        items=[
            ("Роман Стивена Кинга в твёрдой обложке", "Stephen King hardcover novel", 4000, 9000),
            ("Сборник фантастики", "science fiction anthology book", 3500, 8000),
            ("Книга по психологии", "popular psychology book", 3000, 7000),
            ("Подарочное издание «Мастер и Маргарита»", "gift edition classic novel", 9000, 25000),
            ("Комикс Marvel", "Marvel comic book", 3000, 8000),
            ("Манга, первый том", "manga volume one", 2500, 5000),
            ("Книга рецептов итальянской кухни", "Italian cookbook", 5000, 12000),
            ("Электронная книга Kindle", "Kindle e-reader", 45000, 80000),
            ("Детектив Агаты Кристи", "Agatha Christie mystery novel", 3000, 6000),
            ("Книга по истории Казахстана", "history book about Kazakhstan", 4000, 10000),
        ],
    ),
    "board_games": dict(
        name="Настольные игры",
        prototypes=("настольная игра", "карточная игра", "игра для компании"),
        avoid=("настолки", "настольные игры"),
        interests=("обожаю настолки", "играем с друзьями в настольные игры"),
        items=[
            ("Настольная игра «Каркассон»", "Carcassonne board game", 9000, 15000),
            ("Настольная игра «Имаджинариум»", "Imaginarium card game", 8000, 14000),
            ("Карточная игра «Взрывные котята»", "Exploding Kittens card game", 5000, 9000),
            ("Монополия", "Monopoly board game", 7000, 15000),
            ("Настольная игра «Колонизаторы»", "Catan board game", 12000, 22000),
            ("Шахматы деревянные", "wooden chess set", 6000, 20000),
            ("Игра «Мафия» с карточками ролей", "Mafia party game cards", 2500, 5000),
            ("Дженга", "Jenga stacking game", 4000, 8000),
            ("Кооперативная игра «Пандемия»", "Pandemic cooperative board game", 12000, 20000),
        ],
    ),
    "coffee_tea": dict(
        name="Кофе и чай",
        prototypes=("кофе", "чай", "кофейные зёрна", "чайный набор"),
        avoid=("кофе", "чай", "кофе, я его не пью"),
        interests=("кофеман", "люблю хороший чай", "пью кофе каждое утро"),
        items=[
            ("Кофе в зёрнах, эфиопская арабика", "Ethiopian arabica coffee beans", 4000, 9000),
            ("Набор китайского чая пуэр", "Chinese pu-erh tea set", 5000, 15000),
            ("Френч-пресс", "French press coffee maker", 4000, 10000),
            ("Ручная кофемолка", "manual coffee grinder", 7000, 18000),
            ("Гейзерная кофеварка", "moka pot", 6000, 14000),
            ("Термокружка для кофе", "travel coffee mug", 4000, 12000),
            ("Набор для заваривания пуровер", "pour over coffee kit", 9000, 20000),
            ("Подарочный набор травяного чая", "herbal tea gift box", 3500, 8000),
            ("Капсульная кофемашина", "capsule coffee machine", 35000, 70000),
        ],
    ),
    "gadgets": dict(
        name="Гаджеты и электроника",
        prototypes=("гаджет", "электроника", "техника", "умное устройство"),
        avoid=("технику", "гаджеты", "электронику"),
        interests=("люблю гаджеты", "увлекаюсь технологиями", "айтишник"),
        items=[
            ("Беспроводные наушники", "wireless earbuds", 12000, 60000),
            ("Портативная колонка JBL", "JBL portable bluetooth speaker", 15000, 40000),
            ("Пауэрбанк на 20000 мАч", "20000 mAh power bank", 7000, 15000),
            ("Умные часы", "smart watch", 25000, 90000),
            ("Механическая клавиатура", "mechanical keyboard", 18000, 50000),
            ("Беспроводная зарядка", "wireless charger pad", 5000, 12000),
            ("Фитнес-браслет", "fitness tracker band", 10000, 25000),
            ("Умная лампа с Wi‑Fi", "smart wifi light bulb", 4000, 9000),
            ("Игровая мышь", "gaming mouse", 8000, 30000),
            ("Экшн-камера", "action camera", 40000, 120000),
        ],
    ),
    "beauty": dict(
        name="Косметика и уход",
        prototypes=("косметика", "уход за кожей", "крем", "декоративная косметика"),
        avoid=("косметику", "кремы", "уходовую косметику", "косметику, у меня аллергия"),
        interests=("люблю уходовую косметику", "бьюти", "слежу за кожей"),
        items=[
            ("Набор кремов для рук", "hand cream gift set", 3000, 8000),
            ("Палетка теней для век", "eyeshadow palette", 6000, 18000),
            ("Набор тканевых масок", "sheet mask set", 2500, 6000),
            ("Сыворотка для лица с витамином C", "vitamin C face serum", 6000, 15000),
            ("Набор для ванны с бомбочками", "bath bomb gift set", 3000, 8000),
            ("Помада люксового бренда", "luxury lipstick", 12000, 22000),
            ("Набор для ухода за бородой", "beard care kit", 5000, 12000),
            ("Массажный ролик из нефрита", "jade face roller", 3000, 7000),
        ],
    ),
    "perfume": dict(
        name="Парфюмерия",
        prototypes=("духи", "парфюм", "аромат", "туалетная вода"),
        avoid=("духи", "парфюм", "ароматы"),
        interests=("коллекционирую ароматы", "люблю парфюмерию"),
        items=[
            ("Туалетная вода", "eau de toilette", 15000, 50000),
            ("Нишевый парфюм", "niche perfume", 40000, 120000),
            ("Миниатюры духов, набор", "perfume sample set", 8000, 20000),
            ("Арома-диффузор для дома", "home reed diffuser", 5000, 15000),
            ("Твёрдые духи", "solid perfume", 4000, 9000),
        ],
    ),
    "clothes": dict(
        name="Одежда и аксессуары",
        prototypes=("одежда", "аксессуары", "вещи", "свитер"),
        avoid=("одежду", "вещи, не угадаете с размером", "носки"),
        interests=("люблю стильные вещи", "слежу за модой"),
        items=[
            ("Шерстяной свитер с оленями", "wool christmas sweater", 12000, 30000),
            ("Набор весёлых носков", "funny socks set", 3000, 7000),
            ("Тёплый шарф", "warm knitted scarf", 5000, 15000),
            ("Кожаные перчатки", "leather gloves", 8000, 25000),
            ("Худи с принтом", "printed hoodie", 12000, 25000),
            ("Пижама", "pajamas set", 9000, 20000),
            ("Шапка-бини", "beanie hat", 4000, 10000),
            ("Кожаный ремень", "leather belt", 7000, 20000),
            ("Кожаный кошелёк", "leather wallet", 8000, 25000),
        ],
    ),
    "sport": dict(
        name="Спорт и фитнес",
        prototypes=("спорт", "фитнес", "тренировки", "спортивный инвентарь"),
        avoid=("спортивное", "инвентарь для спорта"),
        interests=("хожу в зал", "бегаю по утрам", "занимаюсь йогой"),
        items=[
            ("Коврик для йоги", "yoga mat", 6000, 15000),
            ("Гантели разборные", "adjustable dumbbells", 15000, 45000),
            ("Скакалка скоростная", "speed jump rope", 2500, 6000),
            ("Фитнес-резинки, набор", "resistance bands set", 3000, 7000),
            ("Спортивная бутылка для воды", "sports water bottle", 3000, 8000),
            ("Массажный пистолет", "massage gun", 20000, 50000),
            ("Беговые носки и повязка", "running socks and headband", 3000, 6000),
            ("Боксёрские перчатки", "boxing gloves", 12000, 30000),
            ("Ролик для МФР", "foam roller", 4000, 9000),
        ],
    ),
    "outdoor": dict(
        name="Туризм и походы",
        prototypes=("туризм", "поход", "кемпинг", "снаряжение для похода"),
        avoid=("туристическое снаряжение",),
        interests=("люблю походы в горы", "хожу в горы по выходным", "кемпинг"),
        items=[
            ("Налобный фонарик", "headlamp", 4000, 12000),
            ("Термос 1 литр", "1 liter thermos", 6000, 15000),
            ("Туристическая горелка", "camping stove", 8000, 20000),
            ("Мультитул", "multitool", 8000, 30000),
            ("Спальный мешок", "sleeping bag", 18000, 45000),
            ("Треккинговые палки", "trekking poles", 10000, 25000),
            ("Походный котелок", "camping cookware pot", 5000, 12000),
            ("Гамак", "hammock", 7000, 18000),
        ],
    ),
    "kitchen": dict(
        name="Кухня и готовка",
        prototypes=("кухня", "готовка", "кухонная утварь", "посуда"),
        avoid=("посуду", "кухонную утварь", "кружки"),
        interests=("люблю готовить", "пеку по выходным", "кулинария"),
        items=[
            ("Японский поварской нож", "Japanese chef knife", 15000, 50000),
            ("Чугунная сковорода", "cast iron skillet", 10000, 25000),
            ("Набор специй", "spice gift set", 4000, 10000),
            ("Форма для выпечки", "baking pan", 3000, 8000),
            ("Кухонные весы", "kitchen scale", 4000, 9000),
            ("Фартук с надписью", "funny kitchen apron", 3000, 7000),
            ("Набор для суши", "sushi making kit", 4000, 10000),
            ("Блендер", "blender", 15000, 40000),
            ("Кружка с новогодним принтом", "christmas mug", 2000, 5000),
        ],
    ),
    "video_games": dict(
        name="Видеоигры",
        prototypes=("видеоигра", "игровая приставка", "компьютерные игры", "гейминг"),
        avoid=("видеоигры", "игры для приставки"),
        interests=("играю в PlayStation", "геймер", "люблю компьютерные игры"),
        items=[
            ("Игра для PlayStation 5", "PlayStation 5 game", 20000, 35000),
            ("Геймпад DualSense", "DualSense controller", 30000, 40000),
            ("Подарочная карта Steam", "Steam gift card", 5000, 20000),
            ("Игровая гарнитура", "gaming headset", 15000, 45000),
            ("Коврик для мыши XXL", "XXL mouse pad", 4000, 10000),
            ("Nintendo Switch", "Nintendo Switch console", 120000, 180000),
            ("Фигурка персонажа из игры", "video game character figure", 8000, 25000),
        ],
    ),
    "music": dict(
        name="Музыка",
        prototypes=("музыка", "музыкальный инструмент", "винил"),
        avoid=("музыкальные штуки",),
        interests=("играю на гитаре", "меломан", "коллекционирую винил"),
        items=[
            ("Виниловая пластинка", "vinyl record", 10000, 25000),
            ("Укулеле", "ukulele", 15000, 35000),
            ("Каподастр и медиаторы", "guitar capo and picks", 3000, 7000),
            ("Проигрыватель винила", "vinyl record player", 50000, 120000),
            ("Калимба", "kalimba thumb piano", 5000, 12000),
            ("Подписка на Spotify на год", "one year music streaming subscription", 15000, 25000),
        ],
    ),
    "craft": dict(
        name="Творчество и рукоделие",
        prototypes=("творчество", "рукоделие", "рисование", "хобби своими руками"),
        avoid=("наборы для творчества",),
        interests=("рисую", "вяжу", "люблю рукоделие"),
        items=[
            ("Набор акварели", "watercolor paint set", 5000, 18000),
            ("Скетчбук", "sketchbook", 2500, 7000),
            ("Набор для вышивания", "embroidery kit", 3000, 8000),
            ("Пряжа и спицы", "yarn and knitting needles", 4000, 10000),
            ("Картина по номерам", "paint by numbers kit", 4000, 9000),
            ("Набор маркеров для скетчинга", "alcohol markers set", 8000, 25000),
            ("Набор для создания свечей", "candle making kit", 6000, 12000),
        ],
    ),
    "plants": dict(
        name="Растения",
        prototypes=("растения", "комнатный цветок", "сад", "цветы в горшке"),
        avoid=("цветы", "растения, за ними некому ухаживать"),
        interests=("люблю комнатные растения", "дача и сад"),
        items=[
            ("Суккулент в горшке", "succulent in a pot", 2500, 6000),
            ("Монстера", "monstera plant", 8000, 20000),
            ("Набор для выращивания трав", "herb growing kit", 4000, 9000),
            ("Флорариум", "terrarium", 7000, 18000),
            ("Букет цветов", "flower bouquet", 8000, 25000),
            ("Фитолампа", "plant grow light", 6000, 15000),
        ],
    ),
    "home": dict(
        name="Дом и уют",
        prototypes=("уют", "декор для дома", "интерьер", "домашний текстиль"),
        avoid=("декор", "свечи", "безделушки для дома"),
        interests=("люблю уют", "обустраиваю квартиру"),
        items=[
            ("Плед из микрофибры", "fleece blanket", 6000, 15000),
            ("Ароматическая свеча", "scented candle", 3000, 9000),
            ("Ночник-проектор звёздного неба", "galaxy star projector", 6000, 15000),
            ("Фоторамка", "photo frame", 2000, 6000),
            ("Гирлянда", "fairy lights garland", 2500, 7000),
            ("Подушка-игрушка", "plush pillow", 4000, 10000),
            ("Новогодняя ёлочная игрушка ручной работы", "handmade christmas ornament", 2000, 6000),
            ("Настенные часы", "wall clock", 5000, 15000),
        ],
    ),
    "sweets": dict(
        name="Сладости",
        prototypes=("сладости", "шоколад", "конфеты", "десерт"),
        avoid=("сладкое", "сладости, я на диете", "конфеты"),
        interests=("сладкоежка", "люблю шоколад"),
        items=[
            ("Набор бельгийского шоколада", "Belgian chocolate box", 4000, 12000),
            ("Коробка макарон", "macarons box", 4000, 9000),
            ("Казахстанский шоколад «Рахат», набор", "Kazakh chocolate gift set", 2500, 6000),
            ("Мёд разных сортов", "honey assortment", 3000, 8000),
            ("Пряничный домик", "gingerbread house kit", 3000, 7000),
            ("Набор восточных сладостей", "oriental sweets box", 3000, 8000),
        ],
    ),
    "alcohol": dict(
        name="Алкоголь",
        prototypes=("алкоголь", "вино", "виски", "крепкие напитки"),
        avoid=("алкоголь", "спиртное", "алкоголь, не пью"),
        interests=("разбираюсь в вине", "люблю виски"),
        items=[
            ("Бутылка красного вина", "bottle of red wine", 5000, 20000),
            ("Односолодовый виски", "single malt whisky", 20000, 60000),
            ("Набор бокалов для вина", "wine glasses set", 6000, 15000),
            ("Камни для виски", "whisky stones", 3000, 7000),
            ("Шампанское", "champagne bottle", 8000, 30000),
        ],
    ),
    "jewelry": dict(
        name="Украшения",
        prototypes=("украшения", "бижутерия", "ювелирные изделия"),
        avoid=("украшения", "бижутерию"),
        interests=("люблю украшения", "ношу серебро"),
        items=[
            ("Серебряные серьги", "silver earrings", 10000, 30000),
            ("Браслет с шармами", "charm bracelet", 8000, 25000),
            ("Кулон на цепочке", "pendant necklace", 8000, 30000),
            ("Кольцо из серебра", "silver ring", 7000, 20000),
            ("Шкатулка для украшений", "jewelry box", 5000, 15000),
        ],
    ),
    "stationery": dict(
        name="Канцелярия",
        prototypes=("канцелярия", "ежедневник", "ручки", "блокнот"),
        avoid=("ежедневники", "блокноты", "канцелярию"),
        interests=("люблю планировать", "веду ежедневник", "бумажный планер"),
        items=[
            ("Ежедневник на 2027 год", "2027 planner", 4000, 10000),
            ("Перьевая ручка", "fountain pen", 6000, 30000),
            ("Набор стикеров", "sticker pack", 1500, 4000),
            ("Блокнот Moleskine", "Moleskine notebook", 6000, 12000),
            ("Настольный календарь", "desk calendar", 2000, 5000),
            ("Набор линеров", "fineliner pens set", 3000, 8000),
        ],
    ),
    "pets": dict(
        name="Для питомцев",
        prototypes=("товары для питомцев", "для кошки", "для собаки"),
        avoid=("вещи для животных",),
        interests=("у меня кот", "у меня собака", "обожаю своего пса"),
        items=[
            ("Когтеточка для кошки", "cat scratching post", 6000, 18000),
            ("Лежанка для собаки", "dog bed", 8000, 25000),
            ("Игрушка для кошки с мятой", "catnip toy", 1500, 4000),
            ("Ошейник с гравировкой", "engraved pet collar", 4000, 10000),
            ("Автокормушка", "automatic pet feeder", 15000, 35000),
        ],
    ),
    "lego": dict(
        name="Конструкторы",
        prototypes=("конструктор", "лего", "сборная модель"),
        avoid=("конструкторы", "лего"),
        interests=("собираю лего", "люблю конструкторы"),
        items=[
            ("LEGO Technic", "LEGO Technic set", 20000, 60000),
            ("LEGO Star Wars", "LEGO Star Wars set", 15000, 50000),
            ("Деревянный 3D-пазл", "wooden 3D puzzle", 5000, 15000),
            ("Пазл на 1000 деталей", "1000 piece jigsaw puzzle", 4000, 9000),
            ("Сборная модель корабля", "model ship kit", 8000, 25000),
        ],
    ),
    "experiences": dict(
        name="Впечатления и сертификаты",
        prototypes=("сертификат", "впечатление", "подарочная карта", "мастер-класс"),
        avoid=("сертификаты", "впечатления", "подарочные карты"),
        interests=("люблю новые впечатления", "хочу попробовать что-то новое"),
        items=[
            ("Сертификат на массаж", "massage gift certificate", 10000, 25000),
            ("Билеты в кино", "cinema tickets", 3000, 8000),
            ("Мастер-класс по гончарному делу", "pottery class", 10000, 20000),
            ("Квест в реальности", "escape room ticket", 12000, 25000),
            ("Сертификат в книжный магазин", "bookstore gift card", 5000, 20000),
            ("Абонемент на скалодром", "climbing gym pass", 10000, 25000),
        ],
    ),
    "photo": dict(
        name="Фото",
        prototypes=("фотография", "фотоаппарат", "фото"),
        avoid=("фотоальбомы",),
        interests=("снимаю на плёнку", "увлекаюсь фотографией"),
        items=[
            ("Фотоаппарат моментальной печати Instax", "Instax instant camera", 35000, 60000),
            ("Картриджи для Instax", "Instax film pack", 5000, 10000),
            ("Плёночный фотоаппарат", "film camera", 20000, 60000),
            ("Штатив для телефона", "phone tripod", 4000, 12000),
            ("Фотокнига с вашими снимками", "custom photo book", 8000, 20000),
        ],
    ),
}

# Смежные категории: подарок из смежной категории нравится чаще, чем случайный.
RELATED: dict[str, tuple[str, ...]] = {
    "books": ("stationery", "coffee_tea", "experiences"),
    "board_games": ("lego", "video_games", "experiences"),
    "coffee_tea": ("sweets", "kitchen", "books"),
    "gadgets": ("video_games", "photo", "music"),
    "beauty": ("perfume", "jewelry", "home"),
    "perfume": ("beauty", "jewelry"),
    "clothes": ("jewelry", "sport"),
    "sport": ("outdoor", "gadgets", "clothes"),
    "outdoor": ("sport", "photo", "coffee_tea"),
    "kitchen": ("coffee_tea", "sweets", "home"),
    "video_games": ("gadgets", "board_games", "lego"),
    "music": ("gadgets", "experiences"),
    "craft": ("stationery", "home", "plants"),
    "plants": ("home", "craft"),
    "home": ("plants", "craft", "kitchen"),
    "sweets": ("coffee_tea", "kitchen"),
    "alcohol": ("kitchen", "sweets"),
    "jewelry": ("beauty", "perfume", "clothes"),
    "stationery": ("books", "craft"),
    "pets": ("home",),
    "lego": ("board_games", "video_games"),
    "experiences": ("sport", "music", "books"),
    "photo": ("gadgets", "outdoor", "experiences"),
}


def _build() -> dict[str, Category]:
    cats: dict[str, Category] = {}
    for key, raw in _RAW.items():
        items = tuple(Item(ru, en, lo, hi, key) for ru, en, lo, hi in raw["items"])
        cats[key] = Category(
            key=key,
            name=raw["name"],
            prototypes=tuple(raw["prototypes"]),
            avoid=tuple(raw["avoid"]),
            interests=tuple(raw["interests"]),
            items=items,
        )
    return cats


CATEGORIES: dict[str, Category] = _build()
CATEGORY_KEYS: tuple[str, ...] = tuple(CATEGORIES)
ALL_ITEMS: tuple[Item, ...] = tuple(i for c in CATEGORIES.values() for i in c.items)
