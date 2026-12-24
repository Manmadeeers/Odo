import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../api/routing_api.dart';
import '../auth/auth_controller.dart';
import '../i18n/locale_controller.dart';
import '../profile/profile_formatters.dart';
import '../routing/polyline6.dart';
import '../routing/routing_models.dart';
import '../theme/odo_theme.dart';
import '../widgets/validators.dart';
import 'destination_search_page.dart';

typedef RouteCreationResult = ({SavedRoute route, bool sharingFailed});
typedef _MappedRoute = ({RoutePreview preview, List<List<LatLng>> segments});

class RoutePlannerPage extends StatefulWidget {
  const RoutePlannerPage({
    super.key,
    required this.authController,
    required this.routingApi,
    required this.initialCenter,
    this.initialStart,
  });

  final AuthController authController;
  final RoutingApi routingApi;
  final LatLng initialCenter;
  final LatLng? initialStart;

  @override
  State<RoutePlannerPage> createState() => _RoutePlannerPageState();
}

class _RoutePlannerPageState extends State<RoutePlannerPage> {
  static const _maxWaypoints = 25;
  final _mapController = MapController();
  final _waypoints = <LatLng>[];
  RouteProfile _profile = RouteProfile.hybrid;
  String? _destination;
  Map<RouteProfile, _MappedRoute> _routes = const {};
  bool _isPlanning = false;
  bool _isSaving = false;
  String? _error;

  bool get _busy => _isPlanning || _isSaving;
  bool get _canPlan => _waypoints.toSet().length >= 2;
  RoutePreview? get _preview => _routes[_profile]?.preview;
  List<List<LatLng>> get _segments => _routes[_profile]?.segments ?? const [];

  List<RoutePoint> get _locations => _waypoints
      .map(
        (point) =>
            RoutePoint(latitude: point.latitude, longitude: point.longitude),
      )
      .toList(growable: false);

  void _editWaypoints(VoidCallback edit) {
    if (_busy) return;
    setState(() {
      edit();
      _routes = const {};
      _error = null;
    });
  }

  Future<void> _addWaypoint(LatLng point) async {
    if (_busy || _waypoints.length >= _maxWaypoints) return;
    final needsStart = _destination != null && _waypoints.length == 1;
    _editWaypoints(() {
      final index = _destination == null
          ? _waypoints.length
          : _waypoints.length - 1;
      _waypoints.insert(index, point);
    });
    if (needsStart) await _planToDestination();
  }

  Future<void> _chooseDestination() async {
    final destination = await Navigator.of(context).push<DestinationMatch>(
      MaterialPageRoute(
        builder: (_) => DestinationSearchPage(
          authController: widget.authController,
          routingApi: widget.routingApi,
        ),
      ),
    );
    if (destination == null || !mounted || _busy) return;
    final point = LatLng(
      destination.point.latitude,
      destination.point.longitude,
    );
    _editWaypoints(() {
      if (_destination != null || _waypoints.length > 1) {
        _waypoints.removeLast();
      }
      final start = widget.initialStart;
      if (_waypoints.isEmpty && start != null && start != point) {
        _waypoints.add(start);
      }
      _waypoints.add(point);
      _destination = destination.label;
    });
    if (_waypoints.length == 1) {
      _mapController.move(point, _mapController.camera.zoom);
    } else {
      await _planToDestination();
    }
  }

  Future<void> _planToDestination() async {
    if (!_canPlan) {
      setState(() {
        _waypoints.removeAt(0);
        _error = 'Choose a starting point different from the destination.';
      });
      return;
    }
    await _plan();
  }

