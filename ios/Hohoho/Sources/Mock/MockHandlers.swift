import Foundation

/// Обработчики демо-сервера. Поведение и тексты ошибок — как в веб-моке (frontend/src/mocks/handlers).
/// Главное правило то же: никакой ответ не раскрывает пары, пока организатор не раскрыл их сам.
struct MockHandlers {
    var db: MockData
    let request: MockRequest
    private let now = Date()

    /// Ссылки на Telegram-бота, которые ждут «Start». В демо бот «нажимает» сам через 4 секунды.
    nonisolated(unsafe) static var pendingTelegram: [String: Date] = [:]
    static let telegramAutoConnect: TimeInterval = 4

    init(db: MockData, request: MockRequest) {
        self.db = db
        self.request = request
    }

    // MARK: Маршруты

    mutating func route() -> MockResponse {
        let p = request.parts
        switch (request.method, p.count) {
        case ("POST", 2) where p == ["auth", "register"]: return register()
        case ("POST", 2) where p == ["auth", "login"]: return login()
        case ("POST", 2) where p == ["auth", "refresh"]: return refresh()
        case ("GET", 2) where p == ["auth", "me"]: return me()
        case ("PUT", 2) where p == ["auth", "profile"]: return updateProfile()
        case ("PUT", 2) where p == ["auth", "notifications"]: return notifications()
        case ("POST", 2) where p == ["auth", "avatar"]: return avatar()
        case ("DELETE", 2) where p == ["auth", "deactivate"]: return deactivate()
        case ("POST", 3) where p == ["auth", "telegram", "link"]: return telegramLink()
        case ("DELETE", 3) where p == ["auth", "telegram", "link"]: return telegramUnlink()
        case ("POST", 1) where p == ["link-preview"]: return linkPreview()

        case ("GET", 1) where p == ["groups"]: return listGroups()
        case ("POST", 1) where p == ["groups"]: return createGroup()
        case ("POST", 2) where p == ["groups", "join"]: return joinGroup()
        case ("GET", 2) where p[0] == "invitations": return invitation(code: p[1])
        case ("GET", 2) where p[0] == "groups": return withGroup(p[1]) { $0.getGroup(index: $1, me: $2) }
        case ("PATCH", 2) where p[0] == "groups": return withGroup(p[1]) { $0.patchGroup(index: $1, me: $2) }
        case ("DELETE", 2) where p[0] == "groups": return withGroup(p[1]) { $0.deleteGroup(index: $1, me: $2) }

        case (_, 3) where p[0] == "groups":
            return withGroup(p[1]) { handlers, index, me in handlers.groupSub(p[2], index: index, me: me) }
        case (_, 4) where p[0] == "groups":
            return withGroup(p[1]) { handlers, index, me in
                handlers.groupSub2(p[2], p[3], index: index, me: me)
            }
        case (_, 5) where p[0] == "groups" && p[2] == "wishlist" && p[3] == "items":
            return itemRoute(groupId: p[1], itemId: p[4])
        case (_, 5) where p[0] == "groups" && p[2] == "gifts":
            return giftRoute(groupId: p[1])
        case ("POST", 5) where p[0] == "groups" && p[2] == "members" && p[4] == "nudge":
            return withGroup(p[1]) { handlers, index, me in
                handlers.db.groups[index].organizerId == me.id
                    ? .noContent : .fail(403, "Напоминать может только организатор", "forbidden")
            }

        case ("GET", 1) where p == ["notifications"]: return notificationsList()
        case ("POST", 2) where p == ["notifications", "read"]: return notificationsRead()
        case ("GET", 2) where p == ["push", "config"]: return .json(["web_public_key": NSNull(), "apns": false])

        case ("GET", 3) where p[0] == "conversations" && p[2] == "messages": return messages(p[1])
        case ("POST", 3) where p[0] == "conversations" && p[2] == "messages": return sendMessage(p[1])
        case ("POST", 3) where p[0] == "conversations" && p[2] == "read": return markRead(p[1])
        default:
            return .fail(404, "Нет такого адреса", "not_found")
        }
    }

    private mutating func groupSub(_ section: String, index: Int, me: MUser) -> MockResponse {
        switch (request.method, section) {
        case ("GET", "members"): return members(index: index, me: me)
        case ("GET", "progress"): return progress(index: index, me: me)
        case ("GET", "exclusions"): return exclusions(index: index, me: me)
        case ("PUT", "exclusions"): return saveExclusions(index: index, me: me)
        case ("POST", "draw"): return draw(index: index, me: me)
        case ("GET", "recipient"): return recipient(index: index, me: me)
        case ("GET", "wishlist"): return .json(["wishlist": wishlistJSON(groupId: db.groups[index].id, userId: me.id)])
        case ("GET", "gifts"): return .json(["gifts": giftsJSON(index: index, meId: me.id)])
        case ("GET", "conversations"): return conversations(index: index, me: me)
        case ("POST", "reveal"): return runReveal(index: index, me: me)
        case ("GET", "reveal"): return revealPairs(index: index)
        case ("POST", "thanks"): return thanks(index: index, me: me)
        case ("POST", "gift-assessment"): return assess(index: index, me: me)
        default: return .fail(404, "Нет такого адреса", "not_found")
        }
    }

    private mutating func groupSub2(_ a: String, _ b: String, index: Int, me: MUser) -> MockResponse {
        switch (request.method, a, b) {
        case ("POST", "wishlist", "items"): return addItem(index: index, me: me)
        case ("PUT", "wishlist", "preferences"): return preferences(index: index, me: me)
        case ("PUT", "reveal", "vote"): return vote(index: index, me: me)
        default:
            return .fail(404, "Нет такого адреса", "not_found")
        }
    }

    // MARK: Общие проверки

