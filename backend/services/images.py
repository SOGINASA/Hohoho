"""Загруженные картинки перекодируются: так отсекаются не-картинки и стираются EXIF с геометками."""
import io

from PIL import Image, ImageOps, UnidentifiedImageError

from models import db, Media
from utils.errors import invalid

Image.MAX_IMAGE_PIXELS = 25_000_000


def to_jpeg(raw, max_side, square=False):
    try:
        image = Image.open(io.BytesIO(raw))
        if image.format not in ('JPEG', 'PNG', 'WEBP', 'GIF'):
            raise invalid('Нужна картинка: JPEG, PNG или WebP', 'file')
        image = ImageOps.exif_transpose(image).convert('RGB')
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise invalid('Не удалось прочитать картинку', 'file')
    if square:
        image = ImageOps.fit(image, (max_side, max_side))
    else:
        image.thumbnail((max_side, max_side))
    out = io.BytesIO()
    image.save(out, 'JPEG', quality=85)
    return out.getvalue()


def store(raw, owner_id, max_side, square=False, group_id=None):
    media = Media(owner_id=owner_id, group_id=group_id, content_type='image/jpeg',
                  data=to_jpeg(raw, max_side, square))
    db.session.add(media)
    db.session.flush()
    return media.id


def drop(media_id):
    if media_id:
        Media.query.filter_by(id=media_id).delete()
