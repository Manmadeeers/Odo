import 'package:flutter/material.dart';

import '../i18n/locale_controller.dart';

class LanguageToggleButton extends StatelessWidget {
  const LanguageToggleButton({super.key, this.foregroundColor});

  final Color? foregroundColor;

  @override
  Widget build(BuildContext context) {
    final controller = context.localeController;
    return IconButton(
      tooltip: controller.isRussian
          ? context.tr('Switch to English')
          : context.tr('Switch to Russian'),
      onPressed: controller.toggle,
      color: foregroundColor,
      icon: Text(
        controller.isRussian ? 'EN' : 'RU',
        style: TextStyle(
          color: foregroundColor,
          fontSize: 12,
          fontWeight: FontWeight.w900,
        ),
      ),
    );
  }
}