    private var viewer: MUser? {
        guard let header = request.authorization, header.hasPrefix("Bearer mock-access.") else { return nil }
        let parts = header.dropFirst("Bearer mock-access.".count).split(separator: ".")
        guard let id = parts.first else { return nil }
        return db.users.first { $0.id == String(id) }
    }

    private func tokens(_ user: MUser) -> [String: Any] {
        [
            "access_token": "mock-access.\(user.id).\(Int(now.timeIntervalSince1970 * 1000))",
            "refresh_token": "mock-refresh.\(user.id)",
        ]
    }

    /// Участник группы. Иначе 401 / 404 / 403. Заодно проводит жеребьёвку, если пришло её время.
    private mutating func withGroup(
        _ groupId: String, _ body: (inout MockHandlers, Int, MUser) -> MockResponse
    ) -> MockResponse {
        guard let me = viewer else { return .fail(401, "Нужно войти", "unauthorized") }
        guard let index = db.groups.firstIndex(where: { $0.id == groupId }) else {
            return .fail(404, "Группа не найдена", "not_found")
        }
        guard db.groups[index].memberIds.contains(me.id) else {
            return .fail(403, "Это не твоя группа. Если тебя звали, попроси ссылку ещё раз.", "forbidden")
        }
        autoDrawIfDue(index)
        return body(&self, index, me)
    }

    private func userName(_ id: String) -> String {
        db.users.first { $0.id == id }?.fullName ?? "Удалённый участник"
    }

    private func iso(_ date: Date) -> String { DateParsing.string(date) }

    private func phase(_ group: MGroup) -> String {
        let calendar = Calendar(identifier: .gregorian)
        let year = calendar.component(.year, from: group.exchangeAt)
        let month = calendar.component(.month, from: group.exchangeAt)
        let archiveAt = DateParsing.parse("\(year + (month == 12 ? 1 : 0))-01-08T00:00:00+05:00") ?? .distantFuture
        if now >= archiveAt && now > group.exchangeAt { return "archived" }
        if now > group.exchangeAt.addingTimeInterval(86_400) { return "exchanged" }
        if group.assignments != nil { return "drawn" }
        return "gathering"
    }

    private func isFilled(_ groupId: String, _ userId: String) -> Bool {
        guard let wishlist = db.wishlists["\(groupId):\(userId)"] else { return false }
        return !wishlist.items.isEmpty || !wishlist.doNotGift.trimmed.isEmpty || !wishlist.interests.trimmed.isEmpty
    }

    private func revealAvailable(_ group: MGroup) -> Bool { group.assignments != nil && now >= group.exchangeAt }

    private func revealJSON(_ group: MGroup, meId: String) -> [String: Any] {
        [
            "revealed": group.revealed,
            "available": revealAvailable(group),
            "votes": group.revealVotes.count,
            "my_vote": group.revealVotes.contains(meId),
        ]
    }

    private func groupJSON(_ group: MGroup, me: MUser) -> [String: Any] {
        [
            "id": group.id, "name": group.name, "budget_minor": group.budgetMinor, "currency": group.currency,
            "draw_at": iso(group.drawAt), "exchange_at": iso(group.exchangeAt), "timezone": group.timezone,
            "phase": phase(group), "my_role": group.organizerId == me.id ? "organizer" : "member",
            "member_count": group.memberIds.count, "invite_code": group.inviteCode,
            "organizer_name": userName(group.organizerId), "my_wishlist_filled": isFilled(group.id, me.id),
            "reveal": revealJSON(group, meId: me.id),
        ]
    }

    private func userJSON(_ user: MUser) -> [String: Any] {
        [
            "id": user.id, "email": user.email, "nickname": NSNull(), "full_name": user.fullName,
            "avatar_ornament": user.avatarOrnament as Any? ?? NSNull(), "avatar_url": user.avatarUrl as Any? ?? NSNull(),
            "notification_channel": user.notificationChannel, "telegram_connected": user.telegramId != nil,
            "user_type": "user",
        ]
    }

    private func clean(_ value: Any?, _ max: Int) -> String {
        guard let string = value as? String else { return "" }
        return String(string.trimmed.prefix(max))
    }

    // MARK: Аккаунт

    private mutating func register() -> MockResponse {
        let body = request.json
        let email = clean(body["email"], 120).lowercased()
        let password = body["password"] as? String ?? ""
        guard email.contains("@") else { return .fail(400, "Неверный формат email") }
        guard password.count >= 6 else { return .fail(400, "Пароль должен содержать минимум 6 символов") }
        guard !db.users.contains(where: { $0.email == email }) else {
            return .fail(400, "Пользователь с таким email уже существует")
        }
        let name = clean(body["full_name"], 60)
        let user = MUser(
            id: MockIDs.uid(), email: email, password: password,
            fullName: name.isEmpty ? String(email.split(separator: "@")[0]) : name,
            avatarOrnament: nil, notificationChannel: "email"
        )
        db.users.append(user)
        return .json(tokens(user).merging(["user": userJSON(user)]) { $1 }, status: 201)
    }

    private func login() -> MockResponse {
        let body = request.json
        let email = clean(body["email"], 120).lowercased()
        guard let user = db.users.first(where: { $0.email == email }), user.password == body["password"] as? String
        else { return .fail(401, "Неверные данные для входа") }
        return .json(tokens(user).merging(["user": userJSON(user)]) { $1 })
    }

    private func refresh() -> MockResponse {
        guard let header = request.authorization, header.hasPrefix("Bearer mock-refresh."),
              let user = db.users.first(where: { $0.id == String(header.dropFirst("Bearer mock-refresh.".count)) })
        else { return .fail(401, "Сессия истекла") }
        return .json(["access_token": tokens(user)["access_token"]!])
    }

    // MARK: Центр уведомлений

