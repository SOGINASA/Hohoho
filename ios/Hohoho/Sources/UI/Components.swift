import SwiftUI
import UIKit

// MARK: Иллюстрации

/// Иллюстрация из Resources/Illustrations (webp в двойном разрешении). Нет файла — ничего не рисуем.
struct Illustration: View {
    let name: String
    var fill = false
    init(_ name: String, fill: Bool = false) {
        self.name = name
        self.fill = fill
    }

    var body: some View {
        if let image = IllustrationCache.image(name) {
            Image(uiImage: image).resizable().aspectRatio(contentMode: fill ? .fill : .fit).accessibilityHidden(true)
        }
    }
}

enum IllustrationCache {
    nonisolated(unsafe) private static var cache: [String: UIImage] = [:]

    static func image(_ name: String) -> UIImage? {
        if let cached = cache[name] { return cached }
        guard let url = Bundle.main.url(forResource: name, withExtension: "webp"),
              let data = try? Data(contentsOf: url), let image = UIImage(data: data, scale: 2) else { return nil }
        cache[name] = image
        return image
    }
}

// MARK: Аватары: игрушка из бабушкиной коробки, фото или варежка анонимного Санты

struct AvatarView: View {
    var name: String
    var ornament: Int? = nil
    var url: String? = nil
    var mitten: Int? = nil
    var size: CGFloat = 44

    var body: some View {
        ZStack {
            Circle().fill(background)
            if let mitten {
                Illustration(String(format: "ill-mitten-%02d", mitten)).padding(size * 0.12)
            } else if let image = dataImage {
                Image(uiImage: image).resizable().scaledToFill()
            } else if let url, !url.isEmpty {
                RemoteImage(url: url)
            } else if let ornament {
                Illustration(String(format: "ill-ornament-%02d", ornament)).padding(size * 0.06)
            } else {
                Text(String(name.prefix(1)).uppercased())
                    .font(.display(size * 0.42))
                    .foregroundStyle(.white)
            }
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .accessibilityHidden(true)
    }

    private var background: Color {
        if mitten != nil || ornament != nil || dataImage != nil || !(url ?? "").isEmpty { return Palette.fill }
        let colors = [Palette.accent, Palette.pine, Palette.cranberry, Palette.night]
        return colors[name.unicodeScalars.reduce(0) { $0 + Int($1.value) } % colors.count]
    }

    /// Фото из демо-сервера приходит как data:image/jpeg;base64,…
    private var dataImage: UIImage? {
        guard let url, let comma = url.firstIndex(of: ","), url.hasPrefix("data:") else { return nil }
        return Data(base64Encoded: String(url[url.index(after: comma)...])).flatMap(UIImage.init(data:))
    }
}

/// Картинка по адресу: https — через AsyncImage, data: — сразу
struct RemoteImage: View {
    let url: String
    var body: some View {
        if url.hasPrefix("data:"), let comma = url.firstIndex(of: ","),
           let data = Data(base64Encoded: String(url[url.index(after: comma)...])), let image = UIImage(data: data) {
            Image(uiImage: image).resizable().scaledToFill()
        } else if let link = MediaURL.resolve(url) {
            AsyncImage(url: link) { phase in
                if let image = phase.image { image.resizable().scaledToFill() } else { Palette.fill }
            }
        }
    }
}

// MARK: Кнопки-капсулы

struct CapsuleButtonStyle: ButtonStyle {
    enum Kind { case primary, secondary, ghost, danger }
    var kind: Kind = .primary
    var fullWidth = false
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .padding(.horizontal, kind == .ghost ? 4 : 22)
            .frame(minHeight: kind == .ghost ? 44 : 50)
            .frame(maxWidth: fullWidth ? .infinity : nil)
            .foregroundStyle(foreground)
            .background(background, in: Capsule())
            .opacity(isEnabled ? 1 : 0.5)
            .scaleEffect(configuration.isPressed ? 0.96 : 1)
            .animation(.spring(response: 0.25, dampingFraction: 0.7), value: configuration.isPressed)
            .contentShape(Capsule())
    }

    private var foreground: Color {
        switch kind {
        case .primary: Palette.onAccent
        case .secondary, .ghost: Palette.accent
        case .danger: Palette.danger
        }
    }

    private var background: Color {
        switch kind {
        case .primary: Palette.accent
        case .secondary: Palette.fill
        case .ghost: .clear
        case .danger: Palette.danger.opacity(0.12)
        }
    }
}

