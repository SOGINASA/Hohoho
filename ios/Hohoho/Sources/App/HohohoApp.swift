import SwiftUI

@main
struct HohohoApp: App {
    @State private var app = AppModel()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(app)
                .tint(Palette.accent)
                .onOpenURL { app.open(url: $0) }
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
            Illustration("ill-draw-hat").frame(width: 120)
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
    }
}