    /// Мок не хранит события — собирает их из состояния групп. id стабильны между запусками.
    private func notificationEvents(for meId: String) -> [[String: Any]] {
        func stableId(_ text: String) -> Int {
            text.unicodeScalars.reduce(7) { ($0 &* 31 &+ Int($1.value)) % 1_000_000_007 }
        }
        var events: [(Date, [String: Any])] = []
        for group in db.groups where group.memberIds.contains(meId) {
            let base: [String: Any] = ["group_id": group.id, "group_name": group.name]
            if let assignments = group.assignments {
                events.append((group.drawAt, base.merging([
                    "id": stableId("draw:\(group.id):\(meId)"), "kind": "draw",
                    "text": "Жеребьёвка прошла. Открой приложение и узнай, кому даришь.",
                    "created_at": iso(group.drawAt),
                ]) { $1 }))
                if let recipient = assignments[meId], group.thanks[recipient] != nil {
                    let at = min(now, group.exchangeAt)
                    events.append((at, base.merging([
                        "id": stableId("thanks:\(group.id):\(meId)"), "kind": "thanks",
                        "text": "Тебе сказали спасибо за подарок.", "created_at": iso(at),
                    ]) { $1 }))
                }
            } else if (db.wishlists["\(group.id):\(meId)"]?.items.isEmpty ?? true) {
                let at = now.addingTimeInterval(-3 * 3600)
                events.append((at, base.merging([
                    "id": stableId("nudge:\(group.id):\(meId)"), "kind": "nudge",
                    "text": "Напоминание: заполни вишлист, чтобы Санте было проще.", "created_at": iso(at),
                ]) { $1 }))
            }
        }
        return events.sorted { $0.0 > $1.0 }.map(\.1)
    }

    private func notificationsList() -> MockResponse {
        guard let me = viewer else { return .fail(401, "Нужно войти") }
        let seen = Set(db.notificationsSeen?[me.id] ?? [])
        let items = notificationEvents(for: me.id).map { event -> [String: Any] in
            var item = event
            item["unread"] = !seen.contains(event["id"] as? Int ?? 0)
            return item
        }
        let unread = items.filter { $0["unread"] as? Bool == true }.count
        return .json(["notifications": items, "unread_count": unread])
    }

    private mutating func notificationsRead() -> MockResponse {
        guard let me = viewer else { return .fail(401, "Нужно войти") }
        var seen = db.notificationsSeen ?? [:]
        seen[me.id] = notificationEvents(for: me.id).compactMap { $0["id"] as? Int }
        db.notificationsSeen = seen
        return .noContent
    }

    private mutating func me() -> MockResponse {
        guard let me = viewer, let index = db.users.firstIndex(where: { $0.id == me.id }) else {
            return .fail(401, "Нужно войти")
        }
        if let started = Self.pendingTelegram[me.id], now.timeIntervalSince(started) >= Self.telegramAutoConnect {
            db.users[index].telegramId = "tg-\(me.id)"
            Self.pendingTelegram[me.id] = nil
        }
        return .json(["data": ["user": userJSON(db.users[index])]])
    }

    private mutating func updateProfile() -> MockResponse {
        guard let me = viewer, let index = db.users.firstIndex(where: { $0.id == me.id }) else {
            return .fail(401, "Нужно войти")
        }
        let body = request.json
        if body["full_name"] != nil {
            let name = clean(body["full_name"], 60)
            guard !name.isEmpty else { return .fail(400, "Имя не может быть пустым") }
            db.users[index].fullName = name
        }
        if let ornament = body["avatar_ornament"] as? Int {
            db.users[index].avatarOrnament = ornament
            db.users[index].avatarUrl = nil
        }
        return .json(["user": userJSON(db.users[index])])
    }

    private mutating func notifications() -> MockResponse {
        guard let me = viewer, let index = db.users.firstIndex(where: { $0.id == me.id }) else {
            return .fail(401, "Нужно войти")
        }
        let channel = request.json["notification_channel"] as? String ?? "email"
        if channel == "telegram" && db.users[index].telegramId == nil {
            return .fail(409, "Сначала подключи Telegram", "telegram_not_connected")
        }
        db.users[index].notificationChannel = channel
        return .json(["user": userJSON(db.users[index])])
    }

    private mutating func avatar() -> MockResponse {
        guard let me = viewer, let index = db.users.firstIndex(where: { $0.id == me.id }) else {
            return .fail(401, "Нужно войти")
        }
        guard let file = request.form.files["file"], file.type.hasPrefix("image/") else {
            return .fail(400, "Нужна картинка", "validation")
        }
        guard file.data.count <= 400_000 else { return .fail(400, "Фото слишком большое", "validation") }
        db.users[index].avatarUrl = "data:\(file.type);base64,\(file.data.base64EncodedString())"
        return .json(["user": userJSON(db.users[index])])
    }

    private mutating func deactivate() -> MockResponse {
        guard let me = viewer else { return .fail(401, "Нужно войти") }
        db.users.removeAll { $0.id == me.id }
        for index in db.groups.indices where db.groups[index].assignments == nil {
            db.groups[index].memberIds.removeAll { $0 == me.id }
        }
        return .json(["message": "Аккаунт удален"])
    }

    private func telegramLink() -> MockResponse {
        guard let me = viewer else { return .fail(401, "Нужно войти") }
        Self.pendingTelegram[me.id] = now
        return .json([
            "url": "https://t.me/hohoho_santa_bot?start=link_\(MockIDs.uid())",
            "expires_at": iso(now.addingTimeInterval(600)),
        ])
    }

    private mutating func telegramUnlink() -> MockResponse {
        guard let me = viewer, let index = db.users.firstIndex(where: { $0.id == me.id }) else {
            return .fail(401, "Нужно войти")
        }
        Self.pendingTelegram[me.id] = nil
        db.users[index].telegramId = nil
        if db.users[index].notificationChannel == "telegram" { db.users[index].notificationChannel = "email" }
        return .json(["user": userJSON(db.users[index])])
    }

