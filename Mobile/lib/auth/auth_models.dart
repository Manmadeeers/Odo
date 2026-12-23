enum CyclingLevel { beginner, intermediate, advanced, professional }

enum BikeType {
  road,
  mountain,
  gravel,
  city,
  hybrid,
  touring,
  electric,
  bmx,
  other,
}

class AuthenticatedUser {
  const AuthenticatedUser({
    required this.id,
    required this.email,
    this.displayName = '',
    this.cyclingLevel = CyclingLevel.beginner,
    this.bikeType,
    this.city,
    this.bio,
  });

  factory AuthenticatedUser.fromJson(Map<String, dynamic> json) {
    final email = json['email'] as String;
    return AuthenticatedUser(
      id: json['id'] as String,
      email: email,
      displayName: json['displayName'] as String? ?? email.split('@').first,
      cyclingLevel: CyclingLevel.values.firstWhere(
        (level) => level.name == json['cyclingLevel'],
        orElse: () => CyclingLevel.beginner,
      ),
      bikeType: json['bikeType'] == null
          ? null
          : BikeType.values.firstWhere(
              (type) => type.name == json['bikeType'],
              orElse: () => BikeType.other,
            ),
      city: json['city'] as String?,
      bio: json['bio'] as String?,
    );
  }

  final String id;
  final String email;
  final String displayName;
  final CyclingLevel cyclingLevel;
  final BikeType? bikeType;
  final String? city;
  final String? bio;
}

class AuthSession {
  const AuthSession({
    required this.user,
    required this.accessToken,
    required this.refreshToken,
    required this.expiresIn,
  });

  factory AuthSession.fromJson(Map<String, dynamic> json) {
    return AuthSession(
      user: AuthenticatedUser.fromJson(json['user'] as Map<String, dynamic>),
      accessToken: json['accessToken'] as String,
      refreshToken: json['refreshToken'] as String,
      expiresIn: json['expiresIn'] as int,
    );
  }

  final AuthenticatedUser user;
  final String accessToken;
  final String refreshToken;
  final int expiresIn;

  AuthSession copyWith({AuthenticatedUser? user}) => AuthSession(
    user: user ?? this.user,
    accessToken: accessToken,
    refreshToken: refreshToken,
    expiresIn: expiresIn,
  );
}

class RegistrationResult {
  const RegistrationResult({required this.user, required this.message});

  factory RegistrationResult.fromJson(Map<String, dynamic> json) {
    return RegistrationResult(
      user: AuthenticatedUser.fromJson(json['user'] as Map<String, dynamic>),
      message: json['message'] as String,
    );
  }

  final AuthenticatedUser user;
  final String message;
}
