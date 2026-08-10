const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { parsePackingList } = require('../services/dgParser');

const inputPath =
    process.argv[2] ||
    path.join(__dirname, '..', 'PKL_FN_DEG_0080110166_20260309.txt');

let text;
if (inputPath.toLowerCase().endsWith('.pdf')) {
    text = execSync(`pdftotext -layout "${inputPath}" -`, { encoding: 'utf8' });
} else {
    text = fs.readFileSync(inputPath, 'utf8');
}

const rows = parsePackingList(text);

console.log('PALET NO\tREFERANS\tADET');
for (const row of rows) {
    console.log(`${row.palet_no}\t${row.referans}\t${row.adet}`);
}
console.log(`\nToplam: ${rows.length} satır`);
