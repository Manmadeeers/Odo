import 'package:flutter/material.dart';

import '../api/routing_api.dart';
import '../auth/auth_controller.dart';
import '../i18n/locale_controller.dart';
import '../routing/routing_models.dart';

class DestinationSearchPage extends StatefulWidget {
  const DestinationSearchPage({
    super.key,
    required this.authController,
    required this.routingApi,
  });

  final AuthController authController;
  final RoutingApi routingApi;

  @override
  State<DestinationSearchPage> createState() => _DestinationSearchPageState();
}

class _DestinationSearchPageState extends State<DestinationSearchPage> {
  final _query = TextEditingController();
  List<DestinationMatch>? _matches;
  bool _searching = false;
  bool _failed = false;

  bool get _canSearch =>
      !_searching && RegExp(r'\p{L}', unicode: true).hasMatch(_query.text);

  Future<void> _search() async {
    if (!_canSearch) return;
    final query = _query.text.trim();
    final locale = context.appLocale.name;
    FocusScope.of(context).unfocus();
    setState(() {
      _searching = true;
      _matches = null;
      _failed = false;
    });
    try {
      final matches = await widget.authController.runAuthenticated(
        (token) => widget.routingApi.searchDestinations(
          accessToken: token,
          query: query,
          locale: locale,
        ),
      );
      if (mounted) setState(() => _matches = matches);
    } on Object {
      if (mounted) setState(() => _failed = true);
    } finally {
      if (mounted) setState(() => _searching = false);
    }
  }

  @override
  void dispose() {
    _query.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(context.tr('Search destination'))),
    body: SafeArea(
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(
            controller: _query,
            autofocus: true,
            enabled: !_searching,
            maxLength: 140,
            keyboardType: TextInputType.streetAddress,
            textInputAction: TextInputAction.search,
            onSubmitted: (_) => _search(),
            onChanged: (_) => setState(() {
              _failed = false;
              _matches = null;
            }),
            decoration: InputDecoration(
              labelText: context.tr('City, village, or address'),
              prefixIcon: const Icon(Icons.search_rounded),
              counterText: '',
            ),
          ),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: _canSearch ? _search : null,
            child: Text(context.tr(_searching ? 'Searching…' : 'Search')),
          ),
          if (_failed || _matches?.isEmpty == true)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Semantics(
                liveRegion: true,
                child: Text(
                  context.tr(
                    _failed
                        ? 'Destination search is temporarily unavailable. Try again.'
                      : 'No matching place or address found. Try the local spelling or add the city.',
                  ),
                ),
              ),
            ),
          for (final match in _matches ?? const <DestinationMatch>[])
            ListTile(
              leading: const Icon(Icons.place_outlined),
              title: Text(match.label),
              subtitle: match.context.isEmpty ? null : Text(match.context),
              onTap: () => Navigator.pop(context, match),
            ),
          if (_matches?.isNotEmpty == true)
            Text(context.tr('Place data © OpenStreetMap contributors')),
        ],
      ),
    ),
  );
}
