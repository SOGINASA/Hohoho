import SwiftUI

@main
struct HohohoApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @State private var app = AppModel()
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(app)
                .tint(Palette.accent)
                .onOpenURL { app.open(url: $0) }
                .onAppear { delegate.app = app }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .background, app.phase == .signedIn, app.notifications.deviceEnabled {
                DeviceNotifier.scheduleRefresh()
            }
        }
    }
}

struct RootView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        ZStack {
            switch app.phase {
            case .launching:
                LaunchView()
            case .signedOut:
                AuthFlowView()
                    .transition(.opacity.combined(with: .scale(scale: 0.98)))
            case .signedIn:
                MainTabView()
                    .transition(.opacity.combined(with: .move(edge: .bottom)))
            }
        }
        .overlay(alignment: .top) { ToastOverlay(center: app.toasts) }
        .overlay { ConfettiOverlay(burst: app.confettiBurst).allowsHitTesting(false) }
        .task { await app.bootstrap() }
    }
}

private struct LaunchView: View {
    var body: some View {
        VStack(spacing: 16) {
            Image("LogoMark").resizable().frame(width: 96, height: 96)
                .shadow(color: .black.opacity(0.12), radius: 16, y: 8)
            ProgressView()
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .screenBackground()
    }
}

struct MainTabView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        @Bindable var app = app
        // На iOS 26 нижняя панель сама становится Liquid Glass
        TabView(selection: $app.tab) {
            Tab("Группы", systemImage: "gift", value: MainTab.groups) {
                GroupsRootView()
            }
            Tab("По коду", systemImage: "ticket", value: MainTab.join) {
                NavigationStack { JoinGroupView() }
            }
            Tab("Профиль", systemImage: "person.crop.circle", value: MainTab.profile) {
                NavigationStack { ProfileView() }
            }
        }
        .onChange(of: app.tab) { Haptics.selection() }
        .task(id: app.api.baseURL) { await pollNotifications() }
    }

    /// Пока приложение на экране — колокольчик и баннеры обновляются раз в минуту
    private func pollNotifications() async {
        await app.notifications.refresh(api: app.api)
        if app.notifications.deviceEnabled {
            await DeviceNotifier.registerRemoteIfAvailable(api: app.api)
        }
        while !Task.isCancelled {
            try? await Task.sleep(for: .seconds(60))
            await app.notifications.refresh(api: app.api)
        }
    }
}
