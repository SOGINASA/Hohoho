"""
Название товара из ссылки, когда страницу магазина не прочитать (Ozon прячет её за проверкой на бота).
Ozon пишет в ссылке транслит названия: /product/nastolnaya-igra-mafiya-1234567/ → «Настольная игра мафия»
(мягкий знак транслит теряет, поэтому «настолная» — человек поправит). Бренды остаются латиницей.
"""
import re
from urllib.parse import unquote, urlparse

# Слова, которые в ссылке пишутся латиницей и так и должны остаться
LATIN_WORDS = {
    'apple', 'iphone', 'ipad', 'airpods', 'macbook', 'imac', 'watch', 'pro', 'max', 'mini', 'plus', 'ultra', 'lite',
    'samsung', 'galaxy', 'xiaomi', 'redmi', 'poco', 'huawei', 'honor', 'realme', 'oneplus', 'google', 'pixel',
    'sony', 'playstation', 'xbox', 'nintendo', 'switch', 'lego', 'philips', 'bosch', 'braun', 'dyson', 'tefal',
    'nike', 'adidas', 'puma', 'reebok', 'jbl', 'logitech', 'lenovo', 'asus', 'acer', 'msi', 'hp', 'dell',
    'kindle', 'canon', 'nikon', 'fujifilm', 'gopro', 'garmin', 'polaroid', 'instax', 'marvel', 'disney',
    'hasbro', 'mattel', 'barbie', 'hot', 'wheels', 'nerf', 'funko', 'pop', 'stanley', 'thermos', 'zara', 'loreal',
    'porsche', 'bmw', 'mercedes', 'audi', 'toyota', 'smart', 'wifi', 'usb', 'led', 'rgb', 'gb', 'tb', 'xl', 'xxl',
}
# Пишутся заглавными: «128 GB», «USB»
UPPER_WORDS = {'gb', 'tb', 'usb', 'led', 'rgb', 'xl', 'xxl', 'hp', 'jbl', 'msi', 'bmw', 'wifi'}
BRAND_CASE = {'iphone': 'iPhone', 'ipad': 'iPad', 'airpods': 'AirPods', 'macbook': 'MacBook', 'imac': 'iMac',
              'playstation': 'PlayStation', 'gopro': 'GoPro', 'oneplus': 'OnePlus', 'loreal': "L'Oreal"}

_PAIRS = [('shch', 'щ'), ('sch', 'щ'), ('zh', 'ж'), ('kh', 'х'), ('ts', 'ц'), ('ch', 'ч'), ('sh', 'ш'),
          ('yu', 'ю'), ('ya', 'я'), ('yo', 'ё')]
_SINGLE = dict(zip('abvgdezijklmnoprstufhc', 'абвгдезийклмнопрстуфхц'))
_VOWELS = set('аеёиоуыэюя')


def _looks_latin(word):
    # В русском транслите нет w, q, x, сочетаний gh/ph/th/ee/oo, а «c» встречается только в «ch»
    return word in LATIN_WORDS or bool(re.search(r'[wqx]|c(?!h)|gh|ph|th|ee|oo|\d', word))


def to_cyrillic(word):
    out, i = [], 0
    while i < len(word):
        for latin, cyr in _PAIRS:
            if word.startswith(latin, i):
                # «ya/yu/ye» после согласной — это «ья», но мягкий знак транслит обычно теряет
                out.append(cyr)
                i += len(latin)
                break
        else:
            char = word[i]
            previous = out[-1] if out else ''
            if word.startswith('ye', i) and (not previous or previous in _VOWELS):
                # «yeda» → «еда»; после согласной «ye» — это «ые»: «teplye» → «теплые»
                out.append('е')
                i += 2
                continue
            if char == 'y':
                out.append('й' if previous in _VOWELS or not previous else 'ы')
            elif char == 'e' and i == 0:
                out.append('э')
            else:
                out.append(_SINGLE.get(char, char))
            i += 1
    return ''.join(out)


def ozon_title(url):
    """Название из ссылки Ozon или None, если в ней нет слов."""
    path = unquote(urlparse(url).path).lower()
    match = re.search(r'/product/([^/?#]+)', path)
    if not match:
        return None
    words = [w for w in match.group(1).split('-') if w and not re.fullmatch(r'\d{5,}', w)]
    if not words:
        return None
    title = ' '.join(_word(w) for w in words[:12])
    return title[:1].upper() + title[1:]


def _word(word):
    if not _looks_latin(word):
        return to_cyrillic(word)
    if word in BRAND_CASE:
        return BRAND_CASE[word]
    if word in UPPER_WORDS:
        return word.upper()
    return word.capitalize() if word in LATIN_WORDS else word
