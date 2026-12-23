const K_MY_LIST_VIEW = 'maslul.myListView';
const SHEET_FILE_NAME = 'הרשימה-שלי.xlsx';
const SHEET_HEADERS = {inCart: 'V', text: 'מוצר', qty: 'כמות'};
const SHEET_HEADER_ALIASES = {inCart: ['V', 'בעגלה', '✓'], text: ['מוצר', 'פריט', 'שםמוצר', 'שם'], qty: ['כמות']};
const SHEET_COLUMN_GROUPS = 3;
const SHEET_EMPTY_ROWS_FOR_NEW_ITEMS = 2;
const SHEET_GROUP_LAYOUT = ['inCart', 'text', 'gap'];
const SHEET_ROLE_WIDTHS = {inCart: 5, text: 24, gap: 2};
const SHEET_ROLE_STYLES = {inCart: 2, text: 3, gap: 0};
const SHEET_HEADER_STYLE = 1;
const SHEET_CATEGORY_STYLE = 4;
const SHEET_CATEGORY_CONTINUED = ' (המשך)';
const sheetColumnRoles = () => Array.from({length: SHEET_COLUMN_GROUPS * SHEET_GROUP_LAYOUT.length - 1}, (_, i) => SHEET_GROUP_LAYOUT[i % SHEET_GROUP_LAYOUT.length]);
const SHEET_TRUE_MARKS = new Set(['v', 'V', '✓', '✔', '☑', 'x', 'X', '1', 'כן', 'TRUE', 'true', 'yes']);
const OCR_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const OCR_LINE_MARK_PATTERN = /^\s*[vV✓✔☑xX√צע]\s+|\s+[vV✓✔☑xX√צע]\s*$/;
const OCR_LANGUAGES = 'heb';
const BIDI_CONTROL_PATTERN = /[‎‏‪-‮⁦-⁩]/g;
const OCR_GLUED_MARK_PATTERN = /^\s*ץ(?=[א-ת])/;
const OCR_MARK_ONLY_PATTERN = /^[vV✓✔☑xX√צעץ]$/;
const OCR_CELL_GAP_RATIO = 1.2;
const OCR_COLUMN_TOLERANCE_RATIO = 3;
const SHEET_MAX_QTY = 999;
const SHEET_MAX_ROWS = 3000;

let isMyListSheetView = store.get(K_MY_LIST_VIEW) === 'sheet';

const xmlEscape = value => String(value).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

const CRC32_TABLE = (() => {
   const table = new Uint32Array(256);
   for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
   }
   return table;
})();

function crc32Of(bytes){
   let crc = 0xFFFFFFFF;
   for (let i = 0; i < bytes.length; i++) crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
   return (crc ^ 0xFFFFFFFF) >>> 0;
}

