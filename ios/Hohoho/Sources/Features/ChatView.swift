import SwiftUI

/// Две анонимные переписки: со своим Сантой и со своим получателем
struct ChatView: View {
    let group: Group
    /// Какой диалог открыть первым; без него — где есть непрочитанное
    var preferredRole: ConversationRole? = nil
    @Environment(AppModel.self) private var app
    @State private var conversations: [Conversation] = []
    @State private var selected: String?
    @State private var messages: [Message] = []
    @State private var draft = ""
    @State private var error: Error?
    @FocusState private var composerFocused: Bool

    private var current: Conversation? { conversations.first { $0.id == selected } }

    var body: some View {
        VStack(spacing: 0) {
            if conversations.count > 1 {
                Picker("Переписка", selection: $selected) {
                    ForEach(conversations) { Text(title($0)).tag(Optional($0.id)) }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal, 16).padding(.vertical, 8)
            }
            if let current { header(current) }
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(spacing: 6) {
                        if messages.isEmpty, let current {
                            EmptyStateView(
                                illustration: "ill-empty-chat", title: "Пока тихо",
                                text: current.myRole == .giver
                                    ? "Спроси про размер или цвет — получатель не узнает, что это ты."
                                    : "Напиши Санте, если хочешь подсказать что-то ещё."
                            )
                        }
                        ForEach(messages) { message in
                            Bubble(message: message).id(message.id)
                                .transition(.asymmetric(insertion: .move(edge: .bottom).combined(with: .opacity), removal: .opacity))
                        }
                    }
                    .padding(.horizontal, 12).padding(.vertical, 10)
                }
                .defaultScrollAnchor(.bottom)
                .scrollDismissesKeyboard(.interactively)
                .onChange(of: messages.last?.id) { _, id in
                    guard let id else { return }
                    withAnimation(.smooth) { proxy.scrollTo(id, anchor: .bottom) }
                }
            }
            composer
        }
        .screenBackground()
        .navigationTitle("Чат")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
        .task { await loadConversations() }
        .task(id: selected) { await poll() }
    }

    private func title(_ conversation: Conversation) -> String {
        conversation.myRole == .giver ? (conversation.counterpartName ?? "Получатель") : "Мой Санта"
    }

    private func header(_ conversation: Conversation) -> some View {
        HStack(spacing: 10) {
            if conversation.myRole == .giver {
                AvatarView(name: conversation.counterpartName ?? "?", size: 34)
                VStack(alignment: .leading, spacing: 1) {
                    Text(conversation.counterpartName ?? "Получатель").font(.subheadline.weight(.semibold))
                    Text("Ты для него — анонимный Санта").font(.caption).foregroundStyle(Palette.muted)
                }
            } else {
                AvatarView(name: "Санта", mitten: conversation.mitten, size: 34)
                VStack(alignment: .leading, spacing: 1) {
                    Text("Тайный Санта").font(.subheadline.weight(.semibold))
                    Text("Кто это — узнаешь, если группа решит раскрыть пары").font(.caption).foregroundStyle(Palette.muted)
                }
            }
            Spacer()
        }
        .padding(.horizontal, 16).padding(.vertical, 8)
        .background(.bar)
    }

    private var composer: some View {
        HStack(alignment: .bottom, spacing: 8) {
            TextField("Сообщение", text: $draft, axis: .vertical)
                .lineLimit(1...5)
                .focused($composerFocused)
                .padding(.horizontal, 14).padding(.vertical, 10)
                .background(Palette.raised, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Palette.line))
            Button { Task { await send() } } label: {
                Image(systemName: "arrow.up").font(.body.weight(.bold))
                    .frame(width: 40, height: 40)
                    .foregroundStyle(Palette.onAccent)
                    .background(draft.trimmed.isEmpty ? Palette.muted.opacity(0.4) : Palette.accent, in: Circle())
            }
            .disabled(draft.trimmed.isEmpty || current == nil)
            .accessibilityLabel("Отправить")
            .animation(.easeOut(duration: 0.15), value: draft.trimmed.isEmpty)
        }
        .padding(.horizontal, 12).padding(.vertical, 8)
        .background(.bar)
    }

    private func loadConversations() async {
        do {
            conversations = try await app.api.conversations(group.id)
            if selected == nil {
                let preferred = preferredRole.flatMap { role in conversations.first { $0.myRole == role } }
                selected = (preferred ?? conversations.first { $0.unreadCount > 0 } ?? conversations.first)?.id
            }
        } catch {
            app.toasts.error(error)
        }
    }

    /// Новые сообщения раз в 4 секунды, пока экран открыт
    private func poll() async {
        guard let id = selected else { return }
        messages = []
        while !Task.isCancelled {
            do {
                let fresh = try await app.api.messages(id)
                if fresh != messages {
                    let hadIncoming = fresh.count > messages.count && !messages.isEmpty && fresh.last?.mine == false
                    withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { messages = fresh }
                    if hadIncoming { Haptics.tap() }
                    try? await app.api.markRead(id)
                }
            } catch {
                if Task.isCancelled { return }
            }
            try? await Task.sleep(for: .seconds(4))
        }
    }

    private func send() async {
        guard let id = selected else { return }
        let text = draft.trimmed
        guard !text.isEmpty else { return }
        let clientId = UUID().uuidString
        let pending = Message(id: "pending-\(clientId)", mine: true, text: text, sentAt: DateParsing.string(.now), clientId: clientId)
        draft = ""
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { messages.append(pending) }
        do {
            let sent = try await app.api.sendMessage(id, text: text, clientId: clientId)
            if let index = messages.firstIndex(where: { $0.id == pending.id }) { messages[index] = sent }
            Haptics.tap()
        } catch {
            messages.removeAll { $0.id == pending.id }
            draft = text
            app.toasts.error(error)
        }
    }
}

private struct Bubble: View {
    let message: Message

    var body: some View {
        HStack {
            if message.mine { Spacer(minLength: 50) }
            VStack(alignment: message.mine ? .trailing : .leading, spacing: 3) {
                Text(message.text)
                    .foregroundStyle(message.mine ? Palette.onAccent : Palette.text)
                Text(DateText.time(message.sentAt.asDate))
                    .font(.caption2)
                    .foregroundStyle(message.mine ? Palette.onAccent.opacity(0.75) : Palette.muted)
            }
            .padding(.horizontal, 14).padding(.vertical, 9)
            .background(message.mine ? Palette.accent : Palette.raised, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            .opacity(message.id.hasPrefix("pending-") ? 0.7 : 1)
            if !message.mine { Spacer(minLength: 50) }
        }
    }
}
