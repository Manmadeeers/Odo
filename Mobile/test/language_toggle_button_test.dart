import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:odo_mobile/i18n/locale_controller.dart';
import 'package:odo_mobile/widgets/language_toggle_button.dart';

class MemoryLocalePreferenceStorage implements LocalePreferenceStorage {
  String? value;

  @override
  Future<String?> readLocale() async => value;

  @override
  Future<void> writeLocale(String value) async {
    this.value = value;
  }
}

void main() {
  testWidgets('shows the active language while toggling to the other language', (
    tester,
  ) async {
    final controller = LocaleController(
      storage: MemoryLocalePreferenceStorage(),
    );

    await tester.pumpWidget(
      LocaleControllerScope(
        controller: controller,
        child: const MaterialApp(
          home: Scaffold(body: LanguageToggleButton()),
        ),
      ),
    );

    expect(find.text('EN'), findsOneWidget);
    expect(find.byTooltip('Switch to Russian'), findsOneWidget);

    await tester.tap(find.byType(IconButton));
    await tester.pump();

    expect(find.text('RU'), findsOneWidget);
    expect(find.byTooltip('Переключить на английский язык'), findsOneWidget);
  });
}
