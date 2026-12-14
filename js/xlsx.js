// Penulis .xlsx mandiri (tanpa pustaka, terkompresi deflate bila browser mendukung): gaya sel, rumus, gabung sel, freeze pane,
// autofilter, lebar kolom, dan grafik Excel asli (kolom, garis, donat/pie).
const enc = new TextEncoder();
const x = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

// ---------- ZIP (metode store) ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
async function deflate(data) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const out = new Response(new Blob([data]).stream().pipeThrough(cs)).arrayBuffer();
    return new Uint8Array(await out);
  } catch { return null; }
}
async function zip(files) {
  const parts = [], central = []; let off = 0;
  const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
  for (const [name, content] of files) {
    const nb = enc.encode(name), raw = typeof content === 'string' ? enc.encode(content) : content, crc = crc32(raw);
    const comp = raw.length > 256 ? await deflate(raw) : null;
    const method = comp ? 8 : 0, data = comp || raw;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, method, true);
    h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, raw.length, true);
    h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, method, true);
    c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, raw.length, true);
    c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nb);
    off += 30 + nb.length + data.length;
  }
  const csize = central.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// ---------- alamat sel ----------
export const col = (n) => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
export const ref = (r, c) => col(c) + (r + 1);
export const range = (r1, c1, r2, c2) => `${ref(r1, c1)}:${ref(r2, c2)}`;
export const absRange = (sheet, r1, c1, r2, c2) => `'${sheet.replace(/'/g, "''")}'!$${col(c1)}$${r1 + 1}:$${col(c2)}$${r2 + 1}`;
export const excelDate = (d) => { const t = d instanceof Date ? d : new Date(d); return (Date.UTC(t.getFullYear(), t.getMonth(), t.getDate(), t.getHours(), t.getMinutes()) - Date.UTC(1899, 11, 30)) / 864e5; };

