import Foundation

enum Currency: String, Codable, CaseIterable, Identifiable {
    case KZT, RUB, USD
    var id: String { rawValue }
    var symbol: String {
        switch self {
        case .KZT: "₸"
        case .RUB: "₽"
        case .USD: "$"
        }
    }

    /// Быстрые суммы бюджета, как чипы в вебе (в основных единицах)
    var presets: [Int] {
        switch self {
        case .KZT: [3_000, 5_000, 10_000, 15_000]
        case .RUB: [500, 1_000, 2_000, 3_000]
        case .USD: [10, 20, 30, 50]
        }
    }
}

struct Money: Hashable {
    var amountMinor: Int
    var currency: Currency

    /// «10 000 ₸» — неразрывные пробелы, без копеек, если их нет
    var formatted: String {
        let major = Double(amountMinor) / 100
        let formatter = NumberFormatter()
        formatter.locale = Locale(identifier: "ru_RU")
        formatter.numberStyle = .decimal
        formatter.maximumFractionDigits = amountMinor % 100 == 0 ? 0 : 2
        formatter.minimumFractionDigits = formatter.maximumFractionDigits
        let number = formatter.string(from: NSNumber(value: major)) ?? "\(major)"
        return number.replacingOccurrences(of: " ", with: "\u{00A0}") + "\u{00A0}" + currency.symbol
    }

    var budget: String { "до\u{00A0}" + formatted }
}

/// Русские склонения: 1 участник, 2 участника, 5 участников
func plural(_ count: Int, _ one: String, _ few: String, _ many: String, withNumber: Bool = true) -> String {
    let mod10 = count % 10, mod100 = count % 100
    let word: String
    if mod10 == 1 && mod100 != 11 { word = one }
    else if (2...4).contains(mod10) && !(12...14).contains(mod100) { word = few }
    else { word = many }
    return withNumber ? "\(count.formatted(.number.locale(Locale(identifier: "ru_RU")))) \(word)" : word
}

enum DateParsing {
    private static let withFraction: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()
    private static let plain: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime]
        return formatter
    }()

    static func parse(_ value: String?) -> Date? {
        guard let value else { return nil }
        return withFraction.date(from: value) ?? plain.date(from: value)
    }

    static func string(_ date: Date) -> String { withFraction.string(from: date) }
}

enum DateText {
    static let ru = Locale(identifier: "ru_RU")

    private static func calendar(_ timezone: String?) -> Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: timezone ?? "") ?? .current
        calendar.locale = ru
        return calendar
    }

    /// «14 декабря, сб»
    static func human(_ date: Date, timezone: String? = nil) -> String {
        let formatter = DateFormatter()
        formatter.locale = ru
        formatter.timeZone = TimeZone(identifier: timezone ?? "") ?? .current
        formatter.dateFormat = "d MMMM, EEEEEE"
        return formatter.string(from: date)
    }

    /// «14 дек.»
    static func short(_ date: Date) -> String {
        date.formatted(.dateTime.day().month(.abbreviated).locale(ru))
    }

    static func time(_ date: Date) -> String {
        date.formatted(.dateTime.hour().minute().locale(ru))
    }

    /// Сколько календарных дней до даты в часовом поясе группы. 0 — сегодня, меньше нуля — прошло.
    static func daysUntil(_ date: Date, timezone: String? = nil) -> Int {
        let calendar = calendar(timezone)
        let from = calendar.startOfDay(for: Date())
        let to = calendar.startOfDay(for: date)
        return calendar.dateComponents([.day], from: from, to: to).day ?? 0
    }

    static func relativeDays(_ date: Date, timezone: String? = nil) -> String {
        let days = daysUntil(date, timezone: timezone)
        switch days {
        case 0: return "сегодня"
        case 1: return "завтра"
        case 2: return "послезавтра"
        case let value where value < 0: return "прошло"
        default: return "через " + plural(days, "день", "дня", "дней")
        }
    }
}

/// Код приглашения двумя тройками: K7M-QX4
func formatInviteCode(_ code: String) -> String {
    code.count == 6 ? "\(code.prefix(3))-\(code.suffix(3))" : code
}

/// Проверка ссылки для удобства ввода. Настоящую проверку (SSRF) делает сервер.
func validatePublicURL(_ raw: String) -> Result<URL, ValidationMessage> {
    let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else { return .failure("Вставь ссылку") }
    let withScheme = trimmed.range(of: "^https?://", options: [.regularExpression, .caseInsensitive]) != nil
        ? trimmed : "https://\(trimmed)"
    guard trimmed.rangeOfCharacter(from: .whitespaces) == nil,
          let url = URL(string: withScheme), let host = url.host, host.contains("."), host != "localhost",
          ["http", "https"].contains(url.scheme?.lowercased() ?? "")
    else { return .failure("Это не похоже на ссылку") }
    return .success(url)
}

func shopDomain(_ raw: String) -> String? {
    guard case let .success(url) = validatePublicURL(raw), let host = url.host else { return nil }
    return host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
}

struct ValidationMessage: Error, ExpressibleByStringLiteral, Equatable {
    let text: String
    init(stringLiteral value: String) { text = value }
    init(_ text: String) { self.text = text }
}
