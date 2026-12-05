import PhotosUI
import SwiftUI

struct ProfileView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.openURL) private var openURL
    @State private var name = ""
    @State private var nameSaved = false
    @State private var photoItem: PhotosPickerItem?
    @State private var connecting = false
    @State private var showServer = false
    @State private var confirmReset = false
    @State private var confirmDelete = false
    @State private var saveTask: Task<Void, Never>?

    var body: some View {
        let user = app.user
        Form {
            Section {
                VStack(spacing: 12) {
                    AvatarView(name: user?.displayName ?? "?", ornament: user?.avatarOrnament, url: user?.avatarUrl, size: 92)
                        .id(user?.avatarOrnament ?? 0)
                        .transition(.scale.combined(with: .opacity))
                    Text(user?.displayName ?? "").font(.display(24)).foregroundStyle(Palette.heading)
                    if let email = user?.email { Text(email).font(.subheadline).foregroundStyle(Palette.muted) }
                }
                .frame(maxWidth: .infinity).padding(.vertical, 6)
                .listRowBackground(Color.clear)
            }

            Section {
                TextField("Имя", text: $name)
                    .textContentType(.name)
                    .onSubmit { Task { await saveName() } }
            } header: {
                HStack { Text("Как тебя видят в группах"); Spacer(); if nameSaved { SavedMark() } }
            }

            Section("Аватар") {
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 6), spacing: 10) {
                    ForEach(1...12, id: \.self) { index in
                        let selected = user?.avatarOrnament == index && user?.avatarUrl == nil
                        Button { Task { await pick(ornament: index) } } label: {
                            AvatarView(name: "", ornament: index, size: 46)
                                .overlay(Circle().strokeBorder(selected ? Palette.accent : .clear, lineWidth: 2.5))
                                .scaleEffect(selected ? 1.08 : 1)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Игрушка \(index)")
                    }
                }
                .padding(.vertical, 6)
                PhotosPicker(selection: $photoItem, matching: .images) {
                    Label("Загрузить фото", systemImage: "camera")
                }
            }

            Section {
                ForEach(NotificationChannel.allCases) { channel in
                    Button { Task { await setChannel(channel) } } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(channel.title).foregroundStyle(Palette.text)
                                Text(channel.subtitle).font(.caption).foregroundStyle(Palette.muted)
                            }
                            Spacer()
                            if user?.channel == channel {
                                Image(systemName: "checkmark").fontWeight(.semibold).foregroundStyle(Palette.accent)
                            }
                        }
                    }
                }
            } header: {
                Text("Уведомления")
            }

            Section {
                if user?.isTelegramConnected == true {
                    Label("Telegram подключён", systemImage: "checkmark.seal.fill").foregroundStyle(Palette.success)
                    Button("Отключить", role: .destructive) { Task { await disconnectTelegram() } }
                } else {
                    Button { Task { await connectTelegram() } } label: {
                        HStack {
                            Label("Подключить Telegram", systemImage: "paperplane")
                            Spacer()
                            if connecting { ProgressView() }
                        }
                    }
                    .disabled(connecting)
                }
            } header: {
                Text("Telegram")
            } footer: {
                Text(connecting ? "Нажми «Start» в боте — мы подождём." : "Бот пришлёт имя после жеребьёвки и новые сообщения из чата.")
            }

            Section("Сервер") {
                Button { showServer = true } label: {
                    LabeledContent("Подключение", value: app.config.useDemo ? "Демо" : (URL(string: app.config.serverURL)?.host ?? app.config.serverURL))
                }
                if app.config.useDemo {
                    Button("Сбросить демо-данные") { confirmReset = true }
                }
            }

            Section {
                Button("Выйти") { app.signOut() }
                Button("Удалить аккаунт", role: .destructive) { confirmDelete = true }
            }
        }
        .scrollContentBackground(.hidden)
        .screenBackground()
        .navigationTitle("Профиль")
        .animation(.spring(response: 0.4, dampingFraction: 0.8), value: user?.avatarOrnament)
        .onAppear { name = user?.displayName ?? "" }
        .onChange(of: name) { scheduleNameSave() }
        .onChange(of: photoItem) { Task { await uploadPhoto() } }
        .refreshable { await app.refreshUser() }
        .sheet(isPresented: $showServer) {
            NavigationStack { ServerSettingsView() }.presentationDetents([.medium])
        }
        .confirmationDialog("Сбросить демо-данные?", isPresented: $confirmReset, titleVisibility: .visible) {
            Button("Сбросить", role: .destructive) { app.resetDemo() }
        } message: {
            Text("Группы и аккаунты вернутся к исходному виду, ты выйдешь из аккаунта.")
        }
        .confirmationDialog("Удалить аккаунт?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Удалить", role: .destructive) {
                Task {
                    do {
                        try await app.api.deactivate()
                        app.signOut()
                    } catch { app.toasts.error(error) }
                }
            }
        } message: {
            Text("Ты пропадёшь из всех групп. Это нельзя отменить.")
        }
    }

    private func scheduleNameSave() {
        guard name.trimmed != app.user?.displayName, !name.trimmed.isEmpty else { return }
        saveTask?.cancel()
        nameSaved = false
        saveTask = Task {
            try? await Task.sleep(for: .seconds(0.9))
            guard !Task.isCancelled else { return }
            await saveName()
        }
    }

    private func saveName() async {
        guard !name.trimmed.isEmpty, name.trimmed != app.user?.displayName else { return }
        do {
            app.update(user: try await app.api.updateProfile(fullName: name.trimmed))
            withAnimation(.spring) { nameSaved = true }
        } catch { app.toasts.error(error) }
    }

    private func pick(ornament: Int) async {
        Haptics.selection()
        do { app.update(user: try await app.api.updateProfile(avatarOrnament: ornament)) }
        catch { app.toasts.error(error) }
    }

    private func uploadPhoto() async {
        guard let item = photoItem,
              let data = try? await item.loadTransferable(type: Data.self),
              let jpeg = UIImage(data: data)?.jpegForUpload(maxSide: 400, quality: 0.75)
        else { return }
        do {
            app.update(user: try await app.api.uploadAvatar(jpeg))
            app.toasts.show("Фото обновлено", tone: .success)
        } catch { app.toasts.error(error) }
        photoItem = nil
    }

    private func setChannel(_ channel: NotificationChannel) async {
        Haptics.selection()
        do {
            app.update(user: try await app.api.setNotifications(channel))
            app.toasts.show(channel == .none ? "Уведомления выключены" : "Будем писать: \(channel.title)", tone: .success)
        } catch { app.toasts.error(error) }
    }

    /// Открываем бота и ждём, пока пользователь нажмёт Start
    private func connectTelegram() async {
        do {
            let link = try await app.api.telegramLink()
            connecting = true
            defer { connecting = false }
            if let url = URL(string: link.url) { openURL(url) }
            for _ in 0..<45 {
                try await Task.sleep(for: .seconds(2))
                await app.refreshUser()
                if app.user?.isTelegramConnected == true {
                    Haptics.success()
                    app.celebrate()
                    app.toasts.show("Telegram подключён", tone: .success)
                    return
                }
            }
            app.toasts.show("Не дождались ответа от бота. Попробуй ещё раз")
        } catch {
            app.toasts.error(error)
        }
    }

    private func disconnectTelegram() async {
        do {
            app.update(user: try await app.api.disconnectTelegram())
            app.toasts.show("Telegram отключён")
        } catch { app.toasts.error(error) }
    }
}
