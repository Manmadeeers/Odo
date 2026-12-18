import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:odo_mobile/i18n/locale_controller.dart';
import 'package:odo_mobile/widgets/ride_start_panel.dart';

void main() {
  testWidgets('collapses and expands the ride mode launcher', (tester) async {
    var expanded = true;
    var freeRideStarts = 0;

    await tester.pumpWidget(
      LocaleControllerScope(
        controller: LocaleController(),
        child: MaterialApp(
          home: Scaffold(
            body: StatefulBuilder(
              builder: (context, setState) => RideStartPanel(
                expanded: expanded,
                isBusy: false,
                onExpandedChanged: (value) {
                  setState(() => expanded = value);
                },
                onStartFreeRide: () => freeRideStarts += 1,
                onStartTerritory: () {},
                onChooseRoute: () {},
              ),
            ),
          ),
        ),
      ),
    );

    final expandedHeight = tester
        .getSize(find.byKey(const Key('ride-start-panel')))
        .height;
    expect(find.text('Track ride'), findsOneWidget);
    expect(find.text('Planned route'), findsOneWidget);
    expect(find.text('Capture territory'), findsOneWidget);

    await tester.tap(find.byKey(const Key('ride-start-panel-toggle')));
    await tester.pumpAndSettle();

    expect(find.text('Where are we riding?'), findsOneWidget);
    expect(find.text('Track ride'), findsNothing);
    expect(find.text('Planned route'), findsNothing);
    expect(find.text('Capture territory'), findsNothing);
    expect(find.byTooltip('Expand ride controls'), findsOneWidget);
    expect(
      tester.getSize(find.byKey(const Key('ride-start-panel'))).height,
      lessThan(expandedHeight),
    );

    await tester.tap(find.byKey(const Key('ride-start-panel-toggle')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Track ride'));

    expect(find.byTooltip('Collapse ride controls'), findsOneWidget);
    expect(freeRideStarts, 1);
  });
}
