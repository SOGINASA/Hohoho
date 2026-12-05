import Foundation

// Модели повторяют контракт API (frontend/docs/api-contract.md).
// JSON в snake_case, декодер переводит в camelCase сам. Деньги — в минимальных единицах.

enum NotificationChannel: String, Codable, CaseIterable, Identifiable {
    case email, telegram, none
    var id: String { rawValue }
    var title: String {
        switch self {
        case .email: "Почта"
        case .telegram: "Telegram"
        case .none: "Не присылать"
        }
    }
    var subtitle: String {
        switch self {
        case .email: "Письмо о жеребьёвке, новых сообщениях и за 3 дня до вручения"
        case .telegram: "То же самое, но сообщением от бота"
        case .none: "Буду сам заходить и проверять"
        }
    }
}

struct User: Codable, Equatable, Identifiable {
    var id: String
    var email: String?
    var fullName: String?
    var nickname: String?
    var avatarOrnament: Int?
    var avatarUrl: String?
    var notificationChannel: NotificationChannel?
    var telegramConnected: Bool?

    var displayName: String {
        if let name = fullName, !name.isEmpty { return name }
        if let nickname, !nickname.isEmpty { return nickname }
        return email?.components(separatedBy: "@").first ?? "Без имени"
    }
    var channel: NotificationChannel { notificationChannel ?? .email }
    var isTelegramConnected: Bool { telegramConnected ?? false }

    enum CodingKeys: String, CodingKey {
        case id, email, fullName, nickname, avatarOrnament, avatarUrl, notificationChannel, telegramConnected
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        // Flask отдаёт id числом, мок — строкой
        if let number = try? container.decode(Int.self, forKey: .id) { id = String(number) }
        else { id = try container.decode(String.self, forKey: .id) }
        email = try container.decodeIfPresent(String.self, forKey: .email)
        fullName = try container.decodeIfPresent(String.self, forKey: .fullName)
        nickname = try container.decodeIfPresent(String.self, forKey: .nickname)
        avatarOrnament = try container.decodeIfPresent(Int.self, forKey: .avatarOrnament)
        avatarUrl = try container.decodeIfPresent(String.self, forKey: .avatarUrl)
        notificationChannel = try container.decodeIfPresent(NotificationChannel.self, forKey: .notificationChannel)
        telegramConnected = try container.decodeIfPresent(Bool.self, forKey: .telegramConnected)
    }
}

struct AuthResponse: Decodable {
    var user: User
    var accessToken: String
    var refreshToken: String
}

enum GroupPhase: String, Codable {
    case gathering, drawn, exchanged, archived
    var label: String {
        switch self {
        case .gathering: "Собираемся"
        case .drawn: "Дарим"
        case .exchanged: "Вручили"
        case .archived: "Архив"
        }
    }
}

enum GroupRole: String, Codable { case organizer, member }

struct RevealState: Codable, Equatable {
    var revealed: Bool
    var available: Bool
    var votes: Int
    var myVote: Bool
    static let none = RevealState(revealed: false, available: false, votes: 0, myVote: false)
}

struct Group: Codable, Identifiable, Equatable, Hashable {
    var id: String
    var name: String
    var budgetMinor: Int
    var currency: Currency
    var drawAt: String
    var exchangeAt: String
    var timezone: String
    var phase: GroupPhase
    var myRole: GroupRole
    var memberCount: Int
    var inviteCode: String
    var organizerName: String
    var myWishlistFilled: Bool
    var reveal: RevealState?

    var budget: Money { Money(amountMinor: budgetMinor, currency: currency) }
    var isOrganizer: Bool { myRole == .organizer }
    var drawDate: Date { DateParsing.parse(drawAt) ?? .now }
    var exchangeDate: Date { DateParsing.parse(exchangeAt) ?? .now }
    var revealState: RevealState { reveal ?? .none }
    var isGathering: Bool { phase == .gathering }

    static func == (lhs: Group, rhs: Group) -> Bool {
        lhs.id == rhs.id && lhs.name == rhs.name && lhs.phase == rhs.phase && lhs.memberCount == rhs.memberCount
            && lhs.myWishlistFilled == rhs.myWishlistFilled && lhs.reveal == rhs.reveal
            && lhs.budgetMinor == rhs.budgetMinor && lhs.drawAt == rhs.drawAt && lhs.exchangeAt == rhs.exchangeAt
    }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }
}

struct Invitation: Codable {
    var groupId: String
    var groupName: String
    var organizerName: String
    var budgetMinor: Int
    var currency: Currency
    var drawAt: String
    var exchangeAt: String
    var memberCount: Int
    var joinable: Bool
    var alreadyMember: Bool
    var budget: Money { Money(amountMinor: budgetMinor, currency: currency) }
}

struct Member: Codable, Identifiable, Equatable {
    var userId: String
    var displayName: String
    var avatarOrnament: Int?
    var avatarUrl: String?
    var role: GroupRole
    var wishlistFilled: Bool
    var isMe: Bool
    var id: String { userId }
}

struct GroupProgress: Codable, Equatable {
    var total: Int
    var purchased: Int
    var received: Int
    var updatedAt: String
}

struct Exclusion: Codable, Identifiable, Equatable {
    var id: String
    var userIds: [String]
}

struct Sizes: Codable, Equatable {
    var clothing: String?
    var shoes: String?
    var ring: String?
}

