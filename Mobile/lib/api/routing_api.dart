import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import '../config/app_config.dart';
import '../routing/routing_models.dart';
import 'api_exception.dart';

class RoutingApi {
  RoutingApi({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;

  Future<List<DestinationMatch>> searchDestinations({
    required String accessToken,
    required String query,
    required String locale,
  }) async {
    final response = await _request(
      'POST',
      '/routes/destinations/search',
      accessToken: accessToken,
      body: {'query': query, 'locale': locale},
    );
    try {
      return (_decodeBody(response.body) as List<dynamic>)
          .map(
            (item) => DestinationMatch.fromJson(item as Map<String, dynamic>),
          )
          .toList(growable: false);
    } on Object {
      throw const ApiException(
        0,
        'Destination search is temporarily unavailable. Try again.',
      );
    }
  }

  Future<Map<RouteProfile, RoutePreview>> alternatives({
    required String accessToken,
    required List<RoutePoint> locations,
  }) async {
    final response = await _request(
      'POST',
      '/routes/alternatives',
      accessToken: accessToken,
      body: {'locations': locations.map((point) => point.toJson()).toList()},
    );
    try {
      final routes = <RouteProfile, RoutePreview>{};
      for (final item in _decodeBody(response.body) as List<dynamic>) {
        final route = item as Map<String, dynamic>;
        routes[RouteProfile.values.byName(route['profile'] as String)] =
            RoutePreview.fromJson(route);
      }
      if (routes.length == RouteProfile.values.length) return routes;
    } on Object {
      // An incomplete response cannot offer all of the route choices.
    }
    throw const ApiException(0, 'The Odo server returned an invalid route.');
  }

  Future<RoutePreview> preview({
    required String accessToken,
    required List<RoutePoint> locations,
    bool prioritizeBikeRoutes = false,
    RouteProfile? routeProfile,
  }) async {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}/routes/preview');

    late http.Response response;
    try {
      response = await _client
          .post(
            uri,
            headers: {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
              'Authorization': 'Bearer $accessToken',
            },
            body: jsonEncode({
              'locations': locations.map((point) => point.toJson()).toList(),
              'prioritizeBikeRoutes': prioritizeBikeRoutes,
              if (routeProfile != null) 'routeProfile': routeProfile.name,
            }),
          )
          .timeout(const Duration(seconds: 20));
    } on SocketException {
      throw const ApiException(
        0,
        'Unable to reach Odo. Check your connection and try again.',
      );
    } on TimeoutException {
      throw const ApiException(
        0,
        'Odo took too long to calculate the route. Please try again.',
      );
    } on FormatException {
      throw const ApiException(0, 'The Odo server address is invalid.');
    } catch (error) {
      if (error is ApiException) rethrow;
      throw const ApiException(
        0,
        'Unable to reach Odo. Check your connection and try again.',
      );
    }

    final decoded = _decodeBody(response.body);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(response.statusCode, _errorMessage(decoded));
    }
    if (decoded is! Map<String, dynamic>) {
      throw const ApiException(0, 'The Odo server returned an invalid route.');
    }

    try {
      return RoutePreview.fromJson(decoded);
    } on Object {
      throw const ApiException(0, 'The Odo server returned an invalid route.');
    }
  }

  Future<List<SavedRoute>> listSaved(String accessToken) async {
    final response = await _request(
      'GET',
      '/routes/saved',
      accessToken: accessToken,
    );
    final decoded = _decodeBody(response.body);
    if (decoded is! List<dynamic>) {
      throw const ApiException(0, 'The Odo server returned invalid routes.');
    }

    try {
      return decoded
          .map((item) => SavedRoute.fromJson(item as Map<String, dynamic>))
          .toList(growable: false);
    } on Object {
      throw const ApiException(0, 'The Odo server returned invalid routes.');
    }
  }

