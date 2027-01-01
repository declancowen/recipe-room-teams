import SwiftUI

/// One labelled line of a form that stands on a page and not in a list.
struct FormField<Field: View>: View {
  let title: String
  @ViewBuilder let field: Field
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(title).roomType(.small).fontWeight(.medium)
      field.textFieldStyle(.plain).roomType(.body).padding(.horizontal, Metrics.medium)
        .frame(minHeight: Metrics.field)
        .background(Tokens.control.color, in: RoundedRectangle(cornerRadius: Tokens.rPanel))
        .overlay {
          RoundedRectangle(cornerRadius: Tokens.rPanel).strokeBorder(
            Tokens.lineStrong.color, lineWidth: Metrics.line)
        }
    }
  }
}
struct SignInContent: View {
  let actions: ScreenActions
  var error: String?
  var asksCode = false
  var busy = false
  var submit: ((String, String, String) -> Void)?
  @LocalState private var email = ""
  @LocalState private var password = ""
  @LocalState private var code = ""
  private enum Place: Hashable { case email, password, code }
  @FocusState private var place: Place?
  private var ready: Bool { !email.isEmpty && !password.isEmpty && (!asksCode || !code.isEmpty) }
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: Metrics.gutter) {
        BrandMark().frame(width: 44, height: 44).padding(.bottom, Metrics.small)
        Text(Words.Common.HEADS.signIn).roomType(.title).fontWeight(.semibold)
          .accessibilityAddTraits(.isHeader)
        if let error { FailureLine(text: error) }
        FormField(title: NativeWords.email) {
          TextField("", text: $email).textContentType(.username).roomEmailInput()
            .focused($place, equals: .email).submitLabel(.next).onSubmit { place = .password }
            .accessibilityLabel(NativeWords.email)
        }
        FormField(title: NativeWords.password) {
          SecureField("", text: $password).textContentType(.password)
            .focused($place, equals: .password).submitLabel(asksCode ? .next : .go)
            .onSubmit { if asksCode { place = .code } else { send() } }
            .accessibilityLabel(NativeWords.password)
        }
        if asksCode {
          FormField(title: NativeWords.code) {
            TextField("", text: $code).textContentType(.oneTimeCode)
              .focused($place, equals: .code).onSubmit(send)
              .accessibilityLabel(NativeWords.code)
          }.onAppear { place = .code }
        }
        RoomButton(title: Words.Common.HEADS.signIn, primary: true, wide: true, action: send)
          .disabled(!ready || busy).padding(.top, Metrics.small)
        QuietButton(title: NativeWords.forgotPassword, action: actions.future)
          .frame(maxWidth: .infinity)
      }.padding(Metrics.large).padding(.top, Metrics.section).frame(maxWidth: 420)
        .frame(maxWidth: .infinity)
    }.scrollBounceBehavior(.basedOnSize).scrollDismissesKeyboard(.interactively)
  }
  private func send() { if ready && !busy { submit?(email, password, code) } }
}
