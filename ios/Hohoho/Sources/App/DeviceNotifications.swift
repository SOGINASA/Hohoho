import BackgroundTasks
import Observation
import UIKit
import UserNotifications

/// Центр уведомлений в приложении и уведомления на экране iPhone.
///
/// Как события попадают на экран:
///  - Пока приложение открыто — раз в минуту спрашиваем сервер и показываем новое баннером.
///  - В фоне — системная фоновая проверка (BGAppRefreshTask), когда iOS даст время.
///  - Если на сервере есть ключ APNs (APNS_* в настройках бэкенда) и сборка подписана с push-entitlement,
///    телефон регистрируется для настоящих пушей, и они приходят сразу.
@MainActor
@Observable
final class NotificationsModel {
    private(set) var feed: NotificationFeed?
    private(set) var permission: UNAuthorizationStatus = .notDetermined
    private(set) var busy = false

    var unreadCount: Int { feed?.unreadCount ?? 0 }
    var deviceEnabled: Bool { permission == .authorized || permission == .provisional || permission == .ephemeral }

    func refresh(api: APIClient) async {
        await refreshPermission()
        guard let fresh = try? await api.notifications() else { return }
        feed = fresh
        await DeviceNotifier.deliverNew(fresh)
    }

    func markRead(api: APIClient) async {
        guard unreadCount > 0, var current = feed else { return }
        current.unreadCount = 0
        current.notifications = current.notifications.map { var item = $0; item.unread = false; return item }
        feed = current
        try? await api.markNotificationsRead()
        try? await UNUserNotificationCenter.current().setBadgeCount(0)
    }

    func refreshPermission() async {
        permission = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus
    }

    /// Только по нажатию: iOS спрашивает разрешение один раз, второй попытки не будет
    func enable(api: APIClient) async -> Bool {
        busy = true
        defer { busy = false }
        let granted = (try? await UNUserNotificationCenter.current()
            .requestAuthorization(options: [.alert, .sound, .badge])) ?? false
        await refreshPermission()
        if granted {
            DeviceNotifier.scheduleRefresh()
            await DeviceNotifier.registerRemoteIfAvailable(api: api)
        }
        return granted
    }

    func reset() {
        feed = nil
        DeviceNotifier.forgetBaseline()
    }
}

enum DeviceNotifier {
    static let refreshTaskId = "kz.hohoho.app.refresh"
    private static let lastShownKey = "notifications.lastShownId"
    private static let apnsTokenKey = "notifications.apnsToken"

    static var apnsToken: String? {
        get { UserDefaults.standard.string(forKey: apnsTokenKey) }
        set { UserDefaults.standard.set(newValue, forKey: apnsTokenKey) }
    }

    static func forgetBaseline() { UserDefaults.standard.removeObject(forKey: lastShownKey) }

    // MARK: Показ новых событий

    /// Показывает то, что пришло после прошлого раза. Первый раз только запоминает, где мы, — без лавины старого.
    static func deliverNew(_ feed: NotificationFeed) async {
        let defaults = UserDefaults.standard
        let maxId = feed.notifications.map(\.id).max() ?? 0
        guard defaults.object(forKey: lastShownKey) != nil else {
            defaults.set(maxId, forKey: lastShownKey)
            return
        }
        let last = defaults.integer(forKey: lastShownKey)
        let fresh = feed.notifications.filter { $0.unread && $0.id > last }.sorted { $0.id < $1.id }
        defaults.set(max(last, maxId), forKey: lastShownKey)

        let center = UNUserNotificationCenter.current()
        let status = await center.notificationSettings().authorizationStatus
        guard status == .authorized || status == .provisional, !fresh.isEmpty else { return }
        // Пришёл настоящий пуш — то же событие уже на экране
        if apnsToken != nil, await apnsActive() { return }

        let items = fresh.count > 3 ? [nil] : fresh.map(Optional.some)
        for item in items {
            let content = UNMutableNotificationContent()
            if let item {
                content.title = item.groupName ?? "Hohoho"
                content.body = item.text
                content.threadIdentifier = item.groupId ?? "hohoho"
                if let groupId = item.groupId {
                    content.userInfo = ["url": item.opensChat ? "/groups/\(groupId)/chat" : "/groups/\(groupId)"]
                }
            } else {
                content.title = "Hohoho"
                content.body = "Новых событий: \(fresh.count). Открой, чтобы посмотреть."
            }
            content.sound = .default
            content.badge = NSNumber(value: feed.unreadCount)
            let request = UNNotificationRequest(identifier: "event-\(item?.id ?? maxId)", content: content, trigger: nil)
            try? await center.add(request)
        }
    }

    private static func apnsActive() async -> Bool {
        await MainActor.run { UIApplication.shared.isRegisteredForRemoteNotifications }
    }

    // MARK: Фоновая проверка

    /// Регистрировать до конца запуска приложения (из AppDelegate)
    static func registerBackgroundTask() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: refreshTaskId, using: nil) { task in
            guard let task = task as? BGAppRefreshTask else { return }
            handle(task)
        }
    }

    static func scheduleRefresh() {
        let request = BGAppRefreshTaskRequest(identifier: refreshTaskId)
        request.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60)
        try? BGTaskScheduler.shared.submit(request)
    }

    private static func handle(_ task: BGAppRefreshTask) {
        scheduleRefresh()
        let work = Task {
            let config = ServerConfig.load()
            let api = APIClient(config: config)
            if api.hasSession, let feed = try? await api.notifications() {
                await deliverNew(feed)
            }
            task.setTaskCompleted(success: !Task.isCancelled)
        }
        task.expirationHandler = { work.cancel() }
    }

    // MARK: APNs

    @MainActor
    static func registerRemoteIfAvailable(api: APIClient) async {
        guard await api.apnsAvailable() else { return }
        UIApplication.shared.registerForRemoteNotifications()
    }

    static func sendToken(_ token: String, api: APIClient) async {
        apnsToken = token
        try? await api.registerDevice(token: token)
    }

    /// При выходе: чтобы пуши не приходили следующему, кто войдёт на этом телефоне
    static func unregister(api: APIClient) async {
        guard let token = apnsToken else { return }
        try? await api.unregisterDevice(token: token)
    }
}

/// Делегат приложения: фоновые задачи, токен APNs и нажатия на уведомления
final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    @MainActor weak var app: AppModel?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        DeviceNotifier.registerBackgroundTask()
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        let token = deviceToken.map { String(format: "%02x", $0) }.joined()
        Task { @MainActor in
            guard let api = app?.api else { return }
            await DeviceNotifier.sendToken(token, api: api)
        }
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        // Сборка без push-entitlement: остаёмся на фоновой проверке
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter, willPresent notification: UNNotification
    ) async -> UNNotificationPresentationOptions {
        [.banner, .list, .sound]
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse
    ) async {
        let url = response.notification.request.content.userInfo["url"] as? String
        await MainActor.run { app?.openNotification(url) }
    }
}
