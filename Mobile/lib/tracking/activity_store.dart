import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import 'tracking_models.dart';

class ActivityStore {
  ActivityStore({required this.userId});

  final String userId;

  String get _activeKey => 'odo.tracking.$userId.active';
  String get _completedKey => 'odo.tracking.$userId.completed';

  Future<RideDraft?> loadActive() async {
    final value = (await SharedPreferences.getInstance()).getString(_activeKey);
    if (value == null) return null;
    try {
      return RideDraft.fromJson(jsonDecode(value) as Map<String, dynamic>);
    } on Object {
      await clearActive();
      return null;
    }
  }

  Future<void> saveActive(RideDraft draft) async {
    await (await SharedPreferences.getInstance()).setString(
      _activeKey,
      jsonEncode(draft.toJson()),
    );
  }

  Future<void> clearActive() async {
    await (await SharedPreferences.getInstance()).remove(_activeKey);
  }

  Future<List<CompletedRide>> loadCompleted() async {
    final value = (await SharedPreferences.getInstance()).getString(
      _completedKey,
    );
    if (value == null) return [];
    try {
      return (jsonDecode(value) as List<dynamic>)
          .map((item) => CompletedRide.fromJson(item as Map<String, dynamic>))
          .toList(growable: true);
    } on Object {
      return [];
    }
  }

  Future<void> addCompleted(CompletedRide ride) async {
    final rides = await loadCompleted();
    rides.removeWhere((candidate) => candidate.clientId == ride.clientId);
    rides.insert(0, ride);
    await saveCompleted(rides);
  }

  Future<void> saveCompleted(List<CompletedRide> rides) async {
    await (await SharedPreferences.getInstance()).setString(
      _completedKey,
      jsonEncode(rides.map((ride) => ride.toJson()).toList()),
    );
  }
}
