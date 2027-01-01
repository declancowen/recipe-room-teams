import SwiftUI

/// The web's sign-in page (`Access.tsx`, `signIn.tsx`), drawn for a phone.
struct SignInContent: View {
  let actions: ScreenActions
  var error: String?
  var asksCode = false
  var busy = false
  var submit: ((String, String, String) -> Void)?
  @Environment(\.form) private var form
  @LocalState private var email = ""
  @LocalState private var password = ""
  @LocalState private var code = ""
  @LocalState private var shown = false
  private enum Place: Hashable { case email, password, code }
  @FocusState private var place: Place?
  private static let height: CGFloat = 48
  var body: some View {
    ScrollView {
      VStack(spacing: Metrics.medium) {
        BrandMark().frame(width: 56, height: 56).accessibilityHidden(true)
        Text(Words.App.APP.signInToRecipeRoom).roomType(.display).fontWeight(.semibold)
          .multilineTextAlignment(.center).accessibilityAddTraits(.isHeader)
          .padding(.top, Metrics.large).padding(.bottom, Metrics.small)
        field {
          TextField(NativeWords.email, text: $email).textContentType(.username).roomEmailInput()
            .focused($place, equals: .email).submitLabel(.next).onSubmit { place = .password }
        }
        field {
          Group {
            if shown {
              TextField(NativeWords.password, text: $password)
            } else {
              SecureField(NativeWords.password, text: $password)
            }
          }.textContentType(.password).roomExactInput().focused($place, equals: .password)
            .submitLabel(.go).onSubmit(send)
          Button {
            shown.toggle()
            place = .password
          } label: {
            Image(systemName: shown ? "eye.slash" : "eye").foregroundStyle(Tokens.ink3.color)
              .frame(width: Metrics.touch, height: Self.height).contentShape(Rectangle())
          }.buttonStyle(.plain).padding(.trailing, -Metrics.medium)
            .accessibilityLabel(
              shown ? Words.Access.ACCESS.hidePassword : Words.Access.ACCESS.showPassword)
        }
        if asksCode {
          field {
            TextField(Words.App.APP.codeOrRecovery, text: $code).textContentType(.oneTimeCode)
              .roomExactInput().focused($place, equals: .code).submitLabel(.go).onSubmit(send)
          }.onAppear { place = .code }
        }
        if let error {
          Text(error).roomType(.small).foregroundStyle(Tokens.danger.color)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        Button(action: send) {
          ZStack {
            Text(Words.Common.HEADS.signIn).fontWeight(.medium).opacity(busy ? 0 : 1)
            if busy { ProgressView().tint(Tokens.onAccent.color) }
          }.foregroundStyle(Tokens.onAccent.color)
            .frame(maxWidth: .infinity, minHeight: Self.height)
            .background(Tokens.accent.color, in: RoundedRectangle(cornerRadius: Tokens.rCard))
        }.buttonStyle(.plain).disabled(busy).padding(.top, Metrics.small)
        Button(action: actions.future) {
          Text(Words.App.APP.forgot).roomType(.small).foregroundStyle(Tokens.accent.color)
            .frame(maxWidth: .infinity, minHeight: Metrics.touch).contentShape(Rectangle())
        }.buttonStyle(.plain)
      }.padding(.horizontal, Metrics.gutter).frame(maxWidth: 400 + Metrics.gutter * 2)
        .padding(.top, form == .compact ? 72 : 160).padding(.bottom, Metrics.large)
        .frame(maxWidth: .infinity)
    }.scrollBounceBehavior(.basedOnSize).scrollDismissesKeyboard(.interactively)
      .background(Tokens.canvas.color)
      .onChange(of: error) { _, said in
        if let said { AccessibilityNotification.Announcement(said).post() }
      }
  }
  private func field<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
    HStack(spacing: 0) { content() }.textFieldStyle(.plain).roomType(.body)
      .padding(.horizontal, Metrics.medium).frame(minHeight: Self.height)
      .background(Tokens.surface.color, in: RoundedRectangle(cornerRadius: Tokens.rCard))
      .overlay {
        RoundedRectangle(cornerRadius: Tokens.rCard).strokeBorder(
          Tokens.line.color, lineWidth: Metrics.line)
      }
  }
  /// A press always does something: with a field empty, it goes there.
  private func send() {
    guard !busy else { return }
    if email.isEmpty {
      place = .email
    } else if password.isEmpty {
      place = .password
    } else if asksCode && code.isEmpty {
      place = .code
    } else {
      place = nil
      submit?(email, password, code)
    }
  }
}
