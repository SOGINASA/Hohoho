import PhotosUI
import SwiftUI

/// Главный экран группы: что сейчас происходит и что сделать дальше
struct GroupDetailView: View {
    @Environment(AppModel.self) private var app
    @State private var group: Group
    @State private var gifts: GiftStatuses?
    @State private var progress: GroupProgress?
    @State private var loadError: Error?
    @State private var thanksOpen = false

    init(initial: Group) { _group = State(initialValue: initial) }

    private var drawn: Bool { group.phase != .gathering }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                header.appearRise()
                datesCard.appearRise(delay: 0.04)
                if !drawn { beforeDrawCard.appearRise(delay: 0.08) }
                if drawn {
                    recipientCard.appearRise(delay: 0.08)
                    if let gifts { giftsCard(gifts).appearRise(delay: 0.12) }
                }
                if group.isOrganizer, drawn, let progress { progressCard(progress) }
                if drawn { RevealSection(group: $group) }
                links
                if let loadError {
                    Text(loadError.userMessage()).font(.footnote).foregroundStyle(Palette.danger)
                }
            }
            .padding(.horizontal, 16).padding(.bottom, 24)
        }
        .screenBackground()
        .navigationTitle(group.name)
        .navigationBarTitleDisplayMode(.inline)
        .refreshable { await load() }
        .task(id: app.groupsRevision) { await load() }
        .sheet(isPresented: $thanksOpen) {
            ThanksSheet(group: group) { thanks in
                gifts?.thanksSent = thanks
                app.celebrate()
                app.toasts.show("Спасибо отправлено Санте", tone: .success)
            }
        }
    }

    private func load() async {
        do {
            let fresh = try await app.api.group(group.id)
            withAnimation(.smooth) { group = fresh }
            if fresh.phase != .gathering {
                async let giftsCall = app.api.gifts(fresh.id)
                gifts = try await giftsCall
                if fresh.isOrganizer { progress = try? await app.api.progress(fresh.id) }
            }
            loadError = nil
        } catch {
            if (error as? APIError)?.status == 404 || (error as? APIError)?.status == 403 {
                app.toasts.error(error)
                app.groupsPath = []
                app.groupsChanged()
            } else {
                loadError = error
            }
        }
    }

    // MARK: Шапка

    private var header: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Badge(text: group.phase.label, tone: group.phase == .drawn ? .accent : .neutral)
                if group.isOrganizer { Badge(text: "Ты организатор", systemImage: "star.fill", tone: .success) }
            }
            Text(group.name).font(.display(32)).foregroundStyle(Palette.heading)
            HStack(spacing: 14) {
                Label(group.budget.budget, systemImage: "banknote")
                Label(plural(group.memberCount, "участник", "участника", "участников"), systemImage: "person.2")
            }
            .font(.subheadline).foregroundStyle(Palette.muted)
            if group.phase == .gathering {
                HStack(spacing: 8) {
                    Text("Код приглашения").font(.subheadline).foregroundStyle(Palette.muted)
                    CopyCodeChip(code: group.inviteCode)
                }
            }
        }
        .padding(.top, 4)
    }

    private var datesCard: some View {
        HStack(spacing: 0) {
            dateCell(title: "Жеребьёвка", date: group.drawDate, done: drawn)
            Divider().frame(height: 44)
            dateCell(title: "Вручение", date: group.exchangeDate, done: group.phase == .exchanged || group.phase == .archived)
        }
        .padding(.vertical, 14)
        .card()
    }

    private func dateCell(title: String, date: Date, done: Bool) -> some View {
        VStack(spacing: 4) {
            Text(title.uppercased()).font(.caption2.weight(.semibold)).tracking(1).foregroundStyle(Palette.muted)
            Text(DateText.short(date)).font(.display(20)).foregroundStyle(Palette.heading)
            Text(done ? "прошла" : DateText.relativeDays(date, timezone: group.timezone))
                .font(.footnote).foregroundStyle(done ? Palette.success : Palette.accent)
        }
        .frame(maxWidth: .infinity)
    }

    // MARK: До жеребьёвки

    private var beforeDrawCard: some View {
        HStack(spacing: 14) {
            Illustration("ill-before-draw").frame(width: 76)
            VStack(alignment: .leading, spacing: 4) {
                Text("Бумажки ещё в шапке").font(.display(19)).foregroundStyle(Palette.heading)
                Text(group.myWishlistFilled
                     ? "Жеребьёвка \(DateText.relativeDays(group.drawDate, timezone: group.timezone)). Вишлист готов — Санте будет проще."
                     : "Жеребьёвка \(DateText.relativeDays(group.drawDate, timezone: group.timezone)). Пока заполни вишлист.")
                    .font(.subheadline).foregroundStyle(Palette.muted)
            }
            Spacer(minLength: 0)
        }
        .padding(14)
        .card()
    }

    // MARK: Кому дарю

    private var recipientCard: some View {
        NavigationLink(value: GroupRoute.recipient(group)) {
            HStack(spacing: 14) {
                Illustration("ill-wax-seal-blank").frame(width: 54)
                VStack(alignment: .leading, spacing: 3) {
                    Text("Кому ты даришь").font(.display(20)).foregroundStyle(Palette.heading)
                    Text("Имя и вишлист — только для тебя").font(.subheadline).foregroundStyle(Palette.muted)
                }
                Spacer()
                Image(systemName: "chevron.right").foregroundStyle(Palette.muted)
            }
            .padding(16)
            .background(
                LinearGradient(colors: [Palette.accentTint, Palette.raised], startPoint: .topLeading, endPoint: .bottomTrailing),
                in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
            )
            .overlay(RoundedRectangle(cornerRadius: Radius.card, style: .continuous).strokeBorder(Palette.accent.opacity(0.25)))
        }
        .buttonStyle(PressableCardStyle())
    }

    // MARK: Подарки

    private func giftsCard(_ gifts: GiftStatuses) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Мой подарок").font(.subheadline.weight(.semibold))
                    GiftStatusBadge(status: gifts.outgoing, outgoing: true)
                }
                Spacer()
                if gifts.outgoing == .pending {
                    AsyncButton {
                        await update { try await app.api.markPurchased(group.id) }
                        app.toasts.show("Отмечено: подарок куплен", tone: .success)
                    } label: { Text("Купил") }
                    .buttonStyle(.secondary)
                }
            }
            if let thanks = gifts.thanksReceived {
                ThanksView(thanks: thanks, title: "Спасибо от получателя")
                    .transition(.scale(scale: 0.95).combined(with: .opacity))
            }
            Divider()
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Подарок мне").font(.subheadline.weight(.semibold))
                    GiftStatusBadge(status: gifts.incoming, outgoing: false)
                }
                Spacer()
                if gifts.incoming != .received {
                    AsyncButton {
                        await update { try await app.api.markReceived(group.id) }
                        app.celebrate()
                        app.toasts.show("Ура! Не забудь сказать Санте спасибо", tone: .success)
                    } label: { Text("Получил") }
                    .buttonStyle(.secondary)
                } else if gifts.thanksSent == nil {
                    Button("Сказать спасибо") { thanksOpen = true }.buttonStyle(.capsule)
                }
            }
            if let thanks = gifts.thanksSent {
                ThanksView(thanks: thanks, title: "Твоё спасибо Санте")
            }
        }
        .padding(16)
        .card()
        .animation(.spring(response: 0.4, dampingFraction: 0.85), value: gifts)
    }

    private func update(_ call: () async throws -> GiftStatuses) async {
        do {
            let next = try await call()
            Haptics.success()
            withAnimation { gifts = next }
            if group.isOrganizer { progress = try? await app.api.progress(group.id) }
        } catch {
            app.toasts.error(error)
        }
    }

    private func progressCard(_ progress: GroupProgress) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Как дела у группы").font(.subheadline.weight(.semibold))
            progressBar("Купили", progress.purchased + progress.received, progress.total, Palette.accent)
            progressBar("Вручили", progress.received, progress.total, Palette.success)
            Text("Видно только количество, без имён: анонимность сохраняется.").font(.footnote).foregroundStyle(Palette.muted)
        }
        .padding(16)
        .card()
    }

    private func progressBar(_ title: String, _ value: Int, _ total: Int, _ tint: Color) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text(title).font(.subheadline)
                Spacer()
                Text("\(value) из \(total)").font(.subheadline.monospacedDigit()).foregroundStyle(Palette.muted)
            }
            GeometryReader { proxy in
                Capsule().fill(Palette.fill)
                    .overlay(alignment: .leading) {
                        Capsule().fill(tint).frame(width: total == 0 ? 0 : proxy.size.width * CGFloat(value) / CGFloat(total))
                    }
            }
            .frame(height: 8)
            .animation(.spring(response: 0.6), value: value)
        }
    }

    // MARK: Ссылки

    private var links: some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionHeader(text: "В группе")
            VStack(spacing: 0) {
                link(.wishlist(group), RowLabel(
                    title: "Мой вишлист", subtitle: group.myWishlistFilled ? "Заполнен" : "Санта ждёт подсказок",
                    systemImage: "list.star", tint: group.myWishlistFilled ? Palette.success : Palette.accent
                ))
                if drawn {
                    Divider().padding(.leading, 58)
                    link(.chat(group), RowLabel(title: "Анонимный чат", subtitle: "С Сантой и с получателем", systemImage: "bubble.left.and.bubble.right", tint: Palette.night))
                    Divider().padding(.leading, 58)
                    link(.assistant(group), RowLabel(title: "Проверить идею подарка", subtitle: "Подойдёт ли получателю", systemImage: "wand.and.stars", tint: Palette.foil))
                }
                Divider().padding(.leading, 58)
                link(.members(group), RowLabel(title: "Участники", systemImage: "person.2.fill", tint: Palette.pine, detail: "\(group.memberCount)"))
                if group.isOrganizer && group.isGathering {
                    Divider().padding(.leading, 58)
                    link(.draw(group), RowLabel(title: "Жеребьёвка", subtitle: "Исключения и запуск", systemImage: "hat.widebrim", tint: Palette.cranberry))
                }
                if group.isOrganizer {
                    Divider().padding(.leading, 58)
                    link(.settings(group), RowLabel(title: "Настройки группы", systemImage: "gearshape", tint: Palette.muted))
                }
            }
            .card()
        }
    }

    private func link(_ route: GroupRoute, _ label: RowLabel) -> some View {
        NavigationLink(value: route) {
            HStack {
                label
                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Palette.muted)
            }
            .padding(.horizontal, 14).padding(.vertical, 10)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

// MARK: Спасибо

struct ThanksView: View {
    let thanks: Thanks
    let title: String

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label(title, systemImage: "heart.fill").font(.footnote.weight(.semibold)).foregroundStyle(Palette.cranberry)
            if let photo = thanks.photoUrl {
                RemoteImage(url: photo).frame(height: 180).frame(maxWidth: .infinity)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            Text(thanks.text).font(.hand(24)).foregroundStyle(Palette.text)
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Palette.cranberry.opacity(0.07), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

struct ThanksSheet: View {
    let group: Group
    var onSent: (Thanks) -> Void
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var item: PhotosPickerItem?
    @State private var photo: UIImage?
    @State private var error: String?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    Illustration("ill-gift-received").frame(width: 150).frame(maxWidth: .infinity)
                    Text("Санта не узнает, что ты знаешь, кто он. Но спасибо получит.")
                        .foregroundStyle(Palette.muted)
                    TextField("Шарф идеальный, ношу не снимая!", text: $text, axis: .vertical)
                        .lineLimit(3...8)
                        .padding(.vertical, 12)
                        .field(invalid: error != nil)
                    PhotosPicker(selection: $item, matching: .images) {
                        if let photo {
                            Image(uiImage: photo).resizable().scaledToFill()
                                .frame(height: 200).frame(maxWidth: .infinity)
                                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        } else {
                            Label("Добавить фото подарка", systemImage: "photo.badge.plus")
                                .frame(maxWidth: .infinity).frame(height: 80)
                                .background(Palette.fill, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                        }
                    }
                    if let error { Text(error).font(.footnote).foregroundStyle(Palette.danger) }
                }
                .padding(20)
            }
            .background(Palette.surface)
            .navigationTitle("Спасибо Санте")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton { await send() } label: { Text("Отправить").fontWeight(.semibold) }
                        .disabled(text.trimmed.isEmpty)
                }
            }
            .onChange(of: item) {
                Task {
                    if let data = try? await item?.loadTransferable(type: Data.self) { photo = UIImage(data: data) }
                }
            }
        }
        .presentationDetents([.medium, .large])
        .presentationCornerRadius(28)
    }

    private func send() async {
        do {
            let thanks = try await app.api.sendThanks(group.id, text: text.trimmed, photo: photo?.jpegForUpload(maxSide: 1200, quality: 0.7))
            Haptics.success()
            dismiss()
            onSent(thanks)
        } catch {
            self.error = error.userMessage()
            Haptics.error()
        }
    }
}

