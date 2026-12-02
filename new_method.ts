  downloadDailyReport() {
    if (!this.filterStartDate) {
      this.notification.error('Please select a Start Date to download the report.');
      return;
    }
    const url = \production-reports/daily-report?date=\\;
    this.api.get<any[]>(url).subscribe({
      next: (data) => {
        if (!data || data.length === 0) {
          this.notification.info('No completed/dispatched jobs found for this date.');
          return;
        }

        // Calculate totals
        let totalCuttingLength = 0;
        data.forEach(row => {
          totalCuttingLength += parseFloat(row['TOTAL CUTTING LENGTH'] || '0');
        });

        // Prepare aoa (Array of Arrays)
        const aoa: any[][] = [];

        // Format Date to DD/MM/YYYY for the header
        const dateObj = new Date(this.filterStartDate);
        const formattedDate = dateObj.toLocaleDateString('en-GB'); // DD/MM/YYYY

        // Row 1: Headers
        aoa.push([
          'HINDUSTAN LASER', '', '', 
          'DATE', 
          formattedDate, '', 
          'DAILY PRODUCTION REPORT', '', '', '', '', '', '', '', ''
        ]);
        
        // Row 2: Empty (to be merged with Row 1)
        aoa.push(Array(15).fill(''));

        // Row 3: Column Headers
        aoa.push([
          'SR\nNO', 'JOB\nCARD NO', 'CUSTOMER NAME', 
          'THICK\nNESS', 'GRD', 'WIT\nH\nMAT\nERIA\nL', 'CUS\nTOM\nER\nMAT\nERIA\nL', 
          'CUTTING\nLENGTH', 'TOTA\nL\nSHEE\nT', 'TOTAL CUTTING LENGTH', 
          'OK\nQTY', 'NOT\nOK\nQTY', 'REA\nSON', 'OPERATOR\nNAME', 'SHIF\nT'
        ]);

        // Data Rows
        data.forEach((row, i) => {
          aoa.push([
            i + 1, // SR NO sequential
            row['JOB CARD NO'],
            row['CUSTOMER NAME'],
            row['THICK NESS'],
            row['GRD'],
            row['WITH MATERIAL'],
            row['CUS MATERIAL'],
            row['CUTTING LENGTH'],
            row['TOTAL SHEET'],
            parseFloat(row['TOTAL CUTTING LENGTH']).toFixed(2),
            row['OK QTY'],
            row['NOT OK QTY'],
            row['REASON'],
            row['OPERATOR NAME'],
            row['SHIFT']
          ]);
        });

        // Totals Row
        const totalRow = Array(15).fill('');
        totalRow[9] = totalCuttingLength.toFixed(2);
        aoa.push(totalRow);

        // Empty rows for spacing
        aoa.push(Array(15).fill(''));
        aoa.push(Array(15).fill(''));

        // Signatures Row
        const sigRow = Array(15).fill('');
        sigRow[0] = 'SUPERVISOR SIGN';
        sigRow[4] = 'REMARK :';
        sigRow[12] = 'DIRECTOR SIGN';
        aoa.push(sigRow);

        const ws = XLSX.utils.aoa_to_sheet(aoa);

        // Define Merges
        ws['!merges'] = [
          { s: { r: 0, c: 0 }, e: { r: 1, c: 2 } }, // HINDUSTAN LASER
          { s: { r: 0, c: 3 }, e: { r: 1, c: 3 } }, // DATE
          { s: { r: 0, c: 4 }, e: { r: 1, c: 5 } }, // Selected Date
          { s: { r: 0, c: 6 }, e: { r: 1, c: 14 } }, // DAILY PRODUCTION REPORT
        ];

        // Set column widths
        ws['!cols'] = [
          { wch: 6 },  // SR NO
          { wch: 15 }, // JOB CARD NO
          { wch: 35 }, // CUSTOMER NAME
          { wch: 8 },  // THICKNESS
          { wch: 6 },  // GRD
          { wch: 6 },  // WITH MATERIAL
          { wch: 6 },  // CUS MATERIAL
          { wch: 12 }, // CUTTING LENGTH
          { wch: 6 },  // TOTAL SHEET
          { wch: 22 }, // TOTAL CUTTING LENGTH
          { wch: 6 },  // OK QTY
          { wch: 6 },  // NOT OK QTY
          { wch: 10 }, // REASON
          { wch: 20 }, // OPERATOR NAME
          { wch: 6 }   // SHIFT
        ];

        // Enable text wrapping for the header row
        // (Note: full styling requires xlsx-js-style or Pro, but we can try to hint wrapping)
        
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Daily Production Report');
        XLSX.writeFile(wb, \Daily_Production_Report_\.xlsx\);
      },
      error: (err) => {
        this.notification.error('Failed to download report.');
      }
    });
  }
