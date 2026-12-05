import Foundation

// Все запросы приложения — по контракту frontend/docs/api-contract.md.

private struct UserBox: Decodable { var user: User }
private struct MeBox: Decodable { var data: UserBox }
private struct GroupBox: Decodable { var group: Group }
private struct GroupsBox: Decodable { var groups: [Group] }
private struct InvitationBox: Decodable { var invitation: Invitation }
private struct MembersBox: Decodable { var members: [Member] }
private struct ProgressBox: Decodable { var progress: GroupProgress }
private struct ExclusionsBox: Decodable { var exclusions: [Exclusion] }
private struct WishlistBox: Decodable { var wishlist: Wishlist }
private struct ItemBox: Decodable { var item: WishlistItem }
private struct RecipientBox: Decodable { var recipient: Recipient }
private struct GiftsBox: Decodable { var gifts: GiftStatuses }
private struct ThanksBox: Decodable { var thanks: Thanks }
private struct ConversationsBox: Decodable { var conversations: [Conversation] }
private struct MessagesBox: Decodable { var messages: [Message] }
private struct MessageBox: Decodable { var message: Message }
private struct RevealBox: Decodable { var reveal: RevealState }
private struct PairsBox: Decodable { var pairs: [RevealPair] }
private struct PreviewBox: Decodable { var preview: LinkPreview }
private struct AssessmentBox: Decodable { var assessment: Assessment }
private struct Ignored: Decodable {}
private struct PushConfig: Decodable { var apns: Bool? }

struct GroupInput: Encodable {
    var name: String?
    var budgetMinor: Int?
    var currency: Currency?
    var drawAt: String?
    var exchangeAt: String?
}

struct WishlistItemInput: Encodable, Equatable {
    var title: String
    var comment: String
    /// Пустая строка стирает ссылку
    var url: String
    var imageUrl: String?
    var priceMinor: Int?
    var currency: Currency?
}

struct PreferencesInput: Encodable {
    var doNotGift: String?
    var interests: String?
    var sizes: Sizes?
}

extension APIClient {
    // MARK: Аккаунт

    func signIn(email: String, password: String) async throws -> AuthResponse {
        try await send("POST", "/auth/login", body: .json(["email": email, "password": password]), anonymous: true)
    }

    func signUp(email: String, password: String, fullName: String) async throws -> AuthResponse {
        try await send(
            "POST", "/auth/register",
            body: .json(["email": email, "password": password, "full_name": fullName]), anonymous: true
        )
    }

    func me() async throws -> User { try await send("GET", "/auth/me", as: MeBox.self).data.user }

    func updateProfile(fullName: String? = nil, avatarOrnament: Int? = nil) async throws -> User {
        struct Body: Encodable { var fullName: String?; var avatarOrnament: Int? }
        return try await send(
            "PUT", "/auth/profile", body: .json(Body(fullName: fullName, avatarOrnament: avatarOrnament)),
            as: UserBox.self
        ).user
    }

    func uploadAvatar(_ jpeg: Data) async throws -> User {
        try await send(
            "POST", "/auth/avatar",
            body: .multipart(fields: [:], files: [MultipartFile(field: "file", filename: "avatar.jpg", mimeType: "image/jpeg", data: jpeg)]),
            as: UserBox.self
        ).user
    }

    func setNotifications(_ channel: NotificationChannel) async throws -> User {
        try await send("PUT", "/auth/notifications", body: .json(["notification_channel": channel.rawValue]), as: UserBox.self).user
    }

    func telegramLink() async throws -> TelegramLink { try await send("POST", "/auth/telegram/link") }

    func disconnectTelegram() async throws -> User {
        try await send("DELETE", "/auth/telegram/link", as: UserBox.self).user
    }

    func deactivate() async throws { try await perform("DELETE", "/auth/deactivate") }

    // MARK: Группы

    func groups() async throws -> [Group] { try await send("GET", "/groups", as: GroupsBox.self).groups }
    func group(_ id: String) async throws -> Group { try await send("GET", "/groups/\(id)", as: GroupBox.self).group }

    func createGroup(_ input: GroupInput) async throws -> Group {
        try await send("POST", "/groups", body: .json(input), as: GroupBox.self).group
    }

    func updateGroup(_ id: String, _ input: GroupInput) async throws -> Group {
        try await send("PATCH", "/groups/\(id)", body: .json(input), as: GroupBox.self).group
    }

    func deleteGroup(_ id: String) async throws { try await perform("DELETE", "/groups/\(id)") }

    func invitation(_ code: String) async throws -> Invitation {
        let clean = code.replacingOccurrences(of: "-", with: "").uppercased()
        return try await send("GET", "/invitations/\(clean)", as: InvitationBox.self).invitation
    }

    func join(code: String) async throws -> Group {
        try await send("POST", "/groups/join", body: .json(["code": code]), as: GroupBox.self).group
    }

    func members(_ groupId: String) async throws -> [Member] {
        try await send("GET", "/groups/\(groupId)/members", as: MembersBox.self).members
    }

    func nudge(_ groupId: String, userId: String) async throws {
        try await perform("POST", "/groups/\(groupId)/members/\(userId)/nudge")
    }

    func progress(_ groupId: String) async throws -> GroupProgress {
        try await send("GET", "/groups/\(groupId)/progress", as: ProgressBox.self).progress
    }

    func exclusions(_ groupId: String) async throws -> [Exclusion] {
        try await send("GET", "/groups/\(groupId)/exclusions", as: ExclusionsBox.self).exclusions
    }

