import 'dart:convert';
import 'dart:io';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:prime_meridian/prime_meridian.dart';

Bar _bar(int time, [double price = 100, double volume = double.nan]) =>
    Bar(time: time, open: price, high: price + 2, low: price - 1, close: price + 1, volume: volume);

void main() {
  group('SeriesStore Dart core parity', () {
    test('Twelve Data minute-stamped quotes preserve open and advance close in arrival order', () {
      final s = SeriesStore();
      const minute = 1704067200;
      for (final p in <double>[100, 105, 98, 100]) {
        expect(s.ingestTick(Tick(timestamp: minute, price: p)), isTrue);
        expect(s.at(0).open, 100);
        expect(s.at(0).close, p);
      }
      final v = s.version;
      expect(s.ingestTick(const Tick(timestamp: minute, price: 100)), isFalse);
      expect(s.version, v);
      expect(s.at(0).high, 105);
      expect(s.at(0).low, 98);

      expect(s.ingestTick(const Tick(timestamp: minute + 60, price: 103)), isTrue);
      expect(s.ingestTick(const Tick(timestamp: minute, price: 110)), isTrue);
      expect(s.ingestTick(const Tick(timestamp: minute, price: 91)), isTrue);
      expect(s.ingestTick(const Tick(timestamp: minute, price: 110)), isFalse);
      expect(s.at(0).close, 100);
      expect(s.at(0).high, 110);
      expect(s.at(0).low, 91);
    });

    test('Cross-language update-rules.json vector parity with TypeScript core', () {
      final file = File('../fixtures/update-rules.json');
      expect(file.existsSync(), isTrue, reason: 'Run node scripts/generate-fixtures.mjs first');
      final spec = jsonDecode(file.readAsStringSync()) as Map<String, dynamic>;
      final s = SeriesStore((spec['seconds'] as num).toInt());
      final events = (spec['events'] as List<dynamic>).cast<Map<String, dynamic>>();
      final expectedAccepted = spec['accepted'] as List<dynamic>;

      for (int i = 0; i < events.length; i++) {
        final ev = events[i];
        if (ev['kind'] == 'history') {
          final bars = (ev['bars'] as List<dynamic>)
              .cast<Map<String, dynamic>>()
              .map(Bar.fromJson)
              .toList();
          s.mergeHistory(bars, ev['replace'] as bool);
        } else {
          final ok = s.ingestTick(
            Tick(timestamp: (ev['timestamp'] as num).toInt(), price: (ev['price'] as num).toDouble()),
          );
          expect(ok, expectedAccepted[i], reason: 'Tick acceptance mismatch at event $i');
        }
      }

      final expectedBars = (spec['expectedBars'] as List<dynamic>).cast<Map<String, dynamic>>();
      expect(s.length, expectedBars.length);
      for (int i = 0; i < expectedBars.length; i++) {
        final got = s.at(i);
        final exp = expectedBars[i];
        expect(got.time, (exp['time'] as num).toInt());
        expect(got.open, closeTo((exp['open'] as num).toDouble(), 1e-12));
        expect(got.high, closeTo((exp['high'] as num).toDouble(), 1e-12));
        expect(got.low, closeTo((exp['low'] as num).toDouble(), 1e-12));
        expect(got.close, closeTo((exp['close'] as num).toDouble(), 1e-12));
        if (exp['volume'] == null) {
          expect(got.volume.isNaN, isTrue);
        } else {
          expect(got.volume, closeTo((exp['volume'] as num).toDouble(), 1e-12));
        }
      }

      final expectedGaps = (spec['expectedGaps'] as List<dynamic>).cast<Map<String, dynamic>>();
      expect(s.gaps.length, expectedGaps.length);

      for (final check in (spec['lastSeenChecks'] as List<dynamic>).cast<Map<String, dynamic>>()) {
        final hit = s.lastSeen((check['before'] as num).toInt(), (check['price'] as num).toDouble());
        final exp = check['expected'] as Map<String, dynamic>;
        expect(hit.index, (exp['index'] as num).toInt());
        expect(hit.kind.name, exp['kind']);
      }
    });

    test('lastSeen distinguishes wick hit, gap crossing, and unseen', () {
      final s = SeriesStore();
      s.mergeHistory([_bar(0), _bar(60, 101), _bar(180, 109), _bar(240, 110)]);
      expect(s.lastSeen(2, 102).index, 1);
      expect(s.lastSeen(2, 102).kind, HitKind.hit);
      expect(s.lastSeen(3, 105).index, 2);
      expect(s.lastSeen(3, 105).kind, HitKind.gap);
      expect(s.lastSeen(4, 113).index, -1);
      expect(s.lastSeen(4, 113).kind, HitKind.unseen);
      expect(s.gaps.length, 1);
      expect(s.gaps.first.from, 120);
      expect(s.gaps.first.to, 180);
    });

    test('100k bars preserve extremes within viewport pixel budget', () {
      final s = SeriesStore();
      final v = ChartViewport(1000, 60, 0.01);
      s.mergeHistory(
        List<Bar>.generate(100000, (i) => _bar(i * 60, i == 12778 ? 9999 : i == 77111 ? 1 : 100)),
        true,
      );
      final w = v.window(s);
      final bins = s.bins(w.a, w.b, 0.01 / 60, 0);
      expect(bins.length, lessThanOrEqualTo(1001));
      expect(bins.map((b) => b.low).reduce((a, b) => a < b ? a : b), 0);
      expect(bins.map((b) => b.high).reduce((a, b) => a > b ? a : b), 10001);
      expect(volatilityAtr(s), 3.0);
    });
  });

  group('Viewport & ScaleEngine Dart core parity', () {
    test('Chrono-Pin holds exact screen X across 1,000 timeframe round trips', () {
      final s = SeriesStore();
      final v = ChartViewport(904, 60, 9.3);
      s.mergeHistory(List<Bar>.generate(1000, (i) => _bar(1700000040 + i * 60)));
      v.anchor(s.at(0).time.toDouble(), 0);
      const x = 423.731;
      final pin = v.pinAt(s, x)!;
      expect(pin.fraction, greaterThan(0));
      expect(pin.fraction, lessThan(1));
      for (int j = 0; j < 1000; j++) {
        for (final step in const <int>[900, 3600, 60]) {
          v.hop(step, pin);
          expect(v.x(pin.time), closeTo(x, 1e-9));
          expect(v.time(x), closeTo(pin.time, 1e-9));
        }
      }
    });

    test('ScaleEngine critically damped spring, immediate spike expansion, and 14px ATR lock', () {
      final sc = ScaleEngine();
      sc.update(90, 110, 440, 3, ScaleMode.auto, 0, true);
      final y = sc.y(106);
      expect(sc.price(y), closeTo(106, 1e-10));
      expect(sc.update(90, 110.01, 440, 3, ScaleMode.auto, 0.016), isFalse);
      sc.update(80, 120, 440, 3, ScaleMode.locked, 0, true);
      expect((sc.y(100) - sc.y(103) - 14).abs(), lessThan(1e-10));
    });

    test('Declared Floor unfoldedRange and truncationRatio match TypeScript core', () {
      final tr = truncationRatio(92, 98, 90);
      expect(tr.apparentRatio, closeTo(4.0, 1e-12));
      expect(tr.actualPct, closeTo(6.521739, 1e-5));

      final u0 = unfoldedRange(90, 100, 0);
      expect(u0.low, 90);
      expect(u0.zoom, 10);
      expect(u0.spanPct, 10);

      final uMid = unfoldedRange(90, 100, 0.5);
      expect(uMid.low, closeTo(100 - 10 * 3.1622776601683795, 1e-9));

      final u1 = unfoldedRange(90, 100, 1);
      expect(u1.low, 0);
      expect(u1.high, 100);
    });
  });

  testWidgets('Flutter CustomPainter renders full golden fixtures/scene.json from TypeScript core', (tester) async {
    final file = File('../fixtures/scene.json');
    expect(file.existsSync(), isTrue);
    final payload = jsonDecode(file.readAsStringSync()) as Map<String, dynamic>;
    final raw = (payload['commands'] as List<dynamic>).cast<Map<String, dynamic>>();
    final width = (payload['width'] as num).toDouble();
    final height = (payload['height'] as num).toDouble();
    expect(raw.length, greaterThan(200));

    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: Center(
          child: SizedBox(width: width, height: height, child: ChartLayers.fromJson(raw)),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
  });
}
