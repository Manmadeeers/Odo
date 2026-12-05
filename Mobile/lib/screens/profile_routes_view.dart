import 'package:flutter/material.dart';

import '../profile/profile_formatters.dart';
import '../routing/routing_models.dart';
import '../theme/odo_theme.dart';

class ProfileRoutesView extends StatelessWidget {
  const ProfileRoutesView({
    super.key,
    required this.routes,
    required this.isLoading,
    required this.error,
    required this.activeRouteId,
    required this.onRefresh,
    required this.onRetry,
    required this.onDelete,
    required this.onToggleSharing,
    required this.onExport,
  });

  final List<SavedRoute> routes;
  final bool isLoading;
  final String? error;
  final String? activeRouteId;
  final Future<void> Function() onRefresh;
  final VoidCallback onRetry;
  final ValueChanged<SavedRoute> onDelete;
  final ValueChanged<SavedRoute> onToggleSharing;
  final ValueChanged<SavedRoute> onExport;

  @override
  Widget build(BuildContext context) {
    if (isLoading) {
      return const Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            CircularProgressIndicator(),
            SizedBox(height: 16),
            Text('Loading your routes…'),
          ],
        ),
      );
    }

    if (error != null) {
      return _RoutesState(
        icon: Icons.cloud_off_rounded,
        title: 'Routes could not be loaded',
        description: error!,
        actionLabel: 'Try again',
        onAction: onRetry,
      );
    }

    if (routes.isEmpty) {
      return const _RoutesState(
        icon: Icons.directions_bike_rounded,
        title: 'No saved routes yet',
        description:
            'Routes you save in Odo will appear here, ready for your next ride.',
      );
    }

    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 36),
        children: [
          Text('My routes', style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: 4),
          const Text('Routes saved from the planner live here.'),
          const SizedBox(height: 20),
          for (final route in routes) ...[
            _SavedRouteCard(
              route: route,
              isBusy: activeRouteId == route.id,
              onDelete: () => onDelete(route),
              onToggleSharing: () => onToggleSharing(route),
              onExport: () => onExport(route),
            ),
            const SizedBox(height: 14),
          ],
        ],
      ),
    );
  }
}

class _SavedRouteCard extends StatelessWidget {
  const _SavedRouteCard({
    required this.route,
    required this.isBusy,
    required this.onDelete,
    required this.onToggleSharing,
    required this.onExport,
  });

  final SavedRoute route;
  final bool isBusy;
  final VoidCallback onDelete;
  final VoidCallback onToggleSharing;
  final VoidCallback onExport;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        border: Border.all(color: theme.colorScheme.outline),
        borderRadius: BorderRadius.circular(18),
        boxShadow: [
          BoxShadow(
            color: theme.isDark
                ? Colors.black.withValues(alpha: 0.24)
                : const Color(0x0A1B3423),
            blurRadius: 22,
            offset: Offset(0, 10),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: theme.odoSuccessContainer,
                  borderRadius: BorderRadius.circular(13),
                ),
                child: Icon(
                  Icons.directions_bike_rounded,
                  color: theme.odoSuccess,
                ),
              ),
              const SizedBox(width: 13),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      route.name,
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 8,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        _RouteStatusBadge(status: route.status),
                        Text(
                          route.completedAt == null
                              ? 'Saved ${formatSavedDate(route.createdAt)}'
                              : 'Completed ${formatSavedDate(route.completedAt!)}',
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Delete route',
                color: OdoColors.danger,
                onPressed: isBusy ? null : onDelete,
                icon: const Icon(Icons.delete_outline_rounded),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              _RouteMetric(
                label: 'DISTANCE',
                value: formatDistance(route.distanceMeters),
              ),
              _RouteMetric(
                label: 'RIDE TIME',
                value: formatDuration(route.durationSeconds),
              ),
              _RouteMetric(label: 'POINTS', value: '${route.waypointCount}'),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: isBusy ? null : onToggleSharing,
                  icon: Icon(
                    route.isShared
                        ? Icons.public_rounded
                        : Icons.share_outlined,
                    size: 19,
                  ),
                  label: Text(route.isShared ? 'Shared' : 'Share'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: FilledButton.tonalIcon(
                  onPressed: isBusy ? null : onExport,
                  icon: isBusy
                      ? const SizedBox.square(
                          dimension: 17,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.ios_share_rounded, size: 19),
                  label: Text(isBusy ? 'Preparing…' : 'Export GPX'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _RouteStatusBadge extends StatelessWidget {
  const _RouteStatusBadge({required this.status});

  final SavedRouteStatus status;

  @override
  Widget build(BuildContext context) {
    final completed = status == SavedRouteStatus.completed;
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: completed
            ? theme.odoSuccessContainer
            : theme.colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        completed ? 'COMPLETED' : 'PLANNED',
        style: TextStyle(
          color: completed ? theme.odoSuccess : theme.colorScheme.onSurface,
          fontSize: 9,
          fontWeight: FontWeight.w900,
          letterSpacing: 0.7,
        ),
      ),
    );
  }
}

class _RouteMetric extends StatelessWidget {
  const _RouteMetric({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              color: theme.textTheme.bodyMedium?.color,
              fontSize: 10,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.7,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            value,
            style: TextStyle(
              color: theme.colorScheme.onSurface,
              fontWeight: FontWeight.w900,
            ),
          ),
        ],
      ),
    );
  }
}

class _RoutesState extends StatelessWidget {
  const _RoutesState({
    required this.icon,
    required this.title,
    required this.description,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String description;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(28),
      children: [
        const SizedBox(height: 52),
        Icon(icon, size: 58, color: Theme.of(context).odoSuccess),
        const SizedBox(height: 18),
        Text(
          title,
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 8),
        Text(description, textAlign: TextAlign.center),
        if (actionLabel != null && onAction != null) ...[
          const SizedBox(height: 22),
          Center(
            child: FilledButton.tonal(
              onPressed: onAction,
              child: Text(actionLabel!),
            ),
          ),
        ],
      ],
    );
  }
}
