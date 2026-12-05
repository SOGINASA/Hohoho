from functools import wraps

from flask import jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt, get_current_user


def admin_required(fn):
    """Декоратор — пропускает только администраторов: и по JWT, и по текущей роли в базе."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        user = get_current_user()
        if get_jwt().get('user_type') != 'admin' or user.user_type != 'admin':
            return jsonify({'error': 'Требуются права администратора', 'code': 'forbidden'}), 403
        return fn(*args, **kwargs)
    return wrapper
