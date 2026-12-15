import 'dart:math' as math;

enum DrawLayer { base, overlay }

enum DrawKind { rect, line, circle, text }

enum DrawAlign { left, center, right }

/// Portable drawing primitive matching `src/core/DrawCommand.ts` field-for-field.
class DrawCommand {
  final DrawKind kind;
  final DrawLayer layer;
  final int color; // ARGB 0xAARRGGBB
  final double x;
  final double y;
  final double w;
  final double h;
  final double radius;
  final double x2;
  final double y2;
  final double width;
  final String text;
  final double size;
  final DrawAlign align;
  final String baseline;

  const DrawCommand._({
    required this.kind,
    required this.layer,
    required this.color,
    required this.x,
    required this.y,
    this.w = 0,
    this.h = 0,
    this.radius = 0,
    this.x2 = 0,
    this.y2 = 0,
    this.width = 1,
    this.text = '',
    this.size = 11,
    this.align = DrawAlign.left,
    this.baseline = 'middle',
  });

  const DrawCommand.rect({
    required DrawLayer layer,
    required double x,
    required double y,
    required double w,
    required double h,
    required int color,
    double radius = 0,
  }) : this._(
          kind: DrawKind.rect,
          layer: layer,
          color: color,
          x: x,
          y: y,
          w: w,
          h: h,
          radius: radius,
        );

  const DrawCommand.line({
    required DrawLayer layer,
    required double x,
    required double y,
    required double x2,
    required double y2,
    required int color,
    double width = 1,
  }) : this._(
          kind: DrawKind.line,
          layer: layer,
          color: color,
          x: x,
          y: y,
          x2: x2,
          y2: y2,
          width: width,
        );

  const DrawCommand.circle({
    required DrawLayer layer,
    required double x,
    required double y,
    required double radius,
    required int color,
  }) : this._(
          kind: DrawKind.circle,
          layer: layer,
          color: color,
          x: x,
          y: y,
          radius: radius,
        );

  const DrawCommand.text({
    required DrawLayer layer,
    required double x,
    required double y,
    required String text,
    required int color,
    double size = 11,
    DrawAlign align = DrawAlign.left,
  }) : this._(
          kind: DrawKind.text,
          layer: layer,
          color: color,
          x: x,
          y: y,
          text: text,
          size: size,
          align: align,
          baseline: 'middle',
        );

  factory DrawCommand.fromJson(Map<String, dynamic> c) {
    double n(String k, [double fallback = 0.0]) => (c[k] as num?)?.toDouble() ?? fallback;
    final layer = c['layer'] == 'overlay' ? DrawLayer.overlay : DrawLayer.base;
    final color = (c['color'] as num?)?.toInt() ?? 0xffdbe3f2;
    final x = n('x');
    final y = n('y');
    switch (c['kind']) {
      case 'rect':
        return DrawCommand.rect(
          layer: layer,
          x: x,
          y: y,
          w: n('w'),
          h: n('h'),
          color: color,
          radius: n('radius'),
        );
      case 'line':
        return DrawCommand.line(
          layer: layer,
          x: x,
          y: y,
          x2: n('x2'),
          y2: n('y2'),
          color: color,
          width: n('width', 1.0),
        );
      case 'circle':
        return DrawCommand.circle(
          layer: layer,
          x: x,
          y: y,
          radius: n('radius'),
          color: color,
        );
      case 'text':
        final alignStr = c['align'] as String? ?? 'left';
        final align = alignStr == 'right'
            ? DrawAlign.right
            : alignStr == 'center'
                ? DrawAlign.center
                : DrawAlign.left;
        return DrawCommand.text(
          layer: layer,
          x: x,
          y: y,
          text: c['text'] as String? ?? '',
          color: color,
          size: n('size', 11.0),
          align: align,
        );
      default:
        throw FormatException('Unknown DrawCommand kind: ${c['kind']}');
    }
  }
}

class Pen {
  final DrawLayer layer;
  final List<DrawCommand> out;

  Pen(this.layer, this.out);

  void line(double x, double y, double x2, double y2, int color, [double width = 1]) {
    out.add(DrawCommand.line(layer: layer, x: x, y: y, x2: x2, y2: y2, color: color, width: width));
  }

  void dash(double x, double y, double x2, double y2, int color, [double length = 4, double space = 4]) {
    final dx = x2 - x;
    final dy = y2 - y;
    final d = math.sqrt(dx * dx + dy * dy);
    if (d <= 0) return;
    for (double i = 0; i < d; i += length + space) {
      final j = math.min(i + length, d);
      line(x + dx * i / d, y + dy * i / d, x + dx * j / d, y + dy * j / d, color);
    }
  }

  void rect(double x, double y, double w, double h, int color, [double radius = 0]) {
    out.add(DrawCommand.rect(layer: layer, x: x, y: y, w: w, h: h, color: color, radius: radius));
  }

  void dot(double x, double y, double radius, int color) {
    out.add(DrawCommand.circle(layer: layer, x: x, y: y, radius: radius, color: color));
  }

  void text(double x, double y, String text, int color, [double size = 11, DrawAlign align = DrawAlign.left]) {
    out.add(DrawCommand.text(layer: layer, x: x, y: y, text: text, color: color, size: size, align: align));
  }
}
