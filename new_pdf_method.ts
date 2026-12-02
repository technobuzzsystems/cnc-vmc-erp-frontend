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

        let totalCuttingLength = 0;
        const bodyData = data.map((row, i) => {
          totalCuttingLength += parseFloat(row['TOTAL CUTTING LENGTH'] || '0');
          return [
            i + 1,
            row['JOB CARD NO'],
            row['CUSTOMER NAME'],
            row['THICK NESS'],
            row['GRD'],
            row['WITH MATERIAL'],
            row['CUS MATERIAL'],
            row['CUTTING LENGTH'],
            row['TOTAL SHEET'],
            parseFloat(row['TOTAL CUTTING LENGTH'] || '0').toFixed(2),
            row['OK QTY'],
            row['NOT OK QTY'],
            row['REASON'],
            row['OPERATOR NAME'],
            row['SHIFT']
          ];
        });

        // Totals Row
        const totalRow = Array(15).fill('');
        totalRow[9] = totalCuttingLength.toFixed(2);
        bodyData.push(totalRow);

        import('jspdf').then(({ jsPDF }) => {
          import('jspdf-autotable').then(() => {
            const doc = new jsPDF('landscape', 'pt', 'a4');

            const dateObj = new Date(this.filterStartDate);
            const formattedDate = dateObj.toLocaleDateString('en-GB');

            (doc as any).autoTable({
              head: [
                [
                  { content: 'HINDUSTAN LASER', colSpan: 3, styles: { halign: 'center', fontStyle: 'bold' } },
                  { content: 'DATE', styles: { halign: 'center', fontStyle: 'bold' } },
                  { content: formattedDate, colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } },
                  { content: 'DAILY PRODUCTION REPORT', colSpan: 9, styles: { halign: 'center', fontStyle: 'bold' } }
                ],
                [
                  'SR\nNO', 'JOB CARD NO', 'CUSTOMER NAME', 
                  'THICK\nNESS', 'GRD', 'WITH\nMATERIAL', 'CUS\nMATERIAL', 
                  'CUTTING\nLENGTH', 'TOTAL\nSHEET', 'TOTAL CUTTING LENGTH', 
                  'OK\nQTY', 'NOT OK\nQTY', 'REASON', 'OPERATOR NAME', 'SHIFT'
                ]
              ],
              body: bodyData,
              theme: 'grid',
              styles: { fontSize: 8, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.5 },
              headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', valign: 'middle' },
              columnStyles: {
                2: { cellWidth: 100 }, // CUSTOMER NAME
                1: { cellWidth: 50 },  // JOB CARD NO
                9: { halign: 'right' }, // TOTAL CUTTING LENGTH
              },
              margin: { top: 20, left: 20, right: 20 },
              willDrawCell: function (data: any) {
                // If it's the totals row (last row of body) and not the total column
                if (data.section === 'body' && data.row.index === bodyData.length - 1) {
                  data.cell.styles.fontStyle = 'bold';
                  data.cell.styles.fillColor = [240, 240, 240];
                }
              },
              didDrawPage: function (data: any) {
                // Draw signatures at the bottom
                const finalY = data.cursor.y + 30;
                doc.setFontSize(10);
                doc.setFont('helvetica', 'bold');
                doc.text('SUPERVISOR SIGN', 40, finalY);
                doc.text('REMARK :', doc.internal.pageSize.getWidth() / 2 - 20, finalY);
                doc.text('DIRECTOR SIGN', doc.internal.pageSize.getWidth() - 120, finalY);
              }
            });

            doc.save(\Daily_Production_Report_\.pdf\);
          });
        });
      },
      error: (err) => {
        this.notification.error('Failed to download report.');
      }
    });
  }
