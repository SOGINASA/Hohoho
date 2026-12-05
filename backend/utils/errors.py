"""Ошибки API в формате контракта: {error, code?, details?}."""


class ApiError(Exception):
    def __init__(self, status, message, code=None, details=None):
        super().__init__(message)
        self.status = status
        self.message = message
        self.code = code
        self.details = details

    def to_body(self):
        body = {'error': self.message}
        if self.code:
            body['code'] = self.code
        if self.details:
            body['details'] = self.details
        return body


def invalid(message, field=None):
    return ApiError(400, message, 'validation', {field: message} if field else None)


def forbidden(message):
    return ApiError(403, message, 'forbidden')


def not_found(message):
    return ApiError(404, message, 'not_found')


def conflict(message, code='conflict'):
    return ApiError(409, message, code)
