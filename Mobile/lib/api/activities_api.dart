import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import '../config/app_config.dart';
import '../tracking/tracking_models.dart';
import 'api_exception.dart';

class ActivitiesApi {
  ActivitiesApi({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;

  Future<String> create(String accessToken, CompletedRide ride) async {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}/activities');
    try {
      final response = await _client
          .post(
            uri,
            headers: {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
              'Authorization': 'Bearer $accessToken',
            },
            body: jsonEncode({
              'clientId': ride.clientId,
              'plannedRouteId': ride.plannedRouteId,
              'plannedRouteName': ride.plannedRouteName,
              'startedAt': ride.startedAt.toUtc().toIso8601String(),
              'finishedAt': ride.finishedAt.toUtc().toIso8601String(),
              'durationSeconds': ride.durationSeconds,
              'distanceMeters': ride.distanceMeters,
              'mode': ride.mode.name,
              'points': ride.points.map((point) => point.toJson()).toList(),
            }),
          )
          .timeout(const Duration(seconds: 30));
      final decoded = response.body.isEmpty
          ? null
          : jsonDecode(response.body) as Object?;
      if (response.statusCode < 200 || response.statusCode >= 300) {
        final message = decoded is Map<String, dynamic>
            ? decoded['message']
            : null;
        throw ApiException(
          response.statusCode,
          message is String ? message : 'The ride could not be synced.',
        );
      }
      if (decoded is! Map<String, dynamic> || decoded['id'] is! String) {
        throw const ApiException(0, 'The Odo server returned an invalid ride.');
      }
      return decoded['id'] as String;
    } on SocketException {
      throw const ApiException(0, 'The ride is saved and waiting to sync.');
    } on TimeoutException {
      throw const ApiException(0, 'The ride is saved and waiting to sync.');
    } on FormatException {
      throw const ApiException(0, 'The Odo server returned an invalid ride.');
    }
  }
}
