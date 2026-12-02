import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:odo_mobile/theme/odo_theme.dart';
import 'package:odo_mobile/theme/theme_controller.dart';

class MemoryThemePreferenceStorage implements ThemePreferenceStorage {
  MemoryThemePreferenceStorage([this.value]);

  String? value;

  @override
  Future<String?> readThemeMode() async => value;

  @override
  Future<void> writeThemeMode(String value) async {
    this.value = value;
  }
}

void main() {
  test('restores a saved dark theme preference', () async {
    final controller = ThemeController(
      storage: MemoryThemePreferenceStorage('dark'),
    );

    await controller.initialize();

    expect(controller.themeMode, ThemeMode.dark);
    expect(controller.isDark, isTrue);
  });

  test('toggles and persists the selected theme', () async {
    final storage = MemoryThemePreferenceStorage();
    final controller = ThemeController(storage: storage);

    await controller.toggle();
    expect(controller.themeMode, ThemeMode.dark);
    expect(storage.value, 'dark');

    await controller.toggle();
    expect(controller.themeMode, ThemeMode.light);
    expect(storage.value, 'light');
  });

  test('provides distinct light and dark application themes', () {
    final lightTheme = buildOdoLightTheme();
    final darkTheme = buildOdoDarkTheme();

    expect(lightTheme.brightness, Brightness.light);
    expect(darkTheme.brightness, Brightness.dark);
    expect(
      lightTheme.scaffoldBackgroundColor,
      isNot(darkTheme.scaffoldBackgroundColor),
    );
  });
}