function buildStoredZip(files){
   const encoder = new TextEncoder();
   const localParts = [];
   const centralParts = [];
   let offset = 0;
   files.forEach(file => {
      const nameBytes = encoder.encode(file.name);
      const dataBytes = encoder.encode(file.content);
      const crc = crc32Of(dataBytes);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034B50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, dataBytes.length, true);
      local.setUint32(22, dataBytes.length, true);
      local.setUint16(26, nameBytes.length, true);
      localParts.push(new Uint8Array(local.buffer), nameBytes, dataBytes);
      const central = new DataView(new ArrayBuffer(46));
      central.setUint32(0, 0x02014B50, true);
      central.setUint16(4, 20, true);
      central.setUint16(6, 20, true);
      central.setUint16(8, 0x0800, true);
      central.setUint32(16, crc, true);
      central.setUint32(20, dataBytes.length, true);
      central.setUint32(24, dataBytes.length, true);
      central.setUint16(28, nameBytes.length, true);
      central.setUint32(42, offset, true);
      centralParts.push(new Uint8Array(central.buffer), nameBytes);
      offset += 30 + nameBytes.length + dataBytes.length;
   });
   const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
   const end = new DataView(new ArrayBuffer(22));
   end.setUint32(0, 0x06054B50, true);
   end.setUint16(8, files.length, true);
   end.setUint16(10, files.length, true);
   end.setUint32(12, centralSize, true);
   end.setUint32(16, offset, true);
   return new Blob([...localParts, ...centralParts, new Uint8Array(end.buffer)], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

const columnLetterOf = index => {
   let letters = '';
   for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
   return letters;
};

const columnIndexOf = letters => letters.split('').reduce((sum, ch) => sum * 26 + ch.charCodeAt(0) - 64, 0) - 1;

function sheetCellXml(value, rowNumber, columnIndex, styleIndex){
   const ref = columnLetterOf(columnIndex) + rowNumber;
   const style = styleIndex ? ` s="${styleIndex}"` : '';
   if (typeof value === 'number') return `<c r="${ref}"${style}><v>${value}</v></c>`;
   if (value === '' || value === null || value === undefined) return styleIndex ? `<c r="${ref}"${style}/>` : '';
   return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
}

function buildWorksheetXml(rows){
   const roles = sheetColumnRoles();
   const columns = roles.map((role, i) => `<col min="${i + 1}" max="${i + 1}" width="${SHEET_ROLE_WIDTHS[role]}" customWidth="1"/>`).join('');
   const styleOf = (rowIndex, role, cell) => {
      if (role === 'gap') return 0;
      if (rowIndex === 0) return SHEET_HEADER_STYLE;
      return cell && cell.isCategory ? SHEET_CATEGORY_STYLE : SHEET_ROLE_STYLES[role];
   };
   const valueOf = cell => cell && typeof cell === 'object' ? cell.text : (cell ?? '');
   const body = rows.map((row, r) => `<row r="${r + 1}">${roles.map((role, c) => sheetCellXml(valueOf(row[c]), r + 1, c, styleOf(r, role, row[c]))).join('')}</row>`).join('');
   const lastRef = columnLetterOf(roles.length - 1) + Math.max(1, rows.length);
   return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${lastRef}"/><sheetViews><sheetView workbookViewId="0" rightToLeft="1"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="21" customHeight="1"/><cols>${columns}</cols><sheetData>${body}</sheetData><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}

function buildWorkbookBlob(rows){
   return buildStoredZip([
      {name: '[Content_Types].xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'},
      {name: '_rels/.rels', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
      {name: 'xl/workbook.xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="הרשימה שלי" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">\'הרשימה שלי\'!$1:$1</definedName></definedNames></workbook>'},
      {name: 'xl/_rels/workbook.xml.rels', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
      {name: 'xl/styles.xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="12"/><color rgb="FF3A5F27"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FF16241B"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4C7A34"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6EEDF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF9AA894"/></left><right style="thin"><color rgb="FF9AA894"/></right><top style="thin"><color rgb="FF9AA894"/></top><bottom style="thin"><color rgb="FF9AA894"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" shrinkToFit="1"/></xf><xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'},
      {name: 'xl/worksheets/sheet1.xml', content: buildWorksheetXml(rows)}
   ]);
}

function readZipEntries(buffer){
   const view = new DataView(buffer);
   let endOffset = -1;
   for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054B50) { endOffset = i; break; }
   }
   if (endOffset === -1) throw new Error('not-a-zip');
   const entryCount = view.getUint16(endOffset + 10, true);
   let pointer = view.getUint32(endOffset + 16, true);
   const decoder = new TextDecoder();
   const entries = new Map();
   for (let n = 0; n < entryCount; n++) {
      if (view.getUint32(pointer, true) !== 0x02014B50) throw new Error('bad-zip');
      const method = view.getUint16(pointer + 10, true);
      const compressedSize = view.getUint32(pointer + 20, true);
      const nameLength = view.getUint16(pointer + 28, true);
      const extraLength = view.getUint16(pointer + 30, true);
      const commentLength = view.getUint16(pointer + 32, true);
      const localOffset = view.getUint32(pointer + 42, true);
      const name = decoder.decode(new Uint8Array(buffer, pointer + 46, nameLength));
      const localDataStart = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
      entries.set(name, {method, data: new Uint8Array(buffer, localDataStart, compressedSize)});
      pointer += 46 + nameLength + extraLength + commentLength;
   }
   return entries;
}

async function readZipText(entries, name){
   const entry = entries.get(name);
   if (!entry) return null;
   if (entry.method === 0) return new TextDecoder().decode(entry.data);
   if (entry.method !== 8 || typeof DecompressionStream === 'undefined') throw new Error('unsupported-compression');
   const stream = new Blob([entry.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
   return new Response(stream).text();
}

const parseXml = text => new DOMParser().parseFromString(text, 'application/xml');
const xmlChildren = (node, localName) => Array.from(node.getElementsByTagNameNS('*', localName));
const xmlTextOf = node => xmlChildren(node, 't').map(t => t.textContent).join('');

function resolveZipPath(baseDir, target){
   const parts = (target.startsWith('/') ? target.slice(1) : baseDir + target).split('/');
   const resolved = [];
   parts.forEach(part => { if (part === '..') resolved.pop(); else if (part && part !== '.') resolved.push(part); });
   return resolved.join('/');
}

async function firstWorksheetPath(entries){
   const workbookText = await readZipText(entries, 'xl/workbook.xml');
   const relsText = await readZipText(entries, 'xl/_rels/workbook.xml.rels');
   if (workbookText && relsText) {
      const firstSheet = xmlChildren(parseXml(workbookText), 'sheet')[0];
      const relationId = firstSheet && (firstSheet.getAttribute('r:id') || Array.from(firstSheet.attributes).find(a => a.localName === 'id' && a.prefix)?.value);
      const relation = xmlChildren(parseXml(relsText), 'Relationship').find(rel => rel.getAttribute('Id') === relationId);
      if (relation) return resolveZipPath('xl/', relation.getAttribute('Target'));
   }
   return [...entries.keys()].filter(name => /^xl\/worksheets\/[^/]+\.xml$/.test(name)).sort()[0] || null;
}

async function readXlsxRows(buffer){
   const entries = readZipEntries(buffer);
   const sharedText = await readZipText(entries, 'xl/sharedStrings.xml');
   const sharedStrings = sharedText ? xmlChildren(parseXml(sharedText), 'si').map(xmlTextOf) : [];
   const sheetPath = await firstWorksheetPath(entries);
   const sheetText = sheetPath && await readZipText(entries, sheetPath);
   if (!sheetText) throw new Error('no-sheet');
   return xmlChildren(parseXml(sheetText), 'row').slice(0, SHEET_MAX_ROWS + 1).map(rowNode => {
      const values = [];
      xmlChildren(rowNode, 'c').forEach(cell => {
         const ref = (cell.getAttribute('r') || '').replace(/\d+/g, '');
         const index = ref ? columnIndexOf(ref) : values.length;
         const type = cell.getAttribute('t');
         const rawNode = xmlChildren(cell, 'v')[0];
         const raw = rawNode ? rawNode.textContent : '';
         if (type === 's') values[index] = sharedStrings[Number(raw)] ?? '';
         else if (type === 'inlineStr') values[index] = xmlTextOf(cell);
         else if (type === 'b') values[index] = raw === '1' ? 'TRUE' : '';
         else values[index] = raw;
      });
      return Array.from(values, value => (value ?? '').toString().trim());
   });
}

function readCsvRows(text){
   const rows = [[]];
   let field = '', isQuoted = false;
   const source = text.replace(/^﻿/, '');
   const delimiter = (source.split('\n')[0].match(/;/g) || []).length > (source.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
   for (let i = 0; i < source.length; i++) {
      const ch = source[i];
      if (isQuoted) {
         if (ch === '"' && source[i + 1] === '"') { field += '"'; i++; }
         else if (ch === '"') isQuoted = false;
         else field += ch;
      } else if (ch === '"') isQuoted = true;
      else if (ch === delimiter) { rows[rows.length - 1].push(field.trim()); field = ''; }
      else if (ch === '\n') { rows[rows.length - 1].push(field.trim()); field = ''; rows.push([]); }
      else if (ch !== '\r') field += ch;
   }
   rows[rows.length - 1].push(field.trim());
   return rows.slice(0, SHEET_MAX_ROWS + 1);
}

function myListSheetRows(){
   const roles = sheetColumnRoles();
   const sequence = [];
   let previousCategory = null;
   orderedMyList().forEach(({entry}) => {
      const category = categoryNameOf(sortIdOf(entry.key));
      if (category !== previousCategory) sequence.push({category});
      previousCategory = category;
      sequence.push({mark: cart[entry.key] ? 'V' : '', text: entry.text, category});
   });
   const targetLength = Math.ceil(sequence.length / SHEET_COLUMN_GROUPS);
   const groups = [[]];
   sequence.forEach(cell => {
      const current = groups[groups.length - 1];
      const isHeading = cell.text === undefined;
      const isFull = current.length >= targetLength || (isHeading && current.length >= targetLength - 1);
      if (isFull && current.length && groups.length < SHEET_COLUMN_GROUPS) {
         groups.push(isHeading ? [] : [{category: cell.category, isContinued: true}]);
      }
      groups[groups.length - 1].push(cell);
   });
   const cellsOf = cell => {
      if (!cell) return {inCart: '', text: ''};
      if (cell.text !== undefined) return {inCart: cell.mark, text: cell.text};
      const heading = {text: cell.category + (cell.isContinued ? SHEET_CATEGORY_CONTINUED : ''), isCategory: true};
      return {inCart: {text: '', isCategory: true}, text: heading};
   };
   const rowCount = Math.max(...groups.map(group => group.length)) + SHEET_EMPTY_ROWS_FOR_NEW_ITEMS;
   const header = roles.map(role => role === 'gap' ? '' : SHEET_HEADERS[role]);
   const body = Array.from({length: rowCount}, (_, rowIndex) => roles.map((role, columnIndex) => {
      if (role === 'gap') return '';
      const group = groups[Math.floor(columnIndex / SHEET_GROUP_LAYOUT.length)] || [];
      return cellsOf(group[rowIndex])[role];
   }));
   return [header].concat(body);
}

function isCategoryHeadingText(text){
   const plain = normalizeItemName(String(text).replace(BIDI_CONTROL_PATTERN, '').replace(/\(?\s*המשך\s*\)?\s*$/, ''));
   return Boolean(plain) && (plain === normalizeItemName('שונות') || CATEGORIES.some(category => normalizeItemName(category.name) === plain));
}

function downloadMyListSheet(){
   if (!myList.length) { toast('הרשימה שלי ריקה — אין מה להוריד'); return; }
   const url = URL.createObjectURL(buildWorkbookBlob(myListSheetRows()));
   const link = document.createElement('a');
   link.href = url;
   link.download = SHEET_FILE_NAME;
   document.body.appendChild(link);
   link.click();
   link.remove();
   setTimeout(() => URL.revokeObjectURL(url), 4000);
   toast(`הקובץ ${SHEET_FILE_NAME} ירד — ערכו אותו והעלו בחזרה`);
}

const normalizeSheetHeader = value => String(value || '').replace(/["'׳״\s]/g, '');

const isSheetMark = value => SHEET_TRUE_MARKS.has(String(value ?? '').trim());
const isSheetItemText = value => {
   const text = String(value ?? '').trim();
   return Boolean(text) && !isSheetMark(text) && !/^\d+([.,]\d+)?$/.test(text);
};

function nearestColumn(textIndex, matches){
   return [textIndex - 1, textIndex + 1, textIndex - 2, textIndex + 2].find(index => index >= 0 && matches(index)) ?? -1;
}

function locateSheetGroups(rows){
   const aliasesOf = role => SHEET_HEADER_ALIASES[role].map(normalizeSheetHeader);
   for (let r = 0; r < Math.min(rows.length, 10); r++) {
      const headers = rows[r].map(normalizeSheetHeader);
      const roleAt = index => Object.keys(SHEET_HEADER_ALIASES).find(role => aliasesOf(role).includes(headers[index]));
      const textColumns = headers.map((_, index) => index).filter(index => roleAt(index) === 'text');
      if (textColumns.length) {
         return {headerRow: r, groups: textColumns.map(text => ({
            text,
            inCart: nearestColumn(text, index => roleAt(index) === 'inCart'),
            qty: nearestColumn(text, index => roleAt(index) === 'qty')
         }))};
      }
   }
   const width = Math.max(0, ...rows.map(row => row.length));
   const countIn = (index, test) => rows.filter(row => test(row[index])).length;
   const textColumns = Array.from({length: width}, (_, index) => index)
      .filter(index => countIn(index, isSheetItemText) > 0 && countIn(index, isSheetItemText) >= countIn(index, isSheetMark));
   return {headerRow: -1, groups: textColumns.map(text => ({
      text,
      inCart: nearestColumn(text, index => !textColumns.includes(index) && countIn(index, isSheetMark) > 0),
      qty: -1
   }))};
}

function parseSheetQty(qtyValue){
   const qty = Math.round(parseFloat(String(qtyValue).replace(',', '.')));
   return Number.isFinite(qty) && qty > 0 ? Math.min(SHEET_MAX_QTY, qty) : 0;
}

function readSheetEntries(rows){
   const {headerRow, groups} = locateSheetGroups(rows);
   const body = rows.slice(headerRow + 1);
   const entries = groups.flatMap(group => body.map(row => {
      const cellOf = index => index === -1 ? '' : String(row[index] ?? '').trim();
      return {text: cellOf(group.text), isMarked: isSheetMark(cellOf(group.inCart)), qty: parseSheetQty(cellOf(group.qty))};
   }));
   return entries
      .filter(entry => isSheetItemText(entry.text) && !isCategoryHeadingText(entry.text))
      .map(entry => ({...entry, text: entry.text.replace(/\s+/g, ' ').trim().slice(0, 160)}));
}

const FUZZY_MIN_LENGTH = 4;

function editDistance(a, b){
   let previous = Array.from({length: b.length + 1}, (_, i) => i);
   for (let i = 1; i <= a.length; i++) {
      const current = [i];
      for (let j = 1; j <= b.length; j++) {
         current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      previous = current;
   }
   return previous[b.length];
}

function savedNamesIndex(){
   const keysByName = new Map();
   const addName = (name, key) => {
      const plain = normalizeItemName(name);
      if (!plain || !itemOf(key)) return;
      keysByName.set(plain, (keysByName.get(plain) || new Set()).add(key));
   };
   myList.forEach(entry => addName(entry.text, entry.key));
   Object.entries(noteMemory).forEach(([memoryKey, key]) => addName(memoryKey.slice(0, memoryKey.indexOf('|')), key));
   Object.entries(searchMemory).forEach(([memoryKey, keys]) => {
      if (Array.isArray(keys) && keys.length === 1) addName(memoryKey.slice(0, memoryKey.indexOf('|')), keys[0]);
   });
   return keysByName;
}

function closestSavedKey(plain, savedNames){
   if (plain.length < FUZZY_MIN_LENGTH) return null;
   const allowedDistance = Math.max(1, Math.floor(plain.length / 4));
   let bestDistance = Infinity, bestKeys = new Set();
   savedNames.forEach((keys, name) => {
      if (Math.abs(name.length - plain.length) > allowedDistance) return;
      const distance = editDistance(plain, name);
      if (distance < bestDistance) { bestDistance = distance; bestKeys = new Set(keys); }
      else if (distance === bestDistance) keys.forEach(key => bestKeys.add(key));
   });
   return bestDistance <= allowedDistance && bestKeys.size === 1 ? [...bestKeys][0] : null;
}

function resolveSheetRowKey(text, productKeyByName, savedNames){
   const plain = normalizeItemName(text);
   if (!plain) return null;
   if (productKeyByName.has(plain)) return productKeyByName.get(plain);
   const parsed = parseNoteLine(text);
   if (!parsed) return null;
   const remembered = noteMemory[parsed.memoryKey];
   if (remembered && itemOf(remembered)) return remembered;
   const searched = (searchMemory[parsed.memoryKey] || []).filter(key => itemOf(key));
   if (searched.length === 1) return searched[0];
   const options = findNoteCandidates(parsed.text);
   const myListKeys = new Set(myList.map(entry => entry.key));
   const savedOptions = options.filter(option => myListKeys.has(option.id) || searched.includes(option.id));
   if (savedOptions.length === 1) return savedOptions[0].id;
   if (options.length === 1) return options[0].id;
   const exact = options.filter(option => option.isExact);
   if (exact.length === 1) return exact[0].id;
   return closestSavedKey(normalizeItemName(parsed.text), savedNames);
}

function renderSheetReport(unresolvedUnmarked, unresolvedMarkedCount){
   const box = $('#noteSheetReport');
   if (!box) return;
   const hasReport = unresolvedUnmarked.length > 0 || unresolvedMarkedCount > 0;
   box.classList.toggle('hidden', !hasReport);
   box.innerHTML = [
      unresolvedMarkedCount ? `<p><b>${unresolvedMarkedCount} שורות מסומנות ב-V לא זוהו</b> ונכתבו בפתק למעלה. לחצו «הוספה לעגלה» כדי לבחור להן מוצר.</p>` : '',
      unresolvedUnmarked.length ? `<p class="mt-1"><b>לא מצאנו מוצר עבור ${unresolvedUnmarked.length} שורות</b>, והן לא נשמרו. כתבו אותן בפתק ובחרו מוצר, או תקנו את השם:</p>
         <ul class="mt-1 list-disc pr-5">${unresolvedUnmarked.map(text => `<li>${esc(text)}</li>`).join('')}</ul>` : ''
   ].join('');
}

const buildProductKeyByName = () => new Map(mergedList().map(item => [normalizeItemName(item.name), item.key]));

function applySheetEntries(sheetEntries, shouldReplaceList){
   if (!sheetEntries.length) { toast('לא נמצאו מוצרים — צריך עמודה בשם «מוצר»'); return false; }
   const productKeyByName = buildProductKeyByName();
   const savedNames = savedNamesIndex();
   const resolvedKeys = [];
   const unresolvedForNote = [];
   const unresolvedUnmarked = [];
   let addedToCart = 0, removedFromCart = 0;
   sheetEntries.forEach(row => {
      const key = resolveSheetRowKey(row.text, productKeyByName, savedNames);
      const isWanted = row.isMarked || row.qty > 0;
      if (!key) {
         if (isWanted) unresolvedForNote.push(row.qty > 1 ? `${row.qty} ${row.text}` : row.text);
         else unresolvedUnmarked.push(row.text);
         return;
      }
      rememberKeywordChoice(row.text, key);
      if (!resolvedKeys.includes(key)) resolvedKeys.push(key);
      if (isWanted) {
         if (!cart[key]) addedToCart++;
         cart[key] = Math.min(SHEET_MAX_QTY, row.qty || cart[key] || 1);
      } else if (shouldReplaceList && cart[key]) {
         delete cart[key];
         removedFromCart++;
      }
   });

   if (shouldReplaceList && resolvedKeys.length) myList = resolvedKeys.map(key => ({text: nameOf(key), key}));
   else resolvedKeys.forEach(key => { if (!myList.some(entry => entry.key === key)) myList.push({text: nameOf(key), key}); });
   saveMyList();

   if (unresolvedForNote.length) {
      const current = readNote().replace(/\s+$/, '');
      $('#noteText').value = (current ? current + '\n' : '') + unresolvedForNote.join('\n');
      saveNote();
   }

   persist();
   updateBadge();
   renderMyList();
   renderSheetReport(unresolvedUnmarked, unresolvedForNote.length);
   toast([
      `${resolvedKeys.length} מוצרים ${shouldReplaceList ? 'ברשימה שלי' : 'נשמרו ברשימה שלי'}`,
      addedToCart && `${addedToCart} נוספו לעגלה`,
      removedFromCart && `${removedFromCart} הוסרו מהעגלה`,
      unresolvedForNote.length && `${unresolvedForNote.length} נכתבו בפתק`,
      unresolvedUnmarked.length && `${unresolvedUnmarked.length} לא זוהו`
   ].filter(Boolean).join(' · '));
   return true;
}

function applySheetRows(rows){
   return applySheetEntries(readSheetEntries(rows), true);
}

let ocrLibraryPromise = null;
let isScanning = false;

function loadOcrLibrary(){
   if (window.Tesseract) return Promise.resolve(window.Tesseract);
   if (!ocrLibraryPromise) {
      ocrLibraryPromise = new Promise((resolve, reject) => {
         const script = document.createElement('script');
         script.src = OCR_SCRIPT_URL;
         script.crossOrigin = 'anonymous';
         script.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error('ocr-load'));
         script.onerror = () => { ocrLibraryPromise = null; script.remove(); reject(new Error('ocr-load')); };
         document.head.appendChild(script);
      });
   }
   return ocrLibraryPromise;
}

function parseScannedLines(text){
   const headerWords = new Set(Object.values(SHEET_HEADER_ALIASES).flat().map(normalizeSheetHeader));
   return String(text).split(/\r?\n/)
      .map(line => line.replace(BIDI_CONTROL_PATTERN, '').replace(/[|_\[\]{}<>=~«»"“”]+/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(line => /[א-ת]{2,}/.test(line))
      .map(line => ({isMarked: OCR_LINE_MARK_PATTERN.test(line) || OCR_GLUED_MARK_PATTERN.test(line), text: line.replace(OCR_LINE_MARK_PATTERN, ' ').replace(OCR_GLUED_MARK_PATTERN, '').trim()}))
      .filter(entry => entry.text && !headerWords.has(normalizeSheetHeader(entry.text)) && !isCategoryHeadingText(entry.text))
      .slice(0, SHEET_MAX_ROWS)
      .map(entry => ({...entry, qty: 0}));
}

const medianOf = values => values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)] || 0;

function splitLineIntoCells(lineWords){
   const words = lineWords
      .filter(word => word.text && word.text.trim() && word.bbox)
      .sort((a, b) => b.bbox.x1 - a.bbox.x1);
   if (!words.length) return [];
   const height = medianOf(words.map(word => word.bbox.y1 - word.bbox.y0)) || 1;
   const cells = [[words[0]]];
   for (let i = 1; i < words.length; i++) {
      const gap = words[i - 1].bbox.x0 - words[i].bbox.x1;
      if (gap > height * OCR_CELL_GAP_RATIO) cells.push([words[i]]);
      else cells[cells.length - 1].push(words[i]);
   }
   return cells.map(cellWords => ({
      text: cellWords.map(word => word.text.trim()).join(' '),
      right: cellWords[0].bbox.x1,
      top: Math.min(...cellWords.map(word => word.bbox.y0)),
      height
   }));
}

function parseScannedLayout(data){
   const lines = (data && data.lines) || [];
   if (!lines.length || !lines.some(line => line.words && line.words.length)) return null;
   const headerWords = new Set(SHEET_HEADER_ALIASES.text.map(normalizeSheetHeader));
   const isHeaderCell = cell => cell.text.replace(BIDI_CONTROL_PATTERN, '').split(/\s+/).some(word => headerWords.has(normalizeSheetHeader(word)));
   const items = [];
   lines.forEach(line => {
      let isPendingMark = false;
      const cells = splitLineIntoCells(line.words || []);
      if (cells.some(isHeaderCell)) return;
      cells.forEach(cell => {
         if (OCR_MARK_ONLY_PATTERN.test(cell.text)) { isPendingMark = true; return; }
         const [entry] = parseScannedLines(cell.text);
         if (entry) items.push({...entry, isMarked: entry.isMarked || isPendingMark, right: cell.right, top: cell.top, height: cell.height});
         isPendingMark = false;
      });
   });
   if (!items.length) return null;
   const tolerance = medianOf(items.map(item => item.height)) * OCR_COLUMN_TOLERANCE_RATIO;
   const columnEdges = [];
   items.slice().sort((a, b) => b.right - a.right).forEach(item => {
      const edge = columnEdges.find(x => Math.abs(x - item.right) <= tolerance);
      item.column = edge === undefined ? columnEdges.push(item.right) - 1 : columnEdges.indexOf(edge);
   });
   return items
      .sort((a, b) => (a.column - b.column) || (a.top - b.top))
      .map(({text, isMarked, qty}) => ({text, isMarked, qty}));
}

function setScanStatus(message){
   const status = $('#noteSheetScanStatus');
   status.textContent = message;
   status.classList.toggle('hidden', !message);
   $('#noteSheetScanBtn').disabled = Boolean(message);
   $('#noteSheetScanBtn').style.opacity = message ? '0.6' : '';
}

async function scanMyListImage(file){
   if (!file || isScanning) return;
   if (!/^image\//.test(file.type)) { toast('בחרו קובץ תמונה'); return; }
   isScanning = true;
   setScanStatus('טוען את מנוע הזיהוי…');
   let worker = null;
   try {
      const Tesseract = await loadOcrLibrary();
      worker = await Tesseract.createWorker(OCR_LANGUAGES, 1, {
         logger: progress => {
            if (progress.status === 'recognizing text') setScanStatus(`מזהה טקסט… ${Math.round(progress.progress * 100)}%`);
            else setScanStatus('מכין את הזיהוי…');
         }
      });
      const {data} = await worker.recognize(file);
      const entries = parseScannedLayout(data) || parseScannedLines(data.text);
      if (!entries.length) toast('לא זוהה טקסט בתמונה. נסו תמונה חדה, ישרה ומוארת יותר');
      else openScanReview(entries);
   } catch (err) {
      toast(err && err.message === 'ocr-load'
         ? 'לא הצלחנו לטעון את מנוע הסריקה — צריך חיבור לאינטרנט'
         : 'הסריקה נכשלה. נסו תמונה אחרת');
   } finally {
      if (worker) worker.terminate().catch(() => {});
      isScanning = false;
      setScanStatus('');
   }
}

function buildScanReviewModal(){
   const modal = document.createElement('div');
   modal.id = 'sheetScanModal';
   modal.className = 'hidden fixed inset-0 z-50 items-end sm:items-center justify-center p-3';
   modal.style.background = 'rgba(22,36,27,.55)';
   modal.setAttribute('role', 'dialog');
   modal.setAttribute('aria-modal', 'true');
   modal.setAttribute('aria-labelledby', 'sheetScanTitle');
   modal.innerHTML = `
      <div class="sheet w-full max-w-lg rounded-3xl bg-white p-4 flex flex-col" style="max-height:90vh">
         <h3 id="sheetScanTitle" class="display text-lg">מה זיהינו בתמונה</h3>
         <p class="mt-1 text-xs" style="color:var(--ink-soft)">שורה לכל מוצר. «V» בתחילת השורה מכניס את המוצר לעגלה. תקנו טעויות זיהוי לפני השמירה.</p>
         <label class="block mt-3 min-h-0 flex-1 flex">
            <span class="sr-only">המוצרים שזוהו</span>
            <textarea id="sheetScanText" rows="12" dir="rtl" spellcheck="false" class="w-full rounded-2xl border px-3 py-2 text-base bg-white leading-relaxed resize-y" style="border-color:var(--line)"></textarea>
         </label>
         <div class="mt-3 grid grid-cols-2 gap-2">
            <button id="sheetScanReplace" class="rounded-xl px-3 py-3 text-sm font-bold chip" style="background:var(--leaf);color:#fff">החלפת הרשימה שלי</button>
            <button id="sheetScanAppend" class="rounded-xl px-3 py-3 text-sm font-bold chip" style="background:var(--leaf-tint);color:var(--leaf-dark)">הוספה לרשימה</button>
            <button id="sheetScanCancel" class="col-span-2 rounded-xl px-3 py-2.5 text-sm font-bold chip bg-white border" style="border-color:var(--line)">ביטול</button>
         </div>
      </div>`;
   document.body.appendChild(modal);
   const closeScanReview = () => closeModal(modal);
   const confirmScanReview = shouldReplaceList => {
      const entries = parseScannedLines($('#sheetScanText').value);
      if (!entries.length) { toast('אין שורות לשמירה'); return; }
      if (shouldReplaceList && !confirm(`להחליף את כל הרשימה שלי ב-${entries.length} השורות האלה?`)) return;
      if (applySheetEntries(entries, shouldReplaceList)) closeScanReview();
   };
   $('#sheetScanReplace').addEventListener('click', () => confirmScanReview(true));
   $('#sheetScanAppend').addEventListener('click', () => confirmScanReview(false));
   $('#sheetScanCancel').addEventListener('click', closeScanReview);
   modal.addEventListener('click', e => { if (e.target === modal) closeScanReview(); });
   document.addEventListener('keydown', e => { if (e.key === 'Escape') closeScanReview(); });
}

function openScanReview(entries){
   const productKeyByName = buildProductKeyByName();
   const savedNames = savedNamesIndex();
   const reviewedEntries = entries.map(entry => {
      const key = resolveSheetRowKey(entry.text, productKeyByName, savedNames);
      return {...entry, text: key ? nameOf(key) : entry.text};
   });
   $('#sheetScanText').value = reviewedEntries.map(entry => (entry.isMarked ? 'V ' : '') + entry.text).join('\n');
   openModal($('#sheetScanModal'));
   $('#sheetScanText').focus();
}

async function uploadMyListSheet(file){
   if (!file) return;
   try {
      const isCsv = /\.csv$/i.test(file.name) || file.type === 'text/csv';
      const rows = isCsv ? readCsvRows(await file.text()) : await readXlsxRows(await file.arrayBuffer());
      applySheetRows(rows);
   } catch (err) {
      toast(err && err.message === 'unsupported-compression'
         ? 'הדפדפן הזה לא יודע לפתוח את קובץ האקסל. נסו דפדפן עדכני או שמרו כ-CSV'
         : 'לא הצלחנו לקרוא את הקובץ. העלו קובץ ‎.xlsx או ‎.csv');
   }
}

function myListSheetRowHTML(entry, index){
   const product = itemOf(entry.key);
   const qty = cart[entry.key] || 0;
   return `
      <tr style="${qty ? 'background:var(--leaf-tint)' : ''}">
         <td class="mylist-sheet-cell text-center">
            <input type="checkbox" class="mylist-sheet-check w-5 h-5 align-middle" data-i="${index}" ${qty ? 'checked' : ''} ${product ? '' : 'disabled'} aria-label="בעגלה: ${esc(entry.text)}" style="accent-color:var(--leaf)">
         </td>
         <td class="mylist-sheet-cell font-semibold">${esc(entry.text)}${product ? '' : ' <span class="text-[11px] font-normal" style="color:var(--ink-soft)">(לא במלאי)</span>'}</td>
         <td class="mylist-sheet-cell text-center">
            ${qty ? `<input type="number" inputmode="numeric" min="1" max="${SHEET_MAX_QTY}" value="${qty}" class="mylist-sheet-qty num w-14 rounded-md border px-1 py-0.5 text-center bg-white" data-i="${index}" aria-label="כמות: ${esc(entry.text)}" style="border-color:var(--line)">` : ''}
         </td>
      </tr>`;
}

function renderMyListSheet(orderedRows){
   const container = $('#myListSheet');
   if (!container) return;
   const isVisible = isMyListSheetView && orderedRows.length > 0;
   $('#myList').classList.toggle('hidden', isMyListSheetView);
   container.classList.toggle('hidden', !isVisible);
   const toggle = $('#myListViewToggle');
   if (toggle) {
      toggle.textContent = isMyListSheetView ? '▤ תצוגת כרטיסים' : '▦ תצוגת טבלה';
      toggle.setAttribute('aria-pressed', String(isMyListSheetView));
      toggle.classList.toggle('hidden', myList.length === 0);
   }
   if (!isVisible) { container.innerHTML = ''; return; }
   let lastCategoryId = null;
   const bodyRows = orderedRows.map(({entry, index}) => {
      const categoryId = categoryOfKey(entry.key);
      const heading = categoryId === lastCategoryId ? '' : `<tr><th colspan="3" class="mylist-sheet-cell text-right display text-sm" style="background:var(--field)">${esc(categoryNameOf(categoryId))}</th></tr>`;
      lastCategoryId = categoryId;
      return heading + myListSheetRowHTML(entry, index);
   }).join('');
   container.innerHTML = `
      <div class="overflow-x-auto rounded-2xl border bg-white" style="border-color:var(--line)">
         <table class="w-full text-sm border-collapse">
            <thead>
               <tr style="background:var(--leaf);color:#fff">
                  <th class="mylist-sheet-cell w-12 text-center">${SHEET_HEADERS.inCart}</th>
                  <th class="mylist-sheet-cell text-right">${SHEET_HEADERS.text}</th>
                  <th class="mylist-sheet-cell w-20 text-center">${SHEET_HEADERS.qty}</th>
               </tr>
            </thead>
            <tbody>${bodyRows}</tbody>
         </table>
      </div>`;
}

function injectMyListSheetStyles(){
   const style = document.createElement('style');
   style.textContent = '.mylist-sheet-cell{border:1px solid var(--line);padding:6px 8px;}';
   document.head.appendChild(style);
}

function bindMyListSheet(){
   injectMyListSheetStyles();
   $('#myListViewToggle').addEventListener('click', () => {
      isMyListSheetView = !isMyListSheetView;
      store.set(K_MY_LIST_VIEW, isMyListSheetView ? 'sheet' : 'cards');
      renderMyList();
   });
   $('#myListSheet').addEventListener('change', e => {
      const check = e.target.closest('.mylist-sheet-check');
      const qtyInput = e.target.closest('.mylist-sheet-qty');
      const entry = myList[+(check || qtyInput || {dataset: {}}).dataset.i];
      if (!entry || !itemOf(entry.key)) return;
      if (check) {
         setMyListCartQty(entry, check.checked ? Math.max(1, cart[entry.key] || 1) : 0);
         toast(check.checked ? `${entry.text} נוסף לעגלה` : `${entry.text} הוסר מהעגלה`);
         return;
      }
      const qty = Math.round(Number(qtyInput.value));
      setMyListCartQty(entry, Number.isFinite(qty) ? qty : cart[entry.key]);
   });
   $('#noteSheetDownloadBtn').addEventListener('click', downloadMyListSheet);
   $('#noteSheetUploadBtn').addEventListener('click', () => $('#noteSheetFile').click());
   $('#noteSheetFile').addEventListener('change', async e => {
      await uploadMyListSheet(e.target.files[0]);
      e.target.value = '';
   });
   buildScanReviewModal();
   $('#noteSheetScanBtn').addEventListener('click', () => $('#noteSheetImage').click());
   $('#noteSheetImage').addEventListener('change', async e => {
      await scanMyListImage(e.target.files[0]);
      e.target.value = '';
   });
}

bindMyListSheet();