  Future<void> _plan() async {
    if (_busy || !_canPlan) return;
    setState(() {
      _isPlanning = true;
      _error = null;
    });
    try {
      final previews = await widget.authController
          .runAuthenticated<Map<RouteProfile, RoutePreview>>((token) async {
            if (_destination != null) {
              return widget.routingApi.alternatives(
                accessToken: token,
                locations: _locations,
              );
            }
            final preview = await widget.routingApi.preview(
              accessToken: token,
              locations: _locations,
              routeProfile: _profile,
            );
            return {_profile: preview};
          });
      final routes = previews.map((profile, preview) {
        final segments = preview.legs
            .map(
              (leg) => decodePolyline6(leg.encodedPolyline)
                  .map((point) => LatLng(point.latitude, point.longitude))
                  .toList(growable: false),
            )
            .toList(growable: false);
        if (segments.expand((segment) => segment).length < 2) {
          throw const FormatException(
            'The Odo server returned an invalid route.',
          );
        }
        return MapEntry(profile, (preview: preview, segments: segments));
      });
      if (!mounted) return;
      setState(() => _routes = routes);
      _fitPreview();
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _isPlanning = false);
    }
  }

  void _fitPreview() {
    _mapController.fitCamera(
      CameraFit.coordinates(
        coordinates: _segments
            .expand((segment) => segment)
            .toList(growable: false),
        padding: const EdgeInsets.all(38),
        maxZoom: 16,
      ),
    );
  }

  void _selectProfile(RouteProfile? profile) {
    if (profile == null || profile == _profile) return;
    if (_routes.containsKey(profile)) {
      setState(() => _profile = profile);
      _fitPreview();
    } else {
      _editWaypoints(() => _profile = profile);
    }
  }

  Future<void> _save() async {
    if (_busy || _preview == null) return;
    final details = await showDialog<({String name, bool share})>(
      context: context,
      builder: (_) => const _SaveRouteDialog(),
    );
    if (details == null || !mounted || _busy) return;
    setState(() {
      _isSaving = true;
      _error = null;
    });
    try {
      var route = await widget.authController.runAuthenticated(
        (token) => widget.routingApi.save(
          accessToken: token,
          name: details.name,
          locations: _locations,
          routeProfile: _profile,
        ),
      );
      var sharingFailed = false;
      if (details.share) {
        try {
          route = await widget.authController.runAuthenticated(
            (token) => widget.routingApi.setSharing(token, route.id, true),
          );
        } catch (_) {
          // Keep the saved route available for retrying sharing in My routes.
          sharingFailed = true;
        }
      }
      if (!mounted) return;
      Navigator.pop(context, (route: route, sharingFailed: sharingFailed));
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  String _profileLabel(RouteProfile profile) => switch (profile) {
    RouteProfile.fastest => 'Fastest',
    RouteProfile.bike => 'Bike-oriented',
    RouteProfile.hybrid => 'Hybrid',
  };

  String _profileOption(BuildContext context, RouteProfile profile) {
    final label = context.tr(_profileLabel(profile));
    final preview = _routes[profile]?.preview;
    if (_routes.length < 2 || preview == null) return label;
    final russian = context.appLocale == AppLocale.ru;
    return '$label · ${formatDistance(preview.distanceMeters, russian: russian)} · ${formatDuration(preview.durationSeconds, russian: russian)}';
  }

  @override
  void dispose() {
    _mapController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final preview = _preview;
    final russian = context.appLocale == AppLocale.ru;
    return PopScope(
      canPop: !_isSaving,
      child: Scaffold(
        appBar: AppBar(title: Text(context.tr('Create route'))),
        body: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
                child: SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: _busy ? null : _chooseDestination,
                    icon: const Icon(Icons.search_rounded),
                    label: Text(
                      _destination ?? context.tr('Search destination'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ),
              ),
              Expanded(
                child: FlutterMap(
                  mapController: _mapController,
                  options: MapOptions(
                    initialCenter: widget.initialCenter,
                    initialZoom: 13,
                    onTap: (_, point) => _addWaypoint(point),
                  ),
                  children: [
                    TileLayer(
                      urlTemplate:
                          'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                      userAgentPackageName: 'com.odo.odo_mobile',
                    ),
                    if (_segments.isNotEmpty)
                      PolylineLayer(
                        polylines: [
                          for (final segment in _segments)
                            Polyline(
                              points: segment,
                              color: OdoColors.forest,
                              strokeWidth: 6,
                              borderColor: OdoColors.lime,
                              borderStrokeWidth: 2,
                            ),
                        ],
                      ),
                    MarkerLayer(
                      markers: [
                        for (var index = 0; index < _waypoints.length; index++)
                          Marker(
                            point: _waypoints[index],
                            width: 32,
                            height: 32,
                            child: CircleAvatar(
                              backgroundColor: OdoColors.forest,
                              foregroundColor: OdoColors.lime,
                              child: Text(
                                '${index + 1}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                    const Align(
                      alignment: Alignment.bottomRight,
                      child: DecoratedBox(
                        decoration: BoxDecoration(color: Color(0xBFFFFFFF)),
                        child: Padding(
                          padding: EdgeInsets.symmetric(
                            horizontal: 5,
                            vertical: 2,
                          ),
                          child: Text(
                            '© OpenStreetMap contributors',
                            style: TextStyle(
                              fontSize: 9,
                              color: Colors.black87,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Material(
                color: theme.colorScheme.surface,
                child: ConstrainedBox(
                  constraints: BoxConstraints(
                    maxHeight: MediaQuery.sizeOf(context).height * 0.48,
                  ),
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.fromLTRB(16, 10, 16, 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                context.tr('Route points: {count}/25', {
                                  'count': _waypoints.length,
                                }),
                                style: theme.textTheme.titleMedium,
                              ),
                            ),
                            IconButton(
                              tooltip: context.tr('Undo last point'),
                              onPressed: _busy || _waypoints.isEmpty
                                  ? null
                                  : () => _editWaypoints(() {
                                      _waypoints.removeLast();
                                      _destination = null;
                                    }),
                              icon: const Icon(Icons.undo_rounded),
                            ),
                            IconButton(
                              tooltip: context.tr('Clear points'),
                              onPressed: _busy || _waypoints.isEmpty
                                  ? null
                                  : () => _editWaypoints(() {
                                      _waypoints.clear();
                                      _destination = null;
                                    }),
                              icon: const Icon(Icons.delete_sweep_outlined),
                            ),
                          ],
                        ),
                        Text(
                          context.tr(
                            _destination == null
                                ? 'Tap the map to add route points in order.'
                                : _waypoints.length == 1
                                ? 'Tap the map to set your starting point.'
                                : 'Tap the map to add stops before the destination.',
                          ),
                        ),
                        const SizedBox(height: 10),
                        DropdownButtonFormField<RouteProfile>(
                          initialValue: _profile,
                          isExpanded: true,
                          decoration: InputDecoration(
                            labelText: context.tr('Route preference'),
                            isDense: true,
                          ),
                          items: [
                            for (final profile in RouteProfile.values)
                              DropdownMenuItem(
                                value: profile,
                                child: Text(
                                  _profileOption(context, profile),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                          ],
                          onChanged: _busy ? null : _selectProfile,
                        ),
                        if (preview != null) ...[
                          const SizedBox(height: 10),
                          Text(
                            '${formatDistance(preview.distanceMeters, russian: russian)} · ${formatDuration(preview.durationSeconds, russian: russian)}',
                            style: theme.textTheme.titleMedium,
                          ),
                        ],
                        if (_error != null) ...[
                          const SizedBox(height: 8),
                          Text(
                            context.tr(_error!),
                            style: TextStyle(color: theme.colorScheme.error),
                          ),
                        ],
                        const SizedBox(height: 12),
                        FilledButton.icon(
                          onPressed: _busy || !_canPlan
                              ? null
                              : preview == null
                              ? _plan
                              : _save,
                          icon: _busy
                              ? const SizedBox.square(
                                  dimension: 18,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                  ),
                                )
                              : Icon(
                                  preview == null
                                      ? Icons.route_rounded
                                      : Icons.save_outlined,
                                ),
                          label: Text(
                            context.tr(
                              _isSaving
                                  ? 'Saving…'
                                  : _isPlanning
                                  ? 'Generating route…'
                                  : preview == null
                                  ? 'Generate route'
                                  : 'Save route',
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
    );
  }
}

class _SaveRouteDialog extends StatefulWidget {
  const _SaveRouteDialog();

  @override
  State<_SaveRouteDialog> createState() => _SaveRouteDialogState();
}

class _SaveRouteDialogState extends State<_SaveRouteDialog> {
  final _formKey = GlobalKey<FormState>();
  String _name = '';
  bool _share = false;

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(context.tr('Save route')),
      content: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                autofocus: true,
                maxLength: 100,
                decoration: InputDecoration(
                  labelText: context.tr('Route name'),
                ),
                onChanged: (value) => _name = value.trim(),
                validator: (_) =>
                    _name.isEmpty ? context.tr('Enter a route name') : null,
              ),
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                value: _share,
                title: Text(context.tr('Share in Social')),
                subtitle: Text(
                  context.tr(
                    'Other Odo users can view and download this route.',
                  ),
                ),
                onChanged: (value) => setState(() => _share = value ?? false),
              ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(context.tr('Cancel')),
        ),
        TextButton(
          onPressed: () {
            if (_formKey.currentState!.validate()) {
              Navigator.pop(context, (name: _name, share: _share));
            }
          },
          child: Text(context.tr('Save route')),
        ),
      ],
    );
  }
}
