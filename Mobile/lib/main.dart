import 'package:flutter/material.dart';

import 'app.dart';
import 'auth/auth_controller.dart';
import 'theme/theme_controller.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();

  final authController = AuthController();
  final themeController = ThemeController();
  runApp(
    OdoApp(authController: authController, themeController: themeController),
  );
  authController.initialize();
  themeController.initialize();
}
