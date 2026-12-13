import 'package:flutter/material.dart';

import '../i18n/locale_controller.dart';
import '../widgets/auth_scaffold.dart';

class SplashPage extends StatelessWidget {
  const SplashPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const OdoBrand(),
              const SizedBox(height: 22),
              const SizedBox(
                width: 25,
                height: 25,
                child: CircularProgressIndicator(strokeWidth: 3),
              ),
              const SizedBox(height: 12),
              Text(context.tr('Loading your account…')),
            ],
          ),
        ),
      ),
    );
  }
}
