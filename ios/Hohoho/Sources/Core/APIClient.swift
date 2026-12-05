import Foundation
import Security

/// Ошибка API. `message` уже по-человечески и по-русски: его можно показать как есть.
struct APIError: LocalizedError, Equatable {
    var status: Int
    var code: String?
    var message: String
    var errorDescription: String? { message }

    static let network = APIError(status: 0, code: "network", message: "Нет связи с сервером")
    static let unauthorized = APIError(status: 401, code: "unauthorized", message: "Сессия закончилась, войди ещё раз")
}

extension Error {
    /// Текст для человека: сообщение сервера или запасная фраза
    func userMessage(_ fallback: String = "Что-то пошло не так. Попробуй ещё раз.") -> String {
        if let api = self as? APIError { return api.message }
        if let validation = self as? ValidationMessage { return validation.text }
        return fallback
    }
}

/// Refresh-токен переживает перезапуск, поэтому лежит в Keychain. Access-токен — только в памяти.
enum TokenStore {
    private static let service = "kz.hohoho.app"
    private static let account = "refresh"

    static var refresh: String? {
        get {
            var result: AnyObject?
            let query: [String: Any] = [
                kSecClass as String: kSecClassGenericPassword,
                kSecAttrService as String: service,
                kSecAttrAccount as String: account,
                kSecReturnData as String: true,
            ]
            guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
                  let data = result as? Data else { return nil }
            return String(data: data, encoding: .utf8)
        }
        set {
            let query: [String: Any] = [
                kSecClass as String: kSecClassGenericPassword,
                kSecAttrService as String: service,
                kSecAttrAccount as String: account,
            ]
            SecItemDelete(query as CFDictionary)
            guard let newValue, let data = newValue.data(using: .utf8) else { return }
            var attributes = query
            attributes[kSecValueData as String] = data
            attributes[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
            SecItemAdd(attributes as CFDictionary, nil)
        }
    }
}

/// Куда ходит приложение: встроенный демо-сервер или настоящий Flask
struct ServerConfig: Equatable {
    static let demoBase = URL(string: "https://demo.hohoho.local/api")!
    /// Рабочий сервер
    static let defaultServer = "https://foodtrack.beast-inside.kz/api"

    var useDemo: Bool
    var serverURL: String

    var baseURL: URL { useDemo ? Self.demoBase : (URL(string: serverURL) ?? Self.demoBase) }

    static func load() -> ServerConfig {
        let defaults = UserDefaults.standard
        return ServerConfig(
            useDemo: defaults.object(forKey: "api.useDemo") as? Bool ?? false,
            serverURL: defaults.string(forKey: "api.url") ?? defaultServer
        )
    }

    func save() {
        UserDefaults.standard.set(useDemo, forKey: "api.useDemo")
        UserDefaults.standard.set(serverURL, forKey: "api.url")
    }
}

/// Сервер отдаёт картинки путём вида /api/media/…, достраиваем до полного адреса
enum MediaURL {
    nonisolated(unsafe) static var base: URL = URL(string: ServerConfig.defaultServer)!

    static func resolve(_ raw: String) -> URL? {
        if raw.hasPrefix("http://") || raw.hasPrefix("https://") { return URL(string: raw) }
        guard raw.hasPrefix("/"), var components = URLComponents(url: base, resolvingAgainstBaseURL: false) else {
            return URL(string: raw)
        }
        components.path = raw
        components.query = nil
        return components.url
    }
}

struct MultipartFile {
    var field: String
    var filename: String
    var mimeType: String
    var data: Data
}

final class APIClient: @unchecked Sendable {
    private let session: URLSession
    private let lock = NSLock()
    private var accessToken: String?
    private var refreshTask: Task<Bool, Never>?
    let baseURL: URL
    /// Сессия окончательно истекла: приложение возвращается на вход
    var onSessionExpired: (@Sendable () -> Void)?

    init(config: ServerConfig) {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = 20
        if config.useDemo { configuration.protocolClasses = [MockServer.self] }
        session = URLSession(configuration: configuration)
        baseURL = config.baseURL
    }

    static let decoder: JSONDecoder = {
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        return decoder
    }()
    static let encoder: JSONEncoder = {
        let encoder = JSONEncoder()
        encoder.keyEncodingStrategy = .convertToSnakeCase
        return encoder
    }()

    var hasSession: Bool { TokenStore.refresh != nil }

    func setTokens(access: String?, refresh: String?) {
        lock.withLock { accessToken = access }
        TokenStore.refresh = refresh
    }

    func clearTokens() { setTokens(access: nil, refresh: nil) }

    // MARK: Запросы

    enum Body {
        case none
        case json(Encodable)
        case multipart(fields: [String: String], files: [MultipartFile])
    }

