import {
    DOCUMENT_KINDS,
    documentSpec,
    documentTask,
    hasItemDate,
    hasPrices,
    hasShipping,
    hasTax,
} from '@/features/business/specs';
import type { TaskId, ToolId } from '@/features/json/tasks/registry';
import type { Guide } from '../guides';

export const tools: Partial<Record<ToolId, Guide>> = {};
export const tasks: Partial<Record<TaskId, Guide>> = Object.fromEntries(
    DOCUMENT_KINDS.map((kind) => {
        const spec = documentSpec(kind);
        const guide: Guide = {
            intro: spec.description,
            steps: [
                {
                    title: 'Fill in the details',
                    target: 'business-details',
                    body: 'Enter a document number and both parties’ details. Check the document date and enter the deadline or reference if shown. Needed, at the top of the form, counts the five things a document must have, and any that are still empty turn amber once you start.',
                },
                {
                    title: 'Add the items',
                    target: 'business-items',
                    body:
                        kind === 'packing'
                            ? 'Describe each item and set its shipping quantity.'
                            : kind === 'timesheet'
                              ? 'Enter the work, date, hours and hourly rate for each time entry.'
                              : kind === 'expense'
                                ? 'Describe each expense and set its amount. Add the original date and category if needed.'
                                : 'Describe each item and enter the quantity and unit price. Add more rows with Add item.',
                },
                {
                    title: 'Review and download',
                    target: 'business-preview',
                    body: 'Check the preview and choose Download for PDF, HTML or plain text. Scripts outside the direct PDF font coverage open the print dialog with your browser’s fonts. Save and Share store a read-only text copy.',
                },
            ],
            settings: [
                { name: 'Document number', about: 'Enter your own identifier for the document.' },
                { name: spec.date, about: 'Choose the main date printed on the document.' },
                {
                    name: spec.from,
                    about: 'Enter the sender’s name and any address or contact information to print.',
                },
                {
                    name: spec.to,
                    about: 'Enter the recipient’s name and any address or contact information to print.',
                },
                ...(spec.deadline
                    ? [
                          {
                              name: spec.deadline,
                              about: 'Optionally choose a date on or after the document date.',
                          },
                      ]
                    : []),
                ...(spec.reference
                    ? [
                          {
                              name: spec.reference,
                              about:
                                  kind === 'credit'
                                      ? 'Enter the number of the invoice being credited.'
                                      : 'Optionally provide a reference to print with the document.',
                          },
                      ]
                    : []),
                {
                    name: 'Template',
                    about: 'In the bar at the top: Clean, or Classic with serif type. The preview, PDF and HTML follow it.',
                },
                ...(hasPrices(kind)
                    ? [{ name: 'Currency', about: 'Set the currency used for all amounts.' }]
                    : []),
                {
                    name: 'Paper',
                    about: 'A4 or Letter, for the PDF and for printing. The status bar shows what is still needed and the total.',
                },
                {
                    name: 'Description',
                    about: 'Name or describe the goods, work, or expense for each row.',
                },
                ...(hasItemDate(kind)
                    ? [
                          {
                              name: 'Item date',
                              about: 'Add the date this expense or work entry took place.',
                          },
                      ]
                    : []),
                ...(kind === 'expense'
                    ? [
                          { name: 'Category', about: 'Label the expense by type.' },
                          { name: 'Amount', about: 'Enter the expense amount for reimbursement.' },
                      ]
                    : [
                          {
                              name: kind === 'timesheet' ? 'Hours' : 'Quantity',
                              about: 'Enter the number of units or hours for the row.',
                          },
                      ]),
                ...(hasPrices(kind) && kind !== 'expense'
                    ? [
                          {
                              name: kind === 'timesheet' ? 'Hourly rate' : 'Unit price',
                              about: 'Enter a price per hour or unit. The preview multiplies it by the quantity.',
                          },
                      ]
                    : []),
                ...(hasTax(kind)
                    ? [
                          {
                              name: 'Discount (%)',
                              about: 'Apply a discount to the subtotal before adding tax.',
                          },
                          {
                              name: 'Tax (%)',
                              about: 'Enter your applicable rate. It applies to the subtotal after discount.',
                          },
                      ]
                    : []),
                ...(hasShipping(kind)
                    ? [{ name: 'Shipping', about: 'Enter the shipping amount to add after tax.' }]
                    : []),
                {
                    name: 'Notes',
                    about: 'Add instructions or other details to print below the items.',
                },
            ],
            tips: [
                'Review dates, prices and names before exporting. The editor calculates in your browser.',
            ],
        };
        return [documentTask(kind), guide];
    }),
);
