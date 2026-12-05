import SwiftUI

/// Вход и регистрация: иллюстрация сверху, бумажный лист с формой выезжает поверх неё
struct AuthFlowView: View {
    @Environment(AppModel.self) private var app
    @State private var mode: Mode = .signIn
    @State private var showServer = false
    @Environment(\.colorScheme) private var colorScheme

    enum Mode { case signIn, signUp }

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                // Ночью — окно и ветка с игрушками вместо стола
                Illustration(colorScheme == .dark ? "ill-night-mobile" : "ill-welcome-mobile", fill: true)
                    .frame(maxWidth: .infinity)
                    .frame(height: 340, alignment: colorScheme == .dark ? .top : .center)
                    .clipped()
                VStack(alignment: .leading, spacing: 22) {
                    LogoView(size: 30)
                    VStack(alignment: .leading, spacing: 10) {
                        Text(mode == .signIn ? "Тайный Санта без бумажек и спойлеров" : "Регистрация")
                            .font(.display(30)).foregroundStyle(Palette.heading)
                        Text("Создай группу, позови своих. В назначенный день каждый узнает, кому дарит, и больше никто.")
                            .foregroundStyle(Palette.muted)
                    }
                    if let code = app.pendingJoinCode {
                        Label("Тебя зовут в группу · \(formatInviteCode(code))", systemImage: "envelope.open")
                            .font(.subheadline.weight(.medium)).foregroundStyle(Palette.accent)
                            .padding(12).frame(maxWidth: .infinity, alignment: .leading)
                            .background(Palette.accentTint, in: RoundedRectangle(cornerRadius: 14))
                    }
                    if mode == .signIn { SignInForm() } else { SignUpForm() }
                    HStack(spacing: 4) {
                        Text(mode == .signIn ? "Впервые тут?" : "Уже есть аккаунт?").foregroundStyle(Palette.muted)
                        Button(mode == .signIn ? "Зарегистрироваться" : "Войти") {
                            withAnimation(.smooth) { mode = mode == .signIn ? .signUp : .signIn }
                        }
                        .fontWeight(.semibold)
                    }
                    if mode == .signIn {
                        Divider().padding(.vertical, 4)
                        DemoAccountsSection()
                    }
                    Button {
                        showServer = true
                    } label: {
                        Label(app.config.useDemo ? "Демо-сервер" : (URL(string: app.config.serverURL)?.host ?? app.config.serverURL), systemImage: "server.rack")
                            .font(.footnote)
                    }
                    .foregroundStyle(Palette.muted)
                    .frame(maxWidth: .infinity)
                }
                .padding(.horizontal, 20).padding(.top, 26).padding(.bottom, 32)
                .background(
                    Palette.surface,
                    in: UnevenRoundedRectangle(topLeadingRadius: 32, topTrailingRadius: 32, style: .continuous)
                )
                .offset(y: -32)
                .padding(.bottom, -32)
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Palette.surface.ignoresSafeArea())
        .ignoresSafeArea(edges: .top)
        .sheet(isPresented: $showServer) {
            NavigationStack { ServerSettingsView() }
                .presentationDetents([.medium])
        }
    }
}

private struct SignInForm: View {
    @Environment(AppModel.self) private var app
    @State private var email = ""
    @State private var password = ""
    @State private var errors: [String: String] = [:]
    @State private var serverError: String?
    @FocusState private var focus: Field?

    enum Field { case email, password }

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            FormRow(label: "Почта", error: errors["email"]) {
                TextField(text: $email, prompt: Text(verbatim: "name@mail.kz")) { Text(verbatim: "name@mail.kz") }
                    .textContentType(.emailAddress).keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                    .focused($focus, equals: .email).submitLabel(.next)
                    .onSubmit { focus = .password }
                    .field(invalid: errors["email"] != nil)
            }
            FormRow(label: "Пароль", error: errors["password"]) {
                SecureField("", text: $password)
                    .textContentType(.password)
                    .focused($focus, equals: .password).submitLabel(.go)
                    .onSubmit { Task { await submit() } }
                    .field(invalid: errors["password"] != nil)
            }
            if let serverError {
                Text(serverError).foregroundStyle(Palette.danger).font(.subheadline)
                    .transition(.opacity)
            }
            AsyncButton { await submit() } label: { Text("Войти") }
                .buttonStyle(.capsuleWide)
        }
    }

    private func submit() async {
        errors = validateCredentials(email: email, password: password)
        guard errors.isEmpty else { return Haptics.error() }
        do {
            serverError = nil
            try await app.signIn(email: email, password: password)
        } catch {
            withAnimation { serverError = error.userMessage() }
            Haptics.error()
        }
    }
}

