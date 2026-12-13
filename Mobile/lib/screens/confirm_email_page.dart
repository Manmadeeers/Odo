import 'package:flutter/material.dart';

import '../auth/auth_controller.dart';
import '../i18n/locale_controller.dart';
import '../widgets/auth_scaffold.dart';
import '../widgets/form_widgets.dart';
import '../widgets/validators.dart';
import 'check_email_page.dart';

enum _ConfirmationState { confirming, confirmed, failed }

class ConfirmEmailPage extends StatefulWidget {
  const ConfirmEmailPage({
    super.key,
    required this.authController,
    required this.token,
  });

  final AuthController authController;
  final String? token;

  @override
  State<ConfirmEmailPage> createState() => _ConfirmEmailPageState();
}

class _ConfirmEmailPageState extends State<ConfirmEmailPage> {
  late _ConfirmationState _state;
  late String _message;

  @override
  void initState() {
    super.initState();
    final token = widget.token;
    if (token == null || token.isEmpty) {
      _state = _ConfirmationState.failed;
      _message = 'This verification link is missing its token.';
    } else {
      _state = _ConfirmationState.confirming;
      _message = 'Confirming your email address…';
      _confirm(token);
    }
  }

  Future<void> _confirm(String token) async {
    try {
      final message = await widget.authController.api.confirmEmail(token);
      if (!mounted) return;
      setState(() {
        _state = _ConfirmationState.confirmed;
        _message = message;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _state = _ConfirmationState.failed;
        _message = errorMessage(error);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = switch (_state) {
      _ConfirmationState.confirmed => context.tr('You are verified'),
      _ConfirmationState.failed => context.tr('This link did not work'),
      _ConfirmationState.confirming => context.tr('Confirming your email'),
    };
    final tone = switch (_state) {
      _ConfirmationState.confirmed => StatusTone.success,
      _ConfirmationState.failed => StatusTone.error,
      _ConfirmationState.confirming => StatusTone.info,
    };

    return AuthScaffold(
      eyebrow: context.tr('Email verification'),
      title: title,
      description: context.tr(
        'A verified email keeps your account secure and recoverable.',
      ),
      footer: _state == _ConfirmationState.confirmed
          ? FilledButton(
              onPressed: () =>
                  Navigator.of(context).popUntil((route) => route.isFirst),
              child: Text(context.tr('Continue to sign in')),
            )
          : TextButton(
              onPressed: () => Navigator.of(context).pushReplacement(
                MaterialPageRoute(
                  builder: (_) =>
                      CheckEmailPage(authController: widget.authController),
                ),
              ),
              child: Text(context.tr('Request another verification email')),
            ),
      child: StatusBanner(context.tr(_message), tone: tone),
    );
  }
}
