import SwiftUI
import UIKit

/// Колокольчик в шапке «Групп»: число новых и шторка со всеми событиями
struct NotificationsBellButton: View {
    @Environment(AppModel.self) private var app
    @State private var open = false

    var body: some View {
        let unread = app.notifications.unreadCount
        Button { open = true } label: {
            Image(systemName: unread > 0 ? "bell.badge" : "bell")
                .symbolRenderingMode(unread > 0 ? .palette : .monochrome)
                .foregroundStyle(Palette.accent, Palette.text)
        }
        .accessibilityLabel(unread > 0 ? "Уведомления: \(plural(unread, "новое", "новых", "новых"))" : "Уведомления")
        .sheet(isPresented: $open, onDismiss: {
            Task { await app.notifications.markRead(api: app.api) }
        }) {
            NotificationsSheet()
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
        }
        #if DEBUG
        // Для скриншотов: -openNotifications YES
        .task {
            if UserDefaults.standard.bool(forKey: "openNotifications") {
                try? await Task.sleep(for: .seconds(1))
                open = true
            }
        }
        #endif
    }
}

struct NotificationsSheet: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    var body: some View {
        NavigationStack {
            List {
                Section {
                    deviceRow
                } footer: {
                    Text(footer)
                }
                if let feed = app.notifications.feed {
                    if feed.notifications.isEmpty {
                        Section {
                            Text("Пока тихо. Здесь появятся жеребьёвка, сообщения в чате и спасибо за подарки.")
                                .foregroundStyle(Palette.muted)
                        }
                    } else {
                        Section {
                            ForEach(feed.notifications) { item in
                                Button {
                                    dismiss()
                                    if let groupId = item.groupId {
                                        app.openNotification(item.opensChat ? "/groups/\(groupId)/chat" : "/groups/\(groupId)")
                                    }
                                } label: { NotificationRow(item: item) }
                                .buttonStyle(.plain)
                                .disabled(item.groupId == nil)
                            }
                        }
                    }
                } else {
                    ProgressView().frame(maxWidth: .infinity)
                }
            }
            .scrollContentBackground(.hidden)
            .screenBackground()
            .navigationTitle("Уведомления")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Готово") { dismiss() } }
            }
            .task { await app.notifications.refresh(api: app.api) }
        }
    }

    @ViewBuilder private var deviceRow: some View {
        let model = app.notifications
        HStack(spacing: 12) {
            Image(systemName: "bell.fill").foregroundStyle(.white)
                .frame(width: 30, height: 30)
                .background(Palette.accent, in: RoundedRectangle(cornerRadius: 8))
            VStack(alignment: .leading, spacing: 2) {
                Text("Уведомления на iPhone").foregroundStyle(Palette.text)
                Text(model.deviceEnabled ? "Включены" : "Пришлём, даже когда приложение закрыто")
                    .font(.footnote).foregroundStyle(Palette.muted)
            }
            Spacer()
            switch model.permission {
            case .notDetermined:
                Button("Включить") {
                    Task {
                        if await model.enable(api: app.api) {
                            Haptics.success()
                            app.toasts.show("Уведомления включены", tone: .success)
                        }
                    }
                }
                .buttonStyle(.borderedProminent).buttonBorderShape(.capsule).controlSize(.small)
                .disabled(model.busy)
            case .denied:
                Button("Настройки") {
                    if let url = URL(string: UIApplication.openNotificationSettingsURLString) { openURL(url) }
                }
                .buttonStyle(.bordered).buttonBorderShape(.capsule).controlSize(.small)
            default:
                Image(systemName: "checkmark.circle.fill").foregroundStyle(Palette.success).font(.title3)
            }
        }
    }

    private var footer: String {
        switch app.notifications.permission {
        case .denied: "Уведомления запрещены — разреши их в Настройках, и они начнут приходить."
        case .notDetermined: "iOS спросит разрешение один раз. Без него события всё равно будут здесь."
        default: "Жеребьёвка, сообщения в чате, спасибо за подарок и напоминания."
        }
    }
}

private struct NotificationRow: View {
    let item: AppNotification

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: item.systemImage)
                .font(.system(size: 17, weight: .medium))
                .foregroundStyle(item.unread ? Palette.accent : Palette.muted)
                .frame(width: 38, height: 38)
                .background(item.unread ? Palette.accent.opacity(0.13) : Palette.fill, in: Circle())
            VStack(alignment: .leading, spacing: 3) {
                Text(item.text)
                    .font(.subheadline.weight(item.unread ? .semibold : .regular))
                    .foregroundStyle(Palette.text)
                    .multilineTextAlignment(.leading)
                Text([item.groupName, item.date.formatted(.relative(presentation: .named))]
                    .compactMap { $0 }.joined(separator: " · "))
                    .font(.footnote).foregroundStyle(Palette.muted)
            }
            Spacer(minLength: 0)
            if item.unread {
                Circle().fill(Palette.accent).frame(width: 9, height: 9).padding(.top, 6)
                    .accessibilityLabel("новое")
            }
        }
        .padding(.vertical, 2)
        .contentShape(Rectangle())
    }
}

/// Код приглашения одной кнопкой: нажал — код в буфере, на полторы секунды галочка
struct CopyCodeChip: View {
    let code: String
    @State private var copied = false

    var body: some View {
        Button {
            UIPasteboard.general.string = code
            Haptics.success()
            withAnimation(.snappy) { copied = true }
            Task {
                try? await Task.sleep(for: .seconds(1.5))
                withAnimation(.snappy) { copied = false }
            }
        } label: {
            HStack(spacing: 6) {
                Image(systemName: copied ? "checkmark" : "doc.on.doc").font(.caption.weight(.bold))
                Text(copied ? "Скопировано" : formatInviteCode(code))
                    .font(.system(.footnote, design: .monospaced).weight(.semibold))
                    .contentTransition(.opacity)
            }
            .foregroundStyle(copied ? Palette.success : Palette.accent)
            .padding(.horizontal, 12).padding(.vertical, 7)
            .background(copied ? Palette.success.opacity(0.15) : Palette.fill, in: Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(copied ? "Код скопирован" : "Скопировать код приглашения \(code)")
    }
}
