import XCTest
@testable import Hohoho

final class DrawAlgorithmTests: XCTestCase {
    private let names = ["a": "Аня", "b": "Боря", "c": "Вика", "d": "Гоша", "e": "Дина"]

    func testEveryoneGivesAndReceivesOnce() {
        let members = ["a", "b", "c", "d", "e"]
        for _ in 0..<200 {
            guard case let .ok(pairs) = DrawAlgorithm.run(members: members, exclusions: [["a", "b"]], names: names) else {
                return XCTFail("Жеребьёвка должна получиться")
            }
            XCTAssertEqual(Set(pairs.keys), Set(members))
            XCTAssertEqual(Set(pairs.values), Set(members))
            for (giver, recipient) in pairs { XCTAssertNotEqual(giver, recipient) }
            XCTAssertNotEqual(pairs["a"], "b")
            XCTAssertNotEqual(pairs["b"], "a")
        }
    }

    func testTooFewMembers() {
        let result = DrawAlgorithm.run(members: ["a", "b"], exclusions: [], names: names)
        guard case .impossible = result else { return XCTFail("Двоим тянуть нельзя") }
    }

    func testImpossibleExclusionsExplainWhy() {
        let result = DrawAlgorithm.run(members: ["a", "b", "c"], exclusions: [["a", "b"]], names: names)
        guard case let .impossible(reason) = result else { return XCTFail("Должно быть невозможно") }
        XCTAssertTrue(reason.contains("Вика"), reason)
    }
}

final class MockServerTests: XCTestCase {
    private var api: APIClient!

    override func setUp() {
        super.setUp()
        MockRouter.instantResponses = true
        MockStore.shared.reset()
        api = APIClient(config: ServerConfig(useDemo: true, serverURL: ServerConfig.defaultServer))
    }

    override func tearDown() {
        api.clearTokens()
        super.tearDown()
    }

    private func signIn(_ who: String) async throws {
        let response = try await api.signIn(email: "\(who)@demo.kz", password: "demo1234")
        api.setTokens(access: response.accessToken, refresh: response.refreshToken)
    }

    func testWrongPasswordIsRejected() async {
        do {
            _ = try await api.signIn(email: "aigerim@demo.kz", password: "nope12")
            XCTFail("Вход с чужим паролем прошёл")
        } catch {
            XCTAssertEqual((error as? APIError)?.status, 401)
        }
    }

    func testGroupsDecodeForOrganizer() async throws {
        try await signIn("aigerim")
        let groups = try await api.groups()
        XCTAssertEqual(groups.count, 2)
        XCTAssertTrue(groups.allSatisfy(\.isOrganizer))
    }

    func testPairsStayHiddenUntilReveal() async throws {
        try await signIn("boris")
        let groups = try await api.groups()
        let family = try XCTUnwrap(groups.first { $0.phase != .gathering && !$0.revealState.revealed })
        do {
            _ = try await api.revealPairs(family.id)
            XCTFail("Пары видны до раскрытия")
        } catch {
            XCTAssertEqual((error as? APIError)?.status, 403)
        }
    }

    func testCreateJoinAndDraw() async throws {
        try await signIn("aigerim")
        let input = GroupInput(
            name: "Тест", budgetMinor: 500_000, currency: .KZT,
            drawAt: DateParsing.string(.now.addingTimeInterval(86_400)),
            exchangeAt: DateParsing.string(.now.addingTimeInterval(86_400 * 3))
        )
        let group = try await api.createGroup(input)
        for who in ["boris", "vika"] {
            try await signIn(who)
            _ = try await api.join(code: group.inviteCode)
        }
        try await signIn("aigerim")
        let drawn = try await api.runDraw(group.id)
        XCTAssertEqual(drawn.phase, .drawn)
        let recipient = try await api.recipient(group.id)
        XCTAssertNotEqual(recipient.displayName, "Айгерим")
    }

    func testWishlistItemRoundTrip() async throws {
        try await signIn("gosha")
        let groups = try await api.groups()
        let group = try XCTUnwrap(groups.first)
        let item = try await api.addItem(group.id, WishlistItemInput(title: "Шарф", comment: "", url: "", priceMinor: 500_000, currency: .KZT))
        XCTAssertEqual(item.price?.amountMinor, 500_000)
        try await api.removeItem(group.id, item.id)
        let wishlist = try await api.wishlist(group.id)
        XCTAssertFalse(wishlist.items.contains { $0.id == item.id })
    }
}

final class FormattingTests: XCTestCase {
    func testPlural() {
        XCTAssertEqual(plural(1, "участник", "участника", "участников"), "1 участник")
        XCTAssertEqual(plural(3, "участник", "участника", "участников"), "3 участника")
        XCTAssertEqual(plural(11, "участник", "участника", "участников"), "11 участников")
    }

    func testInviteCode() {
        XCTAssertEqual(formatInviteCode("K7MQX4"), "K7M-QX4")
    }

    func testURLValidation() {
        if case .failure = validatePublicURL("kaspi.kz/shop/1") { XCTFail("Ссылка без схемы должна проходить") }
        if case .success = validatePublicURL("not a link") { XCTFail("Текст — не ссылка") }
    }
}
