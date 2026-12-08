"use client";

import { jsPDF } from "jspdf";
import { Button } from "@/components/ui";

export type ReportRow = {
  subject: string;
  classwork: number | null;
  exam: number | null;
  total: number;
  comment: string;
};

export type ReportData = {
  studentName: string;
  className: string;
  schoolName: string;
  areaLabel: string;
  term: string;
  year: number;
  rows: ReportRow[];
  average: number | null;
  attendance: { present: number; absent: number; late: number; excused: number };
};

/** Generates a real, downloadable PDF in the browser — no print dialog needed. */
export function ReportCardPdf({ report }: { report: ReportData }) {
  async function download() {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const ink: [number, number, number] = [32, 36, 74];
    const grape: [number, number, number] = [124, 92, 255];
    const mint: [number, number, number] = [46, 196, 166];
    const sunshine: [number, number, number] = [255, 201, 60];

    // Playful branded header with the official Jokpe EduTrk logo.
    let logo: string | null = null;
    try {
      const response = await fetch("/brand/jokpe-logo-print.png");
      if (response.ok) {
        const blob = await response.blob();
        logo = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }
    } catch {
      // A missing logo must never stop a report card from downloading.
    }

    doc.setFillColor(...grape);
    doc.roundedRect(14, 14, 182, 30, 6, 6, "F");
    if (logo) {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(18, 17, 38, 24, 3, 3, "F");
      doc.addImage(logo, "PNG", 19, 18, 36, 22);
    }
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.text("JOKPE EDUTRK", 61, 25);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("Learn Together, Beyond Your School", 61, 32);
    doc.text("Official Report Card", 61, 38);

    // Learner identity.
    doc.setTextColor(...ink);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text(doc.splitTextToSize(report.studentName, 150), 16, 55);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Class: ${report.className}`, 16, 63);
    doc.text(`School: ${report.schoolName}`, 16, 68);
    doc.text(`Area: ${report.areaLabel}`, 16, 73);
    doc.text(`Term: ${report.term}   Year: ${report.year}`, 125, 63);

    // Results table.
    let y = 84;
    doc.setFillColor(...sunshine);
    doc.roundedRect(14, y, 182, 9, 3, 3, "F");
    doc.setTextColor(...ink);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("SUBJECT", 18, y + 6);
    doc.text("CW 30%", 96, y + 6);
    doc.text("EXAM 70%", 122, y + 6);
    doc.text("TOTAL", 151, y + 6);
    doc.text("COMMENT", 170, y + 6);
    y += 9;

    doc.setFont("helvetica", "normal");
    report.rows.forEach((row, index) => {
      if (index % 2 === 0) {
        doc.setFillColor(247, 247, 252);
        doc.rect(14, y, 182, 9, "F");
      }
      doc.setTextColor(...ink);
      doc.setFontSize(9.5);
      doc.text(doc.splitTextToSize(row.subject, 72)[0], 18, y + 6);
      doc.text(row.classwork === null ? "-" : `${row.classwork}`, 98, y + 6);
      doc.text(row.exam === null ? "-" : `${row.exam}`, 124, y + 6);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...mint);
      doc.text(`${row.total}%`, 152, y + 6);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...ink);
      doc.text(doc.splitTextToSize(row.comment, 34)[0], 170, y + 6);
      y += 9;
    });

    // Summary panel.
    y = Math.max(y + 8, 190);
    doc.setFillColor(...mint);
    doc.roundedRect(14, y, 182, 26, 5, 5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(`Average: ${report.average === null ? "-" : `${report.average.toFixed(1)}%`}`, 22, y + 10);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    const att = report.attendance;
    doc.text(
      `Attendance - Present: ${att.present}   Absent: ${att.absent}   Late: ${att.late}   Excused: ${att.excused}`,
      22,
      y + 19
    );

    doc.setTextColor(120, 120, 140);
    doc.setFontSize(8);
    doc.text(`Generated ${new Date().toLocaleDateString("en-GB")} - JOKPE EDUTRK Ghana`, 16, 286);
    doc.text("Classwork 30% + Exam 70% = Total", 150, 286);

    const safe = report.studentName.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    doc.save(`report-card-${safe}-${report.term.toLowerCase()}-${report.year}.pdf`);
  }

  return (
    <Button type="button" tone="grape" onClick={download}>
      📄 Download report card PDF
    </Button>
  );
}
