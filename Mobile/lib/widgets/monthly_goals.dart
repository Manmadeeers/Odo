import 'package:flutter/material.dart';

import '../api/monthly_goals_api.dart';
import '../auth/auth_controller.dart';
import '../i18n/locale_controller.dart';
import '../theme/odo_theme.dart';

class MonthlyGoals extends StatefulWidget {
  const MonthlyGoals({super.key, required this.authController});
  final AuthController authController;

  @override
  State<MonthlyGoals> createState() => MonthlyGoalsState();
}

class MonthlyGoalsState extends State<MonthlyGoals> {
  DateTime _month = DateTime.now().toUtc();
  String get _key => _month.toIso8601String().substring(0, 7);
  late Future<MonthlyProgress> _request = _load();

  Future<MonthlyProgress> _load() {
    final month = _key;
    return widget.authController.runAuthenticated(
      (token) => MonthlyGoalsApi.read(token, month),
    );
  }

  Future<void> refresh() async {
    final request = _load();
    setState(() {
      _request = request;
    });
    try {
      await request;
    } catch (_) {
      // The FutureBuilder displays the error and retry action.
    }
  }

  void _changeMonth(int offset) {
    _month = DateTime.utc(_month.year, _month.month + offset);
    refresh();
  }

  Future<void> _edit(MonthlyProgress value) async {
    final month = _key;
    final goals = await showDialog<RideMetrics>(
      context: context,
      barrierDismissible: false,
      builder: (context) => _GoalsEditor(
        initial: value.goals,
        month: MaterialLocalizations.of(context).formatMonthYear(_month),
        save: (goals) => widget.authController.runAuthenticated(
          (token) => MonthlyGoalsApi.save(token, month, goals),
        ),
      ),
    );
    if (!mounted || goals == null) return;
    setState(() {
      _request = Future.value(
        MonthlyProgress(goals: goals, actual: value.actual),
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final strings = MaterialLocalizations.of(context);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: theme.colorScheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  context.tr('Monthly goals'),
                  style: theme.textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              IconButton(
                tooltip: context.tr('Refresh'),
                onPressed: refresh,
                icon: const Icon(Icons.refresh_rounded),
              ),
            ],
          ),
          Row(
            children: [
              IconButton(
                tooltip: strings.previousMonthTooltip,
                onPressed: () => _changeMonth(-1),
                icon: const Icon(Icons.chevron_left_rounded),
              ),
              Expanded(
                child: Text(
                  strings.formatMonthYear(_month),
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleMedium,
                ),
              ),
              IconButton(
                tooltip: strings.nextMonthTooltip,
                onPressed: () => _changeMonth(1),
                icon: const Icon(Icons.chevron_right_rounded),
              ),
            ],
          ),
          FutureBuilder(
            future: _request,
            builder: (context, snapshot) {
              if (snapshot.connectionState != ConnectionState.done) {
                return const LinearProgressIndicator();
              }
              final data = snapshot.data;
              if (data == null) {
                return Column(
                  children: [
                    Text(context.tr('Could not load monthly goals.')),
                    TextButton(
                      onPressed: refresh,
                      child: Text(context.tr('Try again')),
                    ),
                  ],
                );
              }
              final hasGoals = data.goals.values.any((value) => value != null);
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final metric in RideMetric.values)
                    _MetricRow(
                      metric: metric,
                      actual: data.actual[metric],
                      target: data.goals[metric],
                    ),
                  Text(
                    context.tr(
                      'Synced rides by start month (UTC). A lower pace is faster.',
                    ),
                    style: theme.textTheme.bodySmall,
                  ),
                  const SizedBox(height: 12),
                  FilledButton.icon(
                    onPressed: () => _edit(data),
                    icon: const Icon(Icons.flag_rounded),
                    label: Text(
                      context.tr(hasGoals ? 'Edit goals' : 'Set goals'),
                    ),
                  ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}

class _MetricRow extends StatelessWidget {
  const _MetricRow({
    required this.metric,
    required this.actual,
    required this.target,
  });
  final RideMetric metric;
  final num? actual;
  final num? target;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final unit = context.tr(metric.unit);
    final goal = target;
    final ratio = goal == null ? 0.0 : metric.progress(actual, goal);
    String format(num? value) => value == null
        ? '—'
        : metric.format(value, russian: context.localeController.isRussian);
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: Text(context.tr(metric.label))),
              Text(
                '${format(actual)} $unit',
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
          if (goal != null) ...[
            const SizedBox(height: 4),
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              children: [
                Text(
                  '${context.tr('Target')} · ${format(goal)} $unit',
                  style: theme.textTheme.bodySmall,
                ),
                if (ratio >= 1)
                  Text(
                    '✓ ${context.tr('Reached')}',
                    style: TextStyle(
                      color: theme.odoSuccess,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 6),
            LinearProgressIndicator(
              value: ratio,
              color: theme.odoSuccess,
              backgroundColor: theme.odoSuccessContainer,
              borderRadius: BorderRadius.circular(8),
              minHeight: 6,
            ),
          ] else
            Text(context.tr('No target'), style: theme.textTheme.bodySmall),
        ],
      ),
    );
  }
}

class _GoalsEditor extends StatefulWidget {
  const _GoalsEditor({
    required this.initial,
    required this.month,
    required this.save,
  });
  final RideMetrics initial;
  final String month;
  final Future<RideMetrics> Function(RideMetrics) save;

  @override
  State<_GoalsEditor> createState() => _GoalsEditorState();
}

class _GoalsEditorState extends State<_GoalsEditor> {
  final _form = GlobalKey<FormState>();
  final RideMetrics _input = {};
  bool _saving = false;
  bool _failed = false;

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _failed = false;
    });
    try {
      final result = await widget.save(_input);
      if (mounted) Navigator.pop(context, result);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _saving = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !_saving,
      child: AlertDialog(
        scrollable: true,
        title: Text(widget.month),
        content: Form(
          key: _form,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                context.tr(
                  'Enter pace as m:ss per km. Leave a field blank to clear that goal.',
                ),
              ),
              for (final metric in RideMetric.values)
                Padding(
                  padding: const EdgeInsets.only(top: 16),
                  child: TextFormField(
                    enabled: !_saving,
                    initialValue: widget.initial[metric] == null
                        ? ''
                        : metric.format(
                            widget.initial[metric]!,
                            russian: context.localeController.isRussian,
                            editing: true,
                          ),
                    decoration: InputDecoration(
                      labelText: context.tr(metric.label),
                      hintText: metric.example,
                      suffixText: context.tr(metric.unit),
                      errorMaxLines: 3,
                    ),
                    keyboardType: metric == RideMetric.pace
                        ? TextInputType.datetime
                        : const TextInputType.numberWithOptions(decimal: true),
                    validator: (value) {
                      try {
                        _input[metric] = metric.parse(value ?? '');
                        return null;
                      } on FormatException {
                        return context.tr(
                          metric == RideMetric.pace
                              ? 'Use a pace from 0:01 to 999:59.'
                              : 'Enter positive values up to 1,000 km/h and 100,000 km.',
                        );
                      }
                    },
                  ),
                ),
              if (_failed)
                Text(
                  context.tr('Could not save your goals. Try again.'),
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: _saving ? null : () => Navigator.pop(context),
            child: Text(context.tr('Cancel')),
          ),
          FilledButton(
            onPressed: _saving ? null : _save,
            child: Text(context.tr('Save goals')),
          ),
        ],
      ),
    );
  }
}