  Future<SavedRoute> save({
    required String accessToken,
    required String name,
    required List<RoutePoint> locations,
    required RouteProfile routeProfile,
  }) async {
    final response = await _request(
      'POST',
      '/routes/saved',
      accessToken: accessToken,
      body: {
        'name': name,
        'locations': locations.map((point) => point.toJson()).toList(),
        'routeProfile': routeProfile.name,
      },
    );
    final decoded = _decodeBody(response.body);
    if (decoded is Map<String, dynamic>) {
      try {
        return SavedRoute.fromJson(decoded);
      } on Object {
        throw const ApiException(
          0,
          'The Odo server returned an invalid route.',
        );
      }
    }
    throw const ApiException(0, 'The Odo server returned an invalid route.');
  }

  Future<SavedRouteDetail> getSaved(String accessToken, String routeId) async {
    final response = await _request(
      'GET',
      '/routes/saved/$routeId',
      accessToken: accessToken,
    );
    final decoded = _decodeBody(response.body);
    if (decoded is! Map<String, dynamic>) {
      throw const ApiException(0, 'The Odo server returned an invalid route.');
    }
    try {
      return SavedRouteDetail.fromJson(decoded);
    } on Object {
      throw const ApiException(0, 'The Odo server returned an invalid route.');
    }
  }

  Future<void> deleteSaved(String accessToken, String routeId) async {
    await _request(
      'DELETE',
      '/routes/saved/$routeId',
      accessToken: accessToken,
    );
  }

  Future<SavedRoute> setSharing(
    String accessToken,
    String routeId,
    bool isShared,
  ) async {
    final response = await _request(
      'PATCH',
      '/routes/saved/$routeId/share',
      accessToken: accessToken,
      body: {'isShared': isShared},
    );
    final decoded = _decodeBody(response.body);
    if (decoded is! Map<String, dynamic>) {
      throw const ApiException(0, 'The Odo server returned an invalid route.');
    }
    try {
      return SavedRoute.fromJson(decoded);
    } on Object {
      throw const ApiException(0, 'The Odo server returned an invalid route.');
    }
  }

  Future<GpxRouteDownload> exportSavedGpx(
    String accessToken,
    String routeId,
  ) async {
    final response = await _request(
      'POST',
      '/routes/saved/$routeId/export/gpx',
      accessToken: accessToken,
    );
    return GpxRouteDownload(
      filename: _downloadFilename(response) ?? 'odo-route.gpx',
      content: response.body,
    );
  }

  Future<http.Response> _request(
    String method,
    String path, {
    required String accessToken,
    Map<String, dynamic>? body,
  }) async {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final headers = <String, String>{
      'Accept': 'application/json',
      'Authorization': 'Bearer $accessToken',
      if (body != null) 'Content-Type': 'application/json',
    };

    try {
      final request = http.Request(method, uri)..headers.addAll(headers);
      if (body != null) request.body = jsonEncode(body);
      final streamed = await _client
          .send(request)
          .timeout(const Duration(seconds: 20));
      final response = await http.Response.fromStream(streamed);
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw ApiException(
          response.statusCode,
          _errorMessage(_decodeBody(response.body)),
        );
      }
      return response;
    } on SocketException {
      throw const ApiException(
        0,
        'Unable to reach Odo. Check your connection and try again.',
      );
    } on TimeoutException {
      throw const ApiException(
        0,
        'Odo took too long to respond. Please try again.',
      );
    } on FormatException {
      throw const ApiException(0, 'The Odo server address is invalid.');
    } catch (error) {
      if (error is ApiException) rethrow;
      throw const ApiException(
        0,
        'Unable to reach Odo. Check your connection and try again.',
      );
    }
  }

  String? _downloadFilename(http.Response response) {
    final disposition = response.headers['content-disposition'];
    if (disposition == null) return null;
    final match = RegExp(r'filename="?([^";]+)').firstMatch(disposition);
    return match?.group(1);
  }

  Object? _decodeBody(String body) {
    if (body.isEmpty) return null;
    try {
      return jsonDecode(body);
    } on FormatException {
      return null;
    }
  }

  String _errorMessage(Object? body) {
    if (body is Map<String, dynamic>) {
      final message = body['message'];
      if (message is List) return message.join('. ');
      if (message is String && message.isNotEmpty) return message;

      final error = body['error'];
      if (error is String && error.isNotEmpty) return error;
    }
    return 'Something went wrong';
  }
}