struct WishlistItem: Codable, Identifiable, Equatable {
    var id: String
    var title: String
    var comment: String
    var url: String?
    var imageUrl: String?
    var priceMinor: Int?
    var currency: Currency?

    var price: Money? {
        guard let priceMinor, priceMinor > 0, let currency else { return nil }
        return Money(amountMinor: priceMinor, currency: currency)
    }
}

struct Wishlist: Codable, Equatable {
    var items: [WishlistItem]
    var doNotGift: String
    var interests: String?
    var sizes: Sizes

    var interestsText: String { interests ?? "" }
    var doNotGiftList: [String] {
        doNotGift.components(separatedBy: CharacterSet(charactersIn: ",;\n"))
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
    }
    var isEmpty: Bool {
        items.isEmpty && doNotGift.trimmingCharacters(in: .whitespaces).isEmpty
            && interestsText.trimmingCharacters(in: .whitespaces).isEmpty
            && sizes.clothing == nil && sizes.shoes == nil && sizes.ring == nil
    }
}

struct Recipient: Codable {
    var displayName: String
    var avatarOrnament: Int?
    var avatarUrl: String?
    var wishlist: Wishlist
}

enum GiftStatus: String, Codable {
    case pending, purchased, received

    func label(outgoing: Bool) -> String {
        switch (self, outgoing) {
        case (.pending, true): "Ещё ищу"
        case (.purchased, true): "Куплено"
        case (.received, true): "Получили"
        case (.pending, false): "Санта ещё выбирает"
        case (.purchased, false): "Санта уже купил"
        case (.received, false): "Получено"
        }
    }
}

struct Thanks: Codable, Equatable {
    var text: String
    var photoUrl: String?
    var sentAt: String
}

struct GiftStatuses: Codable, Equatable {
    var outgoing: GiftStatus
    var incoming: GiftStatus
    var thanksReceived: Thanks?
    var thanksSent: Thanks?
}

enum ConversationRole: String, Codable { case giver, recipient }

struct Conversation: Codable, Identifiable, Equatable {
    var id: String
    var myRole: ConversationRole
    var counterpartName: String?
    var mitten: Int
    var unreadCount: Int
    var lastMessageAt: String?
}

struct Message: Codable, Identifiable, Equatable {
    var id: String
    var mine: Bool
    var text: String
    var sentAt: String
    var clientId: String?
}

struct RevealPerson: Codable, Equatable {
    var userId: String
    var displayName: String
    var avatarOrnament: Int?
    var avatarUrl: String?
}

struct RevealPair: Codable, Identifiable, Equatable {
    var giver: RevealPerson
    var recipient: RevealPerson
    var giftStatus: GiftStatus
    var thanks: Thanks?
    var id: String { giver.userId }

    /// Цепочкой: следующий даритель — тот, кому дарил предыдущий
    static func chain(_ pairs: [RevealPair]) -> [RevealPair] {
        let byGiver = Dictionary(pairs.map { ($0.giver.userId, $0) }, uniquingKeysWith: { first, _ in first })
        var seen = Set<String>()
        var ordered: [RevealPair] = []
        for start in pairs {
            var current: RevealPair? = start
            while let pair = current, !seen.contains(pair.giver.userId) {
                seen.insert(pair.giver.userId)
                ordered.append(pair)
                current = byGiver[pair.recipient.userId]
            }
        }
        return ordered
    }
}

struct LinkPreview: Codable, Equatable {
    var title: String?
    var priceMinor: Int?
    var currency: Currency?
    var imageUrl: String?
    var site: String?
}

struct TelegramLink: Codable {
    var url: String
    var expiresAt: String
}

enum AssessmentVerdict: String, Codable {
    case good, maybe, risky
    var title: String {
        switch self {
        case .good: "Хорошая идея"
        case .maybe: "Может зайти"
        case .risky: "Рискованно"
        }
    }
}

struct AssessmentReason: Codable, Hashable {
    enum Kind: String, Codable { case match, conflict, budget, note }
    var kind: Kind
    var text: String
}

struct Assessment: Codable {
    var score: Int
    var verdict: AssessmentVerdict
    var reasons: [AssessmentReason]
    var limitations: String?
}

// MARK: Центр уведомлений

struct AppNotification: Codable, Identifiable, Equatable {
    var id: Int
    var kind: String
    var text: String
    var groupId: String?
    var groupName: String?
    var createdAt: String
    var unread: Bool

    var date: Date { DateParsing.parse(createdAt) ?? .now }

    var systemImage: String {
        switch kind {
        case "draw": "hat.widebrim"
        case "draw_failed": "exclamationmark.triangle"
        case "message_from_santa", "message_from_recipient": "bubble.left.and.bubble.right"
        case "nudge": "list.bullet.rectangle"
        case "thanks": "gift"
        case "exchange": "calendar"
        default: "bell"
        }
    }

    /// Куда ведёт нажатие: диалог с Сантой, с тем, кому даришь, или сама группа
    var path: String? {
        guard let groupId else { return nil }
        switch kind {
        case "message_from_santa": return "/groups/\(groupId)/chat?with=santa"
        case "message_from_recipient": return "/groups/\(groupId)/chat?with=recipient"
        default: return "/groups/\(groupId)"
        }
    }
}

struct NotificationFeed: Codable, Equatable {
    var notifications: [AppNotification]
    var unreadCount: Int
}
