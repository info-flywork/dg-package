/**
 * Dolce & Gabbana (GXO / DGB) packing list metnini (pdftotext -layout) parse eder.
 *
 * Çıktı sütunları:
 *  - PALET NO  → örn. CDEG0000012643 / PDEG0000135010
 *  - REFERANS  → Item kodu (P9LB1002, I30208450000, …)
 *  - ADET      → Tot.Pz değeri
 *
 * Sayfa kırılınca Pallet satırı tekrar etmez; current pallet state korunur.
 * Bazı satırlarda açıklama Tot.Pz ile yapışık veya bir sonraki satıra taşar.
 */

/**
 * @param {string} text pdftotext -layout çıktısı
 * @returns {{ palet_no: string, referans: string, adet: number }[]}
 */
function parsePackingList(text) {
    const lines = text.split('\n').map((l) => l.replace(/\u00a0/g, ' '));
    const products = [];
    let currentPallet = null;
    let inSummary = false;

    // CDEG… / PDEG… — "Tot.Pallet: 20" gibi özet satırlarını yakalamaz
    const palletRe = /^\s*Pallet:\s*((?:C|P)DEG\d+)\b/i;
    // Tek satır: Item: <kod> … Tot.Pz: <adet> …
    const itemInlineRe =
        /^\s*Item:\s*(\S+)\s+.+?\s*T(?:ot)?\.Pz:\s*(\d+)\s*(?:Batch:|$)/i;
    // Açıklama taşmış: Item: <kod> … Tot.Pz:   (adet sonraki satırda)
    const itemSplitRe = /^\s*Item:\s*(\S+)\s+.*?\s*T(?:ot)?\.Pz:\s*$/i;
    // Taşan satır: … <adet> Batch:
    const continuationRe = /(\d+)\s+Batch:/i;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) continue;

        if (/^\*{5,}\s*SUMMARY\b/i.test(line) || /^\s*SUMMARY\s*$/i.test(line)) {
            inSummary = true;
            continue;
        }
        if (inSummary) continue;

        const palletMatch = line.match(palletRe);
        if (palletMatch) {
            currentPallet = palletMatch[1].toUpperCase();
            continue;
        }

        if (!currentPallet) continue;

        const inline = line.match(itemInlineRe);
        if (inline) {
            products.push({
                palet_no: currentPallet,
                referans: inline[1].trim(),
                adet: parseInt(inline[2], 10)
            });
            continue;
        }

        const split = line.match(itemSplitRe);
        if (split) {
            const next = lines[i + 1] || '';
            const cont = next.match(continuationRe);
            if (cont) {
                products.push({
                    palet_no: currentPallet,
                    referans: split[1].trim(),
                    adet: parseInt(cont[1], 10)
                });
                i += 1;
            }
        }
    }

    return products;
}

module.exports = {
    parsePackingList
};
