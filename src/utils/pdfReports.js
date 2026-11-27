import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
const EMPTY_STATE_MESSAGE = "No sensor readings available. Please enter sensor values manually.";
const DEFAULT_THRESHOLDS = {
  pirWarningMin: 30,
  pirCriticalMin: 70,
  acousticWarningMin: 55,
  acousticCriticalMin: 80,
  vibrationWarningMin: 30,
  vibrationCriticalMin: 70
};
function addPageFooters(doc, label) {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `${label}  |  Page ${i} of ${totalPages}`,
      14,
      doc.internal.pageSize.getHeight() - 8
    );
  }
}
function drawHeaderBand(doc, title, line1, line2) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(11, 16, 29);
  doc.rect(0, 0, pageWidth, 32, "F");
  doc.setTextColor(34, 211, 238);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15.5);
  doc.text(title, 14, 14);
  doc.setTextColor(203, 213, 225);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.2);
  doc.text(line1, 14, 21);
  doc.text(line2, 14, 26.5);
}
function exportSpecificAnalyticsPdf(data, options) {
  const { focus, dateFrom, dateTo } = options;
  const th = options.thresholds ?? DEFAULT_THRESHOLDS;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const generatedAt = (/* @__PURE__ */ new Date()).toLocaleString();
  const dateRangeLabel = dateFrom || dateTo ? `${dateFrom || "Start"} to ${dateTo || "Present"}` : "All Recorded Dates";
  const focusMeta = {
    full: {
      title: "EdgeGuard AI — Full Analytics Report",
      slug: "full-analytics",
      subtitle: "Complete Operational Summary, Sensor Activation, Reliability & Timeline"
    },
    pir: {
      title: "EdgeGuard AI — PIR Motion Sensor Report",
      slug: "pir-motion-sensor",
      subtitle: "Specific Modality Report: PIR Infrared Motion Channel"
    },
    acoustic: {
      title: "EdgeGuard AI — Acoustic Sensor Report",
      slug: "acoustic-sensor",
      subtitle: "Specific Modality Report: Acoustic Sound Pressure (dB) Channel"
    },
    vibration: {
      title: "EdgeGuard AI — Piezo Vibration Sensor Report",
      slug: "piezo-vibration-sensor",
      subtitle: "Specific Modality Report: Piezo Structural Vibration Channel"
    },
    timeline: {
      title: "EdgeGuard AI — Threat Score & Timeline Report",
      slug: "threat-timeline",
      subtitle: "Specific Chronological Risk Score & Confidence Log"
    }
  };
  const meta = focusMeta[focus];
  drawHeaderBand(
    doc,
    meta.title,
    `Generated: ${generatedAt}  |  Scope: ${meta.subtitle}`,
    `Filter Range: ${dateRangeLabel}  |  Total Analyzed Submissions: ${data.totalAnalyzedEvents}`
  );
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9.5);
  const noteLines = doc.splitTextToSize(data.evaluationNote, pageWidth - 28);
  doc.text(noteLines, 14, 40);
  let currentY = 42 + noteLines.length * 4.5;
  if (focus === "pir" || focus === "acoustic" || focus === "vibration") {
    const sensorLabelMap = {
      pir: "PIR Motion",
      acoustic: "Acoustic",
      vibration: "Piezo Vibration"
    };
    const targetName = sensorLabelMap[focus];
    const activationRow = data.sensorActivationFrequency.find((r) => r.sensor === targetName);
    const reliabilityRow = data.reliabilityComparison.find((r) => r.sensor === targetName);
    const thresholdRules = focus === "pir" ? {
      unit: "%",
      range: "0 - 100 %",
      normal: `< ${th.pirWarningMin}%`,
      warning: `${th.pirWarningMin}% to ${(th.pirCriticalMin - 0.1).toFixed(1)}%`,
      critical: `>= ${th.pirCriticalMin}%`
    } : focus === "acoustic" ? {
      unit: "dB",
      range: "0 - 140 dB",
      normal: `< ${th.acousticWarningMin} dB`,
      warning: `${th.acousticWarningMin} to ${(th.acousticCriticalMin - 0.1).toFixed(1)} dB`,
      critical: `>= ${th.acousticCriticalMin} dB`
    } : {
      unit: "%",
      range: "0 - 100 %",
      normal: `< ${th.vibrationWarningMin}%`,
      warning: `${th.vibrationWarningMin}% to ${(th.vibrationCriticalMin - 0.1).toFixed(1)}%`,
      critical: `>= ${th.vibrationCriticalMin}%`
    };
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`1. ${targetName} Channel Performance & Thresholds`, 14, currentY);
    autoTable(doc, {
      startY: currentY + 3,
      head: [["Parameter", "Value"]],
      body: [
        ["Sensor Modality", targetName],
        ["Allowed Measurement Range", thresholdRules.range],
        ["Normal Operating Threshold", thresholdRules.normal],
        ["Warning Threshold Band", thresholdRules.warning],
        ["Critical Threshold Band", thresholdRules.critical],
        ["Total Submissions Analyzed", String(data.totalAnalyzedEvents)],
        ["Warning / Critical Triggers", String(activationRow?.triggered ?? 0)],
        ["Normal Readings", String(activationRow?.nominal ?? 0)],
        ["Configured Sensor Reliability", `${reliabilityRow?.configuredReliability ?? 0}%`],
        ["Average Multimodal Fusion Share", `${reliabilityRow?.avgContribution ?? 0}%`]
      ],
      theme: "grid",
      headStyles: { fillColor: [14, 116, 144], textColor: 255, fontSize: 9 },
      styles: { fontSize: 9, cellPadding: 2.8 },
      margin: { left: 14, right: 14 }
    });
    currentY = (doc.lastAutoTable?.finalY ?? currentY + 75) + 9;
    if (data.totalAnalyzedEvents === 0) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text(EMPTY_STATE_MESSAGE, 14, currentY + 4);
    } else {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text("2. Associated Submission Outcomes in Selected Window", 14, currentY);
      autoTable(doc, {
        startY: currentY + 3,
        head: [["Time", "Event Code", "Overall Status", "Classification", "Threat Score", "Confidence"]],
        body: data.scoreTrends.map((row) => [
          row.time,
          row.eventCode,
          row.overallStatus,
          row.classification,
          `${row.threatScore}/100`,
          `${row.confidence}%`
        ]),
        theme: "striped",
        headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 8.5 },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        margin: { left: 14, right: 14 }
      });
    }
  } else if (focus === "timeline") {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text("1. Chronological Threat Score & Confidence Log", 14, currentY);
    if (data.totalAnalyzedEvents === 0) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text(EMPTY_STATE_MESSAGE, 14, currentY + 8);
    } else {
      autoTable(doc, {
        startY: currentY + 3,
        head: [["Time", "Event Code", "Overall Status", "Classification", "Threat Score", "Confidence"]],
        body: data.scoreTrends.map((row) => [
          row.time,
          row.eventCode,
          row.overallStatus,
          row.classification,
          `${row.threatScore}/100`,
          `${row.confidence}%`
        ]),
        theme: "grid",
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
        styles: { fontSize: 8.5, cellPadding: 2.6 },
        margin: { left: 14, right: 14 }
      });
    }
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text("1. Operational Status & Fusion Severity Summary", 14, currentY);
    autoTable(doc, {
      startY: currentY + 3,
      head: [["Metric", "Count", "Details"]],
      body: [
        ["Total Analyzed Submissions", String(data.totalAnalyzedEvents), "Persisted real-time sensor records"],
        [
          "Normal Submissions",
          String(data.statusSummary.normal),
          `Fusion Safe: ${data.severitySummary.safe} | Low Risk: ${data.severitySummary.lowRisk}`
        ],
        [
          "Warning Submissions",
          String(data.statusSummary.warning),
          `Fusion Suspicious: ${data.severitySummary.suspicious}`
        ],
        [
          "Critical Submissions",
          String(data.statusSummary.critical),
          `Fusion Critical: ${data.severitySummary.critical}`
        ],
        [
          "Damped Single-Sensor Spikes",
          String(data.dampedFalseAlarmCount),
          "Single-channel anomalies suppressed from escalation"
        ]
      ],
      theme: "grid",
      headStyles: { fillColor: [14, 116, 144], textColor: 255, fontSize: 9 },
      styles: { fontSize: 9, cellPadding: 2.8 },
      margin: { left: 14, right: 14 }
    });
    currentY = (doc.lastAutoTable?.finalY ?? currentY + 45) + 9;
    if (data.totalAnalyzedEvents === 0) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text(EMPTY_STATE_MESSAGE, 14, currentY + 4);
    } else {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text("2. Sensor Activation Frequency", 14, currentY);
      autoTable(doc, {
        startY: currentY + 3,
        head: [["Sensor Modality", "Warning / Critical Triggers", "Normal Readings"]],
        body: data.sensorActivationFrequency.map((row) => [
          row.sensor,
          String(row.triggered),
          String(row.nominal)
        ]),
        theme: "striped",
        headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 9 },
        styles: { fontSize: 9, cellPadding: 2.8 },
        margin: { left: 14, right: 14 }
      });
      currentY = (doc.lastAutoTable?.finalY ?? currentY + 35) + 9;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text("3. Sensor Reliability vs. Average Fusion Contribution", 14, currentY);
      autoTable(doc, {
        startY: currentY + 3,
        head: [["Sensor Modality", "Configured Reliability (%)", "Avg Fusion Contribution (%)"]],
        body: data.reliabilityComparison.map((row) => [
          row.sensor,
          `${row.configuredReliability}%`,
          `${row.avgContribution}%`
        ]),
        theme: "striped",
        headStyles: { fillColor: [91, 33, 182], textColor: 255, fontSize: 9 },
        styles: { fontSize: 9, cellPadding: 2.8 },
        margin: { left: 14, right: 14 }
      });
      currentY = (doc.lastAutoTable?.finalY ?? currentY + 35) + 9;
      if (currentY > 235) {
        doc.addPage();
        currentY = 18;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text("4. Chronological Submission & Threat Score History", 14, currentY);
      autoTable(doc, {
        startY: currentY + 3,
        head: [["Time", "Event Code", "Overall Status", "Classification", "Threat Score", "Confidence"]],
        body: data.scoreTrends.map((row) => [
          row.time,
          row.eventCode,
          row.overallStatus,
          row.classification,
          `${row.threatScore}/100`,
          `${row.confidence}%`
        ]),
        theme: "grid",
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        margin: { left: 14, right: 14 }
      });
    }
  }
  addPageFooters(doc, meta.title);
  const fileSuffix = dateFrom || dateTo ? `_${dateFrom || "start"}_${dateTo || "now"}` : "";
  doc.save(`edgeguard-${meta.slug}${fileSuffix}.pdf`);
}
function exportSingleEventPdf(event) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const { analysis, reading } = event;
  const overallStatus = analysis.overallStatus ?? event.overallStatus ?? "Normal";
  drawHeaderBand(
    doc,
    `EdgeGuard AI — Submission Report (${event.eventCode})`,
    `Recorded: ${new Date(event.timestamp).toLocaleString()}  |  Generated: ${(/* @__PURE__ */ new Date()).toLocaleString()}`,
    `Device: ${reading.deviceId}  |  Zone: ${reading.zone || "Default"}  |  Source: ${event.source}`
  );
  let currentY = 40;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("1. Specific Submission Summary", 14, currentY);
  autoTable(doc, {
    startY: currentY + 3,
    head: [["Field", "Value"]],
    body: [
      ["Event Code", event.eventCode],
      ["Submission ID", event.submissionId || reading.submissionId || event.id],
      ["Device ID / Zone", `${reading.deviceId} · ${reading.zone || "Perimeter Entry Zone A"}`],
      ["Input Source", event.source],
      ["Overall Operational Status", overallStatus],
      ["Fusion Classification", analysis.classification],
      ["Threat Score", `${analysis.threatScore} / 100`],
      ["Detection Confidence", `${analysis.confidence}%`],
      ["Temporal Correlation", `${Math.round(analysis.temporalCorrelationFactor * 100)}% (${analysis.correlatedWithinWindow ? "Coincident" : "Uncorrelated"})`],
      ["False-Alarm Damping", analysis.falseAlarmDamped ? `Yes (${analysis.dampingReason || "Single-sensor spike"})` : "No"],
      ["Record Workflow Status", event.status]
    ],
    theme: "grid",
    headStyles: { fillColor: [14, 116, 144], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.8, cellPadding: 2.5 },
    margin: { left: 14, right: 14 }
  });
  currentY = (doc.lastAutoTable?.finalY ?? currentY + 75) + 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("2. Per-Sensor Threshold Evaluations", 14, currentY);
  const evalRows = analysis.sensorEvaluations && analysis.sensorEvaluations.length > 0 ? analysis.sensorEvaluations.map((ev) => [
    ev.sensorName,
    `${ev.enteredValue} ${ev.unit}`,
    ev.status,
    `Warn >= ${ev.warningThreshold}${ev.unit} / Crit >= ${ev.criticalThreshold}${ev.unit}`,
    ev.analysis,
    ev.recommendedAction
  ]) : [
    ["PIR Motion", `${reading.pir.intensity} %`, reading.pir.status, "-", "Recorded reading", "-"],
    ["Acoustic Sound", `${reading.acoustic.decibels} dB`, reading.acoustic.status, "-", "Recorded reading", "-"],
    ["Piezo Vibration", `${reading.vibration.intensity} %`, reading.vibration.status, "-", "Recorded reading", "-"]
  ];
  autoTable(doc, {
    startY: currentY + 3,
    head: [["Sensor", "Reading", "Status", "Thresholds", "Analysis", "Recommended Action"]],
    body: evalRows,
    theme: "striped",
    headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2.2 },
    margin: { left: 14, right: 14 }
  });
  currentY = (doc.lastAutoTable?.finalY ?? currentY + 45) + 8;
  if (currentY > 225) {
    doc.addPage();
    currentY = 18;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("3. Multimodal Fusion Contributions", 14, currentY);
  autoTable(doc, {
    startY: currentY + 3,
    head: [["Sensor Modality", "Raw Reading", "Reliability", "Weighted Points", "Share (%)", "Activated"]],
    body: analysis.contributions.map((c) => [
      c.sensor,
      c.rawReading,
      `${Math.round(c.reliabilityFactor * 100)}%`,
      String(c.weightedScore),
      `${c.percentageShare}%`,
      c.activated ? "Yes" : "No"
    ]),
    theme: "striped",
    headStyles: { fillColor: [91, 33, 182], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.4 },
    margin: { left: 14, right: 14 }
  });
  currentY = (doc.lastAutoTable?.finalY ?? currentY + 35) + 8;
  if (currentY > 235) {
    doc.addPage();
    currentY = 18;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("4. Decision Explanation, Evidence & Recommended Action", 14, currentY);
  currentY += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const expLines = doc.splitTextToSize(`Explanation: ${analysis.explanation}`, pageWidth - 28);
  doc.text(expLines, 14, currentY);
  currentY += expLines.length * 4.5 + 3;
  const actLines = doc.splitTextToSize(`Recommended Action: ${analysis.recommendedAction}`, pageWidth - 28);
  doc.text(actLines, 14, currentY);
  currentY += actLines.length * 4.5 + 3;
  if (reading.notes) {
    const noteLines = doc.splitTextToSize(`Operator Notes: ${reading.notes}`, pageWidth - 28);
    doc.text(noteLines, 14, currentY);
    currentY += noteLines.length * 4.5 + 3;
  }
  if (analysis.evidence.length > 0) {
    const evText = `Supporting Evidence: ${analysis.evidence.join(" | ")}`;
    const evLines = doc.splitTextToSize(evText, pageWidth - 28);
    doc.text(evLines, 14, currentY);
    currentY += evLines.length * 4.5 + 3;
  }
  if (event.aiBriefing) {
    const aiLines = doc.splitTextToSize(`AI Incident Briefing: ${event.aiBriefing}`, pageWidth - 28);
    doc.text(aiLines, 14, currentY);
  }
  addPageFooters(doc, `EdgeGuard AI Submission Report (${event.eventCode})`);
  doc.save(`edgeguard-${event.eventCode.toLowerCase()}.pdf`);
}
function exportSecurityReportPdf(report) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  drawHeaderBand(
    doc,
    `EdgeGuard AI — Security Report (${report.reportCode})`,
    `Generated: ${(/* @__PURE__ */ new Date()).toLocaleString()}  |  Recorded: ${new Date(report.timestamp).toLocaleString()}`,
    `Zone: ${report.securityZone}  |  Type: ${report.reportType}  |  Ref: ${report.sourceRefCode}`
  );
  let currentY = 40;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("1. Report Identity & Security Context", 14, currentY);
  autoTable(doc, {
    startY: currentY + 3,
    head: [["Report Field", "Recorded Value"]],
    body: [
      ["1. Report ID", report.reportCode],
      ["2. Date & Time", new Date(report.timestamp).toLocaleString()],
      ["3. Security Zone & Location", `${report.securityZone}${report.location ? ` · ${report.location}` : ""}`],
      ["Source Reference", report.sourceRefCode],
      ["Report Type", report.reportType],
      [
        "4. Sensor Readings",
        report.sensorReadingsSummary ? `PIR ${report.sensorReadingsSummary.pirIntensity}% (${report.sensorReadingsSummary.pirMotionDetected ? "Motion Yes" : "Motion No"}), Acoustic ${report.sensorReadingsSummary.acousticDb} dB (${report.sensorReadingsSummary.acousticClassification}), Vibration ${report.sensorReadingsSummary.vibrationIntensity}% (${report.sensorReadingsSummary.vibrationTampering ? "Tamper Yes" : "Tamper No"})` : "No sensor context attached"
      ],
      [
        "5. Sensor Availability",
        report.sensorAvailability ? `PIR: ${report.sensorAvailability.pir} | Acoustic: ${report.sensorAvailability.acoustic} | Vibration: ${report.sensorAvailability.vibration} (${report.sensorAvailability.healthyCount}/3 Online/Healthy)` : "N/A"
      ],
      ["7. Fusion Result", report.fusionResult ?? "N/A"],
      ["8. Threat Score", report.threatScore !== null && report.threatScore !== void 0 ? `${report.threatScore} / 100` : "N/A"],
      ["9. Threat Classification", report.threatClassification ?? "N/A"],
      [
        "10. Face Verification Result",
        report.faceVerificationResult ? `${report.faceVerificationResult}${report.matchedUserName ? ` (${report.matchedUserName})` : ""}${report.similarityScore !== null && report.similarityScore !== void 0 ? ` · Similarity ${report.similarityScore}%` : ""}` : "Not part of standalone sensor run"
      ],
      [
        "11. Eye-Liveness Result",
        report.eyeLivenessResult ? `${report.eyeLivenessResult}${report.blinkCount !== null && report.blinkCount !== void 0 ? ` (${report.blinkCount} blink(s) observed)` : ""}` : "Not part of standalone sensor run"
      ],
      ["12. Access Decision", report.accessDecision ?? "N/A"]
    ],
    theme: "grid",
    headStyles: { fillColor: [14, 116, 144], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.6, cellPadding: 2.4 },
    margin: { left: 14, right: 14 }
  });
  currentY = (doc.lastAutoTable?.finalY ?? currentY + 95) + 8;
  if (report.individualSensorAnalysis && report.individualSensorAnalysis.length > 0) {
    if (currentY > 225) {
      doc.addPage();
      currentY = 18;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text("2. Individual Sensor Threshold Analysis (Field 6)", 14, currentY);
    autoTable(doc, {
      startY: currentY + 3,
      head: [["Sensor", "Reading", "Health", "Status", "Analysis"]],
      body: report.individualSensorAnalysis.map((s) => [
        s.sensorName,
        `${s.enteredValue} ${s.unit}`,
        s.channelHealth,
        s.status,
        s.analysis
      ]),
      theme: "striped",
      headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 8.2, cellPadding: 2.3 },
      margin: { left: 14, right: 14 }
    });
    currentY = (doc.lastAutoTable?.finalY ?? currentY + 45) + 8;
  }
  if (currentY > 240) {
    doc.addPage();
    currentY = 18;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("3. Security Explanation & Recommended Action (Fields 13 & 14)", 14, currentY);
  currentY += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const expLines = doc.splitTextToSize(`13. Explanation: ${report.explanation}`, pageWidth - 28);
  doc.text(expLines, 14, currentY);
  currentY += expLines.length * 4.5 + 3;
  const actLines = doc.splitTextToSize(`14. Recommended Action: ${report.recommendedAction}`, pageWidth - 28);
  doc.text(actLines, 14, currentY);
  addPageFooters(doc, `EdgeGuard AI Security Report (${report.reportCode})`);
  doc.save(`edgeguard-${report.reportCode.toLowerCase()}.pdf`);
}
function exportAdminReportPdf(data) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const rangeLabel = data?.dateRange?.dateFrom || data?.dateRange?.dateTo ? `${data.dateRange.dateFrom || "Start"} to ${data.dateRange.dateTo || "Present"}` : "All Recorded Dates";
  const gran = String(data?.granularity || "daily").toUpperCase();
  drawHeaderBand(
    doc,
    "EdgeGuard AI — Centralized Admin Security & Platform Report",
    `Generated: ${(/* @__PURE__ */ new Date()).toLocaleString()}  |  Granularity: ${gran}`,
    `Filter Window: ${rangeLabel}  |  Platform-Wide Authentic MongoDB Telemetry`
  );
  const s = data?.summary || {};
  let currentY = 38;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("1. Platform Summary Metrics", 14, currentY);
  autoTable(doc, {
    startY: currentY + 3,
    head: [["Metric", "Count", "Scope"]],
    body: [
      ["User Registrations", String(s.registrations ?? 0), "Registered operator & admin accounts"],
      ["Active Registered Devices", String(s.activeDevices ?? 0), "Edge sensor hardware nodes"],
      ["Security Events Processed", String(s.events ?? 0), "Multimodal fusion telemetry"],
      ["Security Alerts Generated", String(s.alerts ?? 0), `Critical Incidents: ${s.criticalIncidents ?? 0} | Resolved: ${s.resolvedAlerts ?? 0}`],
      ["Access Control Attempts", String(s.accessAttempts ?? 0), `Granted: ${s.accessGranted ?? 0} | Denied: ${s.accessDenied ?? 0}`],
      ["Security Reports Archived", String(s.securityReports ?? 0), "MongoDB audit reports"]
    ],
    theme: "grid",
    headStyles: { fillColor: [14, 116, 144], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.8, cellPadding: 2.5 },
    margin: { left: 14, right: 14 }
  });
  currentY = (doc.lastAutoTable?.finalY ?? currentY + 55) + 8;
  const series = Array.isArray(data?.timeSeries) ? data.timeSeries : [];
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`2. Chronological Platform Breakdown (${gran})`, 14, currentY);
  if (series.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text("No records matched the selected date range.", 14, currentY + 6);
    currentY += 14;
  } else {
    autoTable(doc, {
      startY: currentY + 3,
      head: [["Period", "Registrations", "Events", "Alerts", "Critical", "Granted", "Denied"]],
      body: series.map((r) => [
        r.period,
        String(r.registrations),
        String(r.events),
        String(r.alerts),
        String(r.criticalIncidents),
        String(r.accessGranted),
        String(r.accessDenied)
      ]),
      theme: "striped",
      headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 8.3, cellPadding: 2.3 },
      margin: { left: 14, right: 14 }
    });
    currentY = (doc.lastAutoTable?.finalY ?? currentY + 40) + 8;
  }
  const devices = Array.isArray(data?.devicePerformance) ? data.devicePerformance : [];
  if (devices.length > 0) {
    if (currentY > 230) {
      doc.addPage();
      currentY = 18;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text("3. Device Activity & Threat Performance", 14, currentY);
    autoTable(doc, {
      startY: currentY + 3,
      head: [["Device ID", "Name", "Zone", "Status", "Events", "Alerts", "Avg Threat"]],
      body: devices.map((d) => [
        d.deviceId,
        d.name,
        d.zone,
        d.status,
        String(d.eventCount),
        String(d.alertCount),
        `${d.avgThreatScore}/100`
      ]),
      theme: "grid",
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 8.3, cellPadding: 2.3 },
      margin: { left: 14, right: 14 }
    });
  }
  addPageFooters(doc, `EdgeGuard AI Admin Platform Report (${gran})`);
  doc.save(`edgeguard-admin-report-${gran.toLowerCase()}.pdf`);
}
export {
  exportAdminReportPdf,
  exportSecurityReportPdf,
  exportSingleEventPdf,
  exportSpecificAnalyticsPdf
};