extension ButtonStyle where Self == CapsuleButtonStyle {
    static var capsule: CapsuleButtonStyle { CapsuleButtonStyle() }
    static var capsuleWide: CapsuleButtonStyle { CapsuleButtonStyle(fullWidth: true) }
    static var secondary: CapsuleButtonStyle { CapsuleButtonStyle(kind: .secondary) }
    static var secondaryWide: CapsuleButtonStyle { CapsuleButtonStyle(kind: .secondary, fullWidth: true) }
    static var ghost: CapsuleButtonStyle { CapsuleButtonStyle(kind: .ghost) }
    static var danger: CapsuleButtonStyle { CapsuleButtonStyle(kind: .danger, fullWidth: true) }
}

/// Кнопка, которая сама показывает спиннер, пока выполняется действие
struct AsyncButton<Label: View>: View {
    var role: ButtonRole? = nil
    let action: () async -> Void
    @ViewBuilder let label: () -> Label
    @State private var running = false

    var body: some View {
        Button(role: role) {
            guard !running else { return }
            running = true
            Task {
                await action()
                running = false
            }
        } label: {
            ZStack {
                label().opacity(running ? 0 : 1)
                if running { ProgressView().tint(.primary) }
            }
        }
        .disabled(running)
    }
}

// MARK: Поля ввода как в iOS: заливка, крупный шрифт

struct FieldBackground: ViewModifier {
    var invalid = false
    @FocusState private var focused: Bool

    func body(content: Content) -> some View {
        content
            .font(.body)
            .padding(.horizontal, 16)
            .frame(minHeight: 50)
            .background(Palette.raised, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: Radius.control, style: .continuous)
                    .strokeBorder(invalid ? Palette.danger : (focused ? Palette.accent : Palette.line), lineWidth: focused || invalid ? 1.5 : 1)
            }
            .focused($focused)
            .animation(.easeOut(duration: 0.2), value: focused)
    }
}

extension View {
    func field(invalid: Bool = false) -> some View { modifier(FieldBackground(invalid: invalid)) }
}

struct FormRow<Content: View>: View {
    var label: String
    var optional = false
    var hint: String? = nil
    var error: String? = nil
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            (Text(label).font(.subheadline.weight(.medium))
                + Text(optional ? " — по желанию" : "").font(.subheadline).foregroundStyle(Palette.muted))
            content()
            if let error {
                Text(error).font(.footnote).foregroundStyle(Palette.danger)
                    .transition(.move(edge: .top).combined(with: .opacity))
            } else if let hint {
                Text(hint).font(.footnote).foregroundStyle(Palette.muted)
            }
        }
        .animation(.easeOut(duration: 0.2), value: error)
    }
}

// MARK: Бумажка из шапки

/// Фирменная деталь: сгиб посередине, имя почерком. При раскрытии верх переворачивается по сгибу.
struct PaperNote: View {
    var name: String
    var caption = "ты даришь"
    var unfold = false
    @State private var flipped = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(caption.uppercased())
                .font(.caption.weight(.semibold)).tracking(1.2)
                .foregroundStyle(Palette.muted)
                .padding(.horizontal, 24).padding(.top, 20).padding(.bottom, 12)
                .frame(maxWidth: .infinity, alignment: .leading)
                .rotation3DEffect(.degrees(unfold && !flipped ? -180 : 0), axis: (1, 0, 0), anchor: .bottom, perspective: 0.6)
                .overlay(alignment: .bottom) {
                    Line().stroke(Palette.line, style: StrokeStyle(lineWidth: 1, dash: [4, 4])).frame(height: 1)
                }
            Text(name)
                .font(.hand(44))
                .foregroundStyle(Palette.text)
                .padding(.horizontal, 24).padding(.top, 6).padding(.bottom, 22)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .background(Palette.raised, in: RoundedRectangle(cornerRadius: Radius.paper))
        .shadow(color: .black.opacity(0.12), radius: 18, y: 8)
        .rotationEffect(.degrees(-1.2))
        .frame(maxWidth: 320)
        .onAppear {
            guard unfold else { return }
            withAnimation(.spring(response: 0.6, dampingFraction: 0.62).delay(0.1)) { flipped = true }
        }
    }
}

struct Line: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.midY))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.midY))
        return path
    }
}

// MARK: Бейджи, пустые состояния, ошибки