extension UIImage {
    /// Уменьшает фото перед отправкой, чтобы не гонять мегабайты
    func jpegForUpload(maxSide: CGFloat, quality: CGFloat) -> Data? {
        let scale = min(1, maxSide / max(size.width, size.height))
        let target = CGSize(width: size.width * scale, height: size.height * scale)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let resized = UIGraphicsImageRenderer(size: target, format: format).image { _ in draw(in: CGRect(origin: .zero, size: target)) }
        return resized.jpegData(compressionQuality: quality)
    }
}

// MARK: Раскрытие пар

private struct RevealSection: View {
    @Binding var group: Group
    @Environment(AppModel.self) private var app
    @State private var confirm = false

    var body: some View {
        let reveal = group.revealState
        if reveal.revealed {
            NavigationLink(value: GroupRoute.reveal(group)) {
                HStack(spacing: 14) {
                    Image(systemName: "sparkles").font(.title2).foregroundStyle(Palette.foil)
                    VStack(alignment: .leading, spacing: 3) {
                        Text("Пары раскрыты").font(.display(20)).foregroundStyle(Palette.heading)
                        Text("Посмотри, кто кому дарил").font(.subheadline).foregroundStyle(Palette.muted)
                    }
                    Spacer()
                    Image(systemName: "chevron.right").foregroundStyle(Palette.muted)
                }
                .padding(16).card()
            }
            .buttonStyle(PressableCardStyle())
        } else if reveal.available {
            VStack(alignment: .leading, spacing: 12) {
                Text("Раскрыть, кто кому дарил?").font(.display(20)).foregroundStyle(Palette.heading)
                Text("Когда подарки вручены, можно снять тайну. Голосуют все, раскрывает организатор.")
                    .font(.subheadline).foregroundStyle(Palette.muted)
                Toggle(isOn: Binding(get: { reveal.myVote }, set: { vote in Task { await setVote(vote) } })) {
                    Text("Я за раскрытие")
                }
                Text(plural(reveal.votes, "голос", "голоса", "голосов") + " из \(group.memberCount)")
                    .font(.footnote).foregroundStyle(Palette.muted).contentTransition(.numericText())
                if group.isOrganizer {
                    Button("Раскрыть пары") { confirm = true }.buttonStyle(.capsuleWide)
                }
            }
            .padding(16).card()
            .confirmationDialog("Раскрыть пары для всей группы?", isPresented: $confirm, titleVisibility: .visible) {
                Button("Раскрыть") { Task { await runReveal() } }
            } message: {
                Text("Отменить нельзя: все увидят, кто кому дарил.")
            }
        }
    }

    private func setVote(_ vote: Bool) async {
        do {
            let state = try await app.api.voteReveal(group.id, vote: vote)
            Haptics.selection()
            withAnimation { group.reveal = state }
        } catch { app.toasts.error(error) }
    }

    private func runReveal() async {
        do {
            let state = try await app.api.runReveal(group.id)
            withAnimation { group.reveal = state }
            app.groupsChanged()
            app.groupsPath.append(.reveal(group))
        } catch { app.toasts.error(error) }
    }
}
