import SwiftUI

// MARK: Участники и приглашение

struct MembersView: View {
    let group: Group
    @Environment(AppModel.self) private var app
    @State private var state: Loadable<[Member]> = .loading
    @State private var nudged: Set<String> = []
    @State private var copied = false

    private var inviteURL: URL { URL(string: "hohoho://join/\(group.inviteCode)")! }

    var body: some View {
        List {
            if group.isGathering {
                Section {
                    VStack(spacing: 14) {
                        Text("КОД ПРИГЛАШЕНИЯ").font(.caption.weight(.semibold)).tracking(1.2).foregroundStyle(Palette.muted)
                        Text(formatInviteCode(group.inviteCode))
                            .font(.system(size: 38, weight: .bold, design: .monospaced))
                            .foregroundStyle(Palette.heading)
                            .contentTransition(.opacity)
                        VStack(spacing: 8) {
                            Button {
                                UIPasteboard.general.string = group.inviteCode
                                Haptics.success()
                                withAnimation(.spring) { copied = true }
                                app.toasts.show("Код скопирован", tone: .success)
                                Task {
                                    try? await Task.sleep(for: .seconds(2))
                                    withAnimation { copied = false }
                                }
                            } label: {
                                Label(copied ? "Готово" : "Копировать", systemImage: copied ? "checkmark" : "doc.on.doc")
                                    .contentTransition(.symbolEffect(.replace))
                                    
                            }
                            .buttonStyle(.secondaryWide)
                            ShareLink(
                                item: inviteURL,
                                subject: Text("Тайный Санта"),
                                message: Text("Зову в «\(group.name)» на Тайного Санту. Код: \(formatInviteCode(group.inviteCode))")
                            ) {
                                Label("Поделиться приглашением", systemImage: "square.and.arrow.up")
                            }
                            .buttonStyle(.capsuleWide)
                        }
                    }
                    .frame(maxWidth: .infinity).padding(.vertical, 8)
                } footer: {
                    Text("Вступить можно до жеребьёвки — \(DateText.human(group.drawDate, timezone: group.timezone)).")
                }
            }

            Section {
                switch state {
                case .loading:
                    ProgressView().frame(maxWidth: .infinity)
                case let .failed(error):
                    Text(error.userMessage()).foregroundStyle(Palette.danger)
                case let .loaded(members):
                    ForEach(members) { member in row(member) }
                }
            } header: {
                Text("Участники")
            } footer: {
                if group.isOrganizer && group.isGathering {
                    Text("Напоминание придёт тем, кто ещё не заполнил вишлист.")
                }
            }
        }
        .scrollContentBackground(.hidden)
        .screenBackground()
        .navigationTitle("Участники")
        .refreshable { await load() }
        .task { await load() }
    }

    private func row(_ member: Member) -> some View {
        HStack(spacing: 12) {
            AvatarView(name: member.displayName, ornament: member.avatarOrnament, url: member.avatarUrl, size: 40)
            VStack(alignment: .leading, spacing: 2) {
                Text(member.displayName + (member.isMe ? " (ты)" : ""))
                HStack(spacing: 6) {
                    if member.role == .organizer { Text("организатор").foregroundStyle(Palette.accent) }
                    Text(member.wishlistFilled ? "вишлист готов" : "вишлист пуст")
                        .foregroundStyle(member.wishlistFilled ? Palette.success : Palette.muted)
                }
                .font(.caption)
            }
            Spacer()
            if group.isOrganizer && group.isGathering && !member.isMe && !member.wishlistFilled {
                if nudged.contains(member.userId) {
                    Image(systemName: "checkmark.circle.fill").foregroundStyle(Palette.success).transition(.scale)
                } else {
                    AsyncButton {
                        do {
                            try await app.api.nudge(group.id, userId: member.userId)
                            withAnimation(.spring) { _ = nudged.insert(member.userId) }
                            app.toasts.show("Напомнили \(member.displayName)", tone: .success)
                        } catch { app.toasts.error(error) }
                    } label: { Text("Напомнить").font(.subheadline.weight(.semibold)) }
                    .buttonStyle(.borderless)
                }
            }
        }
    }

    private func load() async {
        do { state = .loaded(try await app.api.members(group.id)) }
        catch { state = .failed(error) }
    }
}

// MARK: Жеребьёвка

struct DrawView: View {
    let group: Group
    @Environment(AppModel.self) private var app
    @State private var members: [Member] = []
    @State private var exclusions: [Exclusion] = []
    @State private var loading = true
    @State private var addingPair = false
    @State private var running = false
    @State private var shake = false
    @State private var failure: String?
    @State private var confirm = false

