import 'package:flutter/material.dart';

import '../i18n/locale_controller.dart';
import '../theme/odo_theme.dart';

class RideStartPanel extends StatelessWidget {
  const RideStartPanel({
    super.key,
    required this.expanded,
    required this.isBusy,
    required this.onExpandedChanged,
    required this.onStartFreeRide,
    required this.onStartTerritory,
    required this.onChooseRoute,
  });

  final bool expanded;
  final bool isBusy;
  final ValueChanged<bool> onExpandedChanged;
  final VoidCallback onStartFreeRide;
  final VoidCallback onStartTerritory;
  final VoidCallback onChooseRoute;

  @override
  Widget build(BuildContext context) {
    return Column(
      key: const Key('ride-start-panel'),
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                context.tr('Where are we riding?'),
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w900),
              ),
            ),
            IconButton(
              key: const Key('ride-start-panel-toggle'),
              tooltip: context.tr(
                expanded ? 'Collapse ride controls' : 'Expand ride controls',
              ),
              onPressed: () => onExpandedChanged(!expanded),
              icon: Icon(
                expanded
                    ? Icons.keyboard_arrow_down_rounded
                    : Icons.keyboard_arrow_up_rounded,
              ),
            ),
          ],
        ),
        if (expanded) ...[
          Text(
            context.tr('Record a new ride or follow one of your saved routes.'),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: isBusy ? null : onStartFreeRide,
                  icon: const Icon(Icons.fiber_manual_record_rounded, size: 18),
                  label: Text(context.tr('Track ride')),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(54),
                  ),
                  onPressed: isBusy ? null : onChooseRoute,
                  icon: const Icon(Icons.route_rounded),
                  label: Text(context.tr('Planned route')),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          FilledButton.tonalIcon(
            style: FilledButton.styleFrom(
              backgroundColor: Theme.of(context).odoSuccessContainer,
              foregroundColor: Theme.of(context).odoSuccess,
              minimumSize: const Size.fromHeight(52),
            ),
            onPressed: isBusy ? null : onStartTerritory,
            icon: const Icon(Icons.hexagon_outlined),
            label: Text(context.tr('Capture territory')),
          ),
        ],
      ],
    );
  }
}
