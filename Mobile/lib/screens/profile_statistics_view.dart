import 'package:flutter/material.dart';

import '../auth/auth_controller.dart';
import '../i18n/locale_controller.dart';
import '../profile/profile_formatters.dart';
import '../routing/routing_models.dart';
import '../theme/odo_theme.dart';
import '../widgets/monthly_goals.dart';

class ProfileStatisticsView extends StatefulWidget {
  const ProfileStatisticsView({
    super.key,
    required this.authController,
    required this.routes,
    required this.isLoading,
    required this.error,
    required this.onRefresh,
    required this.onRetry,
  });

  final AuthController authController;
  final List<SavedRoute> routes;
  final bool isLoading;
  final String? error;
  final Future<void> Function() onRefresh;
  final VoidCallback onRetry;

  @override
  State<ProfileStatisticsView> createState() => _ProfileStatisticsViewState();
}

class _ProfileStatisticsViewState extends State<ProfileStatisticsView> {
  final _goalsKey = GlobalKey<MonthlyGoalsState>();

  @override
  Widget build(BuildContext context) {
    final russian = context.appLocale == AppLocale.ru;
    return RefreshIndicator(
      onRefresh: () async {
        await Future.wait([
          widget.onRefresh(),
          ?_goalsKey.currentState?.refresh(),
        ]);
      },
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 36),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            MonthlyGoals(key: _goalsKey, authController: widget.authController),
            const SizedBox(height: 24),
            ..._routeStatistics(context, russian),
          ],
        ),
      ),
    );
  }

  List<Widget> _routeStatistics(BuildContext context, bool russian) {
    final routes = widget.routes;
    final error = widget.error;
    if (widget.isLoading) {
      return const [Center(child: CircularProgressIndicator())];
    }
    if (error != null) {
      return [
        Center(
          child: Padding(
            padding: const EdgeInsets.all(28),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.query_stats_rounded,
                  color: Theme.of(context).odoSuccess,
                  size: 56,
                ),
                const SizedBox(height: 16),
                Text(
                  context.tr('Statistics could not be loaded'),
                  style: Theme.of(context).textTheme.headlineSmall,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                Text(context.tr(error), textAlign: TextAlign.center),
                const SizedBox(height: 20),
                FilledButton.tonal(
                  onPressed: widget.onRetry,
                  child: Text(context.tr('Try again')),
                ),
              ],
            ),
          ),
        ),
      ];
    }
    if (routes.isEmpty) {
      return [
        Center(
          child: Padding(
            padding: const EdgeInsets.all(28),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.bar_chart_rounded,
                  color: Theme.of(context).odoSuccess,
                  size: 60,
                ),
                const SizedBox(height: 16),
                Text(
                  context.tr('No saved routes yet'),
                  style: Theme.of(context).textTheme.headlineSmall,
                ),
                const SizedBox(height: 8),
                Text(
                  context.tr(
                    'Save a route to start building your riding overview.',
                  ),
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
        ),
      ];
    }

    final totalDistance = routes.fold<int>(
      0,
      (total, route) => total + route.distanceMeters,
    );
    final totalDuration = routes.fold<int>(
      0,
      (total, route) => total + route.durationSeconds,
    );
    final longestRoute = _largest(routes, (route) => route.distanceMeters);
    final longestRide = _largest(routes, (route) => route.durationSeconds);
    final recent = routes.take(8).toList().reversed.toList(growable: false);
    final recentMaximum = recent.fold<int>(
      1,
      (largest, route) =>
          route.distanceMeters > largest ? route.distanceMeters : largest,
    );

    return [
      Text(
        context.tr('RIDE STATISTICS'),
        style: TextStyle(
          color: Theme.of(context).odoSuccess,
          fontSize: 11,
          fontWeight: FontWeight.w900,
          letterSpacing: 1.4,
        ),
      ),
      const SizedBox(height: 4),
      Text(
        context.tr('Your riding overview'),
        style: Theme.of(context).textTheme.headlineSmall,
      ),
      const SizedBox(height: 4),
      Text(
        context.tr('A snapshot built from every route saved to your profile.'),
      ),
      const SizedBox(height: 22),
      GridView.count(
        crossAxisCount: 2,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 12,
        crossAxisSpacing: 12,
        childAspectRatio: 1.42,
        children: [
          _SummaryCard(
            label: context.tr('TOTAL DISTANCE'),
            value: formatDistance(totalDistance, russian: russian),
            featured: true,
          ),
          _SummaryCard(
            label: context.tr('SAVED ROUTES'),
            value: '${routes.length}',
          ),
          _SummaryCard(
            label: context.tr('ESTIMATED TIME'),
            value: formatDuration(totalDuration, russian: russian),
          ),
          _SummaryCard(
            label: context.tr('AVERAGE ROUTE'),
            value: formatDistance(
              totalDistance / routes.length,
              russian: russian,
            ),
          ),
        ],
      ),
      const SizedBox(height: 24),
      _StatisticsPanel(
        title: context.tr('Personal bests'),
        child: Column(
          children: [
            _PersonalBest(
              icon: Icons.route_rounded,
              label: context.tr('Longest route'),
              name: longestRoute.name,
              value: formatDistance(
                longestRoute.distanceMeters,
                russian: russian,
              ),
            ),
            const Divider(height: 28),
            _PersonalBest(
              icon: Icons.timer_outlined,
              label: context.tr('Longest estimated ride'),
              name: longestRide.name,
              value: formatDuration(
                longestRide.durationSeconds,
                russian: russian,
              ),
            ),
          ],
        ),
      ),
      const SizedBox(height: 16),
      _StatisticsPanel(
        title: context.tr('Recent distance'),
        subtitle: context.tr('Your eight most recently saved routes.'),
        child: SizedBox(
          height: 190,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              for (final route in recent)
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 3),
                    child: Tooltip(
                      message:
                          '${route.name}: ${formatDistance(route.distanceMeters, russian: russian)}',
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          Text(
                            formatDistance(
                              route.distanceMeters,
                              russian: russian,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.fade,
                            style: const TextStyle(
                              fontSize: 9,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 5),
                          Flexible(
                            child: FractionallySizedBox(
                              heightFactor:
                                  (route.distanceMeters / recentMaximum).clamp(
                                    0.08,
                                    1,
                                  ),
                              alignment: Alignment.bottomCenter,
                              child: Container(
                                decoration: BoxDecoration(
                                  color: OdoColors.lime,
                                  borderRadius: const BorderRadius.vertical(
                                    top: Radius.circular(6),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    ];
  }

  SavedRoute _largest(
    List<SavedRoute> candidates,
    int Function(SavedRoute route) readValue,
  ) {
    return candidates.reduce(
      (largest, route) =>
          readValue(route) > readValue(largest) ? route : largest,
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({
    required this.label,
    required this.value,
    this.featured = false,
  });

  final String label;
  final String value;
  final bool featured;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: featured ? OdoColors.forest : theme.colorScheme.surface,
        border: Border.all(
          color: featured ? OdoColors.forest : theme.colorScheme.outline,
        ),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            label,
            style: TextStyle(
              color: featured
                  ? OdoColors.lime
                  : theme.textTheme.bodyMedium?.color,
              fontSize: 10,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.6,
            ),
          ),
          const SizedBox(height: 7),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(
              value,
              style: TextStyle(
                color: featured ? Colors.white : theme.colorScheme.onSurface,
                fontSize: 23,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatisticsPanel extends StatelessWidget {
  const _StatisticsPanel({
    required this.title,
    required this.child,
    this.subtitle,
  });

  final String title;
  final String? subtitle;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        border: Border.all(color: theme.colorScheme.outline),
        borderRadius: BorderRadius.circular(18),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            title,
            style: Theme.of(
              context,
            ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w900),
          ),
          if (subtitle != null) ...[const SizedBox(height: 3), Text(subtitle!)],
          const SizedBox(height: 18),
          child,
        ],
      ),
    );
  }
}

class _PersonalBest extends StatelessWidget {
  const _PersonalBest({
    required this.icon,
    required this.label,
    required this.name,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String name;
  final String value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Row(
      children: [
        CircleAvatar(
          backgroundColor: theme.odoSuccessContainer,
          foregroundColor: theme.odoSuccess,
          child: Icon(icon),
        ),
        const SizedBox(width: 13),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: const TextStyle(fontSize: 12)),
              Text(
                name,
                style: TextStyle(
                  color: theme.colorScheme.onSurface,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(width: 10),
        Text(value, style: const TextStyle(fontWeight: FontWeight.w900)),
      ],
    );
  }
}
