import 'package:flutter/widgets.dart';
import 'draw_command.dart';

/// Two-layer RepaintBoundary Stack matching the Web Canvas2D dual-layer architecture.
/// Pass pre-split `baseCommands` + `overlayCommands` so hover updates keep `baseCommands`
/// reference-identical and let Flutter's base RepaintBoundary skip rasterization.
class ChartLayers extends StatelessWidget {
  final List<DrawCommand> baseCommands;
  final List<DrawCommand> overlayCommands;

  const ChartLayers._({super.key, required this.baseCommands, required this.overlayCommands});

  factory ChartLayers({Key? key, required List<DrawCommand> commands}) => ChartLayers._(
        key: key,
        baseCommands: commands.where((c) => c.layer == DrawLayer.base).toList(growable: false),
        overlayCommands: commands.where((c) => c.layer == DrawLayer.overlay).toList(growable: false),
      );

  factory ChartLayers.split({
    Key? key,
    required List<DrawCommand> baseCommands,
    required List<DrawCommand> overlayCommands,
  }) =>
      ChartLayers._(key: key, baseCommands: baseCommands, overlayCommands: overlayCommands);

  factory ChartLayers.fromJson(List<Map<String, dynamic>> raw, {Key? key}) => ChartLayers(
        key: key,
        commands: raw.map(DrawCommand.fromJson).toList(growable: false),
      );

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        RepaintBoundary(child: CustomPaint(painter: ChartPainter(baseCommands))),
        RepaintBoundary(child: CustomPaint(painter: ChartPainter(overlayCommands))),
      ],
    );
  }
}

class ChartPainter extends CustomPainter {
  final List<DrawCommand> commands;

  ChartPainter(this.commands);

  @override
  void paint(Canvas canvas, Size size) {
    final brush = Paint();
    canvas.save();
    canvas.clipRect(Offset.zero & size);
    for (final c in commands) {
      final point = Offset(c.x, c.y);
      brush.color = Color(c.color);
      brush.style = PaintingStyle.fill;
      switch (c.kind) {
        case DrawKind.line:
          brush.style = PaintingStyle.stroke;
          brush.strokeWidth = c.width;
          canvas.drawLine(point, Offset(c.x2, c.y2), brush);
        case DrawKind.rect:
          final rect = point & Size(c.w, c.h);
          if (c.radius > 0) {
            canvas.drawRRect(RRect.fromRectAndRadius(rect, Radius.circular(c.radius)), brush);
          } else {
            canvas.drawRect(rect, brush);
          }
        case DrawKind.circle:
          canvas.drawCircle(point, c.radius, brush);
        case DrawKind.text:
          assert(c.baseline == 'middle');
          final tp = TextPainter(
            text: TextSpan(
              text: c.text,
              style: TextStyle(fontFamily: 'monospace', fontSize: c.size, color: brush.color),
            ),
            textDirection: TextDirection.ltr,
          )..layout();
          final dx = c.align == DrawAlign.right
              ? tp.width
              : c.align == DrawAlign.center
                  ? tp.width / 2
                  : 0.0;
          tp.paint(canvas, point - Offset(dx, tp.height / 2));
          tp.dispose();
      }
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(ChartPainter oldDelegate) => !identical(oldDelegate.commands, commands);
}
