import 'package:flutter/material.dart';

import '../api/api_exception.dart';
import '../api/teams_api.dart';
import '../auth/auth_controller.dart';
import '../i18n/locale_controller.dart';
import '../theme/odo_theme.dart';

class SocialView extends StatefulWidget {
  const SocialView({super.key, required this.authController});
  final AuthController authController;

  @override
  State<SocialView> createState() => _SocialViewState();
}

class _SocialViewState extends State<SocialView> {
  List<Team>? _teams;
  bool _busy = false;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  Future<void> _refresh() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _failed = false;
    });
    try {
      final result = await widget.authController.runAuthenticated(
        TeamsApi.list,
      );
      if (mounted) setState(() => _teams = result);
    } catch (_) {
      if (mounted) setState(() => _failed = true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _update(Team updated) {
    setState(() {
      _teams = [
        if (!_teams!.any((team) => team.id == updated.id)) updated,
        for (final team in _teams!) team.id == updated.id ? updated : team,
      ];
    });
  }

  Future<void> _enterName([Team? team]) async {
    final auth = widget.authController;
    final updated = await showDialog<Team>(
      context: context,
      barrierDismissible: false,
      builder: (context) => _NameDialog(
        team: team,
        submit: (name) => auth.runAuthenticated(
          (token) => team == null
              ? TeamsApi.create(token, name)
              : TeamsApi.add(token, team.id, name),
        ),
      ),
    );
    if (mounted && updated != null) _update(updated);
  }

  Future<void> _remove(Team team, TeamMember member) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(
          context.tr('Remove {rider} from {team}?', {
            'rider': member.displayName,
            'team': team.name,
          }),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(context.tr('Cancel')),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: Theme.of(context).colorScheme.error,
              foregroundColor: Theme.of(context).colorScheme.onError,
            ),
            onPressed: () => Navigator.pop(context, true),
            child: Text(context.tr('Remove')),
          ),
        ],
      ),
    );
    if (!mounted || confirmed != true) return;
    setState(() => _busy = true);
    try {
      final updated = await widget.authController.runAuthenticated(
        (token) => TeamsApi.remove(token, team.id, member.id),
      );
      if (mounted) _update(updated);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(context.tr('Could not update the team. Try again.')),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final teams = _teams;
    return RefreshIndicator(
      onRefresh: _refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 32),
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  context.tr('Social'),
                  style: theme.textTheme.headlineSmall,
                ),
              ),
              IconButton(
                tooltip: context.tr('Refresh'),
                onPressed: _busy ? null : _refresh,
                icon: const Icon(Icons.refresh_rounded),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            context.tr('My teams'),
            style: theme.textTheme.titleLarge?.copyWith(
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            context.tr(
              'Create a team and add riders by display name. Only the team admin can change the roster.',
            ),
          ),
          const SizedBox(height: 16),
          if (_busy) const LinearProgressIndicator(),
          if (_failed) ...[
            Text(context.tr('Could not load teams.')),
            TextButton(
              onPressed: _refresh,
              child: Text(context.tr('Try again')),
            ),
          ],
          if (teams != null) ...[
            FilledButton.icon(
              onPressed: _busy ? null : () => _enterName(),
              icon: const Icon(Icons.group_add_rounded),
              label: Text(context.tr('Create team')),
            ),
            if (teams.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 24),
                child: Text(
                  context.tr(
                    'You haven’t joined a team yet. Create one or share your display name with a team admin.',
                  ),
                  textAlign: TextAlign.center,
                ),
              ),
            for (final team in teams) _card(context, team),
          ],
        ],
      ),
    );
  }

  Widget _card(BuildContext context, Team team) {
    final theme = Theme.of(context);
    return Container(
      margin: const EdgeInsets.only(top: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: theme.colorScheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            team.name,
            style: theme.textTheme.titleLarge?.copyWith(
              fontWeight: FontWeight.w900,
            ),
          ),
          Text(
            context.tr('Riders: {count}', {'count': team.members.length}),
            style: theme.textTheme.bodySmall,
          ),
          const Divider(height: 24),
          for (final member in team.members)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 5),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 17,
                    backgroundColor: member.isAdmin
                        ? OdoColors.lime
                        : theme.odoSuccessContainer,
                    child: Icon(
                      member.isAdmin
                          ? Icons.shield_rounded
                          : Icons.person_rounded,
                      size: 19,
                      color: member.isAdmin
                          ? OdoColors.forestDeep
                          : theme.odoSuccess,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          member.displayName,
                          style: const TextStyle(fontWeight: FontWeight.w800),
                        ),
                        if (member.isAdmin)
                          Text(
                            context.tr('Team admin'),
                            style: TextStyle(
                              color: theme.odoSuccess,
                              fontSize: 12,
                            ),
                          ),
                      ],
                    ),
                  ),
                  if (team.isAdmin && !member.isAdmin)
                    IconButton(
                      tooltip: context.tr('Remove {name}', {
                        'name': member.displayName,
                      }),
                      color: theme.colorScheme.error,
                      onPressed: _busy ? null : () => _remove(team, member),
                      icon: const Icon(Icons.person_remove_outlined),
                    ),
                ],
              ),
            ),
          if (team.isAdmin) ...[
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: _busy ? null : () => _enterName(team),
              icon: const Icon(Icons.person_add_alt_1_rounded),
              label: Text(context.tr('Add rider')),
            ),
          ],
        ],
      ),
    );
  }
}

class _NameDialog extends StatefulWidget {
  const _NameDialog({required this.team, required this.submit});
  final Team? team;
  final Future<Team> Function(String) submit;

  @override
  State<_NameDialog> createState() => _NameDialogState();
}

class _NameDialogState extends State<_NameDialog> {
  final _name = TextEditingController();
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final value = _name.text.trim();
    if (_saving || value.isEmpty) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final result = await widget.submit(value);
      if (mounted) Navigator.pop(context, result);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error =
            error is ApiException &&
                {400, 403, 404, 409}.contains(error.statusCode)
            ? error.message
            : 'Could not update the team. Try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final team = widget.team;
    final action = context.tr(team == null ? 'Create team' : 'Add rider');
    return PopScope(
      canPop: !_saving,
      child: AlertDialog(
        scrollable: true,
        title: Text(team?.name ?? action),
        content: TextField(
          controller: _name,
          autofocus: true,
          enabled: !_saving,
          onChanged: (_) => setState(() => _error = null),
          onSubmitted: (_) => _save(),
          maxLength: team == null ? 60 : 50,
          decoration: InputDecoration(
            labelText: context.tr(team == null ? 'Team name' : 'Display name'),
            hintText: context.tr(
              team == null ? 'River riders' : 'Exact display name',
            ),
            errorText: _error == null ? null : context.tr(_error!),
            errorMaxLines: 5,
          ),
        ),
        actions: [
          TextButton(
            onPressed: _saving ? null : () => Navigator.pop(context),
            child: Text(context.tr('Cancel')),
          ),
          FilledButton(
            onPressed: _saving || _name.text.trim().isEmpty ? null : _save,
            child: Text(action),
          ),
        ],
      ),
    );
  }
}
