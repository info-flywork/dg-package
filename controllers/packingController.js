const path = require('path');
const os = require('os');
const fs = require('fs').promises;
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);
const xlsx = require('xlsx');

const storageService = require('../services/storageService');
const { parsePackingList } = require('../services/dgParser');

exports.convertPackingList = async (req, res) => {
    let tempPdfPath = null;
    let tempTxtPath = null;

    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Lütfen bir dosya yükleyin' });
        }

        console.log('İşlem başlıyor...');
        const originalName = req.file.originalname;

        console.log(`1. ${originalName} yükleniyor...`);
        const inputCdnUrl = await storageService.uploadToCDN(
            req.file.buffer,
            originalName
        );

        console.log('2. PDF yerel diske yazılıyor...');
        const tempFileName = `dg_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        tempPdfPath = path.join(os.tmpdir(), `${tempFileName}.pdf`);
        tempTxtPath = path.join(os.tmpdir(), `${tempFileName}.txt`);
        await fs.writeFile(tempPdfPath, req.file.buffer);

        console.log('3. pdftotext -layout ile metne çevriliyor...');
        await execPromise(`pdftotext -layout "${tempPdfPath}" "${tempTxtPath}"`);

        console.log('4. Metin parse ediliyor...');
        const pdfText = await fs.readFile(tempTxtPath, 'utf8');
        let parsedJsonData = parsePackingList(pdfText);

        // -layout çıktısı poppler sürümüne göre değişebiliyor (sütunlar ayrı
        // satırlara bölünebiliyor). Sonuç boşsa içerik sırasını koruyan -raw ile dene.
        if (parsedJsonData.length === 0) {
            console.log('4b. -layout ile satır bulunamadı, pdftotext -raw deneniyor...');
            await execPromise(`pdftotext -raw "${tempPdfPath}" "${tempTxtPath}"`);
            const rawText = await fs.readFile(tempTxtPath, 'utf8');
            parsedJsonData = parsePackingList(rawText);
        }

        console.log(`5. Excel oluşturuluyor (${parsedJsonData.length} satır)...`);
        const formattedDataForExcel = parsedJsonData.map((item) => ({
            'PALET NO': item.palet_no,
            REFERANS: item.referans,
            ADET: item.adet
        }));

        const worksheet = xlsx.utils.json_to_sheet(formattedDataForExcel, {
            header: ['PALET NO', 'REFERANS', 'ADET']
        });
        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, worksheet, 'Paket_Listesi');
        const excelBuffer = xlsx.write(workbook, {
            type: 'buffer',
            bookType: 'xlsx'
        });

        const outputFileName = `${path.parse(originalName).name}_analysis.xlsx`;
        console.log(`6. Sonuç yükleniyor: ${outputFileName}`);
        const outputCdnUrl = await storageService.uploadToCDN(
            excelBuffer,
            outputFileName
        );

        res.status(200).json({
            success: true,
            message: 'Dönüştürme başarılı',
            input_url: inputCdnUrl,
            xlsx_url: outputCdnUrl,
            file_name: outputFileName,
            row_count: parsedJsonData.length,
            data: parsedJsonData
        });
    } catch (error) {
        console.error('Controller hatası:', error.message);
        res.status(500).json({
            success: false,
            error: 'İşlem sırasında bir hata oluştu: ' + error.message
        });
    } finally {
        if (tempPdfPath) await fs.unlink(tempPdfPath).catch(() => {});
        if (tempTxtPath) await fs.unlink(tempTxtPath).catch(() => {});
    }
};
