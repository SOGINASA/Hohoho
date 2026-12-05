import SwiftUI

// MARK: Кому дарю

struct RecipientView: View {
    let group: Group
    @Environment(AppModel.self) private var app
    @AppStorage private var opened: Bool
    @State private var state: Loadable<Recipient> = .loading

    init(group: Group) {
        self.group = group
        _opened = AppStorage(wrappedValue: false, "envelope.opened.\(group.id)")
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 22) {
                switch state {
                case .loading:
                    ProgressView().padding(.top, 80)
                case let .failed(error):
                    ErrorStateView(error: error) { await load() }
                case let .loaded(recipient):
                    if opened {
                        PaperNote(name: recipient.displayName, unfold: true).padding(.top, 12)
                        RecipientWishlist(wishlist: recipient.wishlist, budget: group.budget)
                            .appearRise(delay: 0.35)
                        HStack(spacing: 10) {
                            NavigationLink(value: GroupRoute.chatAs(group, .giver)) {
                                Label("Спросить анонимно", systemImage: "bubble.left")
                            }
                            .buttonStyle(.secondaryWide)
                            NavigationLink(value: GroupRoute.assistant(group)) {
                                Label("Проверить идею", systemImage: "wand.and.stars")
                            }
                            .buttonStyle(.secondaryWide)
                        }
                        .appearRise(delay: 0.45)
                    } else {
                        envelope
                    }
                }
            }
            .padding(.horizontal, 16).padding(.bottom, 24)
        }
        .screenBackground()
        .navigationTitle("Ты даришь")
        .navigationBarTitleDisplayMode(.inline)
        .task { await load() }
    }

    private var envelope: some View {
        VStack(spacing: 18) {
            Illustration("ill-draw-hat").frame(width: 200).padding(.top, 30)
            Text("Жеребьёвка прошла").font(.display(28)).foregroundStyle(Palette.heading)
            Text("Имя видишь только ты. Никому не показывай экран, если хочешь сохранить сюрприз.")
                .multilineTextAlignment(.center).foregroundStyle(Palette.muted)
            Button {
                Haptics.success()
                app.celebrate()
                withAnimation(.spring(response: 0.55, dampingFraction: 0.8)) { opened = true }
            } label: {
                Label("Вскрыть", systemImage: "envelope.open")
            }
            .buttonStyle(.capsuleWide)
            .padding(.top, 6)
        }
        .transition(.scale(scale: 0.9).combined(with: .opacity))
    }

    private func load() async {
        do { state = .loaded(try await app.api.recipient(group.id)) }
        catch { state = .failed(error) }
    }
}

struct RecipientWishlist: View {
    let wishlist: Wishlist
    let budget: Money

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            if wishlist.isEmpty {
                EmptyStateView(
                    illustration: "ill-empty-wishlist",
                    title: "Вишлист пока пуст",
                    text: "Спроси в анонимном чате, чего хочется. Бюджет — \(budget.budget)."
                )
            } else {
                if !wishlist.items.isEmpty {
                    SectionHeader(text: "Хочет")
                    VStack(spacing: 0) {
                        ForEach(wishlist.items) { item in
                            WishlistItemRow(item: item)
                            if item.id != wishlist.items.last?.id { Divider().padding(.leading, 16) }
                        }
                    }
                    .card()
                }
                if !wishlist.interestsText.trimmed.isEmpty {
                    SectionHeader(text: "Интересы")
                    Text(wishlist.interestsText).padding(16).frame(maxWidth: .infinity, alignment: .leading).card()
                }
                if !wishlist.doNotGiftList.isEmpty {
                    SectionHeader(text: "Лучше не дарить")
                    FlowLayout(spacing: 8) {
                        ForEach(wishlist.doNotGiftList, id: \.self) { Badge(text: $0, systemImage: "xmark", tone: .danger) }
                    }
                    .padding(.horizontal, 4)
                }
                let sizes = [("Одежда", wishlist.sizes.clothing), ("Обувь", wishlist.sizes.shoes), ("Кольцо", wishlist.sizes.ring)]
                    .compactMap { label, value in value.map { (label, $0) } }
                if !sizes.isEmpty {
                    SectionHeader(text: "Размеры")
                    HStack(spacing: 10) {
                        ForEach(sizes, id: \.0) { label, value in
                            VStack(spacing: 2) {
                                Text(label).font(.caption).foregroundStyle(Palette.muted)
                                Text(value).font(.headline)
                            }
                            .frame(maxWidth: .infinity).padding(.vertical, 12).card(radius: Radius.control)
                        }
                    }
                }
            }
        }
    }
}

