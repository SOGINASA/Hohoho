import Foundation

// Данные встроенного демо-сервера. Те же люди и группы, что в веб-моке (frontend/src/mocks/db.ts).
// Хранятся в Application Support: переживают перезапуск, сбрасываются кнопкой в профиле.

struct MUser: Codable {
    var id: String
    var email: String
    var password: String
    var fullName: String
    var avatarOrnament: Int?
    var avatarUrl: String?
    var notificationChannel: String
    var telegramId: String?
}

struct MMessage: Codable {
    var id: String
    var from: String // giver | recipient
    var text: String
    var sentAt: Date
    var clientId: String?
}

struct MConversation: Codable {
    var id: String
    var giverId: String
    var recipientId: String
    var mitten: Int
    var messages: [MMessage]
    var readGiver: Date?
    var readRecipient: Date?
}

struct MItem: Codable {
    var id: String
    var title: String
    var comment: String
    var url: String?
    var imageUrl: String?
    var priceMinor: Int?
    var currency: String?
}

struct MSizes: Codable {
    var clothing: String?
    var shoes: String?
    var ring: String?
}

struct MWishlist: Codable {
    var items: [MItem] = []
    var doNotGift: String = ""
    var interests: String = ""
    var sizes = MSizes()
}

struct MThanks: Codable {
    var text: String
    var photoUrl: String?
    var sentAt: Date
}

struct MExclusion: Codable {
    var id: String
    var userIds: [String]
}

struct MGroup: Codable {
    var id: String
    var name: String
    var budgetMinor: Int
    var currency: String
    var drawAt: Date
    var exchangeAt: Date
    var timezone: String
    var organizerId: String
    var inviteCode: String
    var memberIds: [String]
    var exclusions: [MExclusion] = []
    /// даритель → получатель. Наружу целиком не отдаётся никогда (только после раскрытия).
    var assignments: [String: String]?
    /// статус подарка по дарителю
    var gifts: [String: String] = [:]
    var conversations: [MConversation] = []
    var revealed = false
    var revealVotes: [String] = []
    /// спасибо по получателю
    var thanks: [String: MThanks] = [:]
}

struct MockData: Codable {
    static let version = 2
    var version = MockData.version
    var users: [MUser]
    var groups: [MGroup]
    var wishlists: [String: MWishlist]
    /// Центр уведомлений: какие события человек уже видел
    var notificationsSeen: [String: [Int]]? = nil
}

enum MockIDs {
    static func uid() -> String {
        let alphabet = Array("abcdefghijklmnopqrstuvwxyz0123456789")
        return String((0..<12).map { _ in alphabet.randomElement()! })
    }

    /// 6 символов без похожих: нет 0/O и 1/I/L
    static func inviteCode() -> String {
        let alphabet = Array("ABCDEFGHJKMNPQRSTUVWXYZ23456789")
        return String((0..<6).map { _ in alphabet.randomElement()! })
    }
}

extension MockData {
    static func seed(now: Date = Date()) -> MockData {
        let day: TimeInterval = 86_400
        let users = [
            MUser(id: "u1", email: "aigerim@demo.kz", password: "demo1234", fullName: "Айгерим", avatarOrnament: 1,
                  notificationChannel: "telegram", telegramId: "100001"),
            MUser(id: "u2", email: "boris@demo.kz", password: "demo1234", fullName: "Боря", avatarOrnament: 4,
                  notificationChannel: "email"),
            MUser(id: "u3", email: "vika@demo.kz", password: "demo1234", fullName: "Вика", avatarOrnament: 7,
                  notificationChannel: "email"),
            MUser(id: "u4", email: "gosha@demo.kz", password: "demo1234", fullName: "Гоша", avatarOrnament: nil,
                  notificationChannel: "email"),
        ]
        let office = MGroup(
            id: "g1", name: "Офис, 3 этаж", budgetMinor: 1_000_000, currency: "KZT",
            drawAt: now.addingTimeInterval(3 * day), exchangeAt: now.addingTimeInterval(9 * day),
            timezone: "Asia/Almaty", organizerId: "u1", inviteCode: "K7MQX4", memberIds: ["u1", "u2", "u3", "u4"]
        )
        // Вторая группа: жеребьёвка прошла, день вручения уже сегодня — можно раскрывать пары
        var family = MGroup(
            id: "g2", name: "Семья", budgetMinor: 2_000_000, currency: "KZT",
            drawAt: now.addingTimeInterval(-12 * day), exchangeAt: now.addingTimeInterval(-2 * 3600),
            timezone: "Asia/Almaty", organizerId: "u1", inviteCode: "F4MLY8", memberIds: ["u1", "u2", "u3"]
        )
        family.assignments = ["u1": "u2", "u2": "u3", "u3": "u1"]
        family.gifts = ["u1": "received", "u2": "purchased", "u3": "received"]
        family.conversations = [
            MConversation(id: "c-g2-1", giverId: "u1", recipientId: "u2", mitten: 3, messages: []),
            MConversation(id: "c-g2-2", giverId: "u2", recipientId: "u3", mitten: 5, messages: []),
            MConversation(id: "c-g2-3", giverId: "u3", recipientId: "u1", mitten: 1, messages: []),
        ]
        family.revealVotes = ["u2"]
        family.thanks = [
            "u2": MThanks(text: "Настолка — огонь, уже сыграли три партии. Спасибо!", photoUrl: nil,
                          sentAt: now.addingTimeInterval(-3600)),
        ]
        return MockData(
            users: users,
            groups: [office, family],
            wishlists: [
                "g1:u2": MWishlist(
                    items: [
                        MItem(id: "w1", title: "Настолка для двоих", comment: "Что-нибудь вроде «Каркассона», но короче",
                              url: "https://kaspi.kz/shop/p/karkasson-100000/"),
                        MItem(id: "w2", title: "Хороший чай", comment: "Пуэр или улун, без ароматизаторов"),
                    ],
                    doNotGift: "свечи, носки с оленями",
                    interests: "настолки, походы, чай",
                    sizes: MSizes(clothing: "L", shoes: "43")
                ),
                "g1:u3": MWishlist(
                    items: [MItem(id: "w3", title: "Скетчбук A5", comment: "Плотная бумага, для маркеров")],
                    doNotGift: "сладкое",
                    sizes: MSizes(clothing: "S")
                ),
            ]
        )
    }
}

/// Хранилище демо-сервера: один замок на все запросы, запись на диск после изменений
final class MockStore: @unchecked Sendable {
    static let shared = MockStore()
    private let lock = NSLock()
    private var data: MockData
    private let file: URL

    private init() {
        let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        file = folder.appendingPathComponent("hohoho-demo.json")
        if let raw = try? Data(contentsOf: file), let saved = try? JSONDecoder().decode(MockData.self, from: raw),
           saved.version == MockData.version {
            data = saved
        } else {
            data = .seed()
        }
    }

    /// Выполнить обработчик под замком. Изменения сохраняются на диск.
    func transaction<T>(_ body: (inout MockData) -> T) -> T {
        lock.lock()
        defer { lock.unlock() }
        let result = body(&data)
        if let raw = try? JSONEncoder().encode(data) { try? raw.write(to: file, options: .atomic) }
        return result
    }

    func reset() { transaction { $0 = .seed() } }
}
