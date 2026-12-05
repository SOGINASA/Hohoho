import SwiftUI

/// Экраны внутри вкладки «Группы»
enum GroupRoute: Hashable {
    case group(Group)
    case recipient(Group)
    case wishlist(Group)
    case chat(Group)
    /// Сразу нужный диалог: где я дарю (.giver) или где пишу своему Санте (.recipient)
    case chatAs(Group, ConversationRole)
    case members(Group)
    case draw(Group)
    case settings(Group)
    case reveal(Group)
    case assistant(Group)

    static func screen(_ name: String, _ group: Group) -> GroupRoute? {
        switch name {
        case "recipient": .recipient(group)
        case "wishlist": .wishlist(group)
        case "chat": .chat(group)
        case "members": .members(group)
        case "draw": .draw(group)
        case "settings": .settings(group)
        case "reveal": .reveal(group)
        case "assistant": .assistant(group)
        default: nil
        }
    }

    @ViewBuilder var destination: some View {
        switch self {
        case let .group(group): GroupDetailView(initial: group)
        case let .recipient(group): RecipientView(group: group)
        case let .wishlist(group): MyWishlistView(group: group)
        case let .chat(group): ChatView(group: group)
        case let .chatAs(group, role): ChatView(group: group, preferredRole: role)
        case let .members(group): MembersView(group: group)
        case let .draw(group): DrawView(group: group)
        case let .settings(group): GroupSettingsView(group: group)
        case let .reveal(group): RevealView(group: group)
        case let .assistant(group): GiftAssistantView(group: group)
        }
    }
}

struct GroupsRootView: View {
    @Environment(AppModel.self) private var app
    @State private var state: Loadable<[Group]> = .loading
    @State private var creating = false

    var body: some View {
        @Bindable var app = app
        NavigationStack(path: $app.groupsPath) {
            content
                .navigationTitle("Группы")
                .toolbar {
                    ToolbarItem(placement: .topBarLeading) {
                        NotificationsBellButton()
                    }
                    ToolbarItem(placement: .primaryAction) {
                        Button { creating = true } label: { Image(systemName: "plus") }
                            .accessibilityLabel("Создать группу")
                    }
                }
                .navigationDestination(for: GroupRoute.self) { $0.destination }
                .screenBackground()
        }
        .task(id: app.groupsRevision) { await load() }
        .sheet(isPresented: $creating) {
            GroupFormSheet(mode: .create) { group in
                app.groupsChanged()
                app.celebrate()
                app.toasts.show("Группа «\(group.name)» создана. Зови участников!", tone: .success)
                app.openGroup(group)
            }
        }
    }

    @ViewBuilder private var content: some View {
        switch state {
        case .loading:
            ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
        case let .failed(error) where state.value == nil:
            ScrollView { ErrorStateView(error: error) { await load() } }
        case let .loaded(groups) where groups.isEmpty:
            ScrollView {
                EmptyStateView(
                    illustration: "ill-empty-groups",
                    title: "Пока ни одной группы",
                    text: "Создай свою и позови друзей, или вступи по коду из приглашения."
                ) {
                    VStack(spacing: 10) {
                        Button("Создать группу") { creating = true }.buttonStyle(.capsule)
                        Button("У меня есть код") { app.tab = .join }.buttonStyle(.ghost)
                    }
                }
                .padding(.horizontal, 20)
            }
            .refreshable { await load() }
        case let .loaded(groups):
            ScrollView {
                LazyVStack(spacing: 12) {
                    ForEach(Array(groups.enumerated()), id: \.element.id) { index, group in
                        NavigationLink(value: GroupRoute.group(group)) { GroupCard(group: group) }
                            .buttonStyle(PressableCardStyle())
                            // Кнопка поверх карточки, а не внутри ссылки — иначе нажатие откроет группу
                            .overlay(alignment: .bottomTrailing) {
                                if group.phase == .gathering {
                                    CopyCodeChip(code: group.inviteCode).padding(14)
                                }
                            }
                            .appearRise(delay: Double(index) * 0.05)
                    }
                }
                .padding(.horizontal, 16).padding(.vertical, 8)
            }
            .refreshable { await load() }
        default:
            EmptyView()
        }
    }