struct WishlistItemRow: View {
    let item: WishlistItem

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            if let image = item.imageUrl {
                RemoteImage(url: image).frame(width: 54, height: 54)
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            VStack(alignment: .leading, spacing: 4) {
                Text(item.title).font(.body.weight(.medium)).foregroundStyle(Palette.text)
                if !item.comment.isEmpty { Text(item.comment).font(.subheadline).foregroundStyle(Palette.muted) }
                HStack(spacing: 10) {
                    if let price = item.price { Text(price.formatted).font(.subheadline.weight(.semibold)) }
                    if let url = item.url, let link = URL(string: url) {
                        Link(destination: link) {
                            Label(shopDomain(url) ?? "ссылка", systemImage: "arrow.up.right.square").font(.subheadline)
                        }
                    }
                }
            }
            Spacer(minLength: 0)
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// Перенос по строкам для чипов
struct FlowLayout: Layout {
    var spacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        arrange(width: proposal.width ?? .infinity, subviews: subviews).size
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let result = arrange(width: bounds.width, subviews: subviews)
        for (index, point) in result.points.enumerated() {
            subviews[index].place(at: CGPoint(x: bounds.minX + point.x, y: bounds.minY + point.y), proposal: .unspecified)
        }
    }

    private func arrange(width: CGFloat, subviews: Subviews) -> (size: CGSize, points: [CGPoint]) {
        var points: [CGPoint] = []
        var x: CGFloat = 0, y: CGFloat = 0, rowHeight: CGFloat = 0, maxX: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > 0 && x + size.width > width {
                x = 0
                y += rowHeight + spacing
                rowHeight = 0
            }
            points.append(CGPoint(x: x, y: y))
            x += size.width + spacing
            maxX = max(maxX, x - spacing)
            rowHeight = max(rowHeight, size.height)
        }
        return (CGSize(width: maxX, height: y + rowHeight), points)
    }
}

// MARK: Мой вишлист

struct MyWishlistView: View {
    let group: Group
    @Environment(AppModel.self) private var app
    @State private var state: Loadable<Wishlist> = .loading
    @State private var editing: EditTarget?
    @State private var interests = ""
    @State private var doNotGift = ""
    @State private var sizes = Sizes()
    @State private var saved = false
    @State private var saveTask: Task<Void, Never>?
    @State private var ready = false

    struct EditTarget: Identifiable {
        var item: WishlistItem?
        var id: String { item?.id ?? "new" }
    }

    var body: some View {
        List {
            switch state {
            case .loading:
                ProgressView().frame(maxWidth: .infinity).listRowBackground(Color.clear)
            case let .failed(error):
                ErrorStateView(error: error) { await load() }.listRowBackground(Color.clear)
            case let .loaded(wishlist):
                Section {
                    if wishlist.items.isEmpty {
                        VStack(spacing: 10) {
                            Illustration("ill-empty-wishlist").frame(width: 120)
                            Text("Добавь пару вещей — Санте будет от чего оттолкнуться")
                                .font(.subheadline).foregroundStyle(Palette.muted).multilineTextAlignment(.center)
                        }
                        .frame(maxWidth: .infinity).padding(.vertical, 10)
                    }
                    ForEach(wishlist.items) { item in
                        Button { editing = EditTarget(item: item) } label: { WishlistItemRow(item: item).padding(-14).padding(.vertical, 4) }
                            .buttonStyle(.plain)
                            .swipeActions {
                                Button(role: .destructive) { Task { await remove(item) } } label: { Label("Удалить", systemImage: "trash") }
                            }
                    }
                    Button { editing = EditTarget(item: nil) } label: {
                        Label("Добавить желание", systemImage: "plus.circle.fill").fontWeight(.medium)
                    }
                } header: {
                    Text("Хочу")
                } footer: {
                    if group.phase != .gathering { Text("Санта видит изменения сразу.") }
                }

                Section {
                    TextField("Настолки, кофе, горы", text: $interests, axis: .vertical).lineLimit(2...5)
                } header: {
                    HStack { Text("Интересы"); Spacer(); if saved { SavedMark() } }
                }

                Section {
                    TextField("Через запятую: сладкое, свечи", text: $doNotGift, axis: .vertical).lineLimit(2...5)
                } header: {
                    Text("Лучше не дарить")
                }

                Section("Размеры") {
                    SizeChips(title: "Одежда", options: ["XS", "S", "M", "L", "XL", "XXL"], value: $sizes.clothing)
                    SizeChips(title: "Обувь", options: (35...46).map(String.init), value: $sizes.shoes)
                    SizeChips(title: "Кольцо", options: (15...21).map(String.init), value: $sizes.ring)
                }
            }
        }
        .scrollContentBackground(.hidden)
        .scrollDismissesKeyboard(.interactively)
        .screenBackground()
        .navigationTitle("Мой вишлист")
        .task { await load() }
        .onChange(of: interests) { scheduleSave() }
        .onChange(of: doNotGift) { scheduleSave() }
        .onChange(of: sizes) { scheduleSave(delay: 0.2) }
        .sheet(item: $editing) { target in
            ItemEditorSheet(group: group, item: target.item) { updated, isNew in
                guard case var .loaded(wishlist) = state else { return }
                if let index = wishlist.items.firstIndex(where: { $0.id == updated.id }) { wishlist.items[index] = updated }
                else { wishlist.items.append(updated) }
                withAnimation { state = .loaded(wishlist) }
                app.groupsChanged()
                app.toasts.show(isNew ? "Добавлено в вишлист" : "Изменения сохранены", tone: .success)
            }
        }
    }

