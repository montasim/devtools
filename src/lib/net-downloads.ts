import { downloadText } from '@/lib/download';
import { csvFromRows } from '@/lib/file-formats';
import { fileNameFor } from '@/lib/shown-result';
import { reportText, type NetReport } from '@/tools/dev-net/report';

export const jsonDownload = (name: string, value: unknown) => ({
    label: 'JSON',
    onSelect: () =>
        downloadText(
            fileNameFor(name, 'json'),
            `${JSON.stringify(value, null, 2)}\n`,
            'application/json',
        ),
});

export const textDownload = (name: string, text: string, label = 'Text') => ({
    label,
    onSelect: () => downloadText(fileNameFor(name, 'txt'), `${text}\n`),
});

export const reportDownloads = (name: string, report: NetReport | undefined) =>
    report
        ? [
              textDownload(name, reportText(report)),
              {
                  label: 'CSV',
                  onSelect: () =>
                      downloadText(
                          fileNameFor(name, 'csv'),
                          `${csvFromRows([report.columns, ...report.rows])}\n`,
                          'text/csv',
                      ),
              },
              jsonDownload(name, report.data),
          ]
        : [{ label: 'Text' }, { label: 'CSV' }, { label: 'JSON' }];
