/**
 * 灯位单生成器
 *
 * 灯位：经度 3.2，纬度 50.6。
 * 用本仓库 index.js 的 buffer（JSTS，quadrant segments = 8）铺圈：
 *   - 0.2 度
 *   - 10 公里
 *   - 10000 米（与 10 公里是同一圈，单位换算路径不同但结果逐点相同）
 *   - 10 英里
 * 每圈坐标数组 33 个点（4 个象限 × 8 段 + 闭合点），第 33 点与第 1 点重合。
 * 本脚本只摘录第 1、9、17、25 个点（1 起编号），即正东、正南、正西、正北。
 *
 * 所有坐标按 Node 的原始浮点字符串记录，不做任何四舍五入：
 * 0.2 度正东必须仍是 3.4000000000000004，正北必须仍是
 * [3.2000000000000006, 50.800000000000004]。
 *
 * 运行：node lamp-sheet.js
 * 产出：灯位单.md、灯位单.json（以及内容相同的 lamp-sheet.md / lamp-sheet.json 别名）
 */

var fs = require('fs');
var path = require('path');
var buffer = require('./index.js');

var LAMP = {
  type: 'Feature',
  properties: { name: '灯位' },
  geometry: { type: 'Point', coordinates: [3.2, 50.6] }
};

// 1 起编号 -> 0 起下标
var PICK = [
  { no: 1,  idx: 0,  dir: '正东' },
  { no: 9,  idx: 8,  dir: '正南' },
  { no: 17, idx: 16, dir: '正西' },
  { no: 25, idx: 24, dir: '正北' }
];

function ringOf(radius, units) {
  var feature = buffer(LAMP, radius, units);
  var geometry = feature.geometry || feature;
  if (geometry.type !== 'Polygon') {
    throw new Error('期望 Polygon，实际得到 ' + geometry.type);
  }
  return geometry.coordinates[0];
}

function s(n) { return String(n); }

function pointRecord(ring, pick) {
  var c = ring[pick.idx];
  return {
    no: pick.no,
    dir: pick.dir,
    longitude: c[0],
    latitude: c[1],
    lonText: s(c[0]),
    latText: s(c[1])
  };
}

var ringSpecs = [
  { id: 'degrees-0.2',   title: '0.2 度圈',     radius: 0.2,   units: 'degrees',    unitZh: '度',   label: '0.2 度' },
  { id: 'kilometers-10', title: '10 公里圈',   radius: 10,    units: 'kilometers', unitZh: '公里', label: '10 公里' },
  { id: 'meters-10000',  title: '10000 米圈',  radius: 10000, units: 'meters',     unitZh: '米',   label: '10000 米', sameAs: 'kilometers-10' },
  { id: 'miles-10',      title: '10 英里圈',    radius: 10,    units: 'miles',      unitZh: '英里', label: '10 英里' }
];

var rings = ringSpecs.map(function (spec) {
  var ring = ringOf(spec.radius, spec.units);
  if (ring.length !== 33) {
    throw new Error(spec.id + ' 点数应为 33，实际 ' + ring.length);
  }
  var closing = ring[32];
  var first = ring[0];
  if (closing[0] !== first[0] || closing[1] !== first[1]) {
    throw new Error(spec.id + ' 第 33 点未与第 1 点重合');
  }
  return {
    id: spec.id,
    title: spec.title,
    label: spec.label,
    radius: spec.radius,
    units: spec.units,
    unitZh: spec.unitZh,
    sameAs: spec.sameAs || null,
    pointCount: ring.length,
    points: PICK.map(function (pick) { return pointRecord(ring, pick); }),
    _ring: ring
  };
});

// ---- 与任务底稿中的 canonical 数值逐项核对（原始字符串）----
var expected = {
  'degrees-0.2': [
    ['3.4000000000000004', '50.6'],
    ['3.2', '50.4'],
    ['3', '50.6'],
    ['3.2000000000000006', '50.800000000000004']
  ],
  'kilometers-10': [
    ['3.2899928005759542', '50.6'],
    ['3.2', '50.510007199424045'],
    ['3.110007199424046', '50.6'],
    ['3.2000000000000006', '50.68999280057596']
  ],
  'meters-10000': [
    ['3.2899928005759542', '50.6'],
    ['3.2', '50.510007199424045'],
    ['3.110007199424046', '50.6'],
    ['3.2000000000000006', '50.68999280057596']
  ],
  'miles-10': [
    ['3.344828884672759', '50.6'],
    ['3.2', '50.45517111532724'],
    ['3.055171115327241', '50.6'],
    ['3.2000000000000006', '50.74482888467276']
  ]
};