    private func load() async {
        do {
            let wishlist = try await app.api.wishlist(group.id)
            ready = false
            interests = wishlist.interestsText
            doNotGift = wishlist.doNotGift
            sizes = wishlist.sizes
            state = .loaded(wishlist)
            // Первые onChange от заполнения полей не должны сохранять
            try? await Task.sleep(for: .milliseconds(50))
            ready = true
        } catch { state = .failed(error) }
    }

    private func scheduleSave(delay: Double = 0.8) {
        guard ready else { return }
        saveTask?.cancel()
        withAnimation { saved = false }
        saveTask = Task {
            try? await Task.sleep(for: .seconds(delay))
            guard !Task.isCancelled else { return }
            do {
                _ = try await app.api.savePreferences(group.id, PreferencesInput(doNotGift: doNotGift, interests: interests, sizes: sizes))
                withAnimation(.spring) { saved = true }
                app.groupsChanged()
            } catch { app.toasts.error(error) }
        }
    }

    private func remove(_ item: WishlistItem) async {
        guard case var .loaded(wishlist) = state, let index = wishlist.items.firstIndex(of: item) else { return }
        wishlist.items.remove(at: index)
        withAnimation { state = .loaded(wishlist) }
        do {
            try await app.api.removeItem(group.id, item.id)
            app.groupsChanged()
            app.toasts.show("«\(item.title)» удалено", action: (title: "Вернуть", run: { Task { await restore(item) } }))
        } catch {
            app.toasts.error(error)
            await load()
        }
    }

    private func restore(_ item: WishlistItem) async {
        do {
            let input = WishlistItemInput(title: item.title, comment: item.comment, url: item.url ?? "", imageUrl: item.imageUrl,
                                          priceMinor: item.priceMinor, currency: item.currency)
            let back = try await app.api.addItem(group.id, input)
            guard case var .loaded(wishlist) = state else { return }
            wishlist.items.append(back)
            withAnimation { state = .loaded(wishlist) }
            app.groupsChanged()
        } catch { app.toasts.error(error) }
    }
}

private struct SizeChips: View {
    let title: String
    let options: [String]
    @Binding var value: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.subheadline).foregroundStyle(Palette.muted)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    ForEach(options, id: \.self) { option in
                        let selected = value == option
                        Button(option) {
                            Haptics.selection()
                            withAnimation(.spring(response: 0.3, dampingFraction: 0.7)) { value = selected ? nil : option }
                        }
                        .font(.subheadline.weight(.medium))
                        .frame(minWidth: 40).padding(.vertical, 7).padding(.horizontal, 8)
                        .foregroundStyle(selected ? Palette.onAccent : Palette.text)
                        .background(selected ? Palette.accent : Palette.fill, in: Capsule())
                        .scaleEffect(selected ? 1.06 : 1)
                        .buttonStyle(.plain)
                    }
                }
            }
        }
        .padding(.vertical, 4)
    }
}

