import 'dart:math' as math;
import 'dart:typed_data';

class Bar {
  final int time;
  final double open;
  final double high;
  final double low;
  final double close;
  final double volume; // double.nan when absent

  const Bar({
    required this.time,
    required this.open,
    required this.high,
    required this.low,
    required this.close,
    this.volume = double.nan,
  });

  factory Bar.fromJson(Map<String, dynamic> m) => Bar(
        time: (m['time'] as num).toInt(),
        open: (m['open'] as num).toDouble(),
        high: (m['high'] as num).toDouble(),
        low: (m['low'] as num).toDouble(),
        close: (m['close'] as num).toDouble(),
        volume: m['volume'] == null ? double.nan : (m['volume'] as num).toDouble(),
      );
}

class Tick {
  final int timestamp;
  final double price;

  const Tick({required this.timestamp, required this.price});
}

class GapSpan {
  final int from;
  final int to;

  const GapSpan(this.from, this.to);
}

enum HitKind { hit, gap, unseen }

class Hit {
  final int index;
  final HitKind kind;

  const Hit(this.index, this.kind);
}

class PriceRange {
  final double high;
  final double low;

  const PriceRange({required this.high, required this.low});
}

int bucket(num time, int seconds) => (time / seconds).floor() * seconds;

void _validate(Bar b) {
  if (!b.open.isFinite ||
      !b.high.isFinite ||
      !b.low.isFinite ||
      !b.close.isFinite ||
      b.low > math.min(b.open, b.close) ||
      b.high < math.max(b.open, b.close) ||
      (!b.volume.isNaN && (!b.volume.isFinite || b.volume < 0))) {
    throw RangeError('Invalid candle');
  }
}

class _LiveBucket {
  final Set<String> seen = <String>{};
  int first;
  int last;
  double o;
  double h;
  double l;
  double c;
  Bar? history;
  bool settled;

  _LiveBucket({
    required this.first,
    required this.last,
    required this.o,
    required this.h,
    required this.l,
    required this.c,
    this.history,
    this.settled = false,
  });
}

/// Exact Dart port of `src/core/SeriesStore.ts`: columnar Float64List storage
/// with an iterative high/low/volume segment tree for O(log N) range queries,
/// reverse price-memory lookups, and pixel-bounded subtree decimation.
class SeriesStore {
  final int seconds;
  int _cap = 16;
  int _n = 0;
  int _version = 0;
  double _historyEnd = double.negativeInfinity;

  late Float64List _time;
  late Float64List _open;
  late Float64List _high;
  late Float64List _low;
  late Float64List _close;
  late Float64List _volume;
  late Float64List _max;
  late Float64List _min;
  late Float64List _sum;

  List<GapSpan> _gaps = <GapSpan>[];
  final Map<int, _LiveBucket> _live = <int, _LiveBucket>{};

  SeriesStore([this.seconds = 60]) {
    if (seconds < 1) throw RangeError('Invalid interval');
    _alloc(_cap);
  }

  void _alloc(int cap) {
    _time = Float64List(cap);
    _open = Float64List(cap);
    _high = Float64List(cap);
    _low = Float64List(cap);
    _close = Float64List(cap);
    _volume = Float64List(cap);
    _max = Float64List(2 * cap)..fillRange(0, 2 * cap, double.negativeInfinity);
    _min = Float64List(2 * cap)..fillRange(0, 2 * cap, double.infinity);
    _sum = Float64List(2 * cap);
  }

  int get length => _n;
  int get version => _version;
  List<GapSpan> get gaps => List<GapSpan>.unmodifiable(_gaps);

  Bar at(int i) {
    if (i < 0 || i >= _n) throw RangeError('Invalid index');
    return Bar(
      time: _time[i].toInt(),
      open: _open[i],
      high: _high[i],
      low: _low[i],
      close: _close[i],
      volume: _volume[i],
    );
  }

  int lowerBound(num t) {
    int a = 0;
    int b = _n;
    while (a < b) {
      final m = (a + b) >>> 1;
      if (_time[m] < t) {
        a = m + 1;
      } else {
        b = m;
      }
    }
    return a;
  }

  void _join(int i) {
    _max[i] = math.max(_max[i * 2], _max[i * 2 + 1]);
    _min[i] = math.min(_min[i * 2], _min[i * 2 + 1]);
    _sum[i] = _sum[i * 2] + _sum[i * 2 + 1];
  }

