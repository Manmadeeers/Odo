import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../api/routing_api.dart';
import '../api/territories_api.dart';
import '../auth/auth_controller.dart';
import '../i18n/locale_controller.dart';
import '../routing/routing_models.dart';
import '../theme/odo_theme.dart';
import '../widgets/auth_scaffold.dart';
import '../widgets/language_toggle_button.dart';
import '../widgets/validators.dart';
import '../widgets/theme_toggle_button.dart';
import 'profile_routes_view.dart';
import 'profile_details_view.dart';
import 'profile_security_view.dart';
import 'profile_statistics_view.dart';
import 'ride_home_view.dart';
import 'route_planner_page.dart';
import 'social_view.dart';
import 'territories_view.dart';

enum _Section {
  ride,
  profile,
  routes,
  statistics,
  security,
  territories,
  social,
}

class AccountPage extends StatefulWidget {
  const AccountPage({super.key, required this.authController, this.routingApi});

  final AuthController authController;
  final RoutingApi? routingApi;

  @override
  State<AccountPage> createState() => _AccountPageState();
}

class _AccountPageState extends State<AccountPage> with WidgetsBindingObserver {
  static const _routeRefreshInterval = Duration(seconds: 15);
  static const _drawerSections = [
    _Section.ride,
    _Section.routes,
    _Section.security,
    _Section.territories,
    _Section.social,
  ];