    private func linkPreview() -> MockResponse {
        guard viewer != nil else { return .fail(401, "Нужно войти") }
        let raw = request.json["url"] as? String ?? ""
        guard let url = URL(string: raw), let scheme = url.scheme, ["http", "https"].contains(scheme),
              let host = url.host else { return .fail(400, "Это не похоже на ссылку", "validation") }
        if host == "localhost" || host.hasPrefix("127.") || host.hasPrefix("10.") || host.hasPrefix("192.168.") {
            return .fail(400, "Такую ссылку открыть нельзя", "validation")
        }
        let shops: [String: (String, Int?)] = [
            "kaspi.kz": ("Kaspi", 1_290_000), "ozon.kz": ("Ozon", 890_000), "ozon.ru": ("Ozon", nil),
            "wildberries.kz": ("Wildberries", 650_000), "wildberries.ru": ("Wildberries", nil),
            "technodom.kz": ("Technodom", 2_490_000),
        ]
        let site = host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
        let shop = shops[site]
        let skip: Set<String> = ["p", "shop", "product", "catalog", "item"]
        let segment = url.pathComponents.reversed().first { part in
            part.range(of: "[a-zа-я]{3,}", options: [.regularExpression, .caseInsensitive]) != nil
                && !skip.contains(part.lowercased())
        }
        var title: String?
        if let segment {
            let words = (segment.removingPercentEncoding ?? segment)
                .replacingOccurrences(of: "\\.[a-z]+$", with: "", options: .regularExpression)
                .replacingOccurrences(of: "[-_]+", with: " ", options: .regularExpression)
                .replacingOccurrences(of: "\\b\\d{4,}\\b", with: "", options: .regularExpression)
                .trimmed
            if !words.isEmpty { title = words.prefix(1).uppercased() + words.dropFirst() }
        }
        if title == nil && shop == nil { return .fail(422, "Не получилось прочитать страницу", "preview_unavailable") }
        return .json(["preview": [
            "title": title as Any? ?? NSNull(),
            "price_minor": shop?.1 as Any? ?? NSNull(),
            "currency": shop?.1 != nil ? "KZT" : NSNull(),
            "image_url": NSNull(),
            "site": shop?.0 ?? site,
        ]])
    }

    // MARK: Группы

    private mutating func listGroups() -> MockResponse {
        guard let me = viewer else { return .fail(401, "Нужно войти") }
        for index in db.groups.indices where db.groups[index].memberIds.contains(me.id) { autoDrawIfDue(index) }
        let groups = db.groups.filter { $0.memberIds.contains(me.id) }
            .sorted { $0.exchangeAt < $1.exchangeAt }
            .map { groupJSON($0, me: me) }
        return .json(["groups": groups])
    }

    private func validateGroup(_ body: [String: Any], partial: Bool, drawAt: Date?, exchangeAt: Date?) -> String? {
        if !partial || body["name"] != nil {
            let name = clean(body["name"], 200)
            if name.isEmpty { return "Придумай название группы" }
            if name.count > 60 { return "Название длиннее 60 символов" }
        }
        if !partial || body["budget_minor"] != nil {
            if (body["budget_minor"] as? Int ?? 0) <= 0 { return "Укажи бюджет больше нуля" }
        }
        if let drawAt, let exchangeAt, exchangeAt < drawAt { return "Дата вручения не может быть раньше жеребьёвки" }
        return nil
    }

    private mutating func createGroup() -> MockResponse {
        guard let me = viewer else { return .fail(401, "Нужно войти") }
        let body = request.json
        let drawAt = DateParsing.parse(body["draw_at"] as? String)
        let exchangeAt = DateParsing.parse(body["exchange_at"] as? String)
        if let error = validateGroup(body, partial: false, drawAt: drawAt, exchangeAt: exchangeAt) {
            return .fail(400, error, "validation")
        }
        guard let drawAt, let exchangeAt else { return .fail(400, "Укажи даты", "validation") }
        let group = MGroup(
            id: MockIDs.uid(), name: clean(body["name"], 60), budgetMinor: body["budget_minor"] as? Int ?? 0,
            currency: body["currency"] as? String ?? "KZT", drawAt: drawAt, exchangeAt: exchangeAt,
            timezone: "Asia/Almaty", organizerId: me.id, inviteCode: MockIDs.inviteCode(), memberIds: [me.id]
        )
        db.groups.append(group)
        return .json(["group": groupJSON(group, me: me)], status: 201)
    }

    private func getGroup(index: Int, me: MUser) -> MockResponse {
        .json(["group": groupJSON(db.groups[index], me: me)])
    }

    private mutating func patchGroup(index: Int, me: MUser) -> MockResponse {
        var group = db.groups[index]
        guard group.organizerId == me.id else { return .fail(403, "Менять группу может только организатор", "forbidden") }
        let body = request.json
        let drawAt = DateParsing.parse(body["draw_at"] as? String)
        let exchangeAt = DateParsing.parse(body["exchange_at"] as? String)
        if let error = validateGroup(body, partial: true, drawAt: drawAt ?? group.drawAt,
                                     exchangeAt: exchangeAt ?? group.exchangeAt) {
            return .fail(400, error, "validation")
        }
        if group.assignments != nil && (drawAt != nil || body["budget_minor"] != nil || body["currency"] != nil) {
            return .fail(409, "После жеребьёвки нельзя менять бюджет и дату жеребьёвки", "conflict")
        }
        if body["name"] != nil { group.name = clean(body["name"], 60) }
        if let budget = body["budget_minor"] as? Int { group.budgetMinor = budget }
        if let currency = body["currency"] as? String { group.currency = currency }
        if let drawAt { group.drawAt = drawAt }
        if let exchangeAt { group.exchangeAt = exchangeAt }
        db.groups[index] = group
        return .json(["group": groupJSON(group, me: me)])
    }

