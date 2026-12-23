import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';

import 'tracking_models.dart';

class LocationTrackingException implements Exception {
  const LocationTrackingException(this.message, {this.settingsTarget});

  final String message;
  final LocationSettingsTarget? settingsTarget;

  @override
  String toString() => message;
}

enum LocationSettingsTarget { app, services }

class LocationService {
  Future<TrackedPoint> current() async {
    await _ensurePermission();
    final position = await Geolocator.getCurrentPosition(
      locationSettings: defaultTargetPlatform == TargetPlatform.android
          ? AndroidSettings(
              accuracy: LocationAccuracy.bestForNavigation,
              timeLimit: const Duration(seconds: 15),
              maxUpdateAge: Duration.zero,
            )
          : const LocationSettings(
              accuracy: LocationAccuracy.bestForNavigation,
              timeLimit: Duration(seconds: 15),
            ),
    );
    return _toPoint(position);
  }

  Stream<TrackedPoint> watch() {
    return Geolocator.getPositionStream(
      locationSettings: _trackingSettings(),
    ).map(_toPoint);
  }

  Future<void> openSettings() => Geolocator.openAppSettings();

  Future<void> openLocationSettings() => Geolocator.openLocationSettings();

  Future<void> _ensurePermission() async {
    if (!await Geolocator.isLocationServiceEnabled()) {
      throw const LocationTrackingException(
        'Turn on location services to track a ride.',
        settingsTarget: LocationSettingsTarget.services,
      );
    }

    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied) {
      throw const LocationTrackingException(
        'Location permission is needed to track your route.',
      );
    }
    if (permission == LocationPermission.deniedForever) {
      throw const LocationTrackingException(
        'Allow location access in Settings to track your route.',
        settingsTarget: LocationSettingsTarget.app,
      );
    }
  }

  LocationSettings _trackingSettings() {
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return AndroidSettings(
          accuracy: LocationAccuracy.bestForNavigation,
          distanceFilter: 0,
          intervalDuration: const Duration(seconds: 3),
          maxUpdateAge: Duration.zero,
          foregroundNotificationConfig: const ForegroundNotificationConfig(
            notificationTitle: 'Odo is tracking your ride',
            notificationText:
                'Your route continues recording in the background.',
            enableWakeLock: true,
            setOngoing: true,
          ),
        );
      case TargetPlatform.iOS:
      case TargetPlatform.macOS:
        return AppleSettings(
          accuracy: LocationAccuracy.bestForNavigation,
          activityType: ActivityType.fitness,
          distanceFilter: 0,
          pauseLocationUpdatesAutomatically: false,
          showBackgroundLocationIndicator: true,
        );
      default:
        return const LocationSettings(
          accuracy: LocationAccuracy.bestForNavigation,
          distanceFilter: 0,
        );
    }
  }

  TrackedPoint _toPoint(Position position) => TrackedPoint(
    latitude: position.latitude,
    longitude: position.longitude,
    recordedAt: position.timestamp,
    accuracyMeters: position.accuracy,
    altitudeMeters: position.altitude,
    speedMetersPerSecond: position.speed < 0 ? null : position.speed,
    headingDegrees: position.headingAccuracy > 0 ? position.heading : null,
  );
}
