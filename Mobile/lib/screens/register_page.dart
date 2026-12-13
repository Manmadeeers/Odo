import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../auth/auth_controller.dart';
import '../i18n/locale_controller.dart';
import '../widgets/auth_scaffold.dart';
import '../widgets/form_widgets.dart';
import '../widgets/validators.dart';
import 'check_email_page.dart';

class RegisterPage extends StatefulWidget {
  const RegisterPage({super.key, required this.authController});

  final AuthController authController;

  @override
  State<RegisterPage> createState() => _RegisterPageState();
}

class _RegisterPageState extends State<RegisterPage> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmationController = TextEditingController();
  bool _isSubmitting = false;
  String? _error;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _confirmationController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_passwordController.text != _confirmationController.text) {
      setState(() => _error = 'Passwords do not match');
      return;
    }

    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      _isSubmitting = true;
      _error = null;
    });
    try {
      final result = await widget.authController.api.register(
        _emailController.text.trim(),
        _passwordController.text,
      );
      if (!mounted) return;
      TextInput.finishAutofillContext();
      await Navigator.of(context).pushReplacement(
        MaterialPageRoute(
          builder: (_) => CheckEmailPage(
            authController: widget.authController,
            initialEmail: _emailController.text.trim(),
            initialMessage: result.message,
          ),
        ),
      );
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    String? validator(String? value) {
      final message = validateNewPassword(value);
      return message == null ? null : context.tr(message);
    }

    return AuthScaffold(
      eyebrow: context.tr('Join the ride'),
      title: context.tr('Create your account'),
      description: context.tr(
        'Start building a record of every road, route, and milestone.',
      ),
      footer: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(context.tr('Already have an account?')),
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(context.tr('Sign in')),
          ),
        ],
      ),
      child: AutofillGroup(
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_error != null)
                StatusBanner(context.tr(_error!), tone: StatusTone.error),
              TextFormField(
                controller: _emailController,
                validator: (value) {
                  final message = validateEmail(value);
                  return message == null ? null : context.tr(message);
                },
                autofillHints: const [AutofillHints.newUsername],
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                autocorrect: false,
                decoration: InputDecoration(
                  labelText: context.tr('Email address'),
                ),
              ),
              const SizedBox(height: 16),
              PasswordField(
                controller: _passwordController,
                label: context.tr('Password'),
                hint: context.tr('Use at least 12 characters.'),
                validator: validator,
                autofillHints: const [AutofillHints.newPassword],
                textInputAction: TextInputAction.next,
              ),
              const SizedBox(height: 16),
              PasswordField(
                controller: _confirmationController,
                label: context.tr('Confirm password'),
                validator: validator,
                autofillHints: const [AutofillHints.newPassword],
                textInputAction: TextInputAction.done,
                onFieldSubmitted: (_) => _submit(),
              ),
              const SizedBox(height: 22),
              SubmitButton(
                label: context.tr('Create account'),
                busyLabel: context.tr('Creating account…'),
                isBusy: _isSubmitting,
                onPressed: _submit,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