    private mutating func deleteGroup(index: Int, me: MUser) -> MockResponse {
        guard db.groups[index].organizerId == me.id else {
            return .fail(403, "Удалить группу может только организатор", "forbidden")
        }
        db.groups.remove(at: index)
        return .noContent
    }

    private func invitation(code raw: String) -> MockResponse {
        let code = raw.replacingOccurrences(of: "-", with: "").uppercased()
        guard let group = db.groups.first(where: { $0.inviteCode == code }) else {
            return .fail(404, "Такого кода нет. Проверь буквы или попроси ссылку ещё раз.", "not_found")
        }
        return .json(["invitation": [
            "group_id": group.id, "group_name": group.name, "organizer_name": userName(group.organizerId),
            "budget_minor": group.budgetMinor, "currency": group.currency, "draw_at": iso(group.drawAt),
            "exchange_at": iso(group.exchangeAt), "member_count": group.memberIds.count,
            "joinable": group.assignments == nil,
            "already_member": viewer.map { group.memberIds.contains($0.id) } ?? false,
        ]])
    }

    private mutating func joinGroup() -> MockResponse {
        guard let me = viewer else { return .fail(401, "Нужно войти") }
        let code = (request.json["code"] as? String ?? "").replacingOccurrences(of: "-", with: "").uppercased()
        guard let index = db.groups.firstIndex(where: { $0.inviteCode == code }) else {
            return .fail(404, "Такого кода нет. Проверь буквы или попроси ссылку ещё раз.", "not_found")
        }
        if !db.groups[index].memberIds.contains(me.id) {
            if db.groups[index].assignments != nil {
                return .fail(409, "Жеребьёвка в этой группе уже прошла, вступить нельзя.", "conflict")
            }
            db.groups[index].memberIds.append(me.id)
        }
        return .json(["group": groupJSON(db.groups[index], me: me)])
    }

    private func members(index: Int, me: MUser) -> MockResponse {
        let group = db.groups[index]
        let members: [[String: Any]] = group.memberIds.map { id in
            let user = db.users.first { $0.id == id }
            return [
                "user_id": id, "display_name": user?.fullName ?? "Удалённый участник",
                "avatar_ornament": user?.avatarOrnament as Any? ?? NSNull(),
                "avatar_url": user?.avatarUrl as Any? ?? NSNull(),
                "role": id == group.organizerId ? "organizer" : "member",
                "wishlist_filled": isFilled(group.id, id), "is_me": id == me.id,
            ]
        }
        return .json(["members": members])
    }

    /// Только организатор, только счётчики, без имён пар
    private func progress(index: Int, me: MUser) -> MockResponse {
        let group = db.groups[index]
        guard group.organizerId == me.id else { return .fail(403, "Прогресс видит только организатор", "forbidden") }
        let statuses = Array(group.gifts.values)
        let hour = Calendar.current.dateInterval(of: .hour, for: now)?.start ?? now
        return .json(["progress": [
            "total": group.assignments?.count ?? group.memberIds.count,
            "purchased": statuses.filter { $0 != "pending" }.count,
            "received": statuses.filter { $0 == "received" }.count,
            "updated_at": iso(hour),
        ]])
    }

    private func exclusions(index: Int, me: MUser) -> MockResponse {
        let group = db.groups[index]
        guard group.organizerId == me.id else { return .fail(403, "Исключения настраивает организатор", "forbidden") }
        return .json(["exclusions": group.exclusions.map { ["id": $0.id, "user_ids": $0.userIds] }])
    }

    private mutating func saveExclusions(index: Int, me: MUser) -> MockResponse {
        let group = db.groups[index]
        guard group.organizerId == me.id else { return .fail(403, "Исключения настраивает организатор", "forbidden") }
        guard group.assignments == nil else { return .fail(409, "Жеребьёвка уже прошла", "conflict") }
        let raw = request.json["exclusions"] as? [[String: Any]] ?? []
        db.groups[index].exclusions = raw.compactMap { entry in
            var seen = Set<String>()
            let ids = (entry["user_ids"] as? [String] ?? []).filter { group.memberIds.contains($0) && seen.insert($0).inserted }
            return ids.count >= 2 ? MExclusion(id: MockIDs.uid(), userIds: ids) : nil
        }
        return .json(["exclusions": db.groups[index].exclusions.map { ["id": $0.id, "user_ids": $0.userIds] }])
    }

    // MARK: Жеребьёвка

    @discardableResult
    private mutating func performDraw(_ index: Int) -> DrawAlgorithm.Result {
        let group = db.groups[index]
        let names = Dictionary(uniqueKeysWithValues: db.users.map { ($0.id, $0.fullName) })
        let result = DrawAlgorithm.run(members: group.memberIds, exclusions: group.exclusions.map(\.userIds), names: names)
        if case let .ok(pairs) = result {
            db.groups[index].assignments = pairs
            db.groups[index].gifts = Dictionary(uniqueKeysWithValues: group.memberIds.map { ($0, "pending") })
            db.groups[index].conversations = pairs.map { giver, recipient in
                MConversation(id: MockIDs.uid(), giverId: giver, recipientId: recipient, mitten: Int.random(in: 1...6), messages: [])
            }
        }
        return result
    }

    /// Жеребьёвка проходит сама в назначенную дату
    private mutating func autoDrawIfDue(_ index: Int) {
        let group = db.groups[index]
        if group.assignments == nil && now >= group.drawAt && group.memberIds.count >= 3 { performDraw(index) }
    }

