import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';

import '../api/territories_api.dart';
import '../i18n/locale_controller.dart';
import '../profile/profile_formatters.dart';

class TerritoriesView extends StatefulWidget {
  const TerritoriesView({super.key, required this.load});

  final Future<List<Territory>> Function() load;

  @override
  State<TerritoriesView> createState() => _TerritoriesViewState();
}

class _TerritoriesViewState extends State<TerritoriesView> {
  late Future<List<Territory>> _request = widget.load();
  bool _mineOnly = false;

  void _refresh() {
    setState(() {
      _request = widget.load();
    });
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder(
      future: _request,
      builder: (context, snapshot) {
        final loading = snapshot.connectionState != ConnectionState.done;
        final territories = snapshot.data ?? const <Territory>[];
        final visible = _mineOnly
            ? territories.where((zone) => zone.isOwn).toList()
            : territories;

        return Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 8, 8),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      context.tr('Territories'),
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                  ),
                  IconButton(
                    tooltip: context.tr('Refresh'),
                    onPressed: loading ? null : _refresh,
                    icon: const Icon(Icons.refresh_rounded),
                  ),
                ],
              ),
            ),
            if (!loading && territories.isNotEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                child: SizedBox(
                  width: double.infinity,
                  child: SegmentedButton<bool>(
                    segments: [
                      ButtonSegment(
                        value: false,
                        label: Text(context.tr('All riders')),
                      ),
                      ButtonSegment(
                        value: true,
                        label: Text(context.tr('Mine')),
                      ),
                    ],
                    selected: {_mineOnly},
                    onSelectionChanged: (value) =>
                        setState(() => _mineOnly = value.single),
                  ),
                ),
              ),
            Expanded(
              child: switch (snapshot) {
                _ when loading => const Center(
                  child: CircularProgressIndicator(),
                ),
                _ when snapshot.hasError => Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(context.tr('Could not load territories.')),
                      TextButton(
                        onPressed: _refresh,
                        child: Text(context.tr('Try again')),
                      ),
                    ],
                  ),
                ),
                _ when visible.isEmpty => Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(
                      context.tr(
                        _mineOnly
                            ? 'You haven’t captured any territories yet.'
                            : 'No territories captured yet.',
                      ),
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
                _ => _TerritoryMap(key: ValueKey(_mineOnly), zones: visible),
              },
            ),
          ],
        );
      },
    );
  }
}

class _TerritoryMap extends StatefulWidget {
  const _TerritoryMap({super.key, required this.zones});

  final List<Territory> zones;

  @override
  State<_TerritoryMap> createState() => _TerritoryMapState();
}

class _TerritoryMapState extends State<_TerritoryMap> {
  final LayerHitNotifier<Territory> _hits = ValueNotifier(null);
  Territory? _selected;

  @override
  void dispose() {
    _hits.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final selected = _selected;
    final russian = context.localeController.isRussian;
    return Column(
      children: [
        Expanded(
          child: FlutterMap(
            options: MapOptions(
              initialCameraFit: CameraFit.bounds(
                bounds: LatLngBounds.fromPoints([
                  for (final zone in widget.zones)
                    for (final part in zone.polygons) ...part.outer,
                ]),
                padding: const EdgeInsets.all(32),
                maxZoom: 17,
              ),
              onTap: (_, _) => setState(
                () => _selected = _hits.value?.hitValues.firstOrNull,
              ),
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.odo.odo_mobile',
              ),
              PolygonLayer<Territory>(
                hitNotifier: _hits,
                polygons: [
                  for (final zone in widget.zones.reversed)
                    for (final part in zone.polygons)
                      Polygon(
                        points: part.outer,
                        holePointsList: part.holes,
                        hitValue: zone,
                        color: zone.color.withValues(
                          alpha: zone == selected
                              ? 0.6
                              : zone.isOwn
                              ? 0.42
                              : 0.24,
                        ),
                        borderColor: zone.color,
                        borderStrokeWidth: zone == selected
                            ? 5
                            : zone.isOwn
                            ? 4
                            : 2,
                      ),
                ],
              ),
              const Align(
                alignment: Alignment.bottomRight,
                child: ColoredBox(
                  color: Color(0xD9FFFFFF),
                  child: Padding(
                    padding: EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                    child: Text(
                      '© OpenStreetMap contributors',
                      style: TextStyle(fontSize: 10, color: Colors.black87),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        if (selected == null)
          Padding(
            padding: const EdgeInsets.all(16),
            child: Text(context.tr('Tap a territory for details.')),
          )
        else
          ListTile(
            leading: Icon(Icons.layers_rounded, color: selected.color),
            title: Text(
              selected.isOwn
                  ? context.tr('Your territory')
                  : selected.ownerName,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            subtitle: Text(
              '${_area(selected.areaSquareMeters, russian)} · ${formatSavedDate(selected.capturedAt, russian: russian)}',
            ),
            trailing: IconButton(
              tooltip: MaterialLocalizations.of(context).closeButtonTooltip,
              onPressed: () => setState(() => _selected = null),
              icon: const Icon(Icons.close_rounded),
            ),
          ),
      ],
    );
  }

  String _area(int meters, bool russian) {
    if (meters < 1000000) return '$meters ${russian ? 'м²' : 'm²'}';
    final value = (meters / 1000000).toStringAsFixed(2);
    return russian ? '${value.replaceAll('.', ',')} км²' : '$value km²';
  }
}
