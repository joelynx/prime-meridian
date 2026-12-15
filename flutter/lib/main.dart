import 'dart:math' as math;
import 'package:flutter/widgets.dart';
import 'prime_meridian.dart';

void main() => runApp(const PrimeMeridianFlutterApp());

/// Minimal zero-Material runnable Flutter app proving the exact Dart core
/// (`SeriesStore`, `ChartViewport`, `ScaleEngine`, `DrawCommand`) runs live
/// on Flutter's Skia/Impeller/Web CustomPainter with cached base RepaintBoundary,
/// pan, zoom, tap-to-pin, and Declared Floor $0 toggle.
class PrimeMeridianFlutterApp extends StatelessWidget {
  const PrimeMeridianFlutterApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const Directionality(
      textDirection: TextDirection.ltr,
      child: ColoredBox(
        color: Color(0xff10141d),
        child: _InteractiveChartPage(),
      ),
    );
  }
}

class _InteractiveChartPage extends StatefulWidget {
  const _InteractiveChartPage();

  @override
  State<_InteractiveChartPage> createState() => _InteractiveChartPageState();
}

class _InteractiveChartPageState extends State<_InteractiveChartPage> {
  final SeriesStore _store = SeriesStore(60);
  final ChartViewport _view = ChartViewport(800, 60, 10);
  final ScaleEngine _scale = ScaleEngine();
  ScaleMode _mode = ScaleMode.auto;
  bool _unfolded = false;
  Pin? _pin;
  Offset? _hover;
  double _lastScale = 1.0;

  Size _cachedSize = Size.zero;
  int _baseRevision = 0;
  int _builtRevision = -1;
  List<DrawCommand> _baseCommands = const <DrawCommand>[];

  @override
  void initState() {
    super.initState();
    const baseTime = 1704067200;
    final rows = List<Bar>.generate(240, (i) {
      final p = 44200 + math.sin(i / 8) * 180 + math.cos(i / 29) * 90;
      final c = p + math.sin(i * 1.7) * 32;
      return Bar(
        time: baseTime + (i >= 140 ? i + 3 : i) * 60,
        open: p,
        high: math.max(p, c) + 18 + (i % 7) * 4,
        low: math.min(p, c) - 16 - (i % 5) * 4,
        close: c,
      );
    });
    _store.mergeHistory(rows, true);
    _view.anchor(rows.last.time + 60, 720);
  }

  void _ensureBase(Size size) {
    if (size == _cachedSize && _builtRevision == _baseRevision) return;
    _cachedSize = size;
    _builtRevision = _baseRevision;

    const left = 36.0;
    const top = 36.0;
    final right = math.max(left + 1, size.width - 84);
    final height = math.max(1.0, size.height - top - 32);
    _view.resize(right - left);

    final out = <DrawCommand>[];
    final p = Pen(DrawLayer.base, out);
    p.rect(0, 0, size.width, size.height, 0xff10141d);
    if (_store.length == 0) {
      _baseCommands = out;
      return;
    }

    final atr = volatilityAtr(_store);
    final w = _view.window(_store);
    final r = _store.range(math.min(w.a, _store.length - 1), math.max(1, w.b));
    _scale.update(r.low, r.high, height, atr, _mode, 1 / 60, true);
    final cropLow = _scale.price(height);
    final cropHigh = _scale.price(0);
    if (_unfolded && cropLow > 0) {
      final u = unfoldedRange(cropLow, cropHigh, 1.0);
      _scale.update(u.low, u.high, height, atr, ScaleMode.auto, 0, true);
    }

    double py(double price) => top + _scale.y(price);
    double px(double time) => left + _view.x(time);

    for (final tick in niceTicks(_scale.price(height), _scale.price(0), height / 64)) {
      final y = py(tick);
      if (y < top + 8 || y > top + height - 8) continue;
      p.line(left, y, right, y, 0xff1e2531);
      p.text(right + 10, y, tick.toStringAsFixed(2), 0xff8c99af);
    }
    p.line(right, top, right, top + height, 0xff293140);
    if (!_unfolded && cropLow > 0) {
      double prevX = left;
      double prevY = top + height;
      for (double x = left + 6, flip = 1; prevX < right; x += 6, flip = -flip) {
        final nx = math.min(right, x);
        final ny = nx >= right ? top + height : top + height + flip * 2.5;
        p.line(prevX, prevY, nx, ny, 0xbb62708a, 1.2);
        prevX = nx;
        prevY = ny;
      }
    } else {
      p.line(left, top + height, right, top + height, 0xff24c5a0);
    }

    for (final g in _store.gaps) {
      final gx = math.max(left, px(g.from.toDouble()));
      final gw = math.max(2.0, math.min(right, px(g.to.toDouble())) - gx);
      if (gx < right && gx + gw > left) {
        p.rect(gx, top, gw, height, 0x16f5bb69);
        p.text(gx + 4, top + height - 22, 'GAP', 0xfff5bb69, 10);
      }
    }

    final body = math.max(1.0, (_view.spacing * 0.7).floorToDouble());
    for (int i = w.a; i < w.b; i++) {
      final b = _store.at(i);
      final x = px(b.time + _view.seconds / 2);
      if (x < left || x >= right) continue;
      final color = b.close >= b.open ? 0xff24c5a0 : 0xfff36779;
      final hi = py(b.high).clamp(top, top + height);
      final lo = py(b.low).clamp(top, top + height);
      final o = py(b.open).clamp(top, top + height);
      final c = py(b.close).clamp(top, top + height);
      p.line(x, hi, x, lo, color);
      p.rect(x - body / 2, math.min(o, c), body, math.max(1.0, (o - c).abs()), color);
    }

    if (_pin != null) {
      final pinX = px(_pin!.time);
      if (pinX >= left && pinX <= right) {
        p.dash(pinX, top, pinX, top + height, 0xffa99aff);
        p.dot(pinX, top + 6, 4, 0xffa99aff);
      }
    }
    _baseCommands = List<DrawCommand>.unmodifiable(out);
  }