/// Добавление и правка желания; ссылка сама подтягивает название, цену и картинку
struct ItemEditorSheet: View {
    let group: Group
    let item: WishlistItem?
    var onSaved: (WishlistItem, Bool) -> Void
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    @State private var title = ""
    @State private var comment = ""
    @State private var url = ""
    @State private var price = ""
    @State private var currency: Currency = .KZT
    @State private var imageUrl: String?
    @State private var previewing = false
    @State private var previewNote: String?
    @State private var urlError: String?
    @State private var titleError: String?
    @State private var previewTask: Task<Void, Never>?
    @State private var autofilled = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    FormRow(label: "Ссылка", optional: true, hint: previewNote ?? "Вставь — подставим название и цену", error: urlError) {
                        HStack {
                            TextField(text: $url, prompt: Text(verbatim: "kaspi.kz/shop/…")) { Text(verbatim: "kaspi.kz/shop/…") }
                                .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                            if previewing { ProgressView() }
                            else if autofilled { Image(systemName: "checkmark.circle.fill").foregroundStyle(Palette.success).transition(.scale) }
                        }
                        .field(invalid: urlError != nil)
                    }
                    if let imageUrl {
                        RemoteImage(url: imageUrl).frame(height: 160).frame(maxWidth: .infinity)
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                            .transition(.opacity.combined(with: .scale(scale: 0.96)))
                    }
                    FormRow(label: "Что хочется", error: titleError) {
                        TextField("Тёплый шарф", text: $title).field(invalid: titleError != nil)
                    }
                    FormRow(label: "Комментарий", optional: true) {
                        TextField("Цвет, модель, где видел", text: $comment, axis: .vertical).lineLimit(2...4)
                            .padding(.vertical, 12).field()
                    }
                    FormRow(label: "Примерная цена", optional: true) {
                        HStack(spacing: 10) {
                            TextField("0", text: $price).keyboardType(.numberPad).field()
                            Picker("Валюта", selection: $currency) {
                                ForEach(Currency.allCases) { Text($0.symbol).tag($0) }
                            }
                            .pickerStyle(.segmented).frame(width: 140)
                        }
                    }
                }
                .padding(20)
                .animation(.smooth, value: imageUrl)
                .animation(.smooth, value: autofilled)
            }
            .scrollDismissesKeyboard(.interactively)
            .background(Palette.surface)
            .navigationTitle(item == nil ? "Новое желание" : "Желание")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    AsyncButton { await save() } label: { Text("Сохранить").fontWeight(.semibold) }
                }
            }
        }
        .presentationDetents([.large])
        .presentationCornerRadius(28)
        .onAppear(perform: fill)
        .onChange(of: url) { _, value in schedulePreview(value) }
    }

    private func fill() {
        currency = group.currency
        guard let item else { return }
        title = item.title
        comment = item.comment
        url = item.url ?? ""
        imageUrl = item.imageUrl
        if let minor = item.priceMinor, minor > 0 { price = String(minor / 100) }
        if let itemCurrency = item.currency { currency = itemCurrency }
        previewTask?.cancel()
    }

    private func schedulePreview(_ value: String) {
        previewTask?.cancel()
        urlError = nil
        guard !value.trimmed.isEmpty, value != item?.url else { return }
        guard case .success = validatePublicURL(value) else { return }
        previewTask = Task {
            try? await Task.sleep(for: .milliseconds(600))
            guard !Task.isCancelled else { return }
            previewing = true
            defer { previewing = false }
            do {
                let preview = try await app.api.linkPreview(value.trimmed)
                guard !Task.isCancelled else { return }
                if title.trimmed.isEmpty, let found = preview.title { title = found }
                if price.isEmpty, let minor = preview.priceMinor, minor > 0 { price = String(minor / 100) }
                if let found = preview.currency { currency = found }
                if let found = preview.imageUrl { imageUrl = found }
                previewNote = preview.site.map { "Подставили данные с \($0)" }
                autofilled = true
                Haptics.tap()
            } catch {
                previewNote = "Не получилось прочитать страницу — заполни вручную"
            }
        }
    }

    private func save() async {
        titleError = title.trimmed.isEmpty ? "Напиши, что хочешь" : nil
        if !url.trimmed.isEmpty, case let .failure(message) = validatePublicURL(url) { urlError = message.text }
        guard titleError == nil, urlError == nil else { return Haptics.error() }
        let minor = Int(price.filter(\.isNumber)).map { $0 * 100 }
        let normalizedURL: String = url.trimmed.isEmpty ? "" : (try? validatePublicURL(url).get().absoluteString) ?? url.trimmed
        let input = WishlistItemInput(title: title.trimmed, comment: comment.trimmed, url: normalizedURL, imageUrl: imageUrl,
                                      priceMinor: minor, currency: minor == nil ? nil : currency)
        do {
            let saved = if let item { try await app.api.updateItem(group.id, item.id, input) }
                else { try await app.api.addItem(group.id, input) }
            Haptics.success()
            dismiss()
            onSaved(saved, item == nil)
        } catch {
            app.toasts.error(error)
        }
    }
}
