import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:odo_mobile/auth/auth_controller.dart';
import 'package:odo_mobile/auth/external_identity_provider.dart';
import 'package:odo_mobile/i18n/locale_controller.dart';
import 'package:odo_mobile/screens/login_page.dart';
import 'package:odo_mobile/theme/theme_controller.dart';

class _FakeIdentityProvider implements ExternalIdentityProvider {
  @override
  Future<String?> signInWithGoogle() async => null;

  @override
  Future<void> signOut() async {}
}

class _FakeAuthController extends AuthController {
  _FakeAuthController()
    : super(externalIdentityProvider: _FakeIdentityProvider());

  int googleLoginCalls = 0;

  @override
  Future<bool> loginWithGoogle() async {
    googleLoginCalls += 1;
    return false;
  }
}

void main() {
  testWidgets('starts Google sign-in from the login page', (tester) async {
    final authController = _FakeAuthController();

    await tester.pumpWidget(
      LocaleControllerScope(
        controller: LocaleController(),
        child: ThemeControllerScope(
          controller: ThemeController(),
          child: MaterialApp(home: LoginPage(authController: authController)),
        ),
      ),
    );

    expect(find.text('Continue with Google'), findsOneWidget);
    final googleButton = find.byKey(const Key('google-sign-in-button'));
    await tester.ensureVisible(googleButton);
    await tester.pumpAndSettle();
    await tester.tap(googleButton);
    await tester.pump();

    expect(authController.googleLoginCalls, 1);
  });
}
