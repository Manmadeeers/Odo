import 'package:flutter/material.dart';

import '../auth/auth_controller.dart';
import '../i18n/locale_controller.dart';
import '../theme/odo_theme.dart';
import '../widgets/form_widgets.dart';
import '../widgets/validators.dart';

class ProfileSecurityView extends StatefulWidget {
  const ProfileSecurityView({super.key, required this.authController});

  final AuthController authController;

  @override
  State<ProfileSecurityView> createState() => _ProfileSecurityViewState();
}

class _ProfileSecurityViewState extends State<ProfileSecurityView> {
  final _formKey = GlobalKey<FormState>();
  final _currentPasswordController = TextEditingController();
  final _newPasswordController = TextEditingController();
  final _confirmationController = TextEditingController();
  bool _isSubmitting = false;
  String? _status;
  String? _error;

  @override
  void dispose() {
    _currentPasswordController.dispose();
    _newPasswordController.dispose();
    _confirmationController.dispose();
    super.dispose();
  }

  Future<void> _changePassword() async {
    if (!_formKey.currentState!.validate()) return;
    if (_currentPasswordController.text == _newPasswordController.text) {
      setState(() {
        _error =
            'Your new password must be different from your current password';
        _status = null;
      });
      return;
    }
    if (_newPasswordController.text != _confirmationController.text) {
      setState(() {
        _error = 'New passwords do not match';
        _status = null;
      });
      return;
    }

    setState(() {
      _isSubmitting = true;
      _status = null;
      _error = null;
    });
    try {
      await widget.authController.changePassword(
        _currentPasswordController.text,
        _newPasswordController.text,
      );
      if (!mounted) return;
      _currentPasswordController.clear();
      _newPasswordController.clear();
      _confirmationController.clear();
      setState(() => _status = 'Password changed successfully');
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final email = widget.authController.user?.email ?? '';
    String? validator(String? value) {
      final message = validateNewPassword(value);
      return message == null ? null : context.tr(message);
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 24, 20, 40),
      children: [
        Text(
          context.tr('ACCOUNT SETTINGS'),
          style: TextStyle(
            color: Theme.of(context).odoSuccess,
            fontSize: 11,
            fontWeight: FontWeight.w900,
            letterSpacing: 1.4,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          context.tr('Security'),
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 4),
        Text(
          context.tr('Manage how you sign in to {email}.', {'email': email}),
        ),
        const SizedBox(height: 22),
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Theme.of(context).colorScheme.surface,
            border: Border.all(color: Theme.of(context).colorScheme.outline),
            borderRadius: BorderRadius.circular(18),
            boxShadow: [
              BoxShadow(
                color: Theme.of(context).isDark
                    ? Colors.black.withValues(alpha: 0.24)
                    : const Color(0x0A1B3423),
                blurRadius: 22,
                offset: Offset(0, 10),
              ),
            ],
          ),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CircleAvatar(
                      backgroundColor: Theme.of(context).odoSuccessContainer,
                      foregroundColor: Theme.of(context).odoSuccess,
                      child: const Icon(Icons.lock_outline_rounded),
                    ),
                    const SizedBox(width: 13),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            context.tr('Password'),
                            style: TextStyle(
                              color: Theme.of(context).colorScheme.onSurface,
                              fontSize: 19,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            context.tr(
                              'Updating it signs out your other Odo sessions.',
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 22),
                if (_status != null)
                  StatusBanner(context.tr(_status!), tone: StatusTone.success),
                if (_error != null)
                  StatusBanner(context.tr(_error!), tone: StatusTone.error),
                PasswordField(
                  controller: _currentPasswordController,
                  label: context.tr('Current password'),
                  validator: validator,
                  autofillHints: const [AutofillHints.password],
                  textInputAction: TextInputAction.next,
                ),
                const SizedBox(height: 16),
                PasswordField(
                  controller: _newPasswordController,
                  label: context.tr('New password'),
                  hint: context.tr('Use at least 12 characters.'),
                  validator: validator,
                  autofillHints: const [AutofillHints.newPassword],
                  textInputAction: TextInputAction.next,
                ),
                const SizedBox(height: 16),
                PasswordField(
                  controller: _confirmationController,
                  label: context.tr('Confirm new password'),
                  validator: validator,
                  autofillHints: const [AutofillHints.newPassword],
                  textInputAction: TextInputAction.done,
                  onFieldSubmitted: (_) => _changePassword(),
                ),
                const SizedBox(height: 22),
                SubmitButton(
                  label: context.tr('Update password'),
                  busyLabel: context.tr('Updating password…'),
                  isBusy: _isSubmitting,
                  onPressed: _changePassword,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