    private mutating func draw(index: Int, me: MUser) -> MockResponse {
        guard db.groups[index].organizerId == me.id else {
            return .fail(403, "Запустить жеребьёвку может только организатор", "forbidden")
        }
        guard db.groups[index].assignments == nil else { return .fail(409, "Жеребьёвка уже прошла", "conflict") }
        if case let .impossible(reason) = performDraw(index) { return .fail(422, reason, "draw_impossible") }
        // В ответе нет пар — даже организатор видит только своего получателя
        return .json(["group": groupJSON(db.groups[index], me: me)])
    }

    private func recipient(index: Int, me: MUser) -> MockResponse {
        let group = db.groups[index]
        guard let recipientId = group.assignments?[me.id] else { return .fail(404, "Жеребьёвки ещё не было", "not_drawn") }
        let user = db.users.first { $0.id == recipientId }
        return .json(["recipient": [
            "display_name": user?.fullName ?? "Удалённый участник",
            "avatar_ornament": user?.avatarOrnament as Any? ?? NSNull(),
            "avatar_url": user?.avatarUrl as Any? ?? NSNull(),
            "wishlist": wishlistJSON(groupId: group.id, userId: recipientId),
        ]])
    }

    // MARK: Вишлист

    private func itemJSON(_ item: MItem) -> [String: Any] {
        [
            "id": item.id, "title": item.title, "comment": item.comment, "url": item.url as Any? ?? NSNull(),
            "image_url": item.imageUrl as Any? ?? NSNull(), "price_minor": item.priceMinor as Any? ?? NSNull(),
            "currency": item.currency as Any? ?? NSNull(),
        ]
    }

    private func wishlistJSON(groupId: String, userId: String) -> [String: Any] {
        let wishlist = db.wishlists["\(groupId):\(userId)"] ?? MWishlist()
        return [
            "items": wishlist.items.map(itemJSON), "do_not_gift": wishlist.doNotGift, "interests": wishlist.interests,
            "sizes": [
                "clothing": wishlist.sizes.clothing as Any? ?? NSNull(),
                "shoes": wishlist.sizes.shoes as Any? ?? NSNull(),
                "ring": wishlist.sizes.ring as Any? ?? NSNull(),
            ],
        ]
    }

    private func applyItem(_ body: [String: Any], to item: inout MItem) {
        if body["comment"] != nil { item.comment = clean(body["comment"], 500) }
        if body["url"] != nil {
            let url = clean(body["url"], 500)
            item.url = url.isEmpty ? nil : url
        }
        if body["image_url"] != nil {
            let image = clean(body["image_url"], 500)
            item.imageUrl = image.hasPrefix("https://") ? image : nil
        }
        if body["price_minor"] != nil {
            let price = body["price_minor"] as? Int ?? 0
            item.priceMinor = price > 0 ? price : nil
        }
        if body["currency"] != nil {
            let currency = body["currency"] as? String
            item.currency = ["KZT", "RUB", "USD"].contains(currency ?? "") ? currency : nil
        }
    }

    private mutating func addItem(index: Int, me: MUser) -> MockResponse {
        let body = request.json
        let title = clean(body["title"], 120)
        guard !title.isEmpty else { return .fail(400, "Напиши, что хочешь", "validation") }
        var item = MItem(id: MockIDs.uid(), title: title, comment: "")
        applyItem(body, to: &item)
        db.wishlists["\(db.groups[index].id):\(me.id)", default: MWishlist()].items.append(item)
        return .json(["item": itemJSON(item)], status: 201)
    }

    private mutating func itemRoute(groupId: String, itemId: String) -> MockResponse {
        guard let me = viewer else { return .fail(401, "Нужно войти", "unauthorized") }
        guard let group = db.groups.first(where: { $0.id == groupId }), group.memberIds.contains(me.id) else {
            return .fail(404, "Группа не найдена", "not_found")
        }
        let key = "\(groupId):\(me.id)"
        guard let itemIndex = db.wishlists[key]?.items.firstIndex(where: { $0.id == itemId }) else {
            return request.method == "DELETE" ? .noContent : .fail(404, "Такой позиции нет", "not_found")
        }
        if request.method == "DELETE" {
            db.wishlists[key]?.items.remove(at: itemIndex)
            return .noContent
        }
        guard request.method == "PATCH", var item = db.wishlists[key]?.items[itemIndex] else {
            return .fail(404, "Нет такого адреса", "not_found")
        }
        let body = request.json
        if body["title"] != nil {
            let title = clean(body["title"], 120)
            guard !title.isEmpty else { return .fail(400, "Напиши, что хочешь", "validation") }
            item.title = title
        }
        applyItem(body, to: &item)
        db.wishlists[key]?.items[itemIndex] = item
        return .json(["item": itemJSON(item)])
    }

    private mutating func preferences(index: Int, me: MUser) -> MockResponse {
        let body = request.json
        let key = "\(db.groups[index].id):\(me.id)"
        var wishlist = db.wishlists[key] ?? MWishlist()
        if body["do_not_gift"] != nil { wishlist.doNotGift = clean(body["do_not_gift"], 500) }
        if body["interests"] != nil { wishlist.interests = clean(body["interests"], 300) }
        if let sizes = body["sizes"] as? [String: Any] {
            func size(_ key: String) -> String? {
                let value = clean(sizes[key], 10)
                return value.isEmpty ? nil : value
            }
            wishlist.sizes = MSizes(clothing: size("clothing"), shoes: size("shoes"), ring: size("ring"))
        }
        db.wishlists[key] = wishlist
        return .json(["wishlist": wishlistJSON(groupId: db.groups[index].id, userId: me.id)])
    }

    // MARK: Подарки и спасибо

    private func giverOf(_ group: MGroup, _ recipientId: String) -> String? {
        group.assignments?.first { $0.value == recipientId }?.key
    }

