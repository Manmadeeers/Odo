import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:odo_mobile/api/auth_api.dart';
import 'package:odo_mobile/auth/auth_models.dart';

void main() {
  test('updates the shared user profile', () async {
    final api = AuthApi(
      client: MockClient((request) async {
        expect(request.method, 'PATCH');
        expect(request.url.path, '/users/me');
        expect(request.headers['authorization'], 'Bearer access-token');
        expect(jsonDecode(request.body), {
          'displayName': 'Alex Rider',
          'cyclingLevel': 'advanced',
          'bikeType': 'gravel',
          'city': 'Minsk',
          'bio': 'Weekend gravel explorer.',
        });
        return http.Response(
          jsonEncode({
            'id': 'user-1',
            'email': 'alex@example.com',
            'role': 'user',
            'displayName': 'Alex Rider',
            'cyclingLevel': 'advanced',
            'bikeType': 'gravel',
            'city': 'Minsk',
            'bio': 'Weekend gravel explorer.',
          }),
          200,
        );
      }),
    );

    final profile = await api.updateProfile(
      'access-token',
      displayName: 'Alex Rider',
      cyclingLevel: CyclingLevel.advanced,
      bikeType: BikeType.gravel,
      city: 'Minsk',
      bio: 'Weekend gravel explorer.',
    );

    expect(profile.displayName, 'Alex Rider');
    expect(profile.cyclingLevel, CyclingLevel.advanced);
    expect(profile.bikeType, BikeType.gravel);
    expect(profile.city, 'Minsk');
  });
}
