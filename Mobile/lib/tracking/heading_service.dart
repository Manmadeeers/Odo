import 'package:flutter_device_compass/flutter_device_compass.dart';

abstract interface class HeadingService {
  Stream<double> get headings;
}

class DeviceHeadingService implements HeadingService {
  @override
  Stream<double> get headings async* {
    try {
      if (await FlutterCompass.hasSensors != true) return;
      final events = FlutterCompass.eventsFor(CompassUpdateOptions.balanced);
      if (events == null) return;
      await for (final event in events) {
        final heading = event.heading;
        if (heading != null && heading.isFinite) yield heading;
      }
    } on Object {
      // A missing or unavailable sensor must never interrupt ride tracking.
    }
  }
}
