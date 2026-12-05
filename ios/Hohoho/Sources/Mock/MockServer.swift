import Foundation

/// Встроенный демо-сервер: перехватывает запросы URLSession к demo.hohoho.local и отвечает
/// ровно тем же JSON, что описан в контракте API. Так приложение работает без бэкенда,
/// а код экранов ничем не отличается от работы с настоящим сервером.
final class MockServer: URLProtocol {
    override class func canInit(with request: URLRequest) -> Bool {
        request.url?.host == ServerConfig.demoBase.host
    }

    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        let request = self.request
        let body = Self.readBody(request)
        // Задержка как у настоящего сервера: видно спиннеры и анимации ожидания
        let path = request.url?.path ?? ""
        let slow = path.hasSuffix("/draw") || path.hasSuffix("/gift-assessment")
        let delay = MockRouter.instantResponses ? 0 : (slow ? 0.9 : 0.18 + Double.random(in: 0...0.2))
        DispatchQueue.global().asyncAfter(deadline: .now() + delay) { [weak self] in
            guard let self else { return }
            let response = MockRouter.handle(request: request, body: body)
            let http = HTTPURLResponse(
                url: request.url!, statusCode: response.status, httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": "application/json"]
            )!
            self.client?.urlProtocol(self, didReceive: http, cacheStoragePolicy: .notAllowed)
            if let data = response.data { self.client?.urlProtocol(self, didLoad: data) }
            self.client?.urlProtocolDidFinishLoading(self)
        }
    }

    override func stopLoading() {}

    /// URLSession передаёт тело через поток, а не httpBody
    private static func readBody(_ request: URLRequest) -> Data {
        if let body = request.httpBody { return body }
        guard let stream = request.httpBodyStream else { return Data() }
        stream.open()
        defer { stream.close() }
        var data = Data()
        var buffer = [UInt8](repeating: 0, count: 16_384)
        while stream.hasBytesAvailable {
            let read = stream.read(&buffer, maxLength: buffer.count)
            if read <= 0 { break }
            data.append(buffer, count: read)
        }
        return data
    }
}

struct MockResponse {
    var status: Int
    var data: Data?

    static func json(_ object: Any, status: Int = 200) -> MockResponse {
        MockResponse(status: status, data: try? JSONSerialization.data(withJSONObject: object))
    }

    static func fail(_ status: Int, _ message: String, _ code: String? = nil) -> MockResponse {
        var body: [String: Any] = ["error": message]
        if let code { body["code"] = code }
        return json(body, status: status)
    }

    static let noContent = MockResponse(status: 204, data: nil)
}

/// Разобранный запрос: метод, части пути после /api, заголовки и тело
struct MockRequest {
    var method: String
    var parts: [String]
    var authorization: String?
    var contentType: String?
    var body: Data

    var json: [String: Any] {
        (try? JSONSerialization.jsonObject(with: body)) as? [String: Any] ?? [:]
    }

    /// multipart/form-data: текстовые поля и файлы
    var form: (fields: [String: String], files: [String: (data: Data, type: String)]) {
        guard let contentType, let range = contentType.range(of: "boundary=") else { return ([:], [:]) }
        let boundary = "--" + contentType[range.upperBound...].trimmingCharacters(in: .whitespaces)
        var fields: [String: String] = [:]
        var files: [String: (Data, String)] = [:]
        let separator = Data(boundary.utf8)
        let headerEnd = Data("\r\n\r\n".utf8)
        var cursor = body.startIndex
        var chunks: [Data] = []
        while let found = body.range(of: separator, in: cursor..<body.endIndex) {
            if cursor < found.lowerBound { chunks.append(body[cursor..<found.lowerBound]) }
            cursor = found.upperBound
        }
        for chunk in chunks {
            guard let split = chunk.range(of: headerEnd) else { continue }
            let headers = String(decoding: chunk[chunk.startIndex..<split.lowerBound], as: UTF8.self)
            var content = chunk[split.upperBound..<chunk.endIndex]
            if content.suffix(2) == Data("\r\n".utf8) { content = content.dropLast(2) }
            guard let nameRange = headers.range(of: "name=\""),
                  let nameEnd = headers[nameRange.upperBound...].firstIndex(of: "\"") else { continue }
            let name = String(headers[nameRange.upperBound..<nameEnd])
            if headers.contains("filename=") {
                let type = headers.components(separatedBy: "Content-Type:").last?
                    .trimmingCharacters(in: .whitespacesAndNewlines) ?? "application/octet-stream"
                files[name] = (Data(content), type)
            } else {
                fields[name] = String(decoding: content, as: UTF8.self)
            }
        }
        return (fields, files)
    }
}

enum MockRouter {
    /// В тестах ответы мгновенные
    nonisolated(unsafe) static var instantResponses = false

    static func handle(request: URLRequest, body: Data) -> MockResponse {
        guard let url = request.url else { return .fail(400, "Нет адреса") }
        var parts = url.path.split(separator: "/").map(String.init)
        if parts.first == "api" { parts.removeFirst() }
        let parsed = MockRequest(
            method: request.httpMethod ?? "GET", parts: parts,
            authorization: request.value(forHTTPHeaderField: "Authorization"),
            contentType: request.value(forHTTPHeaderField: "Content-Type"), body: body
        )
        return MockStore.shared.transaction { db in
            var handlers = MockHandlers(db: db, request: parsed)
            let response = handlers.route()
            db = handlers.db
            return response
        }
    }
}
