import 'dart:math' as math;
import 'series_store.dart';

class Pin {
  final double time;
  final int start;
  final int duration;
  final double price;
  final double fraction;

  const Pin({
    required this.time,
    required this.start,
    required this.duration,
    required this.price,
    required this.fraction,
  });
}

enum ScaleMode { auto, locked }

class FloorProjection {
  final double low;
  final double high;
  final double zoom;
  final double spanPct;

  const FloorProjection({required this.low, required this.high, required this.zoom, required this.spanPct});
}

class TruncationRatio {
  final double apparentRatio;
  final double actualPct;

  const TruncationRatio({required this.apparentRatio, required this.actualPct});
}

/// Exact Dart port of `unfoldedRange()` in `src/core/ScaleEngine.ts`.
FloorProjection unfoldedRange(double low, double high, double t) {
  final span = high - low;
  if (low <= 0 || span <= 0) return FloorProjection(low: low, high: high, zoom: 1, spanPct: 100);
  final zoom = high / span;
  final spanPct = (span / high) * 100;
  final u = t.clamp(0.0, 1.0);
  if (u == 0) return FloorProjection(low: low, high: high, zoom: zoom, spanPct: spanPct);
  final nextSpan = u >= 1 ? high : span * math.pow(zoom, u).toDouble();
  return FloorProjection(low: math.max(0.0, high - nextSpan), high: high, zoom: zoom, spanPct: spanPct);
}

/// Exact Dart port of `truncationRatio()` in `src/core/ScaleEngine.ts`.
TruncationRatio truncationRatio(double a, double b, double yMin) {
  final actualPct = a != 0 ? ((b - a) / a) * 100 : 0.0;
  if (yMin <= 0 || a <= yMin || b <= yMin) return TruncationRatio(apparentRatio: 1, actualPct: actualPct);
  final hi = math.max(a, b) - yMin;
  final lo = math.min(a, b) - yMin;
  return TruncationRatio(apparentRatio: lo > 0 ? hi / lo : 1, actualPct: actualPct);
}

class WindowSpan {
  final int a;
  final int b;
  final double left;
  final double right;

  const WindowSpan({required this.a, required this.b, required this.left, required this.right});
}

/// Exact Dart port of `viewport()` in `src/core/ScaleEngine.ts`.
class ChartViewport {
  double _width;
  double _anchorTime = 0;
  double _anchorX = 0;
  int _step;
  double _spacing;

  ChartViewport(this._width, [this._step = 60, this._spacing = 9]);

  double get width => _width;
  double get spacing => _spacing;
  int get seconds => _step;

  double x(double t) => _anchorX + (t - _anchorTime) / _step * _spacing;
  double time(double px) => _anchorTime + (px - _anchorX) * _step / _spacing;

  void anchor(double t, double px) {
    _anchorTime = t;
    _anchorX = px;
  }

  int indexAtTime(SeriesStore series, double instant) {
    final t = bucket(instant, _step);
    final i = series.lowerBound(t);
    return i < series.length && series.at(i).time == t ? i : -1;
  }

  int indexAt(SeriesStore series, double px) => indexAtTime(series, time(px));
  double indexToX(SeriesStore series, int i) => x(series.at(i).time + _step / 2);

  Pin? pinAt(SeriesStore series, double px, [double? exactTime]) {
    final t = exactTime ?? time(px);
    final start = bucket(t, _step);
    final i = indexAtTime(series, t);
    if (i < 0) return null;
    anchor(t, px);
    return Pin(
      time: t,
      start: start,
      duration: _step,
      fraction: (t - start) / _step,
      price: series.at(i).close,
    );
  }

  WindowSpan window(SeriesStore series) {
    final left = time(0);
    final right = time(_width);
    final a = math.max(0, series.lowerBound(bucket(left, _step)) - 1);
    final b = math.min(series.length, series.lowerBound(right) + 1);
    return WindowSpan(a: a, b: b, left: left, right: right);
  }

  void resize(double w) => _width = w;
  void pan(double dx) => _anchorX += dx;