    private func thanksJSON(_ thanks: MThanks?) -> Any {
        guard let thanks else { return NSNull() }
        return ["text": thanks.text, "photo_url": thanks.photoUrl as Any? ?? NSNull(), "sent_at": iso(thanks.sentAt)]
    }

    private func giftsJSON(index: Int, meId: String) -> [String: Any] {
        let group = db.groups[index]
        let giver = giverOf(group, meId)
        let recipient = group.assignments?[meId]
        return [
            "outgoing": group.gifts[meId] ?? "pending",
            "incoming": giver.flatMap { group.gifts[$0] } ?? "pending",
            // Санта видит спасибо от своего получателя; получатель — что он уже поблагодарил
            "thanks_received": thanksJSON(recipient.flatMap { group.thanks[$0] }),
            "thanks_sent": thanksJSON(group.thanks[meId]),
        ]
    }

    private mutating func giftRoute(groupId: String) -> MockResponse {
        guard let me = viewer else { return .fail(401, "Нужно войти", "unauthorized") }
        guard let index = db.groups.firstIndex(where: { $0.id == groupId }), db.groups[index].memberIds.contains(me.id)
        else { return .fail(404, "Группа не найдена", "not_found") }
        let tail = Array(request.parts.suffix(2))
        switch (request.method, tail) {
        case ("POST", ["outgoing", "purchased"]):
            guard db.groups[index].assignments != nil else { return .fail(409, "Жеребьёвки ещё не было", "conflict") }
            if db.groups[index].gifts[me.id] != "received" { db.groups[index].gifts[me.id] = "purchased" }
        case ("POST", ["incoming", "received"]):
            guard let giver = giverOf(db.groups[index], me.id) else {
                return .fail(409, "Жеребьёвки ещё не было", "conflict")
            }
            db.groups[index].gifts[giver] = "received"
        default:
            return .fail(404, "Нет такого адреса", "not_found")
        }
        return .json(["gifts": giftsJSON(index: index, meId: me.id)])
    }

    private mutating func thanks(index: Int, me: MUser) -> MockResponse {
        let group = db.groups[index]
        guard let giver = giverOf(group, me.id) else { return .fail(409, "Жеребьёвки ещё не было", "conflict") }
        guard group.gifts[giver] == "received" else { return .fail(409, "Сначала отметь, что подарок получен", "conflict") }
        let form = request.form
        let text = (form.fields["text"] ?? "").trimmed
        guard !text.isEmpty, text.count <= 1000 else {
            return .fail(400, "Напиши пару слов, до 1000 символов", "validation")
        }
        var photo: String?
        if let file = form.files["photo"], !file.data.isEmpty, file.data.count <= 2_000_000 {
            photo = "data:\(file.type);base64,\(file.data.base64EncodedString())"
        }
        let thanks = MThanks(text: text, photoUrl: photo, sentAt: now)
        db.groups[index].thanks[me.id] = thanks
        return .json(["thanks": thanksJSON(thanks)], status: 201)
    }

    // MARK: Раскрытие

    private mutating func vote(index: Int, me: MUser) -> MockResponse {
        guard db.groups[index].assignments != nil else { return .fail(409, "Жеребьёвки ещё не было", "conflict") }
        guard !db.groups[index].revealed else { return .fail(409, "Пары уже раскрыты", "conflict") }
        var votes = Set(db.groups[index].revealVotes)
        if request.json["vote"] as? Bool == true { votes.insert(me.id) } else { votes.remove(me.id) }
        db.groups[index].revealVotes = Array(votes)
        return .json(["reveal": revealJSON(db.groups[index], meId: me.id)])
    }

    private mutating func runReveal(index: Int, me: MUser) -> MockResponse {
        let group = db.groups[index]
        guard group.organizerId == me.id else { return .fail(403, "Раскрыть пары может только организатор", "forbidden") }
        guard group.assignments != nil else { return .fail(409, "Жеребьёвки ещё не было", "conflict") }
        guard revealAvailable(group) else {
            return .fail(409, "Раскрыть пары можно в день вручения, не раньше", "too_early")
        }
        db.groups[index].revealed = true
        return .json(["reveal": revealJSON(db.groups[index], meId: me.id)])
    }

    /// До раскрытия пары закрыты для всех, включая организатора
    private func revealPairs(index: Int) -> MockResponse {
        let group = db.groups[index]
        guard group.revealed, let assignments = group.assignments else {
            return .fail(403, "Пары пока секрет. Их откроют в день вручения.", "not_revealed")
        }
        func person(_ id: String) -> [String: Any] {
            let user = db.users.first { $0.id == id }
            return [
                "user_id": id, "display_name": userName(id),
                "avatar_ornament": user?.avatarOrnament as Any? ?? NSNull(),
                "avatar_url": user?.avatarUrl as Any? ?? NSNull(),
            ]
        }
        let pairs: [[String: Any]] = assignments.sorted { $0.key < $1.key }.map { giver, recipient in
            [
                "giver": person(giver), "recipient": person(recipient),
                "gift_status": group.gifts[giver] ?? "pending", "thanks": thanksJSON(group.thanks[recipient]),
            ]
        }
        return .json(["pairs": pairs])
    }

    // MARK: Чат

    private static let fiveMinutes: TimeInterval = 300

    /// Время сообщений Санты получатель видит округлённым до 5 минут
    private func visibleTime(_ message: MMessage, side: String) -> Date {
        guard side == "recipient", message.from == "giver" else { return message.sentAt }
        let seconds = message.sentAt.timeIntervalSince1970
        return Date(timeIntervalSince1970: (seconds / Self.fiveMinutes).rounded(.down) * Self.fiveMinutes)
    }