  void _reserve(int size) {
    if (size <= _cap) return;
    while (_cap < size) {
      _cap *= 2;
    }
    Float64List grow(Float64List old) {
      final next = Float64List(_cap);
      next.setRange(0, old.length, old);
      return next;
    }

    _time = grow(_time);
    _open = grow(_open);
    _high = grow(_high);
    _low = grow(_low);
    _close = grow(_close);
    _volume = grow(_volume);
    _max = Float64List(2 * _cap)..fillRange(0, 2 * _cap, double.negativeInfinity);
    _min = Float64List(2 * _cap)..fillRange(0, 2 * _cap, double.infinity);
    _sum = Float64List(2 * _cap);
  }

  void _write(int i, Bar b) {
    _time[i] = b.time.toDouble();
    _open[i] = b.open;
    _high[i] = b.high;
    _low[i] = b.low;
    _close[i] = b.close;
    _volume[i] = b.volume;
  }

  void _trackGap(int i) {
    if (i > 0 && _time[i] > _time[i - 1] + seconds) {
      _gaps.add(GapSpan(_time[i - 1].toInt() + seconds, _time[i].toInt()));
    }
  }

  void _reindex() {
    _gaps = <GapSpan>[];
    _max.fillRange(0, _max.length, double.negativeInfinity);
    _min.fillRange(0, _min.length, double.infinity);
    _sum.fillRange(0, _sum.length, 0);
    for (int i = 0; i < _n; ++i) {
      _trackGap(i);
      _max[_cap + i] = _high[i];
      _min[_cap + i] = _low[i];
      _sum[_cap + i] = _volume[i];
    }
    for (int j = _cap - 1; j > 0; --j) {
      _join(j);
    }
    _version++;
  }

  void _put(Bar b) {
    final i = lowerBound(b.time);
    final insert = i == _n || _time[i] != b.time;
    final rebuild = insert && (i < _n || _n == _cap);
    if (insert) {
      _reserve(_n + 1);
      if (i < _n) {
        for (final col in <Float64List>[_time, _open, _high, _low, _close, _volume]) {
          col.setRange(i + 1, _n + 1, col, i);
        }
      }
      _n++;
    }
    _write(i, b);
    if (rebuild) {
      _reindex();
    } else {
      if (insert) _trackGap(i);
      _max[_cap + i] = _high[i];
      _min[_cap + i] = _low[i];
      _sum[_cap + i] = _volume[i];
      for (int j = (_cap + i) >> 1; j > 0; j >>= 1) {
        _join(j);
      }
      _version++;
    }
  }

  Bar _combine(int t, _LiveBucket v) {
    final h = v.history;
    return Bar(
      time: t,
      open: h?.open ?? v.o,
      high: math.max(h?.high ?? double.negativeInfinity, v.h),
      low: math.min(h?.low ?? double.infinity, v.l),
      close: v.settled && h != null ? h.close : v.c,
      volume: h?.volume ?? double.nan,
    );
  }

  bool ingestTick(Tick tick) {
    final ts = tick.timestamp;
    final p = tick.price;
    if (!p.isFinite) throw RangeError('Invalid tick');
    final t = bucket(ts, seconds);
    final key = '$ts/$p';
    var v = _live[t];
    if (v == null) {
      final i = lowerBound(t);
      v = _LiveBucket(
        first: ts,
        last: ts,
        o: p,
        h: p,
        l: p,
        c: p,
        history: i < _n && _time[i] == t ? at(i) : null,
        settled: t < _historyEnd,
      );
      _live[t] = v;
    } else if (ts == v.last && p == v.c) {
      return false;
    } else if (ts < v.last || (ts == v.last && _n > 0 && t < _time[_n - 1])) {
      if (v.seen.contains(key)) return false;
      if (ts < v.first) {
        v.first = ts;
        v.o = p;
      }
    } else {
      v.last = ts;
      v.c = p;
    }
    v.seen.add(key);
    v.h = math.max(v.h, p);
    v.l = math.min(v.l, p);
    _put(_combine(t, v));
    return true;
  }

  Bar _normalize(Bar b) {
    _validate(b);
    return Bar(
      time: bucket(b.time, seconds),
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
    );
  }

  Bar _reconcile(Bar b, [bool settled = false]) {
    final v = _live[b.time];
    if (v == null) return b;
    v.history = b;
    v.settled = settled;
    return _combine(b.time, v);
  }

