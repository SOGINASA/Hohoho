import Observation
import SwiftUI
import UIKit

/// Тактильный отклик только на значимые события: жеребьёвка, «куплено», «получено», ошибка, смена вкладки
enum Haptics {
    static func success() { UINotificationFeedbackGenerator().notificationOccurred(.success) }
    static func error() { UINotificationFeedbackGenerator().notificationOccurred(.error) }
    static func tap() { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    static func selection() { UISelectionFeedbackGenerator().selectionChanged() }
}

// MARK: Уведомления сверху, как баннеры iOS

enum ToastTone { case neutral, success, danger }

struct ToastItem: Identifiable, Equatable {
    let id = UUID()
    var text: String
    var tone: ToastTone
    var actionTitle: String?
    var action: (() -> Void)?

    static func == (lhs: ToastItem, rhs: ToastItem) -> Bool { lhs.id == rhs.id }
}

@MainActor
@Observable
final class ToastCenter {
    private(set) var items: [ToastItem] = []

    func show(_ text: String, tone: ToastTone = .neutral, action: (title: String, run: () -> Void)? = nil) {
        let item = ToastItem(text: text, tone: tone, actionTitle: action?.title, action: action?.run)
        withAnimation(.spring(response: 0.45, dampingFraction: 0.78)) {
            items.removeAll { $0.text == text }
            items = Array((items + [item]).suffix(2))
        }
        if tone == .danger { Haptics.error() }
        let seconds: Double = action == nil ? 3.2 : 6
        Task { [weak self] in
            try? await Task.sleep(for: .seconds(seconds))
            self?.dismiss(item.id)
        }
    }

    func error(_ error: Error, fallback: String = "Не получилось. Попробуй ещё раз.") {
        if error is CancellationError { return }
        show(error.userMessage(fallback), tone: .danger)
    }

    func dismiss(_ id: UUID) {
        withAnimation(.easeOut(duration: 0.25)) { items.removeAll { $0.id == id } }
    }
}

struct ToastOverlay: View {
    let center: ToastCenter

    var body: some View {
        VStack(spacing: 8) {
            ForEach(center.items) { item in
                ToastView(item: item) { center.dismiss(item.id) }
                    .transition(.move(edge: .top).combined(with: .opacity).combined(with: .scale(scale: 0.92, anchor: .top)))
            }
        }
        .padding(.horizontal, 12)
        .padding(.top, 4)
    }
}

private struct ToastView: View {
    let item: ToastItem
    let dismiss: () -> Void
    @State private var drawn = false
    @State private var dragY: CGFloat = 0

    var body: some View {
        HStack(spacing: 12) {
            icon
            Text(item.text)
                .font(.subheadline.weight(.medium))
                .foregroundStyle(Palette.text)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
            if let title = item.actionTitle {
                Button(title) {
                    item.action?()
                    dismiss()
                }
                .font(.subheadline.weight(.semibold))
                .padding(.horizontal, 14).padding(.vertical, 7)
                .background(Palette.accent, in: Capsule())
                .foregroundStyle(Palette.onAccent)
            }
        }
        .padding(.leading, 10).padding(.trailing, item.actionTitle == nil ? 16 : 8).padding(.vertical, 8)
        .background(.regularMaterial, in: Capsule())
        .shadow(color: .black.opacity(0.14), radius: 16, y: 6)
        .frame(maxWidth: 440)
        .offset(y: min(0, dragY))
        .gesture(
            DragGesture()
                .onChanged { dragY = $0.translation.height }
                .onEnded { value in
                    if value.translation.height < -24 { dismiss() } else { withAnimation(.spring) { dragY = 0 } }
                }
        )
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isStaticText)
        .onAppear {
            withAnimation(.easeOut(duration: 0.38).delay(0.16)) { drawn = true }
            UIAccessibility.post(notification: .announcement, argument: item.text)
        }
    }

    @ViewBuilder private var icon: some View {
        switch item.tone {
        case .success:
            Circle().fill(Palette.success).frame(width: 28, height: 28)
                .overlay {
                    // Галочка рисуется штрихом
                    CheckShape().trim(from: 0, to: drawn ? 1 : 0)
                        .stroke(.white, style: StrokeStyle(lineWidth: 2.6, lineCap: .round, lineJoin: .round))
                        .frame(width: 13, height: 10)
                }
        case .danger:
            Image(systemName: "exclamationmark").font(.footnote.weight(.bold)).foregroundStyle(.white)
                .frame(width: 28, height: 28).background(Palette.danger, in: Circle())
        case .neutral:
            Image(systemName: "bell.fill").font(.footnote).foregroundStyle(Palette.accent)
                .frame(width: 28, height: 28).background(Palette.fill, in: Circle())
        }
    }
}

struct CheckShape: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.midY + rect.height * 0.05))
        path.addLine(to: CGPoint(x: rect.minX + rect.width * 0.36, y: rect.maxY))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
        return path
    }
}

// MARK: Бумажное конфетти

struct ConfettiOverlay: View {
    let burst: Int
    @State private var pieces: [Piece] = []
    @State private var start = Date()

    struct Piece {
        var angle: Double
        var power: Double
        var spin: Double
        var color: Color
        var size: CGSize
        var delay: Double
    }

    var body: some View {
        TimelineView(.animation(paused: pieces.isEmpty)) { timeline in
            Canvas { context, size in
                let elapsed = timeline.date.timeIntervalSince(start)
                let origin = CGPoint(x: size.width / 2, y: min(size.height * 0.3, 260))
                for piece in pieces {
                    let t = max(0, elapsed - piece.delay)
                    let progress = min(1, t / 1.3)
                    guard progress < 1 else { continue }
                    let eased = 1 - pow(1 - progress, 3)
                    let x = origin.x + cos(piece.angle) * piece.power * eased
                    let y = origin.y + sin(piece.angle) * piece.power * 0.6 * eased + 260 * progress * progress
                    var copy = context
                    copy.opacity = 1 - progress
                    copy.translateBy(x: x, y: y)
                    copy.rotate(by: .degrees(piece.spin * progress))
                    copy.fill(Path(roundedRect: CGRect(origin: .zero, size: piece.size), cornerRadius: 1.5),
                              with: .color(piece.color))
                }
            }
        }
        .ignoresSafeArea()
        .onChange(of: burst) { launch() }
    }

    private func launch() {
        let colors = [Palette.mandarin, Palette.cranberry, Palette.pine, Palette.foil, Palette.accent]
        start = Date()
        pieces = (0..<30).map { index in
            let wide = Bool.random()
            return Piece(
                angle: Double(index) / 30 * .pi * 2 + .random(in: 0...0.5),
                power: .random(in: 90...230), spin: .random(in: -360...360), color: colors[index % colors.count],
                size: wide ? CGSize(width: 9, height: 5) : CGSize(width: 6, height: 10), delay: .random(in: 0...0.06)
            )
        }
        Task {
            try? await Task.sleep(for: .seconds(1.6))
            pieces = []
        }
    }
}
