import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../auth/auth_controller.dart';
import '../auth/auth_models.dart';
import '../i18n/locale_controller.dart';
import '../widgets/auth_scaffold.dart';
import '../widgets/form_widgets.dart';
import '../widgets/validators.dart';
import 'forgot_password_page.dart';
import 'register_page.dart';

class LoginPage extends StatefulWidget {
  const LoginPage({super.key, required this.authController});

  final AuthController authController;

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _isSubmitting = false;
  String? _error;
  String? _status;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      _isSubmitting = true;
      _error = null;
      _status = null;
    });

    try {
      await widget.authController.login(
        _emailController.text.trim(),
        _passwordController.text,
      );
      TextInput.finishAutofillContext();
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  Future<void> _signInWithGoogle() async {
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      _isSubmitting = true;
      _error = null;
      _status = null;
    });

    try {
      await widget.authController.loginWithGoogle();
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    String? validator(String? value, String? Function(String?) validate) {
      final message = validate(value);
      return message == null ? null : context.tr(message);
    }

    return AuthScaffold(
      showBack: false,
      eyebrow: context.tr('Welcome back'),
      title: context.tr('Sign in to Odo'),
      description: context.tr('Pick up where your last ride ended.'),
      footer: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(context.tr('New to Odo?')),
          TextButton(
            onPressed: () async {
              final result = await Navigator.of(context)
                  .push<RegistrationResult>(
                    MaterialPageRoute(
                      builder: (_) =>
                          RegisterPage(authController: widget.authController),
                    ),
                  );
              if (!mounted || result == null) return;
              setState(() {
                _emailController.text = result.user.email;
                _status = result.message;
                _error = null;
              });
            },
            child: Text(context.tr('Create an account')),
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
              if (_status != null)
                StatusBanner(context.tr(_status!), tone: StatusTone.success),
              TextFormField(
                controller: _emailController,
                validator: (value) => validator(value, validateEmail),
                autofillHints: const [AutofillHints.email],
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
                validator: (value) =>
                    validator(value, validateRequiredPassword),
                autofillHints: const [AutofillHints.password],
                textInputAction: TextInputAction.done,
                onFieldSubmitted: (_) => _submit(),
              ),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => ForgotPasswordPage(
                        authController: widget.authController,
                      ),
                    ),
                  ),
                  child: Text(context.tr('Forgot password?')),
                ),
              ),
              const SizedBox(height: 8),
              SubmitButton(
                label: context.tr('Sign in'),
                busyLabel: context.tr('Signing in…'),
                isBusy: _isSubmitting,
                onPressed: _isSubmitting ? null : _submit,
              ),
              const SizedBox(height: 18),
              Row(
                children: [
                  const Expanded(child: Divider()),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Text(context.tr('OR')),
                  ),
                  const Expanded(child: Divider()),
                ],
              ),
              const SizedBox(height: 18),
              OutlinedButton.icon(
                key: const Key('google-sign-in-button'),
                onPressed: _isSubmitting ? null : _signInWithGoogle,
                icon: const Icon(Icons.account_circle_outlined),
                label: Text(context.tr('Continue with Google')),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