    private func conversations(index: Int, me: MUser) -> MockResponse {
        let group = db.groups[index]
        var result: [[String: Any]] = []
        for conversation in group.conversations {
            let side = conversation.giverId == me.id ? "giver" : conversation.recipientId == me.id ? "recipient" : nil
            guard let side else { continue }
            let readAt = side == "giver" ? conversation.readGiver : conversation.readRecipient
            let unread = conversation.messages.filter { $0.from != side && (readAt == nil || $0.sentAt > readAt!) }.count
            result.append([
                "id": conversation.id, "my_role": side,
                "counterpart_name": side == "giver" ? userName(conversation.recipientId) : NSNull(),
                "mitten": conversation.mitten, "unread_count": unread,
                "last_message_at": conversation.messages.last.map { iso(visibleTime($0, side: side)) } as Any? ?? NSNull(),
            ])
        }
        result.sort { ($0["my_role"] as? String) == "giver" && ($1["my_role"] as? String) != "giver" }
        return .json(["conversations": result])
    }

    /// Чужая переписка и несуществующая снаружи неотличимы
    private func findConversation(_ id: String) -> (group: Int, conversation: Int, side: String)? {
        guard let me = viewer else { return nil }
        for (groupIndex, group) in db.groups.enumerated() {
            guard let conversationIndex = group.conversations.firstIndex(where: { $0.id == id }) else { continue }
            let conversation = group.conversations[conversationIndex]
            if conversation.giverId == me.id { return (groupIndex, conversationIndex, "giver") }
            if conversation.recipientId == me.id { return (groupIndex, conversationIndex, "recipient") }
            return nil
        }
        return nil
    }

    private func messages(_ id: String) -> MockResponse {
        guard viewer != nil else { return .fail(401, "Нужно войти") }
        guard let found = findConversation(id) else { return .fail(404, "Переписка не найдена", "not_found") }
        let conversation = db.groups[found.group].conversations[found.conversation]
        let messages: [[String: Any]] = conversation.messages.suffix(200).map { message in
            [
                "id": message.id, "mine": message.from == found.side, "text": message.text,
                "sent_at": iso(visibleTime(message, side: found.side)),
                "client_id": message.from == found.side ? (message.clientId as Any? ?? NSNull()) : NSNull(),
            ]
        }
        return .json(["messages": messages, "next_cursor": NSNull()])
    }

    private mutating func sendMessage(_ id: String) -> MockResponse {
        guard viewer != nil else { return .fail(401, "Нужно войти") }
        guard let found = findConversation(id) else { return .fail(404, "Переписка не найдена", "not_found") }
        let body = request.json
        let text = (body["text"] as? String ?? "").trimmed
        guard !text.isEmpty else { return .fail(400, "Пустое сообщение", "validation") }
        guard text.count <= 2000 else { return .fail(400, "Слишком длинное сообщение", "validation") }
        let clientId = body["client_id"] as? String
        var conversation = db.groups[found.group].conversations[found.conversation]
        // Повтор с тем же client_id не создаёт дубль
        let message = conversation.messages.first { clientId != nil && $0.clientId == clientId }
            ?? MMessage(id: MockIDs.uid(), from: found.side, text: text, sentAt: now, clientId: clientId)
        if !conversation.messages.contains(where: { $0.id == message.id }) { conversation.messages.append(message) }
        if found.side == "giver" { conversation.readGiver = message.sentAt } else { conversation.readRecipient = message.sentAt }
        db.groups[found.group].conversations[found.conversation] = conversation
        return .json(["message": [
            "id": message.id, "mine": true, "text": message.text, "sent_at": iso(message.sentAt),
            "client_id": message.clientId as Any? ?? NSNull(),
        ]], status: 201)
    }

    private mutating func markRead(_ id: String) -> MockResponse {
        guard let found = findConversation(id) else { return .fail(404, "Переписка не найдена", "not_found") }
        if found.side == "giver" { db.groups[found.group].conversations[found.conversation].readGiver = now }
        else { db.groups[found.group].conversations[found.conversation].readRecipient = now }
        return .noContent
    }

    // MARK: [ML] Помощник подарка — заглушка; настоящая модель на бэкенде

    private func assess(index: Int, me: MUser) -> MockResponse {
        let group = db.groups[index]
        guard let recipientId = group.assignments?[me.id] else { return .fail(409, "Сначала дождись жеребьёвки", "conflict") }
        func words(_ text: String) -> Set<String> {
            Set(text.lowercased().components(separatedBy: CharacterSet.letters.union(.decimalDigits).inverted)
                .filter { $0.count > 3 })
        }
        let gift = words(request.json["value"] as? String ?? "")
        let wishlist = db.wishlists["\(group.id):\(recipientId)"] ?? MWishlist()
        var score = 45
        var reasons: [[String: String]] = []
        for item in wishlist.items where !words("\(item.title) \(item.comment)").isDisjoint(with: gift) {
            score += 25
            reasons.append(["kind": "match", "text": "Похоже на «\(item.title)» из вишлиста"])
        }
        let banned = wishlist.doNotGift.components(separatedBy: CharacterSet(charactersIn: ",;\n")).map(\.trimmed).filter { !$0.isEmpty }
        for entry in banned where !words(entry).isDisjoint(with: gift) {
            score -= 40
            reasons.append(["kind": "conflict", "text": "В списке «что не дарить» есть «\(entry)»"])
        }
        if reasons.isEmpty { reasons.append(["kind": "note", "text": "Прямых совпадений с вишлистом нет. Можно спросить в чате."]) }
        score = max(0, min(100, score))
        return .json(["assessment": [
            "score": score, "verdict": score >= 65 ? "good" : score >= 40 ? "maybe" : "risky", "reasons": reasons,
            "limitations": "Оценка смотрит только на вишлист и запреты, вкус получателя она не знает.",
        ]])
    }
}

extension String {
    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
}
