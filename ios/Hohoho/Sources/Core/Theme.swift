import SwiftUI
import UIKit

/// Палитра та же, что в вебе (frontend/src/shared/styles/tokens.css): бумага, хвоя, мандарин, ночь.
/// Каждый цвет сам переключается между светлой и тёмной темой.
enum Palette {
    static let surface = dynamic(light: 0xF2EBDF, dark: 0x0F1B2D)
    static let raised = dynamic(light: 0xFFFCF7, dark: 0x17263C)
    static let text = dynamic(light: 0x2A2320, dark: 0xEEF2F6)
    static let muted = dynamic(light: 0x6B5F55, dark: 0xA9B6C6)
    static let heading = dynamic(light: 0x1F3D2B, dark: 0xEEF2F6)
    static let accent = dynamic(light: 0xAD440E, dark: 0xE8742A)
    static let onAccent = dynamic(light: 0xFFFFFF, dark: 0x0F1B2D)
    static let success = dynamic(light: 0x2F6B47, dark: 0x7FBF96)
    static let danger = dynamic(light: 0xA8233A, dark: 0xE07A8A)
    static let warning = dynamic(light: 0x8A6414, dark: 0xF4C77B)
    static let line = dynamic(light: 0xD9CFBF, dark: 0x2A3A52)

    static let pine = Color(hex: 0x1F3D2B)
    static let mandarin = Color(hex: 0xE8742A)
    static let cranberry = Color(hex: 0xA8233A)
    static let foil = Color(hex: 0xC9A24A)
    static let night = Color(hex: 0x2C3E5C)

    static let fill = Color(uiColor: UIColor { trait in
        trait.userInterfaceStyle == .dark
            ? UIColor(red: 169 / 255, green: 182 / 255, blue: 198 / 255, alpha: 0.14)
            : UIColor(red: 120 / 255, green: 98 / 255, blue: 76 / 255, alpha: 0.10)
    })
    static let fillStrong = Color(uiColor: UIColor { trait in
        trait.userInterfaceStyle == .dark
            ? UIColor(red: 169 / 255, green: 182 / 255, blue: 198 / 255, alpha: 0.22)
            : UIColor(red: 120 / 255, green: 98 / 255, blue: 76 / 255, alpha: 0.16)
    })
    static var accentTint: Color { accent.opacity(0.11) }

    private static func dynamic(light: UInt32, dark: UInt32) -> Color {
        Color(uiColor: UIColor { trait in
            UIColor(hex: trait.userInterfaceStyle == .dark ? dark : light)
        })
    }
}

extension Color {
    init(hex: UInt32) { self.init(uiColor: UIColor(hex: hex)) }
}

extension UIColor {
    convenience init(hex: UInt32) {
        self.init(
            red: CGFloat((hex >> 16) & 0xFF) / 255,
            green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255,
            alpha: 1
        )
    }
}

/// Шрифты: Lora — заголовки, Caveat — «почерк» на бумажках, остальное — системный SF, как в iOS.
extension Font {
    static func display(_ size: CGFloat, relativeTo style: Font.TextStyle = .title) -> Font {
        .custom("Lora-SemiBold", size: size, relativeTo: style)
    }

    static func hand(_ size: CGFloat, relativeTo style: Font.TextStyle = .title) -> Font {
        .custom("Caveat-SemiBold", size: size, relativeTo: style)
    }
}

enum Radius {
    static let card: CGFloat = 22
    static let ticket: CGFloat = 14
    static let control: CGFloat = 14
    static let paper: CGFloat = 4
}

/// Карточка как в вебе: тёплая бумага на фоне, мягкая тень
struct CardBackground: ViewModifier {
    var radius: CGFloat = Radius.card
    func body(content: Content) -> some View {
        content
            .background(Palette.raised, in: RoundedRectangle(cornerRadius: radius, style: .continuous))
            .shadow(color: .black.opacity(0.06), radius: 10, y: 3)
    }
}

extension View {
    func card(radius: CGFloat = Radius.card) -> some View { modifier(CardBackground(radius: radius)) }

    /// Фон экрана: тёплая бумага днём, ночное небо в тёмной теме
    func screenBackground() -> some View {
        background(Palette.surface.ignoresSafeArea())
    }
}