    private func load() async {
        do {
            let groups = try await app.api.groups()
            withAnimation(.smooth) { state = .loaded(groups) }
        } catch {
            if state.value == nil { state = .failed(error) } else { app.toasts.error(error) }
        }
    }
}

/// Карточка группы в списке: название, этап, дата, бюджет, подсказка что делать
struct GroupCard: View {
    let group: Group

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text(group.name).font(.display(22)).foregroundStyle(Palette.heading)
                    .multilineTextAlignment(.leading)
                Spacer()
                Badge(text: group.phase.label, tone: group.phase == .drawn ? .accent : .neutral)
            }
            HStack(spacing: 14) {
                Label(group.budget.budget, systemImage: "banknote")
                Label(plural(group.memberCount, "участник", "участника", "участников"), systemImage: "person.2")
            }
            .font(.subheadline).foregroundStyle(Palette.muted)
            Divider()
            HStack {
                Image(systemName: hint.icon).foregroundStyle(hint.tint)
                Text(hint.text).font(.subheadline.weight(.medium)).foregroundStyle(Palette.text)
                    .multilineTextAlignment(.leading)
                Spacer()
                if group.phase == .gathering {
                    // Место под кнопку кода, которая лежит поверх карточки
                    Color.clear.frame(width: 104, height: 1)
                } else {
                    Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Palette.muted)
                }
            }
        }
        .padding(18)
        .card()
    }

    private var hint: (icon: String, text: String, tint: Color) {
        switch group.phase {
        case .gathering where !group.myWishlistFilled:
            ("square.and.pencil", "Заполни вишлист, Санте будет проще", Palette.accent)
        case .gathering:
            ("calendar", "Жеребьёвка \(DateText.relativeDays(group.drawDate, timezone: group.timezone)) · \(DateText.short(group.drawDate))", Palette.success)
        case .drawn:
            ("gift", "Вручение \(DateText.relativeDays(group.exchangeDate, timezone: group.timezone)) · \(DateText.short(group.exchangeDate))", Palette.accent)
        case .exchanged, .archived:
            group.revealState.revealed
                ? ("sparkles", "Пары раскрыты — посмотри, кто кому дарил", Palette.foil)
                : ("checkmark.seal", "Подарки вручены", Palette.success)
        }
    }
}

struct PressableCardStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.98 : 1)
            .animation(.spring(response: 0.25, dampingFraction: 0.7), value: configuration.isPressed)
    }
}

/// Мягкое появление снизу при первом показе
struct AppearRise: ViewModifier {
    var delay: Double
    @State private var shown = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .opacity(shown ? 1 : 0)
            .offset(y: shown || reduceMotion ? 0 : 14)
            .onAppear {
                withAnimation(.spring(response: 0.5, dampingFraction: 0.85).delay(min(delay, 0.4))) { shown = true }
            }
    }
}

extension View {
    func appearRise(delay: Double = 0) -> some View { modifier(AppearRise(delay: delay)) }
}

// MARK: Создание и редактирование группы

struct GroupFormSheet: View {
    enum Mode { case create, edit(Group) }

    let mode: Mode
    var onSaved: (Group) -> Void
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    @State private var name = ""
    @State private var currency: Currency = .KZT
    @State private var budget = ""
    @State private var drawAt = Calendar.current.date(byAdding: .day, value: 7, to: .now) ?? .now
    @State private var exchangeAt = Calendar.current.date(byAdding: .day, value: 14, to: .now) ?? .now
    @State private var errors: [String: String] = [:]
    @State private var serverError: String?
    @FocusState private var nameFocused: Bool