  void zoom(double factor, double px) {
    anchor(time(px), px);
    _spacing = math.min(110.0, math.max(0.0001, _spacing * factor));
  }

  void hop(int s, [Pin? pin]) {
    final t = pin?.time ?? time(_width);
    anchor(t, pin != null ? x(t) : _width);
    _step = s;
  }
}

class _Spring {
  double x = 0;
  double v = 0;
  double target = 0;
}

/// Exact Dart port of `scaleEngine()` in `src/core/ScaleEngine.ts`.
class ScaleEngine {
  final _Spring _center = _Spring();
  final _Spring _span = _Spring();
  double _height = 1;

  double get span => _span.x;
  double y(double p) => _height * (0.5 - (p - _center.x) / _span.x);
  double price(double py) => _center.x + _span.x * (0.5 - py / _height);

  void _show(double mid, double width) {
    _center.x = mid;
    _span.x = width;
    _center.v = 0;
    _span.v = 0;
  }

  void _step(_Spring state, double dt) {
    final dx = state.x - state.target;
    final k = state.v + 8 * dx;
    final decay = math.exp(-8 * dt);
    state.x = state.target + (dx + k * dt) * decay;
    state.v = (state.v - 8 * k * dt) * decay;
    if ((state.x - state.target).abs() + state.v.abs() < _span.target * 0.00005) {
      state.x = state.target;
      state.v = 0;
    }
  }

  bool update(double low, double high, double h, double atr, ScaleMode mode, double dt, [bool reset = false]) {
    _height = h;
    final mid = (low + high) / 2;
    final wanted = mode == ScaleMode.locked ? h * atr / 14 : math.max((high - low) * 1.32, atr * 2);
    final shift = (mid - _center.target).abs();
    bool outside() => mode == ScaleMode.auto && (low < _center.x - _span.x / 2 || high > _center.x + _span.x / 2);
    final breach = outside();
    if (reset ||
        breach ||
        shift > _span.target * 0.035 ||
        (wanted - _span.target).abs() > _span.target * 0.075 ||
        (mode == ScaleMode.locked && wanted != _span.target)) {
      _center.target = mid;
      _span.target = wanted;
    }
    if (reset || _span.x == 0 || shift > _span.x * 1.5) {
      _show(_center.target, _span.target);
    } else if (!breach) {
      _step(_center, dt);
      _step(_span, dt);
    }
    if (outside()) {
      _center.target = mid;
      _span.target = wanted;
      final lower = math.min(_center.x - _span.x / 2, mid - wanted / 2);
      final upper = math.max(_center.x + _span.x / 2, mid + wanted / 2);
      if (lower == mid - wanted / 2 && upper == mid + wanted / 2) {
        _show(mid, wanted);
      } else {
        _show((lower + upper) / 2, upper - lower);
      }
    }
    return _center.x != _center.target || _span.x != _span.target;
  }
}

double volatilityAtr(SeriesStore series) {
  final ranges = <double>[];
  final end = math.max(1, series.length - 1);
  for (int i = math.max(0, end - 501); i < end; i++) {
    final b = series.at(i);
    final prev = i > 0 ? series.at(i - 1).close : b.open;
    ranges.add(math.max(b.high, prev) - math.min(b.low, prev));
  }
  ranges.sort();
  final n = ranges.length;
  final median = (ranges[n >> 1] + ranges[(n - 1) >> 1]) / 2;
  return median != 0 ? median : math.max(1e-8, series.at(end - 1).close.abs() * 0.0001);
}

List<double> niceTicks(double low, double high, double count) {
  final raw = (high - low) / math.max(1.0, count);
  final power = math.pow(10, (math.log(raw) / math.ln10).floor()).toDouble();
  final mult = <double>[1, 2, 2.5, 5, 10].firstWhere((x) => x * power >= raw, orElse: () => 10);
  final step = mult * power;
  final out = <double>[];
  final first = (low / step).ceil();
  for (int i = 0; i <= count + 1 && (first + i) * step <= high; i++) {
    out.add((first + i) * step);
  }
  return out;
}
