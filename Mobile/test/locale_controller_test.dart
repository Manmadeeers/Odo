import 'package:flutter_test/flutter_test.dart';
import 'package:odo_mobile/i18n/locale_controller.dart';

class MemoryLocalePreferenceStorage implements LocalePreferenceStorage {
  MemoryLocalePreferenceStorage([this.value]);

  String? value;

  @override
  Future<String?> readLocale() async => value;

  @override
  Future<void> writeLocale(String value) async {
    this.value = value;
  }
}

void main() {
  test('uses English when no locale has been saved', () async {
    final controller = LocaleController(
      storage: MemoryLocalePreferenceStorage(),
    );

    await controller.initialize();

    expect(controller.locale, AppLocale.en);
    expect(controller.translate('Sign in'), 'Sign in');
  });

  test('restores, toggles, and persists Russian', () async {
    final storage = MemoryLocalePreferenceStorage('ru');
    final controller = LocaleController(storage: storage);

    await controller.initialize();
    expect(controller.translate('Sign in'), 'Войти');

    await controller.toggle();
    expect(controller.locale, AppLocale.en);
    expect(storage.value, 'en');
  });

  test('replaces translation placeholders', () async {
    final controller = LocaleController(
      storage: MemoryLocalePreferenceStorage('ru'),
    );
    await controller.initialize();

    expect(
      controller.translate('Saved {date}', {'date': '13 дек 2026'}),
      'Сохранён 13 дек 2026',
    );
  });
}