private struct SignUpForm: View {
    @Environment(AppModel.self) private var app
    @State private var name = ""
    @State private var email = ""
    @State private var password = ""
    @State private var errors: [String: String] = [:]
    @State private var serverError: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            FormRow(label: "Как тебя зовут", hint: "Так тебя увидят участники групп", error: errors["name"]) {
                TextField("Айгерим", text: $name).textContentType(.givenName).field(invalid: errors["name"] != nil)
            }
            FormRow(label: "Почта", error: errors["email"]) {
                TextField(text: $email, prompt: Text(verbatim: "name@mail.kz")) { Text(verbatim: "name@mail.kz") }
                    .textContentType(.emailAddress).keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                    .field(invalid: errors["email"] != nil)
            }
            FormRow(label: "Пароль", hint: "Минимум 6 символов", error: errors["password"]) {
                SecureField("", text: $password).textContentType(.newPassword).field(invalid: errors["password"] != nil)
            }
            if let serverError { Text(serverError).foregroundStyle(Palette.danger).font(.subheadline) }
            AsyncButton {
                var found = validateCredentials(email: email, password: password)
                if name.trimmed.isEmpty { found["name"] = "Напиши имя — хотя бы как тебя зовут друзья" }
                errors = found
                guard found.isEmpty else { return Haptics.error() }
                do {
                    try await app.signUp(email: email, password: password, fullName: name)
                    app.toasts.show("Добро пожаловать, \(name.trimmed)!", tone: .success)
                } catch {
                    serverError = error.userMessage()
                    Haptics.error()
                }
            } label: { Text("Создать аккаунт") }
                .buttonStyle(.capsuleWide)
        }
    }
}

func validateCredentials(email: String, password: String) -> [String: String] {
    var errors: [String: String] = [:]
    if email.trimmed.range(of: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$", options: .regularExpression) == nil {
        errors["email"] = "Проверь почту: нужен адрес вида name@mail.kz"
    }
    if password.count < 6 { errors["password"] = "Пароль — минимум 6 символов" }
    return errors
}

/// Демо-аккаунты для показа: вход одним касанием
struct DemoAccountsSection: View {
    @Environment(AppModel.self) private var app
    @State private var pending: String?

    private let accounts: [(email: String, name: String, ornament: Int?, role: String, hint: String)] = [
        ("aigerim@demo.kz", "Айгерим", 1, "Организатор", "Ведёт обе группы: жеребьёвка, исключения, раскрытие пар"),
        ("boris@demo.kz", "Боря", 4, "Участник", "Вишлист заполнен, можно подключить Telegram"),
        ("vika@demo.kz", "Вика", 7, "Участник", "Ждёт подарок от Бори в «Семье»"),
        ("gosha@demo.kz", "Гоша", nil, "Новичок", "Пустой вишлист — видно подсказки и пустые экраны"),
    ]

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionHeader(text: "Демо-аккаунты — вход в одно касание")
            VStack(spacing: 0) {
                ForEach(accounts, id: \.email) { account in
                    Button {
                        guard pending == nil else { return }
                        pending = account.email
                        Task {
                            do { try await app.signIn(email: account.email, password: "demo1234") }
                            catch { app.toasts.error(error) }
                            pending = nil
                        }
                    } label: {
                        HStack(spacing: 12) {
                            AvatarView(name: account.name, ornament: account.ornament, size: 36)
                            VStack(alignment: .leading, spacing: 2) {
                                (Text(account.name).foregroundStyle(Palette.text)
                                    + Text(" · \(account.role)").font(.subheadline).foregroundStyle(Palette.muted))
                                Text(account.hint).font(.footnote).foregroundStyle(Palette.muted)
                                    .multilineTextAlignment(.leading)
                            }
                            Spacer(minLength: 8)
                            if pending == account.email { ProgressView() }
                            else { Text("Войти").font(.subheadline.weight(.semibold)).foregroundStyle(Palette.accent) }
                        }
                        .padding(.horizontal, 14).padding(.vertical, 10)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Войти как \(account.name)")
                    if account.email != accounts.last?.email { Divider().padding(.leading, 62) }
                }
            }
            .card()
            Text("Пароль у всех demo1234").font(.footnote).foregroundStyle(Palette.muted).padding(.horizontal, 16)
        }
    }
}

/// Демо-сервер внутри приложения или настоящий Flask по адресу
struct ServerSettingsView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var useDemo = true
    @State private var url = ""

    var body: some View {
        Form {
            Section {
                Toggle("Демо-сервер в приложении", isOn: $useDemo)
            } footer: {
                Text("Без интернета и бэкенда: данные хранятся на телефоне, демо-аккаунты уже созданы.")
            }
            if !useDemo {
                Section {
                    TextField(text: $url, prompt: Text(verbatim: "https://foodtrack.beast-inside.kz/api")) { Text(verbatim: "https://foodtrack.beast-inside.kz/api") }
                        .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                } header: {
                    Text("Адрес API")
                } footer: {
                    Text("По умолчанию — рабочий сервер. Для локального Flask укажи IP компьютера: http://192.168.1.10:1337/api")
                }
            }
        }
        .navigationTitle("Сервер")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .confirmationAction) {
                Button("Готово") {
                    app.switchServer(ServerConfig(useDemo: useDemo, serverURL: url.trimmed.isEmpty ? ServerConfig.defaultServer : url.trimmed))
                    dismiss()
                }
            }
            ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } }
        }
        .onAppear {
            useDemo = app.config.useDemo
            url = app.config.serverURL
        }
    }
}
