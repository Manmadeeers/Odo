import 'package:flutter/material.dart';

import '../auth/auth_controller.dart';
import '../auth/auth_models.dart';
import '../i18n/locale_controller.dart';
import '../theme/odo_theme.dart';
import '../widgets/validators.dart';

class ProfileDetailsView extends StatefulWidget {
  const ProfileDetailsView({
    super.key,
    required this.authController,
    required this.isVisible,
  });

  final AuthController authController;
  final bool isVisible;

  @override
  State<ProfileDetailsView> createState() => _ProfileDetailsViewState();
}

class _ProfileDetailsViewState extends State<ProfileDetailsView> {
  final _formKey = GlobalKey<FormState>();
  final _displayNameController = TextEditingController();
  final _cityController = TextEditingController();
  final _bioController = TextEditingController();
  CyclingLevel _cyclingLevel = CyclingLevel.beginner;
  BikeType? _bikeType;
  bool _isDirty = false;
  bool _isSaving = false;

  @override
  void initState() {
    super.initState();
    widget.authController.addListener(_handleProfileChange);
    _syncFromUser();
  }

  @override
  void didUpdateWidget(covariant ProfileDetailsView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.authController != widget.authController) {
      oldWidget.authController.removeListener(_handleProfileChange);
      widget.authController.addListener(_handleProfileChange);
      _syncFromUser();
    }
    if (!oldWidget.isVisible && widget.isVisible && !_isDirty) {
      _syncFromUser();
    }
  }

  void _handleProfileChange() {
    if (!_isDirty && widget.isVisible && mounted) setState(_syncFromUser);
  }

  void _syncFromUser() {
    final user = widget.authController.user;
    if (user == null) return;
    _displayNameController.text = user.displayName;
    _cityController.text = user.city ?? '';
    _bioController.text = user.bio ?? '';
    _cyclingLevel = user.cyclingLevel;
    _bikeType = user.bikeType;
  }

  void _markDirty() {
    if (!_isDirty) setState(() => _isDirty = true);
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _isSaving = true);
    try {
      await widget.authController.updateProfile(
        displayName: _displayNameController.text.trim(),
        cyclingLevel: _cyclingLevel,
        bikeType: _bikeType,
        city: _nullableValue(_cityController.text),
        bio: _nullableValue(_bioController.text),
      );
      if (!mounted) return;
      setState(() {
        _isDirty = false;
        _syncFromUser();
      });
      _showMessage(context.tr('Your profile was updated.'));
    } catch (error) {
      if (mounted) _showMessage(errorMessage(error), isError: true);
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  String? _nullableValue(String value) {
    final trimmed = value.trim();
    return trimmed.isEmpty ? null : trimmed;
  }

  void _showMessage(String message, {bool isError = false}) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(context.tr(message)),
          backgroundColor: isError ? OdoColors.danger : OdoColors.forest,
        ),
      );
  }

  @override
  void dispose() {
    widget.authController.removeListener(_handleProfileChange);
    _displayNameController.dispose();
    _cityController.dispose();
    _bioController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: () async {
        try {
          await widget.authController.refreshProfile();
        } catch (error) {
          if (mounted) _showMessage(errorMessage(error), isError: true);
        }
      },
      child: ListView(
        key: const PageStorageKey('profile-details'),
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 36),
        children: [
          Text(
            context.tr('RIDER DETAILS'),
            style: TextStyle(
              color: Theme.of(context).odoSuccess,
              fontSize: 11,
              fontWeight: FontWeight.w900,
              letterSpacing: 1.4,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            context.tr('Make your profile yours'),
            style: Theme.of(
              context,
            ).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900),
          ),
          const SizedBox(height: 8),
          Text(
            context.tr(
              'These details stay in sync anywhere you use Odo. Your display name appears with routes you share.',
            ),
          ),
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextFormField(
                      controller: _displayNameController,
                      enabled: !_isSaving,
                      maxLength: 50,
                      textInputAction: TextInputAction.next,
                      decoration: InputDecoration(
                        labelText: context.tr('Display name'),
                        prefixIcon: const Icon(Icons.badge_outlined),
                      ),
                      validator: (value) =>
                          value == null || value.trim().isEmpty
                          ? context.tr('Enter a display name')
                          : null,
                      onChanged: (_) => _markDirty(),
                    ),
                    const SizedBox(height: 14),
                    DropdownButtonFormField<CyclingLevel>(
                      key: ValueKey(_cyclingLevel),
                      initialValue: _cyclingLevel,
                      decoration: InputDecoration(
                        labelText: context.tr('Cycling level'),
                        prefixIcon: const Icon(Icons.pedal_bike_outlined),
                      ),
                      items: CyclingLevel.values
                          .map(
                            (level) => DropdownMenuItem(
                              value: level,
                              child: Text(context.tr(_levelLabel(level))),
                            ),
                          )
                          .toList(growable: false),
                      onChanged: _isSaving
                          ? null
                          : (level) {
                              if (level == null) return;
                              setState(() {
                                _cyclingLevel = level;
                                _isDirty = true;
                              });
                            },
                    ),
                    const SizedBox(height: 14),
                    DropdownButtonFormField<String>(
                      key: ValueKey(_bikeType),
                      initialValue: _bikeType?.name ?? '',
                      decoration: InputDecoration(
                        labelText: context.tr('Bike type'),
                        prefixIcon: const Icon(Icons.directions_bike_outlined),
                      ),
                      items: [
                        DropdownMenuItem(
                          value: '',
                          child: Text(context.tr('Not selected')),
                        ),
                        ...BikeType.values.map(
                          (type) => DropdownMenuItem(
                            value: type.name,
                            child: Text(context.tr(_bikeTypeLabel(type))),
                          ),
                        ),
                      ],
                      onChanged: _isSaving
                          ? null
                          : (value) {
                              setState(() {
                                _bikeType = value == null || value.isEmpty
                                    ? null
                                    : BikeType.values.firstWhere(
                                        (type) => type.name == value,
                                      );
                                _isDirty = true;
                              });
                            },
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _cityController,
                      enabled: !_isSaving,
                      maxLength: 100,
                      textInputAction: TextInputAction.next,
                      decoration: InputDecoration(
                        labelText: context.tr('City'),
                        prefixIcon: const Icon(Icons.location_city_outlined),
                      ),
                      onChanged: (_) => _markDirty(),
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _bioController,
                      enabled: !_isSaving,
                      maxLength: 280,
                      minLines: 3,
                      maxLines: 5,
                      decoration: InputDecoration(
                        labelText: context.tr('About you'),
                        alignLabelWithHint: true,
                        prefixIcon: const Icon(Icons.notes_rounded),
                      ),
                      onChanged: (_) => _markDirty(),
                    ),
                    const SizedBox(height: 20),
                    FilledButton.icon(
                      key: const Key('save-profile-button'),
                      onPressed: _isSaving || !_isDirty ? null : _save,
                      icon: _isSaving
                          ? const SizedBox.square(
                              dimension: 18,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(Icons.save_outlined),
                      label: Text(
                        context.tr(_isSaving ? 'Saving…' : 'Save profile'),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _levelLabel(CyclingLevel level) => switch (level) {
    CyclingLevel.beginner => 'Beginner',
    CyclingLevel.intermediate => 'Intermediate',
    CyclingLevel.advanced => 'Advanced',
    CyclingLevel.professional => 'Professional',
  };

  String _bikeTypeLabel(BikeType type) => switch (type) {
    BikeType.road => 'Road bike',
    BikeType.mountain => 'Mountain bike',
    BikeType.gravel => 'Gravel bike',
    BikeType.city => 'City bike',
    BikeType.hybrid => 'Hybrid bike',
    BikeType.touring => 'Touring bike',
    BikeType.electric => 'Electric bike',
    BikeType.bmx => 'BMX',
    BikeType.other => 'Other',
  };
}