  late final RoutingApi _routingApi = widget.routingApi ?? RoutingApi();
  final _rideHomeKey = GlobalKey<RideHomeViewState>();
  Timer? _routeRefreshTimer;
  Future<void>? _routeLoadOperation;
  List<SavedRoute> _routes = const [];
  bool _isLoading = true;
  bool _isLoggingOut = false;
  String? _loadError;
  String? _activeRouteId;
  _Section _section = _Section.ride;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _loadRoutes();
    unawaited(_refreshProfile());
    _startRouteRefreshTimer();
  }

  void _startRouteRefreshTimer() {
    _routeRefreshTimer?.cancel();
    _routeRefreshTimer = Timer.periodic(_routeRefreshInterval, (_) {
      unawaited(_refreshRoutes());
      unawaited(_refreshProfile());
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(_refreshRoutes());
      unawaited(_refreshProfile());
      _startRouteRefreshTimer();
    } else {
      _routeRefreshTimer?.cancel();
      _routeRefreshTimer = null;
    }
  }

  Future<void> _loadRoutes({bool showLoading = true}) {
    final pending = _routeLoadOperation;
    if (pending != null) return pending;

    late final Future<void> operation;
    operation = _performRouteLoad(showLoading: showLoading).whenComplete(() {
      if (identical(_routeLoadOperation, operation)) {
        _routeLoadOperation = null;
      }
    });
    _routeLoadOperation = operation;
    return operation;
  }

  Future<void> _performRouteLoad({required bool showLoading}) async {
    if (showLoading) {
      setState(() {
        _isLoading = true;
        _loadError = null;
      });
    }
    try {
      final routes = await widget.authController.runAuthenticated(
        _routingApi.listSaved,
      );
      if (mounted) {
        setState(() {
          _routes = routes;
          _loadError = null;
        });
      }
    } catch (error) {
      if (mounted && (showLoading || _routes.isEmpty)) {
        setState(() => _loadError = errorMessage(error));
      }
    } finally {
      if (mounted && showLoading) setState(() => _isLoading = false);
    }
  }

  Future<void> _refreshRoutes() => _loadRoutes(showLoading: false);

  Future<void> _refreshProfile() async {
    try {
      await widget.authController.refreshProfile();
    } catch (_) {
      // Route and ride features remain usable while profile sync retries later.
    }
  }

  void _selectSection(_Section section) {
    setState(() => _section = section);
    if (section == _Section.ride ||
        section == _Section.routes ||
        section == _Section.statistics) {
      unawaited(_refreshRoutes());
    }
    if (section == _Section.profile) unawaited(_refreshProfile());
  }

  void _openRouteOnMap(SavedRoute route) {
    setState(() => _section = _Section.ride);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _rideHomeKey.currentState?.previewRoute(route);
    });
  }

  Future<void> _createRoute() async {
    final start = _rideHomeKey.currentState?.plannerStart;
    final result = await Navigator.of(context).push<RouteCreationResult>(
      MaterialPageRoute(
        builder: (_) => RoutePlannerPage(
          authController: widget.authController,
          routingApi: _routingApi,
          initialCenter: start ?? const LatLng(53.9006, 27.5590),
          initialStart: start,
        ),
      ),
    );
    if (result == null || !mounted) return;
    await _routeLoadOperation;
    if (!mounted) return;
    setState(() {
      _routes = [
        result.route,
        ..._routes.where((route) => route.id != result.route.id),
      ];
      _loadError = null;
      _section = _Section.routes;
    });
    _showMessage(
      context.tr(
        result.sharingFailed
            ? 'Route saved. Sharing could not be confirmed. Check My routes.'
            : result.route.isShared
            ? 'Route saved and shared in Social.'
            : 'Route saved to your profile.',
      ),
    );
    unawaited(_refreshRoutes());
  }

  Future<void> _deleteRoute(SavedRoute route) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(context.tr('Delete saved route?')),
        content: Text(
          context.tr(
            '“{name}” will be permanently removed from your profile.',
            {'name': route.name},
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(context.tr('Cancel')),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: OdoColors.danger,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.pop(context, true),
            child: Text(context.tr('Delete')),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    await _runRouteAction(route.id, () async {
      await widget.authController.runAuthenticated(
        (token) => _routingApi.deleteSaved(token, route.id),
      );
      if (mounted) {
        setState(() {
          _routes = _routes
              .where((candidate) => candidate.id != route.id)
              .toList(growable: false);
        });
        _showMessage(context.tr('“{name}” was deleted.', {'name': route.name}));
      }
    });
  }

  Future<void> _toggleSharing(SavedRoute route) async {
    final willShare = !route.isShared;
    if (willShare) {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: Text(context.tr('Share this route?')),
          content: Text(
            context.tr(
              'Other Odo users will be able to view “{name}” and download its GPX track.',
              {'name': route.name},
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: Text(context.tr('Cancel')),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: Text(context.tr('Share')),
            ),
          ],
        ),
      );
      if (confirmed != true) return;
    }

    await _runRouteAction(route.id, () async {
      final updated = await widget.authController.runAuthenticated(
        (token) => _routingApi.setSharing(token, route.id, willShare),
      );
      if (mounted) {
        setState(() {
          _routes = _routes
              .map(
                (candidate) => candidate.id == updated.id ? updated : candidate,
              )
              .toList(growable: false);
        });
        _showMessage(
          willShare
              ? context.tr('“{name}” is now visible in Social.', {
                  'name': route.name,
                })
              : context.tr('“{name}” is no longer shared.', {
                  'name': route.name,
                }),
        );
      }
    });
  }

  Future<void> _exportRoute(SavedRoute route) async {
    await _runRouteAction(route.id, () async {
      final download = await widget.authController.runAuthenticated(
        (token) => _routingApi.exportSavedGpx(token, route.id),
      );
      final directory = await getTemporaryDirectory();
      final safeFilename = download.filename.replaceAll(
        RegExp(r'[^A-Za-z0-9._-]'),
        '_',
      );
      final file = File('${directory.path}/$safeFilename');
      await file.writeAsString(download.content, flush: true);
      if (!mounted) return;

      final box = context.findRenderObject() as RenderBox?;
      await SharePlus.instance.share(
        ShareParams(
          title: route.name,
          subject: '${route.name} — Odo GPX route',
          text: context.tr('GPX route exported from Odo.'),
          files: [XFile(file.path, mimeType: 'application/gpx+xml')],
          sharePositionOrigin: box == null
              ? null
              : box.localToGlobal(Offset.zero) & box.size,
        ),
      );
    });
  }

  Future<void> _runRouteAction(
    String routeId,
    Future<void> Function() action,
  ) async {
    setState(() => _activeRouteId = routeId);
    try {
      await action();
    } catch (error) {
      if (mounted) _showMessage(errorMessage(error), isError: true);
    } finally {
      if (mounted) setState(() => _activeRouteId = null);
    }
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

  Future<void> _logout() async {
    setState(() => _isLoggingOut = true);
    await widget.authController.logout();
    if (mounted) setState(() => _isLoggingOut = false);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _routeRefreshTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.authController.user;
    final email = user?.email ?? '';
    final displayName = user?.displayName ?? '';
    final initialSource = displayName.isEmpty ? email : displayName;
    final initial = initialSource.isEmpty
        ? 'O'
        : initialSource.substring(0, 1).toUpperCase();

    final drawerIndex = _drawerSections.indexOf(_section);
    final barColor = Theme.of(context).isDark
        ? OdoColors.forestDeep
        : OdoColors.forest;

    return Scaffold(
      drawer: NavigationDrawer(
        selectedIndex: drawerIndex < 0 ? null : drawerIndex,
        onDestinationSelected: (index) {
          Navigator.pop(context);
          _selectSection(_drawerSections[index]);
        },
        children: [
          const Padding(
            padding: EdgeInsets.fromLTRB(28, 24, 16, 20),
            child: Align(alignment: Alignment.centerLeft, child: OdoBrand()),
          ),
          NavigationDrawerDestination(
            icon: const Icon(Icons.map_outlined),
            selectedIcon: const Icon(Icons.map_rounded),
            label: Text(context.tr('Ride')),
          ),
          NavigationDrawerDestination(
            icon: const Icon(Icons.route_outlined),
            selectedIcon: const Icon(Icons.route_rounded),
            label: Text(context.tr('My routes')),
          ),
          NavigationDrawerDestination(
            icon: const Icon(Icons.shield_outlined),
            selectedIcon: const Icon(Icons.shield_rounded),
            label: Text(context.tr('Security')),
          ),
          NavigationDrawerDestination(
            icon: const Icon(Icons.layers_outlined),
            selectedIcon: const Icon(Icons.layers_rounded),
            label: Text(context.tr('Territories')),
          ),
          NavigationDrawerDestination(
            icon: const Icon(Icons.groups_outlined),
            selectedIcon: const Icon(Icons.groups_rounded),
            label: Text(context.tr('Social')),
          ),
        ],
      ),
      appBar: AppBar(
        titleSpacing: 20,
        backgroundColor: barColor,
        foregroundColor: Colors.white,
        surfaceTintColor: Colors.transparent,
        title: const OdoBrand(light: true),
        actions: [
          const LanguageToggleButton(foregroundColor: Colors.white),
          const ThemeToggleButton(foregroundColor: Colors.white),
          IconButton(
            tooltip: _isLoggingOut
                ? context.tr('Signing out…')
                : context.tr('Sign out'),
            onPressed: _isLoggingOut ? null : _logout,
            icon: _isLoggingOut
                ? const SizedBox.square(
                    dimension: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: OdoColors.lime,
                    ),
                  )
                : const Icon(Icons.logout_rounded),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            if (_section != _Section.ride &&
                _section != _Section.territories &&
                _section != _Section.social)
              Container(
                width: double.infinity,
                color: Theme.of(context).colorScheme.surface,
                padding: const EdgeInsets.fromLTRB(24, 22, 24, 20),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 28,
                      backgroundColor: OdoColors.forest,
                      child: Text(
                        initial,
                        style: const TextStyle(
                          color: OdoColors.lime,
                          fontSize: 24,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            context.tr('YOUR PROFILE'),
                            style: TextStyle(
                              color: Theme.of(context).odoSuccess,
                              fontSize: 11,
                              fontWeight: FontWeight.w900,
                              letterSpacing: 1.4,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            displayName.isEmpty
                                ? context.tr('Ready for the next ride?')
                                : displayName,
                            style: Theme.of(context).textTheme.titleLarge
                                ?.copyWith(fontWeight: FontWeight.w900),
                          ),
                          Text(
                            email,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            Expanded(
              child: IndexedStack(
                index: _section.index,
                children: [
                  RideHomeView(
                    key: _rideHomeKey,
                    authController: widget.authController,
                    routingApi: _routingApi,
                    isVisible: _section == _Section.ride,
                    routes: _routes,
                    routesLoading: _isLoading,
                    routesError: _loadError,
                    onRefreshRoutes: _refreshRoutes,
                  ),
                  ProfileDetailsView(
                    authController: widget.authController,
                    isVisible: _section == _Section.profile,
                  ),
                  ProfileRoutesView(
                    routes: _routes,
                    isLoading: _isLoading,
                    error: _loadError,
                    activeRouteId: _activeRouteId,
                    onRefresh: _refreshRoutes,
                    onRetry: _loadRoutes,
                    onDelete: _deleteRoute,
                    onOpen: _openRouteOnMap,
                    onToggleSharing: _toggleSharing,
                    onExport: _exportRoute,
                  ),
                  if (_section == _Section.statistics)
                    ProfileStatisticsView(
                      authController: widget.authController,
                      routes: _routes,
                      isLoading: _isLoading,
                      error: _loadError,
                      onRefresh: _refreshRoutes,
                      onRetry: _loadRoutes,
                    )
                  else
                    const SizedBox.shrink(),
                  ProfileSecurityView(authController: widget.authController),
                  if (_section == _Section.territories)
                    TerritoriesView(
                      load: () => widget.authController.runAuthenticated(
                        TerritoriesApi.list,
                      ),
                    )
                  else
                    const SizedBox.shrink(),
                  if (_section == _Section.social)
                    SocialView(authController: widget.authController),
                ],
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: BottomAppBar(
        color: barColor,
        surfaceTintColor: Colors.transparent,
        height: 72,
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(
          children: [
            Expanded(
              child: _SectionButton(
                label: context.tr('Statistics'),
                icon: Icons.bar_chart_rounded,
                selected: _section == _Section.statistics,
                onPressed: () => _selectSection(_Section.statistics),
              ),
            ),
            IconButton.filled(
              key: const Key('create-route-button'),
              tooltip: context.tr('Create route'),
              iconSize: 32,
              style: IconButton.styleFrom(
                backgroundColor: OdoColors.lime,
                foregroundColor: OdoColors.forestDeep,
                minimumSize: const Size.square(54),
              ),
              onPressed: _createRoute,
              icon: const Icon(Icons.add_rounded),
            ),
            Expanded(
              child: _SectionButton(
                label: context.tr('Profile'),
                icon: Icons.person_rounded,
                selected: _section == _Section.profile,
                onPressed: () => _selectSection(_Section.profile),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionButton extends StatelessWidget {
  const _SectionButton({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onPressed,
  });

  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final color = selected ? OdoColors.lime : Colors.white;
    return Semantics(
      button: true,
      selected: selected,
      child: InkWell(
        onTap: onPressed,
        borderRadius: BorderRadius.circular(16),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 180),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
              decoration: BoxDecoration(
                color: selected
                    ? OdoColors.lime.withValues(alpha: 0.16)
                    : Colors.transparent,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Icon(icon, size: 25, color: color),
            ),
            const SizedBox(height: 2),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: color,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
