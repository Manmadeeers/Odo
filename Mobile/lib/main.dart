import 'package:flutter/material.dart';

import 'app.dart';
import 'auth/auth_controller.dart';
import 'i18n/locale_controller.dart';
import 'theme/theme_controller.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();

  final authController = AuthController();
  final localeController = LocaleController();
  final themeController = ThemeController();
  runApp(
    OdoApp(
      authController: authController,
      localeController: localeController,
      themeController: themeController,
    ),
  );
  authController.initialize();
  localeController.initialize();
  themeController.initialize();
}