    private var editing: Group? { if case let .edit(group) = mode { group } else { nil } }
    private var locked: Bool { editing.map { !$0.isGathering } ?? false }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    FormRow(label: "Название", error: errors["name"]) {
                        TextField("Офис на Абая", text: $name)
                            .focused($nameFocused)
                            .field(invalid: errors["name"] != nil)
                    }
                    FormRow(label: "Бюджет на подарок", hint: locked ? "После жеребьёвки бюджет не меняется" : nil, error: errors["budget"]) {
                        VStack(alignment: .leading, spacing: 10) {
                            HStack(spacing: 10) {
                                TextField("10 000", text: $budget)
                                    .keyboardType(.numberPad)
                                    .field(invalid: errors["budget"] != nil)
                                Picker("Валюта", selection: $currency) {
                                    ForEach(Currency.allCases) { Text($0.symbol).tag($0) }
                                }
                                .pickerStyle(.segmented)
                                .frame(width: 140)
                            }
                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: 8) {
                                    ForEach(currency.presets, id: \.self) { value in
                                        let selected = Int(digits(budget)) == value
                                        Button(Money(amountMinor: value * 100, currency: currency).formatted) {
                                            Haptics.selection()
                                            withAnimation(.spring(response: 0.3)) { budget = String(value) }
                                        }
                                        .font(.subheadline.weight(.medium))
                                        .padding(.horizontal, 14).padding(.vertical, 8)
                                        .foregroundStyle(selected ? Palette.onAccent : Palette.text)
                                        .background(selected ? Palette.accent : Palette.fill, in: Capsule())
                                        .scaleEffect(selected ? 1.04 : 1)
                                    }
                                }
                            }
                        }
                        .disabled(locked)
                    }
                    VStack(spacing: 0) {
                        DatePicker("Жеребьёвка", selection: $drawAt, in: Date.now..., displayedComponents: [.date, .hourAndMinute])
                            .padding(.horizontal, 16).padding(.vertical, 10)
                            .disabled(locked)
                        Divider().padding(.leading, 16)
                        DatePicker("Вручение", selection: $exchangeAt, in: drawAt..., displayedComponents: [.date, .hourAndMinute])
                            .padding(.horizontal, 16).padding(.vertical, 10)
                    }
                    .card(radius: Radius.control)
                    Text("В момент жеребьёвки каждый получит имя того, кому дарит. До неё можно вступать и менять настройки.")
                        .font(.footnote).foregroundStyle(Palette.muted)
                    if let serverError {
                        Text(serverError).foregroundStyle(Palette.danger).font(.subheadline)
                    }
                }
                .padding(20)
            }
            .scrollDismissesKeyboard(.interactively)
            .background(Palette.surface)
            .navigationTitle(editing == nil ? "Новая группа" : "Настройки группы")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton { await save() } label: { Text(editing == nil ? "Создать" : "Сохранить").fontWeight(.semibold) }
                }
            }
        }
        .presentationDetents([.large])
        .presentationCornerRadius(28)
        .onAppear(perform: fill)
    }

    private func digits(_ text: String) -> String { text.filter(\.isNumber) }

    private func fill() {
        guard let group = editing else {
            nameFocused = true
            return
        }
        name = group.name
        currency = group.currency
        budget = String(group.budgetMinor / 100)
        drawAt = group.drawDate
        exchangeAt = group.exchangeDate
    }

    private func save() async {
        var found: [String: String] = [:]
        if name.trimmed.isEmpty { found["name"] = "Придумай название группы" }
        else if name.trimmed.count > 60 { found["name"] = "Не длиннее 60 символов" }
        let amount = Int(digits(budget)) ?? 0
        if amount <= 0 { found["budget"] = "Укажи бюджет больше нуля" }
        withAnimation { errors = found }
        guard found.isEmpty else { return Haptics.error() }

        var input = GroupInput(name: name.trimmed, exchangeAt: DateParsing.string(exchangeAt))
        if !locked {
            input.budgetMinor = amount * 100
            input.currency = currency
            input.drawAt = DateParsing.string(drawAt)
        }
        do {
            let group = if let editing { try await app.api.updateGroup(editing.id, input) }
                else { try await app.api.createGroup(input) }
            Haptics.success()
            dismiss()
            onSaved(group)
        } catch {
            withAnimation { serverError = error.userMessage() }
            Haptics.error()
        }
    }
}

// MARK: Вступление по коду

struct JoinGroupView: View {
    @Environment(AppModel.self) private var app
    @State private var code = ""
    @State private var invitation: Invitation?
    @State private var error: String?
    @State private var checking = false
    @FocusState private var focused: Bool