rings.forEach(function (r) {
  var want = expected[r.id];
  r.points.forEach(function (p, i) {
    if (p.lonText !== want[i][0] || p.latText !== want[i][1]) {
      throw new Error('核对失败 ' + r.id + ' #' + p.no +
        '：得到 [' + p.lonText + ', ' + p.latText + ']，期望 [' + want[i][0] + ', ' + want[i][1] + ']');
    }
  });
});

// 10000 米与 10 公里必须是同一圈（逐坐标完全相等）
var kmRing = rings[1]._ring;
var mRing = rings[2]._ring;
if (JSON.stringify(kmRing) !== JSON.stringify(mRing)) {
  throw new Error('10000 米圈与 10 公里圈不一致');
}

// 关键浮点关系核对
var deg = rings[0]._ring, km = rings[1]._ring, mi = rings[3]._ring;
function assertClose(actual, wantedText) {
  if (String(actual) !== wantedText) {
    throw new Error('浮点核对失败：得到 ' + String(actual) + '，期望 ' + wantedText);
  }
}
assertClose(deg[0][0] - 3.4, '4.440892098500626e-16');
assertClose(deg[0][0] - 3.2, '0.20000000000000018');
assertClose(deg[8][1] - 50.6, '-0.20000000000000284');
assertClose(deg[16][0] - 3.2, '-0.20000000000000018');
assertClose(deg[24][1] - 50.8, '7.105427357601002e-15');
assertClose(deg[24][1] - 50.6, '0.20000000000000284');
assertClose((deg[8][1] - 50.6) + (deg[24][1] - 50.6), '0');
assertClose((deg[0][0] - 3.2) + (deg[16][0] - 3.2), '0');
assertClose(deg[31][0] - deg[0][0], '-0.003842943919353914');
assertClose(deg[31][1] - deg[0][1], '0.03901806440322275');
assertClose((km[0][0] - 3.2) - Math.abs(km[8][1] - 50.6), '-2.220446049250313e-15');
assertClose((mi[0][0] - 3.2) - Math.abs(mi[8][1] - 50.6), '-3.1086244689504383e-15');
var eastGap = (mi[0][0] - 3.2) - (km[0][0] - 3.2);
var southGap = (mi[8][1] - 50.6) - (km[8][1] - 50.6);
assertClose(eastGap, '0.05483608409680496');
assertClose(southGap, '-0.05483608409680585');
assertClose(eastGap + southGap, '-8.881784197001252e-16');

// ---- 输出 JSON（数值保持为 number，JSON.stringify 给出最短往返字符串）----
var sheet = {
  title: '灯位单',
  lamp: {
    longitude: 3.2,
    latitude: 50.6,
    lonText: '3.2',
    latText: '50.6',
    note: '灯位留在圈心，不参与任何取整'
  },
  source: {
    generator: 'lamp-sheet.js',
    bufferModule: 'index.js',
    engine: 'jsts GeoJSON buffer (quadrantSegments=8)',
    ringCoordinateCount: 33,
    closingPointEqualsFirst: true,
    pickedPointNumbers: [1, 9, 17, 25],
    precisionPolicy: '原样记录 Node 浮点字符串，不四舍五入、不修成 3.4 / 3.2 / 50.8'
  },
  rings: rings.map(function (r) {
    return {
      id: r.id,
      title: r.title,
      radius: r.radius,
      units: r.units,
      label: r.label,
      sameAs: r.sameAs,
      pointCount: r.pointCount,
      points: r.points.map(function (p) {
        return { no: p.no, direction: p.dir, coordinates: [p.longitude, p.latitude] };
      })
    };
  })
};

var jsonText = JSON.stringify(sheet, null, 2) + '\n';
['灯位单.json', 'lamp-sheet.json'].forEach(function (name) {
  fs.writeFileSync(path.join(__dirname, name), jsonText);
});

