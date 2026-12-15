import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:prime_meridian/prime_meridian.dart';

void main() {
  testWidgets('ChartLayers paints base and overlay DrawCommand JSON streams via CustomPainter', (tester) async {
    final jsonCommands = <Map<String, dynamic>>[
      {'kind': 'rect', 'layer': 'base', 'x': 0, 'y': 0, 'w': 600, 'h': 320, 'radius': 0, 'color': 0xff10141d},
      {'kind': 'line', 'layer': 'base', 'x': 32, 'y': 160, 'x2': 520, 'y2': 160, 'width': 1, 'color': 0xff1e2531},
      {'kind': 'rect', 'layer': 'base', 'x': 120, 'y': 110, 'w': 8, 'h': 64, 'radius': 0, 'color': 0xff24c5a0},
      {'kind': 'circle', 'layer': 'overlay', 'x': 124, 'y': 142, 'radius': 5, 'color': 0xffa99aff},
      {
        'kind': 'text',
        'layer': 'overlay',
        'x': 200,
        'y': 142,
        'text': 'last here · 12 bars · 12m ago',
        'size': 11,
        'align': 'left',
        'baseline': 'middle',
        'color': 0xffa99aff,
      },
    ];

    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: Center(
          child: SizedBox(
            width: 600,
            height: 320,
            child: ChartLayers.fromJson(jsonCommands),
          ),
        ),
      ),
    );

    expect(find.byType(ChartLayers), findsOneWidget);
    expect(find.byType(CustomPaint), findsAtLeastNWidgets(2));
    expect(find.byType(RepaintBoundary), findsAtLeastNWidgets(2));
    expect(tester.takeException(), isNull);
  });
}