    private var names: [String: String] { Dictionary(uniqueKeysWithValues: members.map { ($0.userId, $0.displayName) }) }
    private var ready: Bool { members.count >= 3 }

    var body: some View {
        List {
            Section {
                VStack(spacing: 12) {
                    DrawingHat(active: shake).frame(width: 150, height: 150)
                    Text(ready ? "Можно тянуть бумажки" : "Нужно хотя бы трое")
                        .font(.display(24)).foregroundStyle(Palette.heading)
                    Text(ready
                         ? "В группе \(plural(members.count, "участник", "участника", "участников")). Жеребьёвка сама пройдёт \(DateText.human(group.drawDate, timezone: group.timezone)), или запусти сейчас."
                         : "Пока \(plural(members.count, "участник", "участника", "участников")). Позови ещё людей по коду.")
                        .font(.subheadline).foregroundStyle(Palette.muted).multilineTextAlignment(.center)
                    if let failure {
                        Text(failure).font(.subheadline).foregroundStyle(Palette.danger).multilineTextAlignment(.center)
                            .transition(.opacity)
                    }
                    Button { confirm = true } label: {
                        if running { ProgressView().tint(Palette.onAccent) } else { Text("Провести жеребьёвку") }
                    }
                    .buttonStyle(.capsuleWide)
                    .disabled(!ready || running)
                }
                .frame(maxWidth: .infinity).padding(.vertical, 8)
                .listRowBackground(Color.clear)
            }

            Section {
                if exclusions.isEmpty {
                    Text("Никаких ограничений: любой может вытянуть любого.").foregroundStyle(Palette.muted)
                }
                ForEach(exclusions) { exclusion in
                    HStack {
                        Image(systemName: "person.2.slash").foregroundStyle(Palette.cranberry)
                        Text(exclusion.userIds.map { names[$0] ?? "?" }.joined(separator: " и "))
                    }
                }
                .onDelete { offsets in
                    let next = exclusions.enumerated().filter { !offsets.contains($0.offset) }.map(\.element.userIds)
                    Task { await save(next) }
                }
                Button { addingPair = true } label: { Label("Добавить пару", systemImage: "plus") }
                    .disabled(members.count < 2)
            } header: {
                Text("Не дарят друг другу")
            } footer: {
                Text("Например, пары и супруги: они и так дарят друг другу подарки.")
            }
        }
        .scrollContentBackground(.hidden)
        .screenBackground()
        .navigationTitle("Жеребьёвка")
        .navigationBarTitleDisplayMode(.inline)
        .overlay { if loading { ProgressView() } }
        .task { await load() }
        .sheet(isPresented: $addingPair) {
            ExclusionPicker(members: members) { ids in Task { await save(exclusions.map(\.userIds) + [ids]) } }
        }
        .confirmationDialog("Провести жеребьёвку сейчас?", isPresented: $confirm, titleVisibility: .visible) {
            Button("Тянуть бумажки") { Task { await run() } }
        } message: {
            Text("После неё нельзя вступить в группу, менять бюджет и исключения.")
        }
    }

    private func load() async {
        defer { loading = false }
        do {
            async let membersCall = app.api.members(group.id)
            async let exclusionsCall = app.api.exclusions(group.id)
            members = try await membersCall
            exclusions = try await exclusionsCall
        } catch { app.toasts.error(error) }
    }

    private func save(_ groups: [[String]]) async {
        do {
            let saved = try await app.api.saveExclusions(group.id, groups)
            withAnimation { exclusions = saved }
            failure = nil
            Haptics.success()
        } catch { app.toasts.error(error) }
    }

    private func run() async {
        running = true
        shake = true
        failure = nil
        defer {
            running = false
            shake = false
        }
        do {
            let drawn = try await app.api.runDraw(group.id)
            Haptics.success()
            app.celebrate()
            app.toasts.show("Жеребьёвка прошла! Каждый уже видит, кому дарит", tone: .success)
            app.groupsChanged()
            app.groupsPath = [.group(drawn), .recipient(drawn)]
        } catch {
            withAnimation { failure = error.userMessage() }
            Haptics.error()
        }
    }
}