  void mergeHistory(List<Bar> rows, [bool replace = false]) {
    final sorted = rows.map(_normalize).toList()..sort((a, b) => a.time.compareTo(b.time));
    final latestTime = sorted.isEmpty ? double.negativeInfinity : sorted.last.time.toDouble();
    _historyEnd = math.max(replace ? double.negativeInfinity : _historyEnd, latestTime);
    if (replace) {
      _live.clear();
      if (_cap > math.max(16, sorted.length * 4)) {
        _cap = 16;
        while (_cap < sorted.length) {
          _cap *= 2;
        }
        _alloc(_cap);
      }
    }
    if (!replace && sorted.length <= 1) {
      if (sorted.isNotEmpty) {
        _put(_reconcile(sorted[0], sorted[0].time < _historyEnd));
      }
      return;
    }
    if (replace) _n = 0;
    var size = _n;
    for (int j = 0; j < sorted.length; j++) {
      final t = sorted[j].time;
      if (j > 0 && sorted[j - 1].time == t) continue;
      final i = lowerBound(t);
      if (i == _n || _time[i] != t) size++;
    }
    _reserve(size);
    var i = _n - 1;
    var j = sorted.length - 1;
    var k = size;
    while (j >= 0) {
      final b = sorted[j];
      while (i >= 0 && _time[i] > b.time) {
        _write(--k, at(i--));
      }
      if (i >= 0 && _time[i] == b.time) i--;
      --k;
      _write(k, _reconcile(b, b.time < _historyEnd));
      while (j >= 0 && sorted[j].time == b.time) {
        j--;
      }
    }
    _n = size;
    _reindex();
  }

  PriceRange range([int a = 0, int? b]) {
    var left = a + _cap;
    var right = (b ?? _n) + _cap;
    var hi = double.negativeInfinity;
    var lo = double.infinity;
    while (left < right) {
      if ((left & 1) == 1) {
        hi = math.max(hi, _max[left]);
        lo = math.min(lo, _min[left++]);
      }
      if ((right & 1) == 1) {
        hi = math.max(hi, _max[--right]);
        lo = math.min(lo, _min[right]);
      }
      left >>= 1;
      right >>= 1;
    }
    return PriceRange(high: hi, low: lo);
  }

  List<Bar> bins(int a, int b, double pixelsPerSecond, double origin) {
    final out = <Bar>[];
    var pixel = double.negativeInfinity;

    void visit(int node, int i, int end) {
      if (end <= a || i >= b) return;
      final j = end - 1;
      final x = ((_time[i] + seconds / 2 - origin) * pixelsPerSecond).floorToDouble();
      if (i >= a && end <= b && x == ((_time[j] + seconds / 2 - origin) * pixelsPerSecond).floorToDouble()) {
        if (x == pixel) {
          final last = out.last;
          out[out.length - 1] = Bar(
            time: last.time,
            open: last.open,
            high: math.max(last.high, _max[node]),
            low: math.min(last.low, _min[node]),
            close: _close[j],
            volume: last.volume + _sum[node],
          );
        } else {
          out.add(Bar(
            time: _time[i].toInt(),
            open: _open[i],
            high: _max[node],
            low: _min[node],
            close: _close[j],
            volume: _sum[node],
          ));
          pixel = x;
        }
        return;
      }
      final mid = (i + end) >> 1;
      visit(node * 2, i, mid);
      visit(node * 2 + 1, mid, end);
    }

    visit(1, 0, _cap);
    return out;
  }

  Hit lastSeen(int before, double p, [bool includeCrossing = true]) {
    Hit? find(int node, int a, int b) {
      if (a >= before || a >= _n) return null;
      if ((p > _max[node] && (!includeCrossing || a == 0 || p > _close[a - 1])) ||
          (p < _min[node] && (!includeCrossing || a == 0 || p < _close[a - 1]))) {
        return null;
      }
      if (b == a + 1) {
        if (_low[a] <= p && p <= _high[a]) return Hit(a, HitKind.hit);
        if (includeCrossing && a > 0 && (_open[a] - p) * (_close[a - 1] - p) < 0) {
          return Hit(a, HitKind.gap);
        }
        return null;
      }
      final m = (a + b) >> 1;
      return find(node * 2 + 1, m, b) ?? find(node * 2, a, m);
    }

    return find(1, 0, _cap) ?? const Hit(-1, HitKind.unseen);
  }
}
