import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config/app_config.dart';
import 'api_exception.dart';

class RiderSuggestion {
  const RiderSuggestion({required this.id, required this.displayName});

  final String id;
  final String displayName;

  factory RiderSuggestion.fromJson(Map<String, dynamic> json) =>
      RiderSuggestion(
        id: json['id'] as String,
        displayName: json['displayName'] as String,
      );
}

class TeamMember extends RiderSuggestion {
  const TeamMember({
    required super.id,
    required super.displayName,
    required this.isAdmin,
  });

  final bool isAdmin;

  factory TeamMember.fromJson(Map<String, dynamic> json) => TeamMember(
    id: json['id'] as String,
    displayName: json['displayName'] as String,
    isAdmin: json['isAdmin'] as bool,
  );
}

class Team {
  const Team({
    required this.id,
    required this.name,
    required this.isAdmin,
    required this.members,
  });

  final String id;
  final String name;
  final bool isAdmin;
  final List<TeamMember> members;

  factory Team.fromJson(Map<String, dynamic> json) => Team(
    id: json['id'] as String,
    name: json['name'] as String,
    isAdmin: json['isAdmin'] as bool,
    members: (json['members'] as List)
        .map((member) => TeamMember.fromJson(member as Map<String, dynamic>))
        .toList(growable: false),
  );
}

abstract final class TeamsApi {
  static Future<List<Team>> list(String token) async {
    final json = await _request(token, 'GET', '');
    return (json as List)
        .map((item) => Team.fromJson(item as Map<String, dynamic>))
        .toList(growable: false);
  }

  static Future<Team> create(String token, String name) async {
    final data = await _request(token, 'POST', '', body: {'name': name});
    return Team.fromJson(data as Map<String, dynamic>);
  }

  static Future<void> delete(String token, String teamId) async {
    await _request(token, 'DELETE', '/$teamId');
  }

  static Future<List<RiderSuggestion>> candidates(
    String token,
    String teamId,
    String query,
  ) async {
    final data = await _request(
      token,
      'GET',
      '/$teamId/candidates',
      query: {'q': query},
    );
    return (data as List)
        .map((item) => RiderSuggestion.fromJson(item as Map<String, dynamic>))
        .toList(growable: false);
  }

  static Future<Team> add(
    String token,
    String teamId,
    String displayName, {
    String? riderId,
  }) async {
    final data = await _request(
      token,
      'POST',
      '/$teamId/members',
      body: {'displayName': displayName, 'riderId': ?riderId},
    );
    return Team.fromJson(data as Map<String, dynamic>);
  }

  static Future<Team> remove(
    String token,
    String teamId,
    String memberId,
  ) async {
    final data = await _request(token, 'DELETE', '/$teamId/members/$memberId');
    return Team.fromJson(data as Map<String, dynamic>);
  }

  static Future<Object?> _request(
    String token,
    String method,
    String path, {
    Map<String, String>? body,
    Map<String, String>? query,
  }) async {
    final uri = Uri.parse(
      '${AppConfig.apiBaseUrl}/social/teams$path',
    ).replace(queryParameters: query);
    final headers = {
      'Authorization': 'Bearer $token',
      'Accept': 'application/json',
      if (body != null) 'Content-Type': 'application/json',
    };
    final request = switch (method) {
      'GET' => http.get(uri, headers: headers),
      'POST' => http.post(uri, headers: headers, body: jsonEncode(body)),
      'DELETE' => http.delete(uri, headers: headers),
      _ => throw ArgumentError.value(method),
    };
    final response = await request.timeout(const Duration(seconds: 30));
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final result = response.body.isEmpty
          ? null
          : jsonDecode(utf8.decode(response.bodyBytes));
      final message = result is Map<String, dynamic> ? result['message'] : null;
      throw ApiException(
        response.statusCode,
        message is String ? message : 'Could not update the team. Try again.',
      );
    }
    if (response.statusCode == 204) return null;
    return jsonDecode(utf8.decode(response.bodyBytes));
  }
}