    var body: some View {
        ScrollView {
            VStack(spacing: 22) {
                Illustration("ill-wax-seal-blank").frame(width: 130).padding(.top, 8)
                VStack(spacing: 8) {
                    Text("Вступить по коду").font(.display(28)).foregroundStyle(Palette.heading)
                    Text("Шесть символов из приглашения. Организатор может прислать ссылку или продиктовать.")
                        .foregroundStyle(Palette.muted).multilineTextAlignment(.center)
                }
                TextField("K7M-QX4", text: $code)
                    .font(.system(size: 30, weight: .semibold, design: .monospaced))
                    .multilineTextAlignment(.center)
                    .textInputAutocapitalization(.characters).autocorrectionDisabled()
                    .focused($focused)
                    .field(invalid: error != nil)
                    .onChange(of: code) { _, value in normalize(value) }
                if checking { ProgressView() }
                if let error {
                    Text(error).font(.subheadline).foregroundStyle(Palette.danger).multilineTextAlignment(.center)
                        .transition(.opacity)
                }
                if let invitation { InvitationCard(invitation: invitation) { await join(invitation) } }
            }
            .padding(20)
            .animation(.spring(response: 0.45, dampingFraction: 0.85), value: invitation?.groupId)
        }
        .scrollDismissesKeyboard(.interactively)
        .screenBackground()
        .navigationTitle("По коду")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear(perform: takePending)
        .onChange(of: app.pendingJoinCode) { takePending() }
    }

    private func takePending() {
        guard let pending = app.pendingJoinCode else { return }
        app.pendingJoinCode = nil
        code = formatInviteCode(pending)
    }

    private func normalize(_ value: String) {
        let clean = String(value.uppercased().filter { $0.isLetter || $0.isNumber }.prefix(6))
        let formatted = formatInviteCode(clean)
        if formatted != value { code = formatted; return }
        error = nil
        if clean.count == 6 {
            Task { await lookup(clean) }
        } else {
            invitation = nil
        }
    }

    private func lookup(_ clean: String) async {
        checking = true
        defer { checking = false }
        do {
            let found = try await app.api.invitation(clean)
            focused = false
            Haptics.tap()
            invitation = found
        } catch {
            withAnimation { self.error = error.userMessage() }
            Haptics.error()
        }
    }

    private func join(_ invitation: Invitation) async {
        do {
            let group: Group
            if invitation.alreadyMember { group = try await app.api.group(invitation.groupId) }
            else {
                group = try await app.api.join(code: code.filter { $0 != "-" })
                app.celebrate()
                app.toasts.show("Ты в группе «\(group.name)»", tone: .success)
            }
            code = ""
            self.invitation = nil
            app.groupsChanged()
            app.openGroup(group)
        } catch {
            app.toasts.error(error)
        }
    }
}

private struct InvitationCard: View {
    let invitation: Invitation
    let join: () async -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("ПРИГЛАШЕНИЕ").font(.caption.weight(.semibold)).tracking(1.2).foregroundStyle(Palette.muted)
            Text(invitation.groupName).font(.display(26)).foregroundStyle(Palette.heading)
            VStack(alignment: .leading, spacing: 8) {
                Label("Организатор — \(invitation.organizerName)", systemImage: "person.crop.circle")
                Label(invitation.budget.budget, systemImage: "banknote")
                Label("Жеребьёвка \(DateText.human(invitation.drawAt.asDate))", systemImage: "calendar")
                Label(plural(invitation.memberCount, "участник", "участника", "участников"), systemImage: "person.2")
            }
            .font(.subheadline).foregroundStyle(Palette.text)
            if invitation.alreadyMember {
                AsyncButton { await join() } label: { Text("Ты уже в группе — открыть") }.buttonStyle(.secondaryWide)
            } else if invitation.joinable {
                AsyncButton { await join() } label: { Text("Вступить") }.buttonStyle(.capsuleWide)
            } else {
                Text("Жеребьёвка уже прошла, вступить нельзя.").font(.subheadline).foregroundStyle(Palette.danger)
            }
        }
        .padding(20)
        .card()
        .transition(.move(edge: .bottom).combined(with: .opacity))
    }
}

extension String {
    var asDate: Date { DateParsing.parse(self) ?? .now }
}
