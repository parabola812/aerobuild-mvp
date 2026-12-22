(function (root) {
  // ===== Zero-Dependency Standard ZIP Builder (STORE mode, UTF-8, IEEE CRC-32) =====
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    CRC_TABLE[i] = c >>> 0;
  }
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(String(str));
    return new Uint8Array(Buffer.from(String(str), "utf8"));
  }
  function buildZip(entries) {
    // entries: [{ name: string, data: string | Uint8Array }]
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const now = new Date();
    const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff;
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;

    for (const ent of entries) {
      const nameBytes = utf8Bytes(ent.name);
      const dataBytes = ent.data instanceof Uint8Array ? ent.data : utf8Bytes(ent.data);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 + nameLen)
      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true); // version needed
      lv.setUint16(6, 0x0800, true); // UTF-8 flag
      lv.setUint16(8, 0, true); // STORE
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      localParts.push(lh, dataBytes);

      // Central Directory Header (46 + nameLen)
      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      centralParts.push(ch);

      offset += lh.length + size;
    }

    const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + cdSize + 22;
    const out = new Uint8Array(totalLen);
    let p = 0;
    for (const part of localParts) { out.set(part, p); p += part.length; }
    for (const part of centralParts) { out.set(part, p); p += part.length; }
    out.set(eocd, p);
    return out;
  }

  function escXml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  // ===== 1. Genuine Excel (.xlsx) Generator for 드론원스톱 부품 구매목록 =====
  function colLetter(idx) {
    let s = "";
    let n = idx + 1;
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function buildPurchaseXlsx(specData) {
    const rows = (specData && specData.purchaseRows) || [];
    const headers = ["구매일자", "구매 품목", "세부제품명", "제조사", "금액(원)", "수량", "총금액(원)", "구매처", "비고"];
    const colWidths = [13, 14, 38, 16, 14, 8, 15, 22, 12];

    const xmlRows = [];
    // Header row (style 1 = bold + slate fill + border)
    const headerCells = headers
      .map((h, ci) => `<c r="${colLetter(ci)}1" t="inlineStr" s="1"><is><t>${escXml(h)}</t></is></c>`)
      .join("");
    xmlRows.push(`<row r="1" ht="24" customHeight="1">${headerCells}</row>`);

    rows.forEach((r, idx) => {
      const rn = idx + 2;
      const vals = [
        { v: r.date || "", t: "s", s: 2 },
        { v: r.category || "", t: "s", s: 2 },
        { v: r.partName || "", t: "s", s: 2 },
        { v: r.maker || "", t: "s", s: 2 },
        { v: Number(r.unitPrice) || 0, t: "n", s: 3 },
        { v: Number(r.qty) || 1, t: "n", s: 4 },
        { v: Number(r.subtotal) || 0, t: "n", s: 3 },
        { v: r.vendor || "", t: "s", s: 2 },
        { v: r.note || "", t: "s", s: 2 }
      ];
      const cells = vals
        .map((c, ci) => {
          const ref = `${colLetter(ci)}${rn}`;
          if (c.t === "n") return `<c r="${ref}" s="${c.s}"><v>${c.v}</v></c>`;
          return `<c r="${ref}" t="inlineStr" s="${c.s}"><is><t>${escXml(c.v)}</t></is></c>`;
        })
        .join("");
      xmlRows.push(`<row r="${rn}" ht="20" customHeight="1">${cells}</row>`);
    });

    // Total row with live Excel =SUM(...) formula
    const totalRowNum = rows.length + 2;
    const sumFormula = rows.length > 0 ? `SUM(G2:G${rows.length + 1})` : "0";
    const totalCells = [
      `<c r="A${totalRowNum}" t="inlineStr" s="5"><is><t>합계</t></is></c>`,
      `<c r="B${totalRowNum}" t="inlineStr" s="5"><is><t>${escXml(specData.modelName || "AeroBuild")}</t></is></c>`,
      `<c r="C${totalRowNum}" t="inlineStr" s="5"><is><t>총 ${rows.length}개 품목 (제작번호: ${escXml(specData.serialNo || "-")})</t></is></c>`,
      `<c r="D${totalRowNum}" t="inlineStr" s="5"><is><t></t></is></c>`,
      `<c r="E${totalRowNum}" t="inlineStr" s="5"><is><t></t></is></c>`,
      `<c r="F${totalRowNum}" t="inlineStr" s="5"><is><t></t></is></c>`,
      `<c r="G${totalRowNum}" s="6"><f>${sumFormula}</f><v>${Number(specData.purchaseTotal) || 0}</v></c>`,
      `<c r="H${totalRowNum}" t="inlineStr" s="5"><is><t>부가세 포함 추정</t></is></c>`,
      `<c r="I${totalRowNum}" t="inlineStr" s="5"><is><t></t></is></c>`
    ].join("");
    xmlRows.push(`<row r="${totalRowNum}" ht="24" customHeight="1">${totalCells}</row>`);

    const colsXml = colWidths
      .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
      .join("");

    const sheetXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<cols>${colsXml}</cols>` +
      `<sheetData>${xmlRows.join("")}</sheetData>` +
      `</worksheet>`;

    const stylesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts>` +
      `<fonts count="2">` +
      `<font><sz val="10"/><name val="맑은 고딕"/></font>` +
      `<font><b/><sz val="10"/><name val="맑은 고딕"/></font>` +
      `</fonts>` +
      `<fills count="4">` +
      `<fill><patternFill patternType="none"/></fill>` +
      `<fill><patternFill patternType="gray125"/></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/><bgColor indexed="64"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>` +
      `</fills>` +
      `<borders count="2">` +
      `<border><left/><right/><top/><bottom/><diagonal/></border>` +
      `<border>` +
      `<left style="thin"><color rgb="FFCBD5E1"/></left>` +
      `<right style="thin"><color rgb="FFCBD5E1"/></right>` +
      `<top style="thin"><color rgb="FFCBD5E1"/></top>` +
      `<bottom style="thin"><color rgb="FFCBD5E1"/></bottom>` +
      `<diagonal/>` +
      `</border>` +
      `</borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="7">` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
      `<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
      `<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
      `<xf numFmtId="164" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>` +
      `</cellXfs>` +
      `</styleSheet>`;

    const contentTypesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      `</Types>`;

    const rootRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`;

    const workbookXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets><sheet name="부품 구매목록" sheetId="1" r:id="rId1"/></sheets>` +
      `</workbook>`;

    const wbRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`;

    return buildZip([
      { name: "[Content_Types].xml", data: contentTypesXml },
      { name: "_rels/.rels", data: rootRelsXml },
      { name: "xl/workbook.xml", data: workbookXml },
      { name: "xl/_rels/workbook.xml.rels", data: wbRelsXml },
      { name: "xl/styles.xml", data: stylesXml },
      { name: "xl/worksheets/sheet1.xml", data: sheetXml }
    ]);
  }

  // ===== 2. Genuine Hangul (.hwpx) Generator (OWPML Standard) =====
  const HWPX_NS_HEAD = `xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core"`;
  const HWPX_NS_SEC = `xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core"`;

  function buildHwpxHeaderXml() {
    const langFont = (lang) =>
      `<hh:fontface lang="${lang}" fontCnt="1"><hh:font id="0" face="맑은 고딕" type="TTF" isEmbedded="0"/></hh:fontface>`;
    const fontfaces = ["HANGUL", "LATIN", "HANJA", "JAPANESE", "OTHER", "SYMBOL", "USER"].map(langFont).join("");

    const makeCharPr = (id, height, bold, color) =>
      `<hh:charPr id="${id}" height="${height}" textColor="${color || "#000000"}" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="2">` +
      `<hh:fontRef hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>` +
      `<hh:ratio hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>` +
      `<hh:spacing hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>` +
      `<hh:relSz hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>` +
      `<hh:offset hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>` +
      (bold ? `<hh:bold/>` : ``) +
      `</hh:charPr>`;

    const makeParaPr = (id, align, lineSpacing) =>
      `<hh:paraPr id="${id}" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="1" suppressLineNumbers="0" checked="0">` +
      `<hh:align horizontal="${align}" vertical="BASELINE"/>` +
      `<hh:heading type="NONE" idRef="0" level="0"/>` +
      `<hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="BREAK_WORD" widowOrphan="0" keepWithNext="0" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/>` +
      `<hh:autoSpacing eAsianEng="0" eAsianNum="0"/>` +
      `<hh:margin><hc:intent value="0" unit="HWPUNIT"/><hc:left value="0" unit="HWPUNIT"/><hc:right value="0" unit="HWPUNIT"/><hc:prev value="0" unit="HWPUNIT"/><hc:next value="0" unit="HWPUNIT"/></hh:margin>` +
      `<hh:lineSpacing type="PERCENT" value="${lineSpacing || 150}" unit="HWPUNIT"/>` +
      `<hh:border borderFillIDRef="2" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/>` +
      `</hh:paraPr>`;

    const makeBorderFill = (id, hasBorder, fillHex) =>
      `<hh:borderFill id="${id}" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">` +
      `<hh:slash type="NONE" Crooked="0" isCounter="0"/><hh:backSlash type="NONE" Crooked="0" isCounter="0"/>` +
      `<hh:leftBorder type="${hasBorder ? "SOLID" : "NONE"}" width="0.12 mm" color="#000000"/>` +
      `<hh:rightBorder type="${hasBorder ? "SOLID" : "NONE"}" width="0.12 mm" color="#000000"/>` +
      `<hh:topBorder type="${hasBorder ? "SOLID" : "NONE"}" width="0.12 mm" color="#000000"/>` +
      `<hh:bottomBorder type="${hasBorder ? "SOLID" : "NONE"}" width="0.12 mm" color="#000000"/>` +
      `<hh:diagonal type="NONE" width="0.1 mm" color="#000000"/>` +
      (fillHex ? `<hc:fillBrush><hc:winBrush faceColor="${fillHex}" hatchColor="#000000" alpha="0"/></hc:fillBrush>` : ``) +
      `</hh:borderFill>`;

    return (
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<hh:head ${HWPX_NS_HEAD} version="1.4" secCnt="1">` +
      `<hh:beginNum page="1" footnote="1" endnote="1" pic="1" tbl="1" equation="1"/>` +
      `<hh:refList>` +
      `<hh:fontfaces itemCnt="7">${fontfaces}</hh:fontfaces>` +
      `<hh:borderFills itemCnt="4">` +
      makeBorderFill(1, false, null) +
      makeBorderFill(2, false, null) +
      makeBorderFill(3, true, "#FFFFFF") +
      makeBorderFill(4, true, "#F1F5F9") +
      `</hh:borderFills>` +
      `<hh:charProperties itemCnt="5">` +
      makeCharPr(0, 1000, false, "#000000") + // 10pt body
      makeCharPr(1, 1000, true, "#000000") +  // 10pt bold
      makeCharPr(2, 1600, true, "#000000") +  // 16pt title
      makeCharPr(3, 900, false, "#334155") +  // 9pt note
      makeCharPr(4, 1100, true, "#000000") +  // 11pt subhead
      `</hh:charProperties>` +
      `<hh:tabProperties itemCnt="1"><hh:tabPr id="0" autoTabLeft="0" autoTabRight="0"/></hh:tabProperties>` +
      `<hh:numberings itemCnt="1"><hh:numbering id="1" start="0"/></hh:numberings>` +
      `<hh:paraProperties itemCnt="4">` +
      makeParaPr(0, "LEFT", 150) +
      makeParaPr(1, "CENTER", 150) +
      makeParaPr(2, "RIGHT", 150) +
      makeParaPr(3, "JUSTIFY", 145) +
      `</hh:paraProperties>` +
      `<hh:styles itemCnt="1"><hh:style id="0" type="PARA" name="바탕글" engName="Normal" paraPrIDRef="0" charPrIDRef="0" nextStyleIDRef="0" langID="1042" lockForm="0"/></hh:styles>` +
      `</hh:refList>` +
      `</hh:head>`
    );
  }

  let hwpxParaSeq = 1000;
  function hpP(text, paraPr, charPr) {
    hwpxParaSeq += 1;
    const lines = String(text == null ? "" : text).split("\n");
    return lines
      .map((ln) => {
        hwpxParaSeq += 1;
        return `<hp:p id="${hwpxParaSeq}" paraPrIDRef="${paraPr || 0}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${charPr || 0}"><hp:t>${escXml(ln)}</hp:t></hp:run></hp:p>`;
      })
      .join("");
  }

  function hpTable(colWidths, rowsData) {
    // colWidths in HWPUNIT (A4 usable width ≈ 48190, i.e., 170mm)
    const totalW = colWidths.reduce((s, w) => s + w, 0);
    const rowCnt = rowsData.length;
    const colCnt = colWidths.length;
    const trs = rowsData
      .map((row, ri) => {
        let colCursor = 0;
        const tcs = row
          .map((cell) => {
            const c = typeof cell === "object" && cell !== null ? cell : { text: String(cell) };
            const span = c.colSpan || 1;
            const cw = colWidths.slice(colCursor, colCursor + span).reduce((s, w) => s + w, 0);
            const bf = c.header ? 4 : 3;
            const cPr = c.charPr !== undefined ? c.charPr : c.header ? 1 : 0;
            const pPr = c.paraPr !== undefined ? c.paraPr : c.header ? 1 : 0;
            const tcXml =
              `<hp:tc name="" header="${c.header ? 1 : 0}" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="${bf}">` +
              `<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">` +
              hpP(c.text, pPr, cPr) +
              `</hp:subList>` +
              `<hp:cellAddr colAddr="${colCursor}" rowAddr="${ri}"/>` +
              `<hp:cellSpan colSpan="${span}" rowSpan="1"/>` +
              `<hp:cellSz width="${cw}" height="${c.height || 2600}"/>` +
              `<hp:cellMargin left="425" right="425" top="283" bottom="283"/>` +
              `</hp:tc>`;
            colCursor += span;
            return tcXml;
          })
          .join("");
        return `<hp:tr>${trsSafe(tcs)}</hp:tr>`;
      })
      .join("");

    hwpxParaSeq += 1;
    const tblId = 200000 + hwpxParaSeq;
    return (
      `<hp:p id="${hwpxParaSeq}" paraPrIDRef="1" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">` +
      `<hp:run charPrIDRef="0">` +
      `<hp:tbl id="${tblId}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="${rowCnt}" colCnt="${colCnt}" cellSpacing="0" borderFillIDRef="3" noAdjust="0">` +
      `<hp:sz width="${totalW}" widthRelTo="ABSOLUTE" height="${rowCnt * 2600}" heightRelTo="ABSOLUTE" protect="0"/>` +
      `<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="CENTER" vertOffset="0" horzOffset="0"/>` +
      `<hp:outMargin left="0" right="0" top="283" bottom="283"/>` +
      `<hp:inMargin left="425" right="425" top="283" bottom="283"/>` +
      trs +
      `</hp:tbl>` +
      `<hp:t/>` +
      `</hp:run>` +
      `</hp:p>`
    );
  }
  function trsSafe(s) { return s; }

  function wrapHwpxPackage(bodyXml, previewText) {
    hwpxParaSeq += 1;
    const secPrP =
      `<hp:p id="${hwpxParaSeq}" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">` +
      `<hp:run charPrIDRef="0">` +
      `<hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" tabStopVal="4000" tabStopUnit="HWPUNIT" outlineShapeIDRef="1" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0">` +
      `<hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/>` +
      `<hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>` +
      `<hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/>` +
      `<hp:lineNumberShape restartType="0" countBy="0" distance="0" startNumber="0"/>` +
      `<hp:pagePr landscape="WIDELY" width="59528" height="84188" gutterType="LEFT_ONLY">` +
      `<hp:margin header="4252" footer="4252" gutter="0" left="5669" right="5669" top="5669" bottom="4252"/>` +
      `</hp:pagePr>` +
      `<hp:footNotePr/><hp:endNotePr/><hp:pageBorderFill type="BOTH" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"/>` +
      `</hp:secPr>` +
      `<hp:t/>` +
      `</hp:run>` +
      `</hp:p>`;

    const sectionXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<hs:sec ${HWPX_NS_SEC}>` +
      secPrP +
      bodyXml +
      `</hs:sec>`;

    const versionXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<hv:HCFVersion xmlns:hv="http://www.hancom.co.kr/hwpml/2011/version" tagetApplication="WORDPROCESSOR" major="5" minor="1" micro="0" buildNumber="1" os="1" xmlVersion="1.4" application="AeroBuild" appVersion="5.8"/>`;

    const containerXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf">` +
      `<ocf:rootfiles><ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/></ocf:rootfiles>` +
      `</ocf:container>`;

    const contentHpf =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<opf:package xmlns:opf="http://www.idpf.org/2007/opf/" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf" xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head">` +
      `<opf:metadata><opf:meta name="generator" content="AeroBuild v5.9"/></opf:metadata>` +
      `<opf:manifest>` +
      `<opf:item id="header" href="Contents/header.xml" media-type="application/xml"/>` +
      `<opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/>` +
      `</opf:manifest>` +
      `<opf:spine><opf:itemref idref="header" linear="no"/><opf:itemref idref="section0" linear="yes"/></opf:spine>` +
      `</opf:package>`;

    return buildZip([
      { name: "mimetype", data: "application/hwp+zip" },
      { name: "version.xml", data: versionXml },
      { name: "META-INF/container.xml", data: containerXml },
      { name: "Contents/content.hpf", data: contentHpf },
      { name: "Contents/header.xml", data: buildHwpxHeaderXml() },
      { name: "Contents/section0.xml", data: sectionXml },
      { name: "Preview/PrvText.txt", data: previewText || "AeroBuild 민원서류" }
    ]);
  }

  function buildSpecSheetHwpx(specData) {
    const s = specData || {};
    const reg = s.regulation || {};
    const partRows = (s.purchaseRows || []).slice(0, 12).map((r) => [
      { text: r.category, paraPr: 1 },
      { text: r.partName },
      { text: `${r.qty}EA`, paraPr: 1 }
    ]);

    const body =
      hpP("초경량비행장치 제원 및 성능표", 1, 2) +
      hpP(`(드론원스톱 신고 첨부용 · 작성일: ${s.dateDot || s.date || ""})`, 1, 3) +
      hpP("", 0, 0) +
      hpTable(
        [12000, 12095, 12000, 12095],
        [
          [
            { text: "기체 모델명", header: true },
            { text: s.modelName || "-", paraPr: 1 },
            { text: "제작번호 (S/N)", header: true },
            { text: s.serialNo || "-", paraPr: 1 }
          ],
          [
            { text: "* 자체중량 (kg)\n(배터리 포함)", header: true },
            { text: `${s.dryWeightKg || "-"} kg`, paraPr: 1, charPr: 1 },
            { text: "* 최대이륙중량 (kg)\n(장비·화물 포함)", header: true },
            { text: `${s.mtowKg || "-"} kg`, paraPr: 1, charPr: 1 }
          ],
          [
            { text: "* 가로×세로×높이 (mm)", header: true },
            { text: s.dimsMm || "-", paraPr: 1 },
            { text: "항공안전법 체급", header: true },
            { text: reg.tier || "-", paraPr: 1 }
          ],
          [
            { text: "동력장치 구분", header: true },
            { text: "무인멀티콥터 (전기모터)", paraPr: 1 },
            { text: "요구 조종자격", header: true },
            { text: reg.license || "-", paraPr: 1 }
          ]
        ]
      ) +
      hpP("", 0, 0) +
      hpP("□ 주요 탑재 부품 구성 요약", 0, 4) +
      hpTable(
        [11000, 30190, 7000],
        [
          [
            { text: "구분", header: true },
            { text: "품명 및 규격", header: true },
            { text: "수량", header: true }
          ],
          ...partRows
        ]
      ) +
      hpP("", 0, 0) +
      hpP("※ 작성 주의사항 (드론원스톱 공식 기준)", 0, 1) +
      hpP("- 자체중량은 연료·장비·화물을 제외한 무게이나, 무인동력비행장치(전동 드론)는 배터리 무게를 포함하여 기재합니다.", 0, 3) +
      hpP("- 최대이륙중량은 임무장비(카메라·센서 등)를 모두 탑재한 실비행 이륙중량(kg)을 기재합니다.", 0, 3) +
      hpP("- 가로×세로×높이(mm)는 프로펠러 및 가드 장착 외곽 치수를 포함한 추정치이며, 최종 조립 후 실측 확인을 권장합니다.", 0, 3);

    return wrapHwpxPackage(body, `초경량비행장치 제원 및 성능표 - ${s.modelName || ""} (${s.mtowKg || ""}kg)`);
  }

  function buildOwnershipHwpx(specData, overrides) {
    const s = specData || {};
    const ov = overrides || {};
    const ownerName = ov.ownerName || s.ownerName || "________________";
    const ownerOrg = ov.ownerOrg || s.ownerOrg || "-";
    const ownerPhone = ov.ownerPhone || s.ownerPhone || "010-____-____";
    const relation = ov.relation || s.relation || "본인 (자체제작)";
    const reason = ov.reason || s.defaultReason || "";
    const route = ov.route || s.defaultRoute || "";

    const body =
      hpP("초경량비행장치 소유 확인서", 1, 2) +
      hpP("(자체 제작 · 부품 조립 기체 신고용)", 1, 3) +
      hpP("", 0, 0) +
      hpTable(
        [12000, 12095, 12000, 12095],
        [
          [
            { text: "소유자 성명", header: true },
            { text: ownerName, paraPr: 1 },
            { text: "소속 / 기관명", header: true },
            { text: ownerOrg, paraPr: 1 }
          ],
          [
            { text: "연락처", header: true },
            { text: ownerPhone, paraPr: 1 },
            { text: "소유자와의 관계", header: true },
            { text: relation, paraPr: 1 }
          ],
          [
            { text: "기체 모델명", header: true },
            { text: s.modelName || "-", paraPr: 1 },
            { text: "제작번호 (S/N)", header: true },
            { text: s.serialNo || "-", paraPr: 1 }
          ],
          [
            { text: "자체중량 / MTOW", header: true },
            { text: `${s.dryWeightKg || "-"} kg / ${s.mtowKg || "-"} kg`, paraPr: 1 },
            { text: "크기 (가로×세로×높이)", header: true },
            { text: `${s.dimsMm || "-"} mm`, paraPr: 1 }
          ],
          [
            { text: "신고 사유", header: true },
            { text: reason, colSpan: 3, height: 4200 }
          ],
          [
            { text: "취득 경위\n(부품 구매·조립)", header: true },
            { text: route, colSpan: 3, height: 5200 }
          ],
          [
            { text: "첨부 증빙서류", header: true },
            { text: "1. 부품 구매목록 엑셀 파일 (1. 구매목록.xlsx)\n2. 제원 및 성능표 및 기체 전면·측면 사진 각 1부", colSpan: 3, height: 3600 }
          ]
        ]
      ) +
      hpP("", 0, 0) +
      hpP("위 초경량비행장치는 본인이 정당하게 부품을 구매·조립하여 소유하고 있음을 확인하며,", 1, 0) +
      hpP("기재 내용이 사실과 다를 경우 관련 법령에 따른 책임을 질 것을 서약합니다.", 1, 0) +
      hpP("", 0, 0) +
      hpP(`작성일자: ${s.dateDot || s.date || ""}`, 2, 1) +
      hpP(`확인자(소유자): ${ownerName}   (서명 또는 인)`, 2, 1);

    return wrapHwpxPackage(body, `초경량비행장치 소유 확인서 - ${s.modelName || ""} (${ownerName})`);
  }

  const exported = {
    buildZip,
    buildPurchaseXlsx,
    buildSpecSheetHwpx,
    buildOwnershipHwpx
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.AEROBUILD_DOC_EXPORTER = exported;
})(typeof window !== "undefined" ? window : globalThis);
