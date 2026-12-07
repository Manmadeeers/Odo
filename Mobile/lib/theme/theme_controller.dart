import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

abstract interface class ThemePreferenceStorage {
  Future<String?> readThemeMode();
  Future<void> writeThemeMode(String value);
}

class SecureThemePreferenceStorage implements ThemePreferenceStorage {
  const SecureThemePreferenceStorage({FlutterSecureStorage? storage})
    : _storage = storage ?? const FlutterSecureStorage();

  static const _themeModeKey = 'odo.themeMode';

  final FlutterSecureStorage _storage;

  @override
  Future<String?> readThemeMode() => _storage.read(key: _themeModeKey);

  @override
  Future<void> writeThemeMode(String value) =>
      _storage.write(key: _themeModeKey, value: value);
}

class ThemeController extends ChangeNotifier {
  ThemeController({ThemePreferenceStorage? storage})
    : _storage = storage ?? const SecureThemePreferenceStorage();

  final ThemePreferenceStorage _storage;
  ThemeMode _themeMode = ThemeMode.light;

  ThemeMode get themeMode => _themeMode;
  bool get isDark => _themeMode == ThemeMode.dark;

  Future<void> initialize() async {
    try {
      _themeMode = await _storage.readThemeMode() == 'dark'
          ? ThemeMode.dark
          : ThemeMode.light;
    } catch (_) {
      _themeMode = ThemeMode.light;
    } finally {
      notifyListeners();
    }
  }

  Future<void> toggle() async {
    _themeMode = isDark ? ThemeMode.light : ThemeMode.dark;
    notifyListeners();

    try {
      await _storage.writeThemeMode(isDark ? 'dark' : 'light');
    } catch (_) {
      // The in-memory preference still works if device storage is unavailable.
    }
  }
}

class ThemeControllerScope extends InheritedNotifier<ThemeController> {
  const ThemeControllerScope({
    super.key,
    required ThemeController controller,
    required super.child,
  }) : super(notifier: controller);

  static ThemeController of(BuildContext context) {
    final scope = context
        .dependOnInheritedWidgetOfExactType<ThemeControllerScope>();
    assert(scope != null, 'ThemeControllerScope was not found');
    return scope!.notifier!;
  }
}
