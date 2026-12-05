import Foundation
import Observation
import SwiftUI

/// Состояние приложения: сервер, сессия, переходы по ссылкам, уведомления и праздничные моменты.
@MainActor
@Observable
final class AppModel {
    enum Phase { case launching, signedOut, signedIn }

    private(set) var config: ServerConfig
    private(set) var api: APIClient
    private(set) var phase: Phase = .launching
    private(set) var user: User?

    /// Код из ссылки hohoho://join/K7MQX4 — откроется после входа
    var pendingJoinCode: String?
    /// Выбранная вкладка нижней панели
    var tab: MainTab = .groups
    /// Стек экранов вкладки «Группы»
    var groupsPath: [GroupRoute] = []
    /// Меняется, когда список групп устарел (вступили, создали, удалили)
    private(set) var groupsRevision = 0

    let toasts = ToastCenter()
    let notifications = NotificationsModel()
    private(set) var confettiBurst = 0

    init() {
        let config = ServerConfig.load()
        self.config = config
        self.api = APIClient(config: config)
        MediaURL.base = config.baseURL
        wireSessionExpiry()
    }

    private func wireSessionExpiry() {
        api.onSessionExpired = { [weak self] in
            Task { @MainActor in
                guard let self, self.phase == .signedIn else { return }
                self.finishSignOut()
                self.toasts.show("Сессия закончилась, войди ещё раз")
            }
        }
    }

    // MARK: Сессия

    func bootstrap() async {
        #if DEBUG
        if await applyLaunchArguments() { return }
        #endif
        guard api.hasSession else {
            phase = .signedOut
            return
        }
        do {
            user = try await api.me()
            phase = .signedIn
        } catch {
            // Нет связи — не выкидываем из аккаунта, покажем данные по мере появления сети
            if (error as? APIError)?.status == 0, api.hasSession {
                phase = .signedIn
            } else {
                phase = .signedOut
            }
        }
    }

    func signIn(email: String, password: String) async throws {
        let response = try await api.signIn(email: email.trimmed.lowercased(), password: password)
        apply(response)
    }

    func signUp(email: String, password: String, fullName: String) async throws {
        let response = try await api.signUp(email: email.trimmed.lowercased(), password: password, fullName: fullName.trimmed)
        apply(response)
    }

    private func apply(_ response: AuthResponse) {
        api.setTokens(access: response.accessToken, refresh: response.refreshToken)
        user = response.user
        tab = pendingJoinCode == nil ? .groups : .join
        withAnimation(.smooth) { phase = .signedIn }
        Haptics.success()
    }

    func refreshUser() async {
        if let fresh = try? await api.me() { user = fresh }
    }

    func update(user: User) { self.user = user }

    func signOut() {
        let api = self.api
        Task {
            // Пока токены живы — отвязываем телефон от пушей этого аккаунта
            await DeviceNotifier.unregister(api: api)
        }
        finishSignOut()
        toasts.show("Ты вышел из аккаунта")
    }

    private func finishSignOut() {
        notifications.reset()
        api.clearTokens()
        user = nil
        tab = .groups
        groupsPath = []
        withAnimation(.smooth) { phase = .signedOut }
    }

    // MARK: Сервер

    func switchServer(_ next: ServerConfig) {
        guard next != config else { return }
        next.save()
        config = next
        api.clearTokens()
        api = APIClient(config: next)
        MediaURL.base = next.baseURL
        wireSessionExpiry()
        user = nil
        phase = .signedOut
        toasts.show(next.useDemo ? "Включён демо-сервер" : "Подключаемся к \(next.serverURL)")
    }

    func resetDemo() {
        MockStore.shared.reset()
        finishSignOut()
        toasts.show("Демо-данные сброшены", tone: .success)
    }

    // MARK: Группы и ссылки

    func groupsChanged() { groupsRevision += 1 }

    /// Открыть группу из любого места: после вступления, создания, по ссылке
    func openGroup(_ group: Group) {
        tab = .groups
        groupsPath = [.group(group)]
    }

    /// hohoho://join/K7MQX4 или https://…/join/K7MQX4
    func open(url: URL) {
        let parts = url.pathComponents.filter { $0 != "/" }
        let code: String? = url.host == "join" ? parts.first : parts.firstIndex(of: "join").flatMap { parts.indices.contains($0 + 1) ? parts[$0 + 1] : nil }
        guard let code, !code.isEmpty else { return }
        pendingJoinCode = code.uppercased()
        if phase == .signedIn { tab = .join }
        else { toasts.show("Войди, и сразу откроем приглашение") }
    }

    /// Нажали на уведомление: /groups/<id> или /groups/<id>/chat (путь или полная ссылка с сервера)
    func openNotification(_ raw: String?) {
        guard phase == .signedIn, let raw else { return }
        let parts = (URL(string: raw)?.pathComponents ?? raw.split(separator: "/").map(String.init))
            .filter { $0 != "/" && !$0.isEmpty }
        guard let index = parts.firstIndex(of: "groups"), parts.indices.contains(index + 1) else { return }
        let groupId = parts[index + 1]
        let chat = parts.indices.contains(index + 2) && parts[index + 2] == "chat"
        // ?with=santa — диалог со своим Сантой (я в нём получатель), ?with=recipient — с тем, кому дарю
        let with = URLComponents(string: raw)?.queryItems?.first { $0.name == "with" }?.value
        let role: ConversationRole? = with == "santa" ? .recipient : with == "recipient" ? .giver : nil
        Task {
            guard let group = try? await api.group(groupId) else { return }
            tab = .groups
            if chat {
                groupsPath = [.group(group), role.map { .chatAs(group, $0) } ?? .chat(group)]
            } else {
                groupsPath = [.group(group)]
            }
        }
    }

    // MARK: Приятные моменты

    /// Бумажное конфетти — только на настоящие события
    func celebrate() {
        guard !UIAccessibility.isReduceMotionEnabled else { return }
        confettiBurst += 1
    }

    #if DEBUG
    /// Для скриншотов и ручной проверки: -demoUser aigerim -openGroup g2 -resetDemo
    private func applyLaunchArguments() async -> Bool {
        let defaults = UserDefaults.standard
        if defaults.bool(forKey: "resetDemo") { MockStore.shared.reset() }
        guard let who = defaults.string(forKey: "demoUser") else { return false }
        // -useDemo YES — встроенный демо-сервер, иначе вход идёт на текущий сервер
        if defaults.bool(forKey: "useDemo") != config.useDemo, defaults.object(forKey: "useDemo") != nil {
            switchServer(ServerConfig(useDemo: defaults.bool(forKey: "useDemo"), serverURL: config.serverURL))
        }
        do {
            try await signIn(email: "\(who)@demo.kz", password: "demo1234")
            if let tab = defaults.string(forKey: "openTab").flatMap(MainTab.init(rawValue:)) { self.tab = tab }
            if let id = defaults.string(forKey: "openGroup"), let group = try? await api.group(id) {
                groupsPath = [.group(group)]
                if let screen = defaults.string(forKey: "openScreen"), let route = GroupRoute.screen(screen, group) {
                    groupsPath.append(route)
                }
            }
            return true
        } catch {
            return false
        }
    }
    #endif
}

enum MainTab: String, Hashable {
    case groups, join, profile
}
