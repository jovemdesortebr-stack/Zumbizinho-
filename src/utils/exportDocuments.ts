import {
  AlignmentType,
  convertMillimetersToTwip,
  Document,
  Header,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  TextRun,
} from 'docx';
import { jsPDF } from 'jspdf';
import type { SchoolworkData, SummaryData } from '../types';

export interface AbntMarginsMm {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

export const DEFAULT_ABNT_MARGINS_MM: AbntMarginsMm = {
  top: 30,
  left: 30,
  right: 20,
  bottom: 20,
};

function safeFilename(title: string, fallback: string): string {
  const cleaned = (title || fallback)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60);
  return cleaned || fallback;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatDatePtBr(value: unknown): string {
  try {
    let date: Date;
    if (value && typeof value === 'object' && 'toDate' in value) {
      date = (value as { toDate: () => Date }).toDate();
    } else if (value instanceof Date) {
      date = value;
    } else {
      date = new Date();
    }
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return 'Recente';
  }
}

export function summaryToPlainText(summary: SummaryData): string {
  const parts: string[] = [
    summary.title.toUpperCase(),
    '',
    'INTRODUÇÃO',
    summary.introduction,
    '',
    'PRINCIPAIS PONTOS',
    ...summary.keyPoints.map((pt) => `• ${pt}`),
    '',
    'DESENVOLVIMENTO',
    summary.development,
    '',
    'CONCLUSÃO',
    summary.conclusion,
  ];
  if (summary.keywords.length > 0) {
    parts.push('', `Palavras-chave: ${summary.keywords.join(', ')}`);
  }
  return parts.join('\n');
}

export function schoolworkToPlainText(work: SchoolworkData): string {
  const parts: string[] = [];
  if (work.institutionName) parts.push(work.institutionName.toUpperCase());
  if (work.studentName) parts.push(work.studentName);
  parts.push('', work.title.toUpperCase());
  if (work.subject) parts.push(`Disciplina: ${work.subject}`);
  if (work.teacherName) parts.push(`Professor(a): ${work.teacherName}`);
  if (work.city || work.year) parts.push(`${work.city}${work.city && work.year ? ' - ' : ''}${work.year}`);
  parts.push('', '1. INTRODUÇÃO', work.introduction, '');

  work.sections.forEach((sec, idx) => {
    parts.push(`${idx + 2}. ${sec.heading.toUpperCase()}`, sec.content, '');
  });

  if (work.keyConcepts.length > 0) {
    parts.push('PRINCIPAIS CONCEITOS');
    work.keyConcepts.forEach((c) => {
      parts.push(`• ${c.term}: ${c.explanation}`);
    });
    parts.push('');
  }

  parts.push('CONCLUSÃO', work.conclusion);

  if (work.references.length > 0) {
    parts.push('', 'REFERÊNCIAS BIBLIOGRÁFICAS', ...work.references);
  }

  return parts.join('\n');
}

export function exportSummaryToPdf(summary: SummaryData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 20;
  const contentWidth = pageWidth - marginX * 2;
  let y = 20;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }
  };

  // Header brand bar
  doc.setFillColor(43, 20, 80);
  doc.rect(marginX, y, contentWidth, 1.8, 'F');
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(101, 163, 13);
  doc.text('ZUMBIZINHO — RESUMO DO LABORATÓRIO', marginX, y);
  y += 7;

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(summary.title, contentWidth) as string[];
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 7.5 + 2;

  // Metadata
  const levelMap: Record<string, string> = {
    fundamental: 'Ensino Fundamental',
    medio: 'Ensino Médio',
    superior: 'Ensino Superior',
  };
  const sizeMap: Record<string, string> = {
    short: 'Curto',
    medium: 'Médio',
    detailed: 'Detalhado',
  };
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${levelMap[summary.levelOption] || 'Ensino Médio'} · Tamanho ${sizeMap[summary.sizeOption] || 'Médio'} · ${formatDatePtBr(summary.createdAt)}`,
    marginX,
    y
  );
  y += 8;

  const writeSectionHeading = (heading: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 31, 61);
    doc.text(heading, marginX, y);
    y += 6;
  };

  const writeParagraphs = (text: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59);
    const paragraphs = text.split(/\n+/).filter((p) => p.trim().length > 0);
    for (const para of paragraphs) {
      const lines = doc.splitTextToSize(para.trim(), contentWidth) as string[];
      for (const line of lines) {
        ensureSpace(6);
        doc.text(line, marginX, y);
        y += 5.3;
      }
      y += 2.5;
    }
  };

  if (summary.introduction) {
    writeSectionHeading('Introdução');
    writeParagraphs(summary.introduction);
    y += 2;
  }

  if (summary.keyPoints.length > 0) {
    writeSectionHeading('Principais Pontos');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59);
    for (const pt of summary.keyPoints) {
      const lines = doc.splitTextToSize(`• ${pt}`, contentWidth - 3) as string[];
      for (const line of lines) {
        ensureSpace(6);
        doc.text(line, marginX + 2, y);
        y += 5.2;
      }
      y += 1.5;
    }
    y += 3;
  }

  if (summary.development) {
    writeSectionHeading('Desenvolvimento');
    writeParagraphs(summary.development);
    y += 2;
  }

  if (summary.conclusion) {
    writeSectionHeading('Conclusão');
    writeParagraphs(summary.conclusion);
    y += 2;
  }

  if (summary.keywords.length > 0) {
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 31, 61);
    const kwLine = `Palavras-chave: ${summary.keywords.join(' · ')}`;
    const kwLines = doc.splitTextToSize(kwLine, contentWidth) as string[];
    doc.text(kwLines, marginX, y);
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 10, { align: 'right' });
  }

  doc.save(`${safeFilename(summary.title, 'resumo_resumia')}.pdf`);
}

export function exportSchoolworkToPdf(
  work: SchoolworkData,
  margins: AbntMarginsMm = DEFAULT_ABNT_MARGINS_MM,
  includePageNumbers = true
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const pdfFont = work.fontFamily === 'Times New Roman' ? 'times' : 'helvetica';
  const bodySize = work.abntFormatted ? 12 : 11.5;
  const lineHeightMm = bodySize * 0.3528 * 1.5; // 1.5 spacing in mm
  const contentWidth = pageWidth - margins.left - margins.right;
  const centerX = margins.left + contentWidth / 2;

  // --- COVER PAGE (CAPA) ---
  doc.setFont(pdfFont, 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);

  let coverY = margins.top + 4;
  if (work.institutionName) {
    const instLines = doc.splitTextToSize(work.institutionName.toUpperCase(), contentWidth) as string[];
    doc.text(instLines, centerX, coverY, { align: 'center' });
    coverY += instLines.length * 6 + 14;
  } else {
    coverY += 20;
  }

  if (work.studentName) {
    doc.setFont(pdfFont, 'normal');
    doc.setFontSize(12);
    const stuLines = doc.splitTextToSize(work.studentName.toUpperCase(), contentWidth) as string[];
    doc.text(stuLines, centerX, coverY, { align: 'center' });
  }

  // Title in middle of cover
  doc.setFont(pdfFont, 'bold');
  doc.setFontSize(14);
  const titleLines = doc.splitTextToSize(work.title.toUpperCase(), contentWidth) as string[];
  let titleY = 128 - (titleLines.length * 6) / 2;
  doc.text(titleLines, centerX, titleY, { align: 'center' });
  titleY += titleLines.length * 7 + 8;

  doc.setFont(pdfFont, 'normal');
  doc.setFontSize(11);
  if (work.subject) {
    doc.text(`Disciplina: ${work.subject}`, centerX, titleY, { align: 'center' });
    titleY += 6;
  }
  if (work.teacherName) {
    doc.text(`Professor(a): ${work.teacherName}`, centerX, titleY, { align: 'center' });
  }

  // Bottom City & Year
  doc.setFont(pdfFont, 'normal');
  doc.setFontSize(12);
  const bottomY = pageHeight - margins.bottom - 10;
  if (work.city) {
    doc.text(work.city.toUpperCase(), centerX, bottomY - 6, { align: 'center' });
  }
  if (work.year) {
    doc.text(work.year, centerX, bottomY, { align: 'center' });
  }

  // --- CONTENT PAGES ---
  doc.addPage();
  let y = margins.top;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - margins.bottom) {
      doc.addPage();
      y = margins.top;
    }
  };

  const writeSectionTitle = (title: string) => {
    ensureSpace(14);
    doc.setFont(pdfFont, 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(title.toUpperCase(), margins.left, y);
    y += lineHeightMm * 1.3;
  };

  const writeBody = (text: string) => {
    doc.setFont(pdfFont, 'normal');
    doc.setFontSize(bodySize);
    doc.setTextColor(15, 23, 42);
    const paragraphs = text.split(/\n+/).filter((p) => p.trim().length > 0);
    for (const para of paragraphs) {
      const lines = doc.splitTextToSize(para.trim(), contentWidth) as string[];
      lines.forEach((line, idx) => {
        ensureSpace(lineHeightMm + 1);
        const isLastLine = idx === lines.length - 1;
        if (work.abntFormatted && !isLastLine && lines.length > 1) {
          doc.text(line, margins.left, y, { maxWidth: contentWidth, align: 'justify' });
        } else {
          doc.text(line, margins.left, y);
        }
        y += lineHeightMm;
      });
      y += lineHeightMm * 0.45;
    }
  };

  let sectionNum = 1;
  if (work.introduction) {
    writeSectionTitle(`${sectionNum}. Introdução`);
    writeBody(work.introduction);
    y += 3;
    sectionNum++;
  }

  for (const sec of work.sections) {
    writeSectionTitle(`${sectionNum}. ${sec.heading}`);
    writeBody(sec.content);
    y += 3;
    sectionNum++;
  }

  if (work.keyConcepts.length > 0) {
    writeSectionTitle(`${sectionNum}. Principais Conceitos`);
    for (const concept of work.keyConcepts) {
      ensureSpace(lineHeightMm * 2);
      doc.setFont(pdfFont, 'bold');
      doc.setFontSize(bodySize);
      doc.text(`${concept.term}:`, margins.left, y);
      y += lineHeightMm;
      writeBody(concept.explanation);
    }
    y += 3;
    sectionNum++;
  }

  if (work.conclusion) {
    writeSectionTitle(`${sectionNum}. Conclusão`);
    writeBody(work.conclusion);
    y += 3;
  }

  if (work.references.length > 0) {
    writeSectionTitle('Referências Bibliográficas');
    doc.setFont(pdfFont, 'normal');
    doc.setFontSize(bodySize);
    for (const ref of work.references) {
      const lines = doc.splitTextToSize(ref, contentWidth) as string[];
      for (const line of lines) {
        ensureSpace(lineHeightMm + 1);
        doc.text(line, margins.left, y);
        y += lineHeightMm;
      }
      y += 2;
    }
  }

  // Page numbering on content pages (ABNT: top-right, starting from page 2)
  if (includePageNumbers) {
    const totalPages = doc.getNumberOfPages();
    for (let p = 2; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont(pdfFont, 'normal');
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105);
      doc.text(String(p), pageWidth - margins.right, Math.max(12, margins.top - 10), {
        align: 'right',
      });
    }
  }

  doc.save(`${safeFilename(work.title, 'trabalho_resumia')}.pdf`);
}

export async function exportSchoolworkToDocx(
  work: SchoolworkData,
  margins: AbntMarginsMm = DEFAULT_ABNT_MARGINS_MM,
  includePageNumbers = true
): Promise<void> {
  const fontName = work.fontFamily === 'Times New Roman' ? 'Times New Roman' : 'Arial';
  const bodyFontSizeHalfPt = work.abntFormatted ? 24 : 23; // 24 half-pt = 12pt
  const lineSpacing = work.abntFormatted ? 360 : 300; // 360 = 1.5x line spacing
  const bodyAlign = work.abntFormatted ? AlignmentType.JUSTIFIED : AlignmentType.LEFT;

  const pageSizeA4 = {
    width: convertMillimetersToTwip(210),
    height: convertMillimetersToTwip(297),
  };
  const pageMargins = {
    top: convertMillimetersToTwip(margins.top),
    left: convertMillimetersToTwip(margins.left),
    right: convertMillimetersToTwip(margins.right),
    bottom: convertMillimetersToTwip(margins.bottom),
  };

  const coverChildren: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: (work.institutionName || '').toUpperCase(),
          font: fontName,
          size: 24,
          bold: true,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 2400 },
      children: [
        new TextRun({
          text: (work.studentName || '').toUpperCase(),
          font: fontName,
          size: 24,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: work.title.toUpperCase(),
          font: fontName,
          size: 28,
          bold: true,
        }),
      ],
    }),
    ...(work.subject
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: `Disciplina: ${work.subject}`,
                font: fontName,
                size: 22,
              }),
            ],
          }),
        ]
      : []),
    ...(work.teacherName
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 2800 },
            children: [
              new TextRun({
                text: `Professor(a): ${work.teacherName}`,
                font: fontName,
                size: 22,
              }),
            ],
          }),
        ]
      : [
          new Paragraph({
            spacing: { after: 2800 },
            children: [],
          }),
        ]),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: (work.city || '').toUpperCase(),
          font: fontName,
          size: 24,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: work.year || '',
          font: fontName,
          size: 24,
        }),
        new PageBreak(),
      ],
    }),
  ];

  const bodyChildren: Paragraph[] = [];

  const pushHeading = (title: string) => {
    bodyChildren.push(
      new Paragraph({
        spacing: { before: 320, after: 160, line: lineSpacing },
        children: [
          new TextRun({
            text: title.toUpperCase(),
            font: fontName,
            size: bodyFontSizeHalfPt,
            bold: true,
          }),
        ],
      })
    );
  };

  const pushText = (text: string) => {
    const paragraphs = text.split(/\n+/).filter((p) => p.trim().length > 0);
    for (const para of paragraphs) {
      bodyChildren.push(
        new Paragraph({
          alignment: bodyAlign,
          spacing: { after: 160, line: lineSpacing },
          indent: work.abntFormatted ? { firstLine: convertMillimetersToTwip(12.5) } : undefined,
          children: [
            new TextRun({
              text: para.trim(),
              font: fontName,
              size: bodyFontSizeHalfPt,
            }),
          ],
        })
      );
    }
  };

  let secIdx = 1;
  if (work.introduction) {
    pushHeading(`${secIdx}. Introdução`);
    pushText(work.introduction);
    secIdx++;
  }

  for (const sec of work.sections) {
    pushHeading(`${secIdx}. ${sec.heading}`);
    pushText(sec.content);
    secIdx++;
  }

  if (work.keyConcepts.length > 0) {
    pushHeading(`${secIdx}. Principais Conceitos`);
    for (const c of work.keyConcepts) {
      bodyChildren.push(
        new Paragraph({
          alignment: bodyAlign,
          spacing: { after: 140, line: lineSpacing },
          children: [
            new TextRun({
              text: `${c.term}: `,
              font: fontName,
              size: bodyFontSizeHalfPt,
              bold: true,
            }),
            new TextRun({
              text: c.explanation,
              font: fontName,
              size: bodyFontSizeHalfPt,
            }),
          ],
        })
      );
    }
    secIdx++;
  }

  if (work.conclusion) {
    pushHeading(`${secIdx}. Conclusão`);
    pushText(work.conclusion);
  }

  if (work.references.length > 0) {
    pushHeading('Referências Bibliográficas');
    for (const ref of work.references) {
      bodyChildren.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { after: 160, line: 240 },
          children: [
            new TextRun({
              text: ref,
              font: fontName,
              size: bodyFontSizeHalfPt,
            }),
          ],
        })
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: pageSizeA4,
            margin: pageMargins,
          },
        },
        children: coverChildren,
      },
      {
        properties: {
          page: {
            size: pageSizeA4,
            margin: pageMargins,
          },
        },
        headers: includePageNumbers
          ? {
              default: new Header({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        children: [PageNumber.CURRENT],
                        font: fontName,
                        size: 20,
                      }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,
        children: bodyChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `${safeFilename(work.title, 'trabalho_resumia')}.docx`);
}
