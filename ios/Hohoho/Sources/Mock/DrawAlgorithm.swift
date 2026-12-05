import Foundation

/// Жеребьёвка с исключениями — та же, что в веб-моке (frontend/src/mocks/draw.ts).
/// Каждый дарит ровно одному и получает ровно от одного, никто не дарит себе,
/// люди из одной связки-исключения не дарят друг другу. Настоящую жеребьёвку делает бэкенд.
enum DrawAlgorithm {
    enum Result: Equatable {
        case ok([String: String])
        case impossible(String)
    }

    static func run(
        members: [String], exclusions: [[String]], names: [String: String],
        random: inout some RandomNumberGenerator
    ) -> Result {
        guard members.count >= 3 else { return .impossible("Нужно хотя бы трое, иначе все всё поймут.") }

        var blocked: [String: Set<String>] = Dictionary(uniqueKeysWithValues: members.map { ($0, [$0]) })
        for group in exclusions {
            for a in group { for b in group { blocked[a]?.insert(b) } }
        }
        func allowed(_ giver: String) -> [String] { members.filter { !(blocked[giver]?.contains($0) ?? false) } }

        for id in members where allowed(id).isEmpty {
            let group = exclusions.first { $0.contains(id) } ?? [id]
            return .impossible(impossibleText(group: group, members: members, names: names))
        }

        let order = members.shuffled(using: &random).sorted { allowed($0).count < allowed($1).count }
        var taken = Set<String>()
        var pairs: [String: String] = [:]

        func assign(_ index: Int) -> Bool {
            if index == order.count { return true }
            let giver = order[index]
            for recipient in allowed(giver).shuffled(using: &random) where !taken.contains(recipient) {
                taken.insert(recipient)
                pairs[giver] = recipient
                if assign(index + 1) { return true }
                taken.remove(recipient)
                pairs[giver] = nil
            }
            return false
        }

        if assign(0) { return .ok(pairs) }
        let biggest = exclusions.max { $0.count < $1.count } ?? []
        return .impossible(impossibleText(group: biggest, members: members, names: names))
    }

    static func run(members: [String], exclusions: [[String]], names: [String: String]) -> Result {
        var generator = SystemRandomNumberGenerator()
        return run(members: members, exclusions: exclusions, names: names, random: &generator)
    }

    private static func impossibleText(group: [String], members: [String], names: [String: String]) -> String {
        let inGroup = group.map { names[$0] ?? "кто-то" }
        let others = members.filter { !group.contains($0) }.map { names[$0] ?? "кто-то" }
        func list(_ items: [String]) -> String {
            items.count <= 1 ? (items.first ?? "") : items.dropLast().joined(separator: ", ") + " и " + items.last!
        }
        if others.isEmpty { return "Все участники в одной связке — дарить некому. Уберите исключение." }
        let only = others.count == 1 ? "только " : ""
        return "Не получается: \(list(inGroup)) не могут дарить друг другу, а кроме них в группе \(only)\(list(others)). Уберите одно исключение или позовите ещё кого-нибудь."
    }
}
