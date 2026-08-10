const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const { parsePackingList } = require('../services/dgParser');

const txtPath =
    process.argv[2] ||
    path.join(__dirname, '..', 'PKL_FN_DEG_0080110166_20260309.txt');
const xlsxPath =
    process.argv[3] ||
    path.join(__dirname, '..', '44-DOLCE GABABNA EXCEL DETAY.XLSX');

const text = fs.readFileSync(txtPath, 'utf8');
const parsed = parsePackingList(text);

const wb = xlsx.readFile(xlsxPath);
const sheet = wb.Sheets[wb.SheetNames[0]];
const expected = xlsx.utils
    .sheet_to_json(sheet, { defval: '' })
    .map((r) => ({
        palet_no: String(r['PALET NO']).trim(),
        referans: String(r.REFERANS).trim(),
        adet: Number(r.ADET)
    }));

function bagKey(r) {
    return `${r.palet_no}|${r.referans}|${r.adet}`;
}

function toBag(rows) {
    const m = new Map();
    for (const r of rows) {
        const k = bagKey(r);
        m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
}

const parsedBag = toBag(parsed);
const expectedBag = toBag(expected);
const onlyParsed = [];
const onlyExpected = [];

for (const [k, v] of parsedBag) {
    const d = v - (expectedBag.get(k) || 0);
    if (d > 0) onlyParsed.push([k, d]);
}
for (const [k, v] of expectedBag) {
    const d = v - (parsedBag.get(k) || 0);
    if (d > 0) onlyExpected.push([k, d]);
}

let orderDiffs = 0;
const max = Math.max(parsed.length, expected.length);
for (let i = 0; i < max; i++) {
    const a = parsed[i];
    const b = expected[i];
    if (
        !a ||
        !b ||
        a.palet_no !== b.palet_no ||
        a.referans !== b.referans ||
        a.adet !== b.adet
    ) {
        orderDiffs += 1;
    }
}

console.log(`Parsed: ${parsed.length} | Expected: ${expected.length}`);
console.log(`Multiset farkı — parsed-only: ${onlyParsed.length}, expected-only: ${onlyExpected.length}`);
console.log(`Sıra farkı: ${orderDiffs} satır`);

if (onlyParsed.length || onlyExpected.length) {
    console.log('onlyParsed', onlyParsed.slice(0, 10));
    console.log('onlyExpected', onlyExpected.slice(0, 10));
    process.exit(1);
}

console.log('OK: içerik birebir (PDF sırası; örnek Excel sırası farklı olabilir)');
process.exit(0);
