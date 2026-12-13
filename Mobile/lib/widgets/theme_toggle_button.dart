import 'package:flutter/material.dart';

import '../i18n/locale_controller.dart';
import '../theme/theme_controller.dart';

class ThemeToggleButton extends StatelessWidget {
  const ThemeToggleButton({super.key, this.foregroundColor});

  final Color? foregroundColor;

  @override
  Widget build(BuildContext context) {
    final controller = ThemeControllerScope.of(context);
    final isDark = controller.isDark;

    return IconButton(
      tooltip: isDark
          ? context.tr('Switch to light theme')
          : context.tr('Switch to dark theme'),
      color: foregroundColor,
      onPressed: controller.toggle,
      icon: Icon(isDark ? Icons.light_mode_outlined : Icons.dark_mode_outlined),
    );
  }
}