/// Шапка из слоёв: пока идёт жеребьёвка, она трясётся и из неё вылетают бумажки
private struct DrawingHat: View {
    var active: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        TimelineView(.animation(paused: !active || reduceMotion)) { timeline in
            let t = timeline.date.timeIntervalSinceReferenceDate
            ZStack {
                if active && !reduceMotion {
                    ForEach(0..<3, id: \.self) { index in
                        let phase = (t / 1.2 + Double(index) / 3).truncatingRemainder(dividingBy: 1)
                        Illustration("ill-draw-note")
                            .frame(width: 36)
                            .rotationEffect(.degrees(phase * 22.0 * (index == 1 ? -1.0 : 1.0)))
                            .offset(x: CGFloat(index - 1) * 34 * CGFloat(phase), y: -10 - 70 * CGFloat(phase))
                            .opacity(phase < 0.2 ? phase * 5 : 1 - phase)
                    }
                }
                Illustration(active ? "ill-draw-hat-base" : "ill-draw-hat")
                    .rotationEffect(.degrees(active && !reduceMotion ? sin(t * 20) * 6 : 0), anchor: .bottom)
            }
        }
    }
}

private struct ExclusionPicker: View {
    let members: [Member]
    var onPick: ([String]) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var picked: [String] = []

    var body: some View {
        NavigationStack {
            List(members) { member in
                Button {
                    Haptics.selection()
                    if let index = picked.firstIndex(of: member.userId) { picked.remove(at: index) }
                    else if picked.count < 2 { picked.append(member.userId) }
                } label: {
                    HStack {
                        AvatarView(name: member.displayName, ornament: member.avatarOrnament, url: member.avatarUrl, size: 34)
                        Text(member.displayName).foregroundStyle(Palette.text)
                        Spacer()
                        if picked.contains(member.userId) {
                            Image(systemName: "checkmark.circle.fill").foregroundStyle(Palette.accent).transition(.scale)
                        }
                    }
                }
            }
            .animation(.spring(response: 0.3), value: picked)
            .navigationTitle("Выбери двоих")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Готово") { onPick(picked); dismiss() }.disabled(picked.count != 2)
                }
            }
        }
        .presentationDetents([.medium, .large])
    }
}

// MARK: Настройки группы

struct GroupSettingsView: View {
    let group: Group
    @Environment(AppModel.self) private var app
    @State private var current: Group
    @State private var editing = false
    @State private var confirmDelete = false

    init(group: Group) {
        self.group = group
        _current = State(initialValue: group)
    }

    var body: some View {
        List {
            Section {
                LabeledContent("Название", value: current.name)
                LabeledContent("Бюджет", value: current.budget.formatted)
                LabeledContent("Жеребьёвка", value: DateText.human(current.drawDate, timezone: current.timezone))
                LabeledContent("Вручение", value: DateText.human(current.exchangeDate, timezone: current.timezone))
                Button("Изменить") { editing = true }
            }
            Section {
                Button("Удалить группу", role: .destructive) { confirmDelete = true }
            } footer: {
                Text("Пропадут вишлисты, переписки и результаты жеребьёвки.")
            }
        }
        .scrollContentBackground(.hidden)
        .screenBackground()
        .navigationTitle("Настройки")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(isPresented: $editing) {
            GroupFormSheet(mode: .edit(current)) { updated in
                withAnimation { current = updated }
                app.groupsChanged()
                app.toasts.show("Настройки сохранены", tone: .success)
            }
        }
        .confirmationDialog("Удалить «\(current.name)»?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Удалить", role: .destructive) {
                Task {
                    do {
                        try await app.api.deleteGroup(current.id)
                        app.groupsPath = []
                        app.groupsChanged()
                        app.toasts.show("Группа удалена")
                    } catch { app.toasts.error(error) }
                }
            }
        } message: {
            Text("Это нельзя отменить.")
        }
    }
}

// MARK: Раскрытие: бумажки разворачиваются по очереди

struct RevealView: View {
    let group: Group
    @Environment(AppModel.self) private var app
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var pairs: [RevealPair] = []
    @State private var shown = 0
    @State private var error: Error?

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Text("Кто кому дарил").font(.display(30)).foregroundStyle(Palette.heading).padding(.top, 8)
                if let error { ErrorStateView(error: error) { await load() } }
                ForEach(Array(pairs.enumerated()), id: \.element.id) { index, pair in
                    if index < shown {
                        PairCard(pair: pair)
                            .transition(.asymmetric(insertion: .scale(scale: 0.85).combined(with: .opacity), removal: .opacity))
                    }
                }
                if shown < pairs.count {
                    HStack(spacing: 10) {
                        Button("Дальше") { next() }.buttonStyle(.capsule)
                        Button("Показать всех сразу") {
                            withAnimation(.smooth) { shown = pairs.count }
                        }
                        .buttonStyle(.ghost)
                    }
                    .padding(.top, 6)
                }
            }
            .padding(.horizontal, 16).padding(.bottom, 24)
        }
        .screenBackground()
        .navigationTitle("Раскрытие")
        .navigationBarTitleDisplayMode(.inline)
        .task { await load() }
    }

    private func next() {
        Haptics.tap()
        withAnimation(.spring(response: 0.5, dampingFraction: 0.75)) { shown += 1 }
        if shown == pairs.count { app.celebrate() }
    }

    private func load() async {
        do {
            pairs = RevealPair.chain(try await app.api.revealPairs(group.id))
            error = nil
            if reduceMotion { shown = pairs.count; return }
            // Первые бумажки разворачиваются сами
            for _ in 0..<min(2, pairs.count) {
                try? await Task.sleep(for: .milliseconds(450))
                next()
            }
        } catch { self.error = error }
    }
}