// ---- 输出 Markdown 灯位单 ----
function mdEscape(t) { return String(t); }
var md = [];
md.push('# 灯位单');
md.push('');
md.push('灯位（圈心）：经度 **3.2**，纬度 **50.6**。');
md.push('');
md.push('三圈均由本仓库 `index.js` 的 `buffer`（JSTS）铺成，每圈 **33 个点**，第 33 点与第 1 点重合；' +
  '下表只登记第 **1、9、17、25** 个点（依次为正东、正南、正西、正北）。');
md.push('');
md.push('坐标一律保留 Node 输出的原始浮点字符串，**不做四舍五入**：' +
  '0.2 度正东写作 `3.4000000000000004`（不收成 `3.4`），' +
  '正北写作 `[3.2000000000000006, 50.800000000000004]`（不收成 `3.2, 50.8`）。');
md.push('');

rings.forEach(function (r) {
  md.push('## ' + r.title + '（半径 ' + r.radius + ' ' + r.unitZh + '）');
  if (r.sameAs) {
    md.push('');
    md.push('> 与 `' + r.sameAs + '` 为同一圈：逐坐标完全相同，第 1 个点经度差为 `0`，点数均为 33。');
  }
  md.push('');
  md.push('| 点序号 | 方位 | 经度 | 纬度 |');
  md.push('| --- | --- | --- | --- |');
  r.points.forEach(function (p) {
    md.push('| 第 ' + p.no + ' 点 | ' + p.dir + ' | `' + mdEscape(p.lonText) + '` | `' + mdEscape(p.latText) + '` |');
  });
  md.push('');
});

md.push('## 浮点核对（底稿关系，全部由脚本断言通过）');
md.push('');
md.push('- 0.2 度：第 1 点经度 `3.4000000000000004` 减 `3.4` = `4.440892098500626e-16`；减灯位经度 `3.2` = `0.20000000000000018`。');
md.push('- 0.2 度：第 9 点纬度 `50.4` 减 `50.6` = `-0.20000000000000284`；第 17 点经度 `3` 减 `3.2` = `-0.20000000000000018`。');
md.push('- 0.2 度：第 25 点 `[3.2000000000000006, 50.800000000000004]`：经度差 `4.440892098500626e-16`，纬度减 `50.8` = `7.105427357601002e-15`，纬度减 `50.6` = `0.20000000000000284`。');
md.push('- 第 9 点纬度差与第 25 点纬度差相加为 `0`；第 1 点经度差与第 17 点经度差相加为 `0`。');
md.push('- 0.2 度第 32 点 `[3.3961570560806464, 50.639018064403224]` 相对第 1 点：经度 `-0.003842943919353914`，纬度 `0.03901806440322275`；第 33 点回到第 1 点。');
md.push('- 10 公里：东向增量 `0.08999280057595405`，南向增量 `-0.08999280057595627`，东增量减南增量绝对值 = `-2.220446049250313e-15`。');
md.push('- 10 英里：东向增量 `0.144828884672759`，南向增量 `-0.14482888467276211`，两边差 `-3.1086244689504383e-15`。');
md.push('- 英里东增量减公里东增量 = `0.05483608409680496`；英里南增量减公里南增量 = `-0.05483608409680585`；两者相加 = `-8.881784197001252e-16`。');
md.push('');
md.push('## 机器可读数据');
md.push('');
md.push('完整数据见 [`灯位单.json`](./灯位单.json)（同内容别名 [`lamp-sheet.json`](./lamp-sheet.json)）；');
md.push('重新生成并核对：`node lamp-sheet.js`。');
md.push('');

var mdText = md.join('\n');
['灯位单.md', 'lamp-sheet.md'].forEach(function (name) {
  fs.writeFileSync(path.join(__dirname, name), mdText);
});

console.log('灯位单已生成并通过全部数值核对：');
rings.forEach(function (r) {
  console.log('\n[' + r.label + '] ' + r.pointCount + ' 点');
  r.points.forEach(function (p) {
    console.log('  #' + p.no + ' ' + p.dir + '  [' + p.lonText + ', ' + p.latText + ']');
  });
});
console.log('\n写出：灯位单.md / 灯位单.json（及 lamp-sheet.md / lamp-sheet.json 别名）');
