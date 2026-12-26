import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:odo_mobile/auth/auth_controller.dart';
import 'package:odo_mobile/i18n/locale_controller.dart';
import 'package:odo_mobile/screens/social_view.dart';

class _Auth implements AuthController {
  _Auth(this.client);
  final http.Client client;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);

  @override
  Future<T> runAuthenticated<T>(Future<T> Function(String) operation) =>
      http.runWithClient(() => operation('rider-token'), () => client);
}

const admin = {'id': 'admin', 'displayName': 'Rita', 'isAdmin': true};
const rider = {'id': 'rider', 'displayName': 'Аня', 'isAdmin': false};

Map<String, dynamic> roster({bool managed = true, bool added = false}) => {
  'id': 'club',
  'name': 'West riders',
  'isAdmin': managed,
  'members': [admin, if (added) rider],
};

Widget social(MockClient client) => LocaleControllerScope(
  controller: LocaleController(),
  child: MaterialApp(
    home: Scaffold(body: SocialView(authController: _Auth(client))),
  ),
);

void main() {
  testWidgets(
    'admin creates a team, adds by display name and confirms removal',
    (tester) async {
      var removed = false;
      await tester.pumpWidget(
        social(
          MockClient((request) async {
            expect(request.headers['authorization'], 'Bearer rider-token');
            switch (request.method) {
              case 'GET':
                expect(request.url.path, '/social/teams');
                return http.Response('[]', 200);
              case 'POST':
                final input = jsonDecode(utf8.decode(request.bodyBytes));
                if (request.url.path == '/social/teams') {
                  expect(input, {'name': 'West riders'});
                  return http.Response(jsonEncode(roster()), 201);
                }
                expect(request.url.path, '/social/teams/club/members');
                if (input['displayName'] == 'Unknown') {
                  return http.Response(
                    jsonEncode({'message': 'No rider has that display name.'}),
                    404,
                  );
                }
                expect(input, {'displayName': 'Аня'});
                return http.Response.bytes(
                  utf8.encode(jsonEncode(roster(added: true))),
                  201,
                );
              case 'DELETE':
                expect(request.url.path, '/social/teams/club/members/rider');
                removed = true;
                return http.Response(jsonEncode(roster()), 200);
              default:
                fail('Unexpected request');
            }
          }),
        ),
      );
      await tester.pumpAndSettle();
      Future<void> tapAction(String label) async {
        await tester.tap(find.text(label).last);
        await tester.pumpAndSettle();
      }

      await tapAction('Create team');
      await tester.enterText(find.byType(TextField), ' West riders ');
      await tester.pump();
      await tapAction('Create team');
      expect(find.text('West riders'), findsOneWidget);
      expect(find.text('Team admin'), findsOneWidget);
      expect(find.byIcon(Icons.person_remove_outlined), findsNothing);
      await tapAction('Add rider');
      await tester.enterText(find.byType(TextField), 'Unknown');
      await tester.pump();
      await tapAction('Add rider');
      expect(find.text('No rider has that display name.'), findsOneWidget);
      await tester.enterText(find.byType(TextField), 'Аня');
      await tester.pump();
      await tapAction('Add rider');
      expect(find.text('Аня'), findsOneWidget);
      await tester.tap(find.byIcon(Icons.person_remove_outlined));
      await tester.pumpAndSettle();
      await tapAction('Cancel');
      expect(removed, isFalse);
      await tester.tap(find.byIcon(Icons.person_remove_outlined));
      await tester.pumpAndSettle();
      await tapAction('Remove');
      expect(removed, isTrue);
      expect(find.text('Аня'), findsNothing);
    },
  );

  testWidgets('admin selects the right match and confirms team deletion', (
    tester,
  ) async {
    var searches = 0;
    var deleted = false;
    final stale = Completer<http.Response>();
    const selected = 'b7ad2a03-011a-445a-a1ee-1f91ba7b624a';
    await tester.pumpWidget(
      social(
        MockClient((request) async {
          final path = request.url.path;
          if (request.method == 'GET' && path == '/social/teams') {
            return http.Response(jsonEncode([roster()]), 200);
          }
          if (request.method == 'GET' &&
              path == '/social/teams/club/candidates') {
            searches++;
            if (request.url.queryParameters['q'] == 'An') return stale.future;
            expect(request.url.queryParameters['q'], 'Ан');
            return http.Response.bytes(
              utf8.encode(
                jsonEncode([
                  {
                    'id': '8cc3bbd1-e88d-4c10-a49c-beec8449cc73',
                    'displayName': 'Аня',
                  },
                  {'id': selected, 'displayName': 'Аня'},
                ]),
              ),
              200,
            );
          }
          if (request.method == 'POST') {
            expect(path, '/social/teams/club/members');
            expect(jsonDecode(utf8.decode(request.bodyBytes)), {
              'displayName': 'Аня',
              'riderId': selected,
            });
            return http.Response.bytes(
              utf8.encode(jsonEncode(roster(added: true))),
              201,
            );
          }
          expect(request.method, 'DELETE');
          expect(path, '/social/teams/club');
          deleted = true;
          return http.Response('', 204);
        }),
      ),
    );
    await tester.pumpAndSettle();
    Future<void> tapAction(String label) async {
      final button = find.text(label).last;
      await tester.ensureVisible(button);
      await tester.tap(button);
      await tester.pumpAndSettle();
    }

    await tapAction('Add rider');
    await tester.enterText(find.byType(TextField), 'A');
    await tester.pump(const Duration(milliseconds: 350));
    expect(searches, 0);
    await tester.enterText(find.byType(TextField), 'An');
    await tester.pump(const Duration(milliseconds: 300));
    await tester.enterText(find.byType(TextField), 'Ан');
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();
    expect(searches, 2);
    stale.complete(http.Response('[]', 200));
    await tester.pumpAndSettle();
    expect(find.text('Аня'), findsNWidgets(2));
    await tapAction('#b7ad2a03');
    expect(
      tester.widget<TextField>(find.byType(TextField)).controller!.text,
      'Аня',
    );
    await tapAction('Add rider');
    expect(find.text('Аня'), findsOneWidget);
    await tapAction('Delete team');
    expect(find.textContaining('West riders'), findsWidgets);
    await tapAction('Cancel');
    expect(deleted, isFalse);
    await tapAction('Delete team');
    await tapAction('Delete team');
    expect(deleted, isTrue);
    expect(find.text('West riders'), findsNothing);
    expect(find.text('Rita'), findsNothing);
  });

  testWidgets('members see the roster and have no admin actions', (
    tester,
  ) async {
    await tester.pumpWidget(
      social(
        MockClient((request) async {
          expect(request.method, 'GET');
          return http.Response.bytes(
            utf8.encode(jsonEncode([roster(managed: false, added: true)])),
            200,
          );
        }),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Rita'), findsOneWidget);
    expect(find.text('Аня'), findsOneWidget);
    expect(find.text('Add rider'), findsNothing);
    expect(find.text('Delete team'), findsNothing);
    expect(find.byIcon(Icons.person_remove_outlined), findsNothing);
  });
}
