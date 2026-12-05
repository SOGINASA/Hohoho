import SwiftUI

/// Знак Hohoho (варежка со звездой) и надпись шрифтом заголовков
struct LogoView: View {
    var size: CGFloat = 30
    var markOnly = false

    var body: some View {
        HStack(spacing: size * 0.32) {
            Image("LogoMark")
                .resizable()
                .frame(width: size, height: size)
                .accessibilityHidden(true)
            if !markOnly {
                Text("Hohoho")
                    .font(.display(size * 0.78))
                    .foregroundStyle(Palette.heading)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Hohoho")
    }
}