    func send<T: Decodable>(
        _ method: String, _ path: String, body: Body = .none, anonymous: Bool = false, as type: T.Type = T.self
    ) async throws -> T {
        let data = try await raw(method, path, body: body, anonymous: anonymous)
        do {
            return try Self.decoder.decode(T.self, from: data)
        } catch {
            throw APIError(status: 0, code: "decoding", message: "Сервер ответил не так, как мы ждали")
        }
    }

    /// Запрос без тела ответа (204)
    func perform(_ method: String, _ path: String, body: Body = .none) async throws {
        _ = try await raw(method, path, body: body, anonymous: false)
    }

    private func raw(_ method: String, _ path: String, body: Body, anonymous: Bool) async throws -> Data {
        var (data, response) = try await transport(method, path, body: body, anonymous: anonymous)
        if response.statusCode == 401 && !anonymous {
            if await refreshAccess() {
                (data, response) = try await transport(method, path, body: body, anonymous: anonymous)
            }
            if response.statusCode == 401 {
                clearTokens()
                onSessionExpired?()
                throw APIError.unauthorized
            }
        }
        guard (200..<300).contains(response.statusCode) else { throw Self.error(from: data, status: response.statusCode) }
        return data
    }

    private func transport(_ method: String, _ path: String, body: Body, anonymous: Bool) async throws
        -> (Data, HTTPURLResponse)
    {
        var request = URLRequest(url: URL(string: baseURL.absoluteString + path)!)
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if !anonymous, let token = lock.withLock({ accessToken }) {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        switch body {
        case .none: break
        case let .json(value):
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try Self.encoder.encode(AnyEncodable(value))
        case let .multipart(fields, files):
            let boundary = "hohoho-\(UUID().uuidString)"
            request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")
            request.httpBody = Self.multipart(fields: fields, files: files, boundary: boundary)
        }
        do {
            let (data, response) = try await session.data(for: request)
            guard let http = response as? HTTPURLResponse else { throw APIError.network }
            return (data, http)
        } catch let error as APIError {
            throw error
        } catch {
            if (error as? URLError)?.code == .cancelled { throw CancellationError() }
            throw APIError.network
        }
    }

    /// POST /auth/refresh с refresh-токеном в заголовке. Одновременные 401 ждут один запрос.
    private func refreshAccess() async -> Bool {
        let task: Task<Bool, Never> = lock.withLock {
            if let running = refreshTask { return running }
            let created = Task { [weak self] () -> Bool in
                guard let self, let refresh = TokenStore.refresh else { return false }
                var request = URLRequest(url: URL(string: self.baseURL.absoluteString + "/auth/refresh")!)
                request.httpMethod = "POST"
                request.setValue("Bearer \(refresh)", forHTTPHeaderField: "Authorization")
                guard let (data, response) = try? await self.session.data(for: request),
                      (response as? HTTPURLResponse)?.statusCode == 200,
                      let decoded = try? Self.decoder.decode(AccessOnly.self, from: data)
                else { return false }
                self.lock.withLock { self.accessToken = decoded.accessToken }
                return true
            }
            refreshTask = created
            return created
        }
        let result = await task.value
        lock.withLock { refreshTask = nil }
        return result
    }

    private struct AccessOnly: Decodable { var accessToken: String }
    private struct ErrorBody: Decodable { var error: String?; var message: String?; var code: String? }

    static func error(from data: Data, status: Int) -> APIError {
        let body = try? decoder.decode(ErrorBody.self, from: data)
        let fallback = status >= 500 ? "Сервер сейчас не отвечает. Попробуй чуть позже." : "Что-то пошло не так"
        return APIError(status: status, code: body?.code, message: body?.error ?? body?.message ?? fallback)
    }

    private static func multipart(fields: [String: String], files: [MultipartFile], boundary: String) -> Data {
        var data = Data()
        let line = "\r\n"
        for (name, value) in fields {
            data.append("--\(boundary)\(line)Content-Disposition: form-data; name=\"\(name)\"\(line)\(line)\(value)\(line)")
        }
        for file in files {
            data.append("--\(boundary)\(line)")
            data.append("Content-Disposition: form-data; name=\"\(file.field)\"; filename=\"\(file.filename)\"\(line)")
            data.append("Content-Type: \(file.mimeType)\(line)\(line)")
            data.append(file.data)
            data.append(line)
        }
        data.append("--\(boundary)--\(line)")
        return data
    }
}

private struct AnyEncodable: Encodable {
    let value: Encodable
    init(_ value: Encodable) { self.value = value }
    func encode(to encoder: Encoder) throws { try value.encode(to: encoder) }
}

extension Data {
    mutating func append(_ string: String) { append(Data(string.utf8)) }
}