// ---------- gaya ----------
class Styles {
  constructor() { this.fonts = ['<font><sz val="10"/><name val="Calibri"/></font>']; this.fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>']; this.borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>']; this.numFmts = []; this.xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>']; this.cache = new Map(); }
  idx(list, xml) { let i = list.indexOf(xml); if (i < 0) { list.push(xml); i = list.length - 1; } return i; }
  get(s) {
    if (!s) return 0;
    const key = JSON.stringify(s); if (this.cache.has(key)) return this.cache.get(key);
    const f = s.font || {};
    const font = `<font>${f.b ? '<b/>' : ''}${f.i ? '<i/>' : ''}<sz val="${f.sz || 10}"/><color rgb="FF${(f.color || '2A1824').replace('#', '')}"/><name val="${f.name || 'Calibri'}"/></font>`;
    const fill = s.fill ? `<fill><patternFill patternType="solid"><fgColor rgb="FF${s.fill.replace('#', '')}"/><bgColor indexed="64"/></patternFill></fill>` : null;
    const bc = (s.border?.color || 'E6D6CC').replace('#', '');
    const side = (n) => (s.border?.[n] ? `<${n} style="${s.border[n]}"><color rgb="FF${bc}"/></${n}>` : `<${n}/>`);
    const border = s.border ? `<border>${side('left')}${side('right')}${side('top')}${side('bottom')}<diagonal/></border>` : null;
    let numFmtId = 0;
    if (s.numFmt) { const builtin = { '0': 1, '0.00': 2, '#,##0': 3, '0%': 9, '0.0%': null }[s.numFmt]; if (builtin) numFmtId = builtin; else { let i = this.numFmts.findIndex(n => n === s.numFmt); if (i < 0) { this.numFmts.push(s.numFmt); i = this.numFmts.length - 1; } numFmtId = 164 + i; } }
    const a = s.align || {};
    const align = (a.h || a.v || a.wrap || a.indent) ? `<alignment${a.h ? ` horizontal="${a.h}"` : ''}${a.v ? ` vertical="${a.v}"` : ''}${a.wrap ? ' wrapText="1"' : ''}${a.indent ? ` indent="${a.indent}"` : ''}/>` : '';
    const xf = `<xf numFmtId="${numFmtId}" fontId="${this.idx(this.fonts, font)}" fillId="${fill ? this.idx(this.fills, fill) : 0}" borderId="${border ? this.idx(this.borders, border) : 0}" xfId="0"${numFmtId ? ' applyNumberFormat="1"' : ''} applyFont="1"${fill ? ' applyFill="1"' : ''}${border ? ' applyBorder="1"' : ''}${align ? ' applyAlignment="1">' + align + '</xf>' : '/>'}`;
    const id = this.idx(this.xfs, xf); this.cache.set(key, id); return id;
  }
  xml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${this.numFmts.length ? `<numFmts count="${this.numFmts.length}">${this.numFmts.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${x(f)}"/>`).join('')}</numFmts>` : ''}
<fonts count="${this.fonts.length}">${this.fonts.join('')}</fonts><fills count="${this.fills.length}">${this.fills.join('')}</fills><borders count="${this.borders.length}">${this.borders.join('')}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
}

// ---------- lembar kerja ----------
class Sheet {
  constructor(wb, name, opts = {}) { this.wb = wb; this.name = name.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '); this.rows = new Map(); this.widths = []; this.merges = []; this.heights = {}; this.freezeAt = null; this.filter = null; this.charts = []; this.tab = opts.tab; this.grid = opts.grid ?? false; }
  set(r, c, v, style, f) { if (!this.rows.has(r)) this.rows.set(r, new Map()); this.rows.get(r).set(c, { v, s: this.wb.styles.get(style), f }); return this; }
  row(r, values, style, c0 = 0) { values.forEach((v, i) => { if (v && typeof v === 'object' && !(v instanceof Date)) this.set(r, c0 + i, v.v, v.s || style, v.f); else this.set(r, c0 + i, v, style); }); return this; }
  fill(r1, c1, r2, c2, style) { for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (!this.rows.get(r)?.get(c)) this.set(r, c, null, style); return this; }
  merge(r1, c1, r2, c2) { this.merges.push(range(r1, c1, r2, c2)); return this; }
  cols(w) { this.widths = w; return this; }
  height(r, h) { this.heights[r] = h; return this; }
  freeze(r, c = 0) { this.freezeAt = [r, c]; return this; }
  autoFilter(r1, c1, r2, c2) { this.filter = range(r1, c1, r2, c2); return this; }
  chart(spec) { this.charts.push(spec); return this; }
  xml(drawingRid) {
    const rows = [...this.rows.keys()].sort((a, b) => a - b);
    const body = rows.map(r => {
      const cells = [...this.rows.get(r).entries()].sort((a, b) => a[0] - b[0]).map(([c, { v, s, f }]) => {
        const a = ref(r, c), st = s ? ` s="${s}"` : '';
        if (f) return `<c r="${a}"${st}><f>${x(f.replace(/^=/, ''))}</f>${typeof v === 'number' ? `<v>${v}</v>` : ''}</c>`;
        if (v == null || v === '') return `<c r="${a}"${st}/>`;
        if (v instanceof Date) return `<c r="${a}"${st}><v>${excelDate(v)}</v></c>`;
        if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${a}"${st}><v>${v}</v></c>`;
        if (typeof v === 'boolean') return `<c r="${a}"${st} t="b"><v>${v ? 1 : 0}</v></c>`;
        return `<c r="${a}"${st} t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
      }).join('');
      return `<row r="${r + 1}"${this.heights[r] ? ` ht="${this.heights[r]}" customHeight="1"` : ''}>${cells}</row>`;
    }).join('');
    const pane = this.freezeAt ? `<pane${this.freezeAt[1] ? ` xSplit="${this.freezeAt[1]}"` : ''}${this.freezeAt[0] ? ` ySplit="${this.freezeAt[0]}"` : ''} topLeftCell="${ref(this.freezeAt[0], this.freezeAt[1])}" activePane="${this.freezeAt[0] && this.freezeAt[1] ? 'bottomRight' : this.freezeAt[0] ? 'bottomLeft' : 'topRight'}" state="frozen"/>` : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
${this.tab ? `<sheetPr><tabColor rgb="FF${this.tab.replace('#', '')}"/></sheetPr>` : ''}
<sheetViews><sheetView workbookViewId="0"${this.grid ? '' : ' showGridLines="0"'}>${pane}</sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
${this.widths.length ? `<cols>${this.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : ''}
<sheetData>${body}</sheetData>
${this.filter ? `<autoFilter ref="${this.filter}"/>` : ''}
${this.merges.length ? `<mergeCells count="${this.merges.length}">${this.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
${drawingRid ? `<drawing r:id="${drawingRid}"/>` : ''}
</worksheet>`;
  }
}