struct Badge: View {
    enum Tone { case neutral, accent, success, danger }
    var text: String
    var systemImage: String? = nil
    var tone: Tone = .neutral

    var body: some View {
        HStack(spacing: 5) {
            if let systemImage { Image(systemName: systemImage).font(.caption2.weight(.semibold)) }
            Text(text).font(.footnote.weight(.semibold))
        }
        .padding(.horizontal, 10).padding(.vertical, 5)
        .foregroundStyle(color)
        .background(color.opacity(0.13), in: Capsule())
    }

    private var color: Color {
        switch tone {
        case .neutral: Palette.muted
        case .accent: Palette.accent
        case .success: Palette.success
        case .danger: Palette.danger
        }
    }
}

struct GiftStatusBadge: View {
    var status: GiftStatus
    var outgoing: Bool
    var body: some View {
        Badge(
            text: status.label(outgoing: outgoing),
            systemImage: status == .received ? "gift.fill" : status == .purchased ? "gift" : "clock",
            tone: status == .received ? .success : status == .purchased ? .accent : .neutral
        )
    }
}

struct EmptyStateView<Action: View>: View {
    var illustration: String?
    var title: String
    var text: String
    @ViewBuilder var action: () -> Action

    var body: some View {
        VStack(spacing: 14) {
            if let illustration { Illustration(illustration).frame(width: 170) }
            Text(title).font(.display(24)).foregroundStyle(Palette.heading).multilineTextAlignment(.center)
            Text(text).foregroundStyle(Palette.muted).multilineTextAlignment(.center)
            action().padding(.top, 4)
        }
        .padding(.vertical, 24)
        .frame(maxWidth: .infinity)
    }
}

extension EmptyStateView where Action == EmptyView {
    init(illustration: String?, title: String, text: String) {
        self.init(illustration: illustration, title: title, text: text) { EmptyView() }
    }
}

struct ErrorStateView: View {
    var error: Error
    var retry: () async -> Void

    var body: some View {
        let offline = (error as? APIError)?.status == 0
        EmptyStateView(
            illustration: offline ? "ill-no-connection" : "ill-not-found",
            title: offline ? "Нет связи" : "Не получилось загрузить",
            text: error.userMessage()
        ) {
            AsyncButton { await retry() } label: { Text("Попробовать ещё раз") }
                .buttonStyle(.secondary)
        }
    }
}

/// Загрузка — ошибка — данные, с повтором. Ошибку при уже показанных данных не прячет экран.
enum Loadable<Value> {
    case loading
    case failed(Error)
    case loaded(Value)

    var value: Value? {
        if case let .loaded(value) = self { return value }
        return nil
    }
}

/// Заголовок раздела в стиле iOS: мелкий, приглушённый
struct SectionHeader: View {
    var text: String
    var body: some View {
        Text(text).font(.footnote.weight(.medium)).foregroundStyle(Palette.muted)
            .padding(.horizontal, 16).frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// Строка-ссылка в группе: цветной квадратик со значком, заголовок, подзаголовок, шеврон
struct RowLabel: View {
    var title: String
    var subtitle: String? = nil
    var systemImage: String
    var tint: Color = Palette.accent
    var detail: String? = nil

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: systemImage)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(.white)
                .frame(width: 30, height: 30)
                .background(tint, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
            VStack(alignment: .leading, spacing: 2) {
                Text(title).foregroundStyle(Palette.text)
                if let subtitle { Text(subtitle).font(.subheadline).foregroundStyle(Palette.muted) }
            }
            Spacer(minLength: 8)
            if let detail { Text(detail).foregroundStyle(Palette.muted) }
        }
        .padding(.vertical, 2)
    }
}

/// Анимированное «Сохранено» с галочкой для полей с автосохранением
struct SavedMark: View {
    @State private var drawn = false
    var body: some View {
        HStack(spacing: 4) {
            CheckShape().trim(from: 0, to: drawn ? 1 : 0)
                .stroke(Palette.success, style: StrokeStyle(lineWidth: 2.2, lineCap: .round, lineJoin: .round))
                .frame(width: 11, height: 8)
            Text("Сохранено").font(.footnote.weight(.medium)).foregroundStyle(Palette.success)
        }
        .transition(.scale(scale: 0.7).combined(with: .opacity))
        .onAppear { withAnimation(.easeOut(duration: 0.35).delay(0.1)) { drawn = true } }
    }
}