private struct PairCard: View {
    let pair: RevealPair

    var body: some View {
        VStack(spacing: 12) {
            HStack(spacing: 10) {
                person(pair.giver)
                Image(systemName: "arrow.right").font(.title3.weight(.semibold)).foregroundStyle(Palette.accent)
                person(pair.recipient)
            }
            HStack {
                GiftStatusBadge(status: pair.giftStatus, outgoing: true)
                Spacer()
            }
            if let thanks = pair.thanks { ThanksView(thanks: thanks, title: "Спасибо от \(pair.recipient.displayName)") }
        }
        .padding(16)
        .background(Palette.raised, in: RoundedRectangle(cornerRadius: Radius.paper))
        .shadow(color: .black.opacity(0.08), radius: 12, y: 5)
        .rotationEffect(.degrees(Double(pair.id.unicodeScalars.reduce(0) { $0 + Int($1.value) } % 3) - 1))
    }

    private func person(_ person: RevealPerson) -> some View {
        VStack(spacing: 6) {
            AvatarView(name: person.displayName, ornament: person.avatarOrnament, url: person.avatarUrl, size: 52)
            Text(person.displayName).font(.hand(26)).lineLimit(1).minimumScaleFactor(0.6)
        }
        .frame(maxWidth: .infinity)
    }
}

// MARK: Помощник: подойдёт ли подарок

struct GiftAssistantView: View {
    let group: Group
    @Environment(AppModel.self) private var app
    @State private var idea = ""
    @State private var result: Assessment?
    @FocusState private var focused: Bool

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text("Опиши идею или вставь ссылку — сравним с вишлистом и списком «что не дарить».")
                    .foregroundStyle(Palette.muted)
                TextField("Например: набор специй для глинтвейна", text: $idea, axis: .vertical)
                    .lineLimit(2...5).padding(.vertical, 12).field()
                    .focused($focused)
                AsyncButton { await assess() } label: { Text("Проверить") }
                    .buttonStyle(.capsuleWide)
                    .disabled(idea.trimmed.isEmpty)
                if let result { AssessmentCard(assessment: result).transition(.move(edge: .bottom).combined(with: .opacity)) }
            }
            .padding(20)
            .animation(.spring(response: 0.45, dampingFraction: 0.85), value: result?.score)
        }
        .scrollDismissesKeyboard(.interactively)
        .screenBackground()
        .navigationTitle("Проверить идею")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { focused = true }
    }

    private func assess() async {
        focused = false
        let value = idea.trimmed
        let kind = (value.hasPrefix("http") || shopDomain(value) != nil && !value.contains(" ")) ? "url" : "text"
        do {
            let found = try await app.api.assessGift(group.id, kind: kind, value: value)
            Haptics.success()
            withAnimation { result = found }
        } catch { app.toasts.error(error) }
    }
}

private struct AssessmentCard: View {
    let assessment: Assessment

    private var tint: Color {
        switch assessment.verdict {
        case .good: Palette.success
        case .maybe: Palette.warning
        case .risky: Palette.danger
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 14) {
                ZStack {
                    Circle().stroke(Palette.fill, lineWidth: 6)
                    Circle().trim(from: 0, to: CGFloat(assessment.score) / 100)
                        .stroke(tint, style: StrokeStyle(lineWidth: 6, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                    Text("\(assessment.score)").font(.headline.monospacedDigit())
                }
                .frame(width: 58, height: 58)
                Text(assessment.verdict.title).font(.display(24)).foregroundStyle(tint)
            }
            ForEach(assessment.reasons, id: \.self) { reason in
                Label(reason.text, systemImage: icon(reason.kind)).font(.subheadline)
            }
            if let limitations = assessment.limitations {
                Text(limitations).font(.footnote).foregroundStyle(Palette.muted)
            }
        }
        .padding(18)
        .card()
    }

    private func icon(_ kind: AssessmentReason.Kind) -> String {
        switch kind {
        case .match: "checkmark.circle"
        case .conflict: "xmark.octagon"
        case .budget: "banknote"
        case .note: "info.circle"
        }
    }
}