// ---------- grafik ----------
const sp = (hex) => `<c:spPr><a:solidFill><a:srgbClr val="${hex.replace('#', '')}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr>`;
const txPr = (sz = 900, color = '6E5A66') => `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:endParaRPr lang="id-ID"/></a:p></c:txPr>`;
function chartXml(c) {
  const title = `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1200" b="1"><a:solidFill><a:srgbClr val="2A1824"/></a:solidFill></a:defRPr></a:pPr><a:r><a:rPr lang="id-ID" sz="1200" b="1"><a:solidFill><a:srgbClr val="2A1824"/></a:solidFill></a:rPr><a:t>${x(c.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`;
  const ser = (s, i) => `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${x(s.name)}</c:v></c:tx>
    ${c.type === 'line' ? `<c:spPr><a:ln w="28575" cap="rnd"><a:solidFill><a:srgbClr val="${s.color.replace('#', '')}"/></a:solidFill><a:round/></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="6"/><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="19050"><a:solidFill><a:srgbClr val="${s.color.replace('#', '')}"/></a:solidFill></a:ln></c:spPr></c:marker>` : sp(s.color)}
    ${c.type === 'pie' || c.type === 'doughnut' ? (c.colors || []).map((col, k) => `<c:dPt><c:idx val="${k}"/><c:bubble3D val="0"/>${sp(col)}</c:dPt>`).join('') : ''}
    ${c.type === 'pie' || c.type === 'doughnut' ? `<c:dLbls><c:numFmt formatCode="0%" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${txPr(900, 'FFFFFF')}<c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/></c:dLbls>` : ''}
    <c:cat><c:strRef><c:f>${x(c.cats)}</c:f></c:strRef></c:cat><c:val><c:numRef><c:f>${x(s.ref)}</c:f></c:numRef></c:val>${c.type === 'line' ? '<c:smooth val="0"/>' : ''}</c:ser>`;
  const axes = `<c:catAx><c:axId val="111"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="E6D6CC"/></a:solidFill></a:ln></c:spPr>${txPr()}<c:crossAx val="222"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>
    <c:valAx><c:axId val="222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines><c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="F1E6DE"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="${x(c.numFmt || '#,##0')}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${txPr()}<c:crossAx val="111"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`;
  let plot;
  if (c.type === 'bar') plot = `<c:barChart><c:barDir val="${c.horizontal ? 'bar' : 'col'}"/><c:grouping val="${c.stacked ? 'stacked' : 'clustered'}"/><c:varyColors val="0"/>${c.series.map(ser).join('')}<c:gapWidth val="70"/>${c.stacked ? '<c:overlap val="100"/>' : '<c:overlap val="-10"/>'}<c:axId val="111"/><c:axId val="222"/></c:barChart>${axes}`;
  else if (c.type === 'line') plot = `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${c.series.map(ser).join('')}<c:marker val="1"/><c:axId val="111"/><c:axId val="222"/></c:lineChart>${axes}`;
  else if (c.type === 'doughnut') plot = `<c:doughnutChart><c:varyColors val="1"/>${c.series.map(ser).join('')}<c:firstSliceAng val="0"/><c:holeSize val="58"/></c:doughnutChart>`;
  else plot = `<c:pieChart><c:varyColors val="1"/>${c.series.map(ser).join('')}<c:firstSliceAng val="0"/></c:pieChart>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<c:roundedCorners val="0"/><c:chart>${title}<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot}<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr></c:plotArea>
<c:legend><c:legendPos val="${c.type === 'pie' || c.type === 'doughnut' ? 'r' : 'b'}"/><c:overlay val="0"/>${txPr()}</c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>
<c:spPr><a:solidFill><a:srgbClr val="FFFCF8"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="EADBCF"/></a:solidFill></a:ln></c:spPr>${txPr(900)}</c:chartSpace>`;
}
const anchor = (c, i) => `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${c.from[0]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${c.from[1]}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${c.to[0]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${c.to[1]}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Grafik ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;

// ---------- buku kerja ----------
export class Workbook {
  constructor({ title = 'Moneva', author = 'Moneva' } = {}) { this.styles = new Styles(); this.sheets = []; this.title = title; this.author = author; }
  sheet(name, opts) { const s = new Sheet(this, name, opts); this.sheets.push(s); return s; }
  async blob() {
    const files = []; let chartNo = 0, drawNo = 0;
    const ct = ['<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>', '<Default Extension="xml" ContentType="application/xml"/>',
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'];
    this.sheets.forEach((s, i) => {
      ct.push(`<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
      let rid = null;
      if (s.charts.length) {
        drawNo++; rid = 'rId1';
        files.push([`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${drawNo}.xml"/></Relationships>`]);
        ct.push(`<Override PartName="/xl/drawings/drawing${drawNo}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
        const rels = [];
        files.push([`xl/drawings/drawing${drawNo}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${s.charts.map(anchor).join('')}</xdr:wsDr>`]);
        s.charts.forEach((c, k) => {
          chartNo++;
          rels.push(`<Relationship Id="rId${k + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${chartNo}.xml"/>`);
          files.push([`xl/charts/chart${chartNo}.xml`, chartXml(c)]);
          ct.push(`<Override PartName="/xl/charts/chart${chartNo}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`);
        });
        files.push([`xl/drawings/_rels/drawing${drawNo}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`]);
      }
      files.push([`xl/worksheets/sheet${i + 1}.xml`, s.xml(rid)]);
    });
    const defined = this.sheets.map((s, i) => s.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${x(s.name.replace(/'/g, "''"))}'!${s.filter.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}</definedName>` : '').join('');
    files.unshift(
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${ct.join('')}</Types>`],
      ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`],
      ['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(this.title)}</dc:title><dc:creator>${x(this.author)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`],
      ['docProps/app.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Moneva</Application></Properties>`],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${this.sheets.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${defined ? `<definedNames>${defined}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
      ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${this.sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${this.sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', this.styles.xml()],
    );
    return await zip(files);
  }
}