  List<DrawCommand> _buildOverlay(Size size) {
    const left = 36.0;
    const top = 36.0;
    final right = math.max(left + 1, size.width - 84);
    final height = math.max(1.0, size.height - top - 32);
    final out = <DrawCommand>[];
    final ov = Pen(DrawLayer.overlay, out);
    final modeLabel = _unfolded ? 'TRUE ZERO (\$0)' : (_mode == ScaleMode.locked ? 'ATR LOCK' : 'AUTO');
    ov.text(left + 6, 18, 'PRIME MERIDIAN · FLUTTER PORTABLE CORE ($modeLabel · double-tap to unfold)', 0xffdbe3f2, 11);
    if (_hover != null &&
        _hover!.dx >= left &&
        _hover!.dx <= right &&
        _hover!.dy >= top &&
        _hover!.dy <= top + height) {
      ov.dash(_hover!.dx, top, _hover!.dx, top + height, 0xaa9caabe);
      ov.dash(left, _hover!.dy, right, _hover!.dy, 0xaa9caabe);
      final hp = _scale.price(_hover!.dy - top);
      ov.rect(right + 1, _hover!.dy - 10, size.width - right - 3, 20, 0xffdbe3f2, 3);
      ov.text((right + size.width) / 2, _hover!.dy, hp.toStringAsFixed(2), 0xff10141d, 11, DrawAlign.center);
    }
    return out;
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final size = Size(constraints.maxWidth, constraints.maxHeight);
        _ensureBase(size);
        final overlay = _buildOverlay(size);
        return MouseRegion(
          onHover: (e) => setState(() => _hover = e.localPosition),
          onExit: (_) => setState(() => _hover = null),
          child: GestureDetector(
            onScaleStart: (_) => _lastScale = 1.0,
            onScaleUpdate: (d) {
              setState(() {
                if ((d.scale - _lastScale).abs() > 0.005) {
                  _view.zoom(d.scale / _lastScale, d.localFocalPoint.dx - 36);
                  _lastScale = d.scale;
                } else {
                  _view.pan(d.focalPointDelta.dx);
                }
                _baseRevision++;
              });
            },
            onTapUp: (d) {
              setState(() {
                _pin = _view.pinAt(_store, d.localPosition.dx - 36);
                _baseRevision++;
              });
            },
            onDoubleTap: () {
              setState(() {
                _unfolded = !_unfolded;
                _baseRevision++;
              });
            },
            child: ChartLayers.split(baseCommands: _baseCommands, overlayCommands: overlay),
          ),
        );
      },
    );
  }
}