    func saveExclusions(_ groupId: String, _ groups: [[String]]) async throws -> [Exclusion] {
        struct Entry: Encodable { var userIds: [String] }
        struct Body: Encodable { var exclusions: [Entry] }
        return try await send(
            "PUT", "/groups/\(groupId)/exclusions", body: .json(Body(exclusions: groups.map(Entry.init))),
            as: ExclusionsBox.self
        ).exclusions
    }

    // MARK: Жеребьёвка и получатель

    func runDraw(_ groupId: String) async throws -> Group {
        try await send("POST", "/groups/\(groupId)/draw", as: GroupBox.self).group
    }

    func recipient(_ groupId: String) async throws -> Recipient {
        try await send("GET", "/groups/\(groupId)/recipient", as: RecipientBox.self).recipient
    }

    // MARK: Вишлист

    func wishlist(_ groupId: String) async throws -> Wishlist {
        try await send("GET", "/groups/\(groupId)/wishlist", as: WishlistBox.self).wishlist
    }

    func addItem(_ groupId: String, _ input: WishlistItemInput) async throws -> WishlistItem {
        try await send("POST", "/groups/\(groupId)/wishlist/items", body: .json(input), as: ItemBox.self).item
    }

    func updateItem(_ groupId: String, _ itemId: String, _ input: WishlistItemInput) async throws -> WishlistItem {
        try await send("PATCH", "/groups/\(groupId)/wishlist/items/\(itemId)", body: .json(input), as: ItemBox.self).item
    }

    func removeItem(_ groupId: String, _ itemId: String) async throws {
        try await perform("DELETE", "/groups/\(groupId)/wishlist/items/\(itemId)")
    }

    func savePreferences(_ groupId: String, _ input: PreferencesInput) async throws -> Wishlist {
        try await send("PUT", "/groups/\(groupId)/wishlist/preferences", body: .json(input), as: WishlistBox.self).wishlist
    }

    func linkPreview(_ url: String) async throws -> LinkPreview {
        try await send("POST", "/link-preview", body: .json(["url": url]), as: PreviewBox.self).preview
    }

    // MARK: Подарки

    func gifts(_ groupId: String) async throws -> GiftStatuses {
        try await send("GET", "/groups/\(groupId)/gifts", as: GiftsBox.self).gifts
    }

    func markPurchased(_ groupId: String) async throws -> GiftStatuses {
        try await send("POST", "/groups/\(groupId)/gifts/outgoing/purchased", as: GiftsBox.self).gifts
    }

    func markReceived(_ groupId: String) async throws -> GiftStatuses {
        try await send("POST", "/groups/\(groupId)/gifts/incoming/received", as: GiftsBox.self).gifts
    }

    func sendThanks(_ groupId: String, text: String, photo: Data?) async throws -> Thanks {
        let files = photo.map { [MultipartFile(field: "photo", filename: "thanks.jpg", mimeType: "image/jpeg", data: $0)] } ?? []
        return try await send(
            "POST", "/groups/\(groupId)/thanks", body: .multipart(fields: ["text": text], files: files), as: ThanksBox.self
        ).thanks
    }

    // MARK: Чат

    func conversations(_ groupId: String) async throws -> [Conversation] {
        try await send("GET", "/groups/\(groupId)/conversations", as: ConversationsBox.self).conversations
    }

    func messages(_ conversationId: String) async throws -> [Message] {
        try await send("GET", "/conversations/\(conversationId)/messages", as: MessagesBox.self).messages
    }

    func sendMessage(_ conversationId: String, text: String, clientId: String) async throws -> Message {
        try await send(
            "POST", "/conversations/\(conversationId)/messages",
            body: .json(["text": text, "client_id": clientId]), as: MessageBox.self
        ).message
    }

    func markRead(_ conversationId: String) async throws {
        try await perform("POST", "/conversations/\(conversationId)/read")
    }

    // MARK: Раскрытие

    func voteReveal(_ groupId: String, vote: Bool) async throws -> RevealState {
        try await send("PUT", "/groups/\(groupId)/reveal/vote", body: .json(["vote": vote]), as: RevealBox.self).reveal
    }

    func runReveal(_ groupId: String) async throws -> RevealState {
        try await send("POST", "/groups/\(groupId)/reveal", as: RevealBox.self).reveal
    }

    func revealPairs(_ groupId: String) async throws -> [RevealPair] {
        try await send("GET", "/groups/\(groupId)/reveal", as: PairsBox.self).pairs
    }

    // MARK: [ML] Помощник подарка

    func assessGift(_ groupId: String, kind: String, value: String) async throws -> Assessment {
        try await send(
            "POST", "/groups/\(groupId)/gift-assessment", body: .json(["kind": kind, "value": value]),
            as: AssessmentBox.self
        ).assessment
    }

    // MARK: Центр уведомлений и пуш

    func notifications() async throws -> NotificationFeed {
        try await send("GET", "/notifications", as: NotificationFeed.self)
    }

    func markNotificationsRead() async throws {
        try await perform("POST", "/notifications/read")
    }

    /// Сервер умеет слать через APNs (на нём лежит ключ .p8)
    func apnsAvailable() async -> Bool {
        (try? await send("GET", "/push/config", as: PushConfig.self).apns) ?? false
    }

    func registerDevice(token: String) async throws {
        try await perform("POST", "/push/subscriptions", body: .json(["platform": "ios", "token": token]))
    }

    func unregisterDevice(token: String) async throws {
        try await perform("DELETE", "/push/subscriptions", body: .json(["token": token]))
    }
}
