import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import express from "express";
import jwt from "jsonwebtoken";
import { MongoClient, ObjectId } from "mongodb";
import { WebSocket, WebSocketServer } from "ws";

try {
  if (typeof process.loadEnvFile === "function" && fs.existsSync(".env")) {
    process.loadEnvFile(".env");
  }
} catch {
  // Ignore missing or malformed .env
}
const PORT = Number(process.env.PORT || 3e3);
const SPRING_TARGET = (process.env.VITE_BACKEND_URL || "http://localhost:8080").replace(/\/+$/, "");
const START_TIME = Date.now();
const PRIMARY_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "vijaysrivenkat2105@gmail.com").trim().toLowerCase();
function isPrimaryAdminEmail(email) {
  return String(email || "").trim().toLowerCase() === PRIMARY_ADMIN_EMAIL;
}
function resolveSingleAdminRole(email) {
  return isPrimaryAdminEmail(email) ? "ADMIN" : "OPERATOR";
}
function createDefaultUserPreferences() {
  return {
    theme: "dark",
    notifications: {
      securityNotifications: true,
      accessNotifications: true,
      alertNotifications: true,
      emailNotifications: false
    },
    region: {
      language: "en-US",
      dateFormat: "YYYY-MM-DD",
      timeZone: "UTC"
    }
  };
}
function normalizeUserPreferences(raw) {
  const def = createDefaultUserPreferences();
  const theme = raw?.theme === "light" || raw?.theme === "dark" || raw?.theme === "system" ? raw.theme : def.theme;
  const language = raw?.region?.language && ["en-US", "en-GB", "ta-IN", "hi-IN", "es-ES", "fr-FR", "de-DE"].includes(raw.region.language) ? raw.region.language : def.region.language;
  const dateFormat = raw?.region?.dateFormat && ["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"].includes(raw.region.dateFormat) ? raw.region.dateFormat : def.region.dateFormat;
  const timeZone = typeof raw?.region?.timeZone === "string" && raw.region.timeZone.trim().length > 0 ? raw.region.timeZone.trim() : def.region.timeZone;
  return {
    theme,
    notifications: {
      securityNotifications: typeof raw?.notifications?.securityNotifications === "boolean" ? raw.notifications.securityNotifications : def.notifications.securityNotifications,
      accessNotifications: typeof raw?.notifications?.accessNotifications === "boolean" ? raw.notifications.accessNotifications : def.notifications.accessNotifications,
      alertNotifications: typeof raw?.notifications?.alertNotifications === "boolean" ? raw.notifications.alertNotifications : def.notifications.alertNotifications,
      emailNotifications: typeof raw?.notifications?.emailNotifications === "boolean" ? raw.notifications.emailNotifications : def.notifications.emailNotifications
    },
    region: {
      language,
      dateFormat,
      timeZone
    },
    ...raw?.updatedAt ? { updatedAt: raw.updatedAt } : {}
  };
}
const OPERATOR_ROLE_TITLES = ["OPERATOR", "SECURITY_ANALYST", "AUDITOR", "VIEWER"];
const AVAILABLE_PERMISSIONS = [
  "sensors:submit",
  "biometrics:verify",
  "alerts:acknowledge",
  "reports:export"
];
function getDefaultPermissionsForRole(roleTitle, isAdmin) {
  if (isAdmin) return ["*"];
  if (roleTitle === "SECURITY_ANALYST") return ["sensors:submit", "biometrics:verify", "alerts:acknowledge", "reports:export"];
  if (roleTitle === "AUDITOR") return ["reports:export"];
  if (roleTitle === "VIEWER") return [];
  return ["sensors:submit", "biometrics:verify", "reports:export"];
}
function toPublicAuthUser(user) {
  const isAdmin = isPrimaryAdminEmail(user.email);
  const role = resolveSingleAdminRole(user.email);
  const roleTitle = isAdmin ? "ADMIN" : OPERATOR_ROLE_TITLES.includes(user.roleTitle) ? user.roleTitle : "OPERATOR";
  const permissions = isAdmin ? ["*"] : Array.isArray(user.permissions) ? user.permissions.filter((p) => AVAILABLE_PERMISSIONS.includes(p)) : getDefaultPermissionsForRole(roleTitle, false);
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role,
    roleTitle,
    permissions,
    active: isAdmin ? true : user.active !== false,
    isPrimaryAdmin: isAdmin,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    ...user.passwordUpdatedAt ? { passwordUpdatedAt: user.passwordUpdatedAt } : {},
    preferences: normalizeUserPreferences(user.preferences)
  };
}
const JWT_SECRET = process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16 ? process.env.JWT_SECRET.trim() : crypto.createHash("sha256").update(`edgeguard-preview-${process.cwd()}`).digest("hex");
const DEFAULT_EXPIRATION_MS = Number(process.env.JWT_EXPIRATION_MS || 864e5);
const REMEMBER_EXPIRATION_MS = Number(process.env.JWT_REMEMBER_EXPIRATION_MS || 6048e5);
let springReachable = false;
let lastSpringProbeAt = 0;
async function isSpringBootAlive(force = false) {
  const now = Date.now();
  if (!force && now - lastSpringProbeAt < 3e3) {
    return springReachable;
  }
  lastSpringProbeAt = now;
  try {
    const res = await fetch(`${SPRING_TARGET}/api/health`, {
      signal: AbortSignal.timeout(350)
    });
    springReachable = res.ok;
  } catch {
    springReachable = false;
  }
  return springReachable;
}
let mongoClient = null;
let mongoDb = null;
let mongoError = null;
function stripQuotes(raw) {
  if (!raw) return "";
  const s = raw.trim();
  if (s.startsWith('"') && s.endsWith('"') || s.startsWith("'") && s.endsWith("'")) {
    return s.slice(1, -1).trim();
  }
  return s;
}
async function connectMongoIfConfigured() {
  const uri = stripQuotes(process.env.MONGODB_URI);
  const dbName = stripQuotes(process.env.MONGODB_DB_NAME) || "edgeguard";
  if (!uri) {
    mongoClient = null;
    mongoDb = null;
    mongoError = null;
    return;
  }
  try {
    if (mongoClient) {
      await mongoClient.close().catch(() => void 0);
    }
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 4e3 });
    await client.connect();
    await client.db(dbName).command({ ping: 1 });
    mongoClient = client;
    mongoDb = client.db(dbName);
    mongoError = null;
  } catch (err) {
    mongoClient = null;
    mongoDb = null;
    mongoError = err instanceof Error ? err.message : "MongoDB connection failed";
  }
}
function requireMongo(res) {
  if (mongoDb) return mongoDb;
  res.status(503).json({
    error: mongoError || 'MongoDB Atlas is disconnected. Please verify MONGODB_URI and database "edgeguard" connectivity before saving or loading records.',
    storageMode: "disconnected",
    databaseName: stripQuotes(process.env.MONGODB_DB_NAME) || "edgeguard"
  });
  return null;
}
let eventSequence = 1e3;
let accessSequence = 2e3;
let reportSequence = 5e3;
let logSequence = 8e3;
const clampInt = (val, min, max) => Math.max(min, Math.min(max, Math.round(val)));
const clampDouble = (val, min, max) => Math.max(min, Math.min(max, val));
const round1 = (v) => Math.round(v * 10) / 10;
const round2 = (v) => Math.round(v * 100) / 100;
const round3 = (v) => Math.round(v * 1e3) / 1e3;
function statusPenalty(status) {
  if (status === "online") return 1;
  if (status === "degraded") return 0.68;
  return 0;
}
function createDefaultSensorThresholds() {
  return {
    pirWarningMin: 30,
    pirCriticalMin: 70,
    acousticWarningMin: 55,
    acousticCriticalMin: 80,
    vibrationWarningMin: 30,
    vibrationCriticalMin: 70
  };
}
function createDefaultBiometrics() {
  return {
    faceSimilarityThreshold: 55,
    requiredBlinks: 2,
    maxFailedAttemptsWindow: 3
  };
}
function createDefaultSettings() {
  return {
    id: "default",
    systemName: "EdgeGuard AI Perimeter Node 01",
    locationLabel: "Sector A · Main Entry Lab",
    monitoringEnabled: true,
    pollingIntervalMs: 2500,
    temporalWindowSec: 15,
    thresholds: { safeMax: 24, lowRiskMax: 49, suspiciousMax: 74 },
    sensorThresholds: createDefaultSensorThresholds(),
    sensorReliability: { pir: 0.94, acoustic: 0.88, vibration: 0.92 },
    biometrics: createDefaultBiometrics(),
    alerts: {
      autoGenerateOnSuspicious: true,
      autoGenerateOnCritical: true,
      buzzerSimulationEnabled: true,
      ledSimulationEnabled: true
    },
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
const DEFAULT_OUTPUTS = {
  buzzerActive: false,
  warningLedActive: false,
  criticalAlarmActive: false
};
const userSimulatedOutputs = /* @__PURE__ */ new Map();
function getUserOutputs(userId) {
  if (!userId) return { ...DEFAULT_OUTPUTS };
  return userSimulatedOutputs.get(userId) ?? { ...DEFAULT_OUTPUTS };
}
function setUserOutputs(userId, next) {
  if (!userId) return;
  userSimulatedOutputs.set(userId, next);
}
function normalizeHealthStatus(raw) {
  const s = String(raw || "online").trim().toLowerCase();
  if (s === "degraded" || s === "offline") return s;
  return "online";
}
function validateManualInput(body) {
  const fieldErrors = {};
  const deviceId = String(body?.deviceId ?? "EDGE-NODE-01").trim();
  if (!deviceId) {
    fieldErrors.deviceId = "Device / Node ID is required (e.g. EDGE-NODE-01).";
  } else if (deviceId.length > 64) {
    fieldErrors.deviceId = "Device ID must be at most 64 characters.";
  }
  const parseNum = (val, field, label, min, max, unit) => {
    if (val === void 0 || val === null || String(val).trim() === "") {
      fieldErrors[field] = `${label} is required.`;
      return NaN;
    }
    const n = Number(val);
    if (!Number.isFinite(n)) {
      fieldErrors[field] = `${label} must be a valid number.`;
      return NaN;
    }
    if (n < min) {
      fieldErrors[field] = `${label} cannot be negative or below ${min}${unit}.`;
      return NaN;
    }
    if (n > max) {
      fieldErrors[field] = `${label} cannot exceed ${max}${unit}.`;
      return NaN;
    }
    return n;
  };
  const pirRawInput = body?.pirIntensity ?? body?.pir ?? body?.pirMotion;
  const acousticRawInput = body?.acousticDb ?? body?.acoustic ?? body?.soundDb ?? body?.sound ?? body?.db;
  const vibrationRawInput = body?.vibrationIntensity ?? body?.vibration ?? body?.piezo;
  const pirIntensity = parseNum(pirRawInput, "pirIntensity", "PIR Motion intensity", 0, 100, "%");
  const acousticDb = parseNum(acousticRawInput, "acousticDb", "Acoustic sound level", 0, 140, " dB");
  const vibrationIntensity = parseNum(
    vibrationRawInput,
    "vibrationIntensity",
    "Piezo Vibration intensity",
    0,
    100,
    "%"
  );
  const checkHealth = (raw, field) => {
    if (raw === void 0 || raw === null || String(raw).trim() === "") return "online";
    const lower = String(raw).trim().toLowerCase();
    if (!["online", "degraded", "offline"].includes(lower)) {
      fieldErrors[field] = "Channel status must be online, degraded, or offline.";
      return "online";
    }
    return lower;
  };
  const pirStatus = checkHealth(body?.pirStatus, "pirStatus");
  const acousticStatus = checkHealth(body?.acousticStatus, "acousticStatus");
  const vibrationStatus = checkHealth(body?.vibrationStatus, "vibrationStatus");
  let eventTimestamp = (/* @__PURE__ */ new Date()).toISOString();
  if (body?.eventTimestamp !== void 0 && body?.eventTimestamp !== null && String(body.eventTimestamp).trim() !== "") {
    const ms = Date.parse(String(body.eventTimestamp).trim());
    if (!Number.isFinite(ms)) {
      fieldErrors.eventTimestamp = "Event timestamp must be a valid ISO date/time.";
    } else {
      eventTimestamp = new Date(ms).toISOString();
    }
  }
  let acousticCategory;
  if (body?.acousticCategory !== void 0 && body?.acousticCategory !== null && String(body.acousticCategory).trim() !== "") {
    const rawCat = String(body.acousticCategory).trim();
    if (["Ambient", "Elevated", "Impulsive", "Sustained Anomaly"].includes(rawCat)) {
      acousticCategory = rawCat;
    }
  }
  if (Object.keys(fieldErrors).length > 0) {
    const first = Object.values(fieldErrors)[0];
    return { valid: false, error: first, fieldErrors };
  }
  const zone = String(body?.zone ?? "Perimeter Entry Zone A").trim() || "Perimeter Entry Zone A";
  const location = String(body?.location ?? "Main Entry Perimeter").trim() || "Main Entry Perimeter";
  const notesRaw = body?.notes ? String(body.notes).trim() : "";
  const submissionId = body?.submissionId ? String(body.submissionId).trim() : void 0;
  const rawSource = String(body?.source || "").trim().toLowerCase();
  const source = rawSource === "esp32_hardware" || rawSource === "esp32" ? "esp32_hardware" : rawSource === "hardware" || rawSource === "usb_serial" ? "HARDWARE" : "MANUAL";
  const optBool = (v) => typeof v === "boolean" ? v : void 0;
  return {
    valid: true,
    parsed: {
      submissionId,
      deviceId,
      zone,
      location,
      eventTimestamp,
      notes: notesRaw || void 0,
      pirIntensity: Math.round(pirIntensity),
      pirMotionDetected: optBool(body?.pirMotionDetected ?? body?.motionDetected ?? body?.motion),
      pirStatus,
      acousticDb: round1(acousticDb),
      acousticUnusualSound: optBool(body?.acousticUnusualSound ?? body?.unusualSound),
      acousticCategory,
      acousticStatus,
      vibrationIntensity: Math.round(vibrationIntensity),
      vibrationTamperingDetected: optBool(body?.vibrationTamperingDetected ?? body?.tamperingDetected ?? body?.tampering),
      vibrationStatus,
      source
    }
  };
}
function buildManualReadingPayload(input, settings, sourceOverride) {
  const ts = input.eventTimestamp || (/* @__PURE__ */ new Date()).toISOString();
  const st = settings.sensorThresholds ?? createDefaultSensorThresholds();
  const pirVal = input.pirStatus === "offline" ? 0 : input.pirIntensity;
  const acVal = input.acousticStatus === "offline" ? 0 : input.acousticDb;
  const vibVal = input.vibrationStatus === "offline" ? 0 : input.vibrationIntensity;
  const pirMotion = input.pirStatus !== "offline" && (input.pirMotionDetected !== void 0 ? input.pirMotionDetected || pirVal >= st.pirWarningMin : pirVal >= st.pirWarningMin);
  const acUnusual = input.acousticStatus !== "offline" && (input.acousticUnusualSound !== void 0 ? input.acousticUnusualSound || acVal >= st.acousticWarningMin : acVal >= st.acousticWarningMin);
  const vibTamper = input.vibrationStatus !== "offline" && (input.vibrationTamperingDetected !== void 0 ? input.vibrationTamperingDetected || vibVal >= st.vibrationWarningMin : vibVal >= st.vibrationWarningMin);
  let acClass = "Ambient";
  if (input.acousticStatus !== "offline") {
    if (input.acousticCategory && input.acousticCategory !== "Ambient") {
      acClass = input.acousticCategory;
    } else if (acVal >= st.acousticCriticalMin) acClass = "Impulsive";
    else if (acVal >= st.acousticWarningMin + 7) acClass = "Sustained Anomaly";
    else if (acVal >= st.acousticWarningMin) acClass = "Elevated";
  }
  const finalSource = sourceOverride ?? input.source;
  return {
    id: `sr-${crypto.randomUUID()}`,
    submissionId: input.submissionId,
    deviceId: input.deviceId,
    zone: input.zone,
    location: input.location,
    notes: input.notes,
    timestamp: ts,
    source: finalSource,
    scenarioId: finalSource === "MANUAL" ? "manual" : "hardware",
    pir: {
      motionDetected: pirMotion,
      intensity: pirVal,
      status: input.pirStatus,
      reliability: settings.sensorReliability.pir,
      zone: input.zone
    },
    acoustic: {
      decibels: acVal,
      unusualSound: acUnusual,
      classification: acClass,
      status: input.acousticStatus,
      reliability: settings.sensorReliability.acoustic
    },
    vibration: {
      intensity: vibVal,
      tamperingDetected: vibTamper,
      surface: input.location || "Main Door Frame & Window",
      status: input.vibrationStatus,
      reliability: settings.sensorReliability.vibration
    }
  };
}
function normalizeToRange(value, baseline, ceiling) {
  if (value <= baseline) return Math.max(0, value * 2e-3);
  const span = Math.max(1, ceiling - baseline);
  return Math.min(1, (value - baseline) / span);
}
function evaluateSensorChannel(sensorKey, sensorName, enteredValue, unit, timestamp, channelHealth, warningThreshold, criticalThreshold, normalMsg, warningMsg, criticalMsg, normalAction, warningAction, criticalAction) {
  if (channelHealth === "offline") {
    return {
      sensorKey,
      sensorName,
      enteredValue,
      unit,
      timestamp,
      channelHealth,
      status: "Offline",
      warningThreshold,
      criticalThreshold,
      analysis: `${sensorName} is marked OFFLINE and excluded from weighted fusion.`,
      recommendedAction: "Inspect sensor hardware wiring and power supply."
    };
  }
  if (enteredValue >= criticalThreshold) {
    return {
      sensorKey,
      sensorName,
      enteredValue,
      unit,
      timestamp,
      channelHealth,
      status: "Critical",
      warningThreshold,
      criticalThreshold,
      analysis: `${criticalMsg} Entered: ${enteredValue} ${unit}.`,
      recommendedAction: criticalAction
    };
  }
  if (enteredValue >= warningThreshold) {
    return {
      sensorKey,
      sensorName,
      enteredValue,
      unit,
      timestamp,
      channelHealth,
      status: "Warning",
      warningThreshold,
      criticalThreshold,
      analysis: `${warningMsg} Entered: ${enteredValue} ${unit}.`,
      recommendedAction: warningAction
    };
  }
  return {
    sensorKey,
    sensorName,
    enteredValue,
    unit,
    timestamp,
    channelHealth,
    status: "Normal",
    warningThreshold,
    criticalThreshold,
    analysis: `${normalMsg} Entered: ${enteredValue} ${unit}.`,
    recommendedAction: normalAction
  };
}
function analyzeFusion(current, recentBuffer, settings) {
  const analyzedAt = (/* @__PURE__ */ new Date()).toISOString();
  const st = settings.sensorThresholds ?? createDefaultSensorThresholds();
  const windowMs = Math.max(3, settings.temporalWindowSec) * 1e3;
  const currentTs = Date.parse(current.timestamp);
  const windowReadings = recentBuffer.filter((r) => {
    if (r.id === current.id) return false;
    const diff = currentTs - Date.parse(r.timestamp);
    return diff >= 0 && diff <= windowMs;
  });
  const pirHealthy = current.pir.status !== "offline";
  const acHealthy = current.acoustic.status !== "offline";
  const vibHealthy = current.vibration.status !== "offline";
  const pirRaw = pirHealthy ? clampInt(current.pir.intensity, 0, 100) : 0;
  const pirNorm = pirHealthy ? normalizeToRange(pirRaw, st.pirWarningMin * 0.35, Math.max(st.pirCriticalMin + 15, 95)) : 0;
  const pirActivated = pirHealthy && (current.pir.motionDetected || pirRaw >= st.pirWarningMin);
  const acDb = acHealthy ? clampDouble(current.acoustic.decibels, 0, 140) : 0;
  const acNorm = acHealthy ? normalizeToRange(acDb, Math.max(30, st.acousticWarningMin - 12), Math.max(st.acousticCriticalMin + 18, 100)) : 0;
  const acActivated = acHealthy && (current.acoustic.unusualSound || acDb >= st.acousticWarningMin);
  const vibRaw = vibHealthy ? clampInt(current.vibration.intensity, 0, 100) : 0;
  const vibNorm = vibHealthy ? normalizeToRange(vibRaw, st.vibrationWarningMin * 0.35, Math.max(st.vibrationCriticalMin + 15, 95)) : 0;
  const vibActivated = vibHealthy && (current.vibration.tamperingDetected || vibRaw >= st.vibrationWarningMin);
  const healthySensorCount = (pirHealthy ? 1 : 0) + (acHealthy ? 1 : 0) + (vibHealthy ? 1 : 0);
  const pirEval = evaluateSensorChannel(
    "pir",
    "PIR Motion Sensor",
    pirRaw,
    "%",
    current.timestamp,
    current.pir.status,
    st.pirWarningMin,
    st.pirCriticalMin,
    `PIR motion within baseline ambient limits (< ${round1(st.pirWarningMin)}%).`,
    `Moderate motion detected in ${current.pir.zone} (>= ${round1(st.pirWarningMin)}% Warning threshold).`,
    `High-intensity thermal movement detected in ${current.pir.zone} (>= ${round1(st.pirCriticalMin)}% Critical threshold).`,
    "Continue passive perimeter monitoring.",
    "Verify zone occupancy and correlate with acoustic/vibration channels.",
    "Trigger immediate visual/perimeter verification for sustained movement."
  );
  const acEval = evaluateSensorChannel(
    "acoustic",
    "Acoustic Sound Sensor",
    round1(acDb),
    "dB",
    current.timestamp,
    current.acoustic.status,
    st.acousticWarningMin,
    st.acousticCriticalMin,
    `Sound pressure is within quiet ambient baseline (< ${round1(st.acousticWarningMin)} dB).`,
    `Elevated acoustic energy detected (>= ${round1(st.acousticWarningMin)} dB Warning threshold).`,
    `Severe acoustic spike/impact detected (>= ${round1(st.acousticCriticalMin)} dB Critical threshold).`,
    "No acoustic intervention required.",
    "Monitor for sustained noise or corroborating motion/vibration.",
    "Inspect source of high-decibel impact or glass-break/prying sound immediately."
  );
  const vibEval = evaluateSensorChannel(
    "vibration",
    "Piezo Vibration Sensor",
    vibRaw,
    "%",
    current.timestamp,
    current.vibration.status,
    st.vibrationWarningMin,
    st.vibrationCriticalMin,
    `Structural frame vibration nominal (< ${round1(st.vibrationWarningMin)}%).`,
    `Elevated structural vibration on ${current.vibration.surface} (>= ${round1(st.vibrationWarningMin)}% Warning threshold).`,
    `Severe tampering/impact vibration on ${current.vibration.surface} (>= ${round1(st.vibrationCriticalMin)}% Critical threshold).`,
    "No structural inspection needed.",
    "Check door/window latch for authorized entry or mechanical disturbance.",
    "Inspect entry barrier immediately for forced-entry tampering."
  );
  const sensorEvaluations = [pirEval, acEval, vibEval];
  const stage1 = {
    stage: 1,
    name: "Sensor Data Collection",
    status: healthySensorCount === 3 ? "completed" : "degraded",
    summary: `Collected manual/edge telemetry from ${healthySensorCount}/3 active sensor channels.`,
    metrics: {
      pirIntensity: pirHealthy ? `${pirRaw}%` : "OFFLINE",
      acousticDb: acHealthy ? `${round1(acDb)} dB` : "OFFLINE",
      vibrationIntensity: vibHealthy ? `${vibRaw}%` : "OFFLINE"
    }
  };
  const stage2 = {
    stage: 2,
    name: "Feature Extraction",
    status: "completed",
    summary: "Normalized entered physical values against configured sensor thresholds into [0, 1] feature vectors.",
    metrics: {
      pirFeature: round3(pirNorm),
      acousticFeature: round3(acNorm),
      vibrationFeature: round3(vibNorm)
    }
  };
  const rPir = pirHealthy ? clampDouble(settings.sensorReliability.pir * current.pir.reliability * statusPenalty(current.pir.status), 0.1, 1) : 0;
  const rAc = acHealthy ? clampDouble(settings.sensorReliability.acoustic * current.acoustic.reliability * statusPenalty(current.acoustic.status), 0.1, 1) : 0;
  const rVib = vibHealthy ? clampDouble(settings.sensorReliability.vibration * current.vibration.reliability * statusPenalty(current.vibration.status), 0.1, 1) : 0;
  const effPir = 0.36 * rPir;
  const effAc = 0.3 * rAc;
  const effVib = 0.34 * rVib;
  const effSum = effPir + effAc + effVib;
  const wPir = effSum > 0 ? effPir / effSum : 0;
  const wAc = effSum > 0 ? effAc / effSum : 0;
  const wVib = effSum > 0 ? effVib / effSum : 0;
  const anyDegraded = current.pir.status === "degraded" || current.acoustic.status === "degraded" || current.vibration.status === "degraded";
  const stage3 = {
    stage: 3,
    name: "Sensor Reliability Assessment",
    status: healthySensorCount === 3 && !anyDegraded ? "completed" : "degraded",
    summary: healthySensorCount < 3 ? `Fault tolerance active: ${3 - healthySensorCount} offline sensor(s) excluded; weights redistributed.` : "All 3 modalities verified online; adaptive reliability weights applied.",
    metrics: {
      pirWeight: round2(wPir),
      acousticWeight: round2(wAc),
      vibrationWeight: round2(wVib),
      healthySensors: healthySensorCount
    }
  };
  let recentPirHits = 0;
  let recentAcHits = 0;
  let recentVibHits = 0;
  for (const r of windowReadings) {
    if (r.pir.status !== "offline" && (r.pir.motionDetected || r.pir.intensity >= st.pirWarningMin)) recentPirHits += 1;
    if (r.acoustic.status !== "offline" && (r.acoustic.unusualSound || r.acoustic.decibels >= st.acousticWarningMin)) recentAcHits += 1;
    if (r.vibration.status !== "offline" && (r.vibration.tamperingDetected || r.vibration.intensity >= st.vibrationWarningMin)) recentVibHits += 1;
  }
  const pirCoincident = pirActivated || recentPirHits > 0;
  const acCoincident = acActivated || recentAcHits > 0;
  const vibCoincident = vibActivated || recentVibHits > 0;
  const activeSensorCount = (pirActivated ? 1 : 0) + (acActivated ? 1 : 0) + (vibActivated ? 1 : 0);
  const windowCoincidentModalities = (pirCoincident ? 1 : 0) + (acCoincident ? 1 : 0) + (vibCoincident ? 1 : 0);
  const persistenceScore = Math.min(1, (recentPirHits + recentAcHits + recentVibHits) / 6);
  const crossModalRatio = windowCoincidentModalities / 3;
  const temporalCorrelationFactor = round3(Math.min(1, crossModalRatio * 0.65 + persistenceScore * 0.35));
  const correlatedWithinWindow = activeSensorCount >= 2 || activeSensorCount >= 1 && windowCoincidentModalities >= 2;
  const stage4 = {
    stage: 4,
    name: "Temporal Correlation",
    status: "completed",
    summary: `Evaluated ${windowReadings.length} prior stored sample(s) inside ${settings.temporalWindowSec}s window; ${windowCoincidentModalities}/3 modalities active.`,
    metrics: {
      windowSec: settings.temporalWindowSec,
      windowSamples: windowReadings.length,
      coincidentModalities: windowCoincidentModalities,
      correlationFactor: temporalCorrelationFactor
    }
  };
  let pirPoints = pirNorm * wPir * 78;
  let acPoints = acNorm * wAc * 78;
  let vibPoints = vibNorm * wVib * 78;
  let synergyBonus = 0;
  if (activeSensorCount === 3) synergyBonus = 18 + temporalCorrelationFactor * 8;
  else if (activeSensorCount === 2) synergyBonus = 9 + temporalCorrelationFactor * 5;
  else if (correlatedWithinWindow) synergyBonus = 5 + temporalCorrelationFactor * 4;
  const activatedNormSum = (pirActivated ? pirNorm * wPir : 0) + (acActivated ? acNorm * wAc : 0) + (vibActivated ? vibNorm * wVib : 0);
  if (synergyBonus > 0 && activatedNormSum > 0) {
    if (pirActivated) pirPoints += synergyBonus * (pirNorm * wPir / activatedNormSum);
    if (acActivated) acPoints += synergyBonus * (acNorm * wAc / activatedNormSum);
    if (vibActivated) vibPoints += synergyBonus * (vibNorm * wVib / activatedNormSum);
  }
  let rawScore = pirPoints + acPoints + vibPoints;
  let falseAlarmDamped = false;
  let dampingReason = null;
  if (activeSensorCount === 1 && healthySensorCount >= 2) {
    const dominantNorm = pirActivated ? pirNorm : acActivated ? acNorm : vibNorm;
    if (dominantNorm >= 0.45) {
      const targetLowRisk = Math.round(
        settings.thresholds.safeMax + 4 + dominantNorm * (settings.thresholds.lowRiskMax - settings.thresholds.safeMax - 8)
      );
      const scale = rawScore > 0 ? targetLowRisk / rawScore : 1;
      pirPoints *= scale;
      acPoints *= scale;
      vibPoints *= scale;
      rawScore = targetLowRisk;
      falseAlarmDamped = true;
      dampingReason = acActivated ? "Single-modality acoustic spike without corroborating PIR motion or structural vibration — damped to suppress environmental false alarm." : pirActivated ? "Isolated motion detection without acoustic or vibration corroboration — damped pending multimodal confirmation." : "Isolated vibration impulse without motion or acoustic corroboration — damped to prevent wind/settling false alarm.";
    }
  }
  if (pirActivated && vibActivated && !acActivated && acHealthy && acDb < st.acousticWarningMin && vibRaw < st.vibrationCriticalMin && pirRaw < st.pirCriticalMin) {
    const capAuthorized = Math.min(rawScore, Math.max(30, settings.thresholds.lowRiskMax - 4));
    if (rawScore > capAuthorized) {
      const scale = capAuthorized / rawScore;
      pirPoints *= scale;
      acPoints *= scale;
      vibPoints *= scale;
      rawScore = capAuthorized;
      falseAlarmDamped = true;
      dampingReason = `Motion and moderate door vibration occurred with normal surrounding acoustics (<${round1(st.acousticWarningMin)} dB) — consistent with authorized entry.`;
    }
  }
  const threatScore = clampInt(rawScore, 0, 100);
  const totalContrib = pirPoints + acPoints + vibPoints;
  const contributions = [
    {
      sensor: "PIR Motion",
      rawReading: pirHealthy ? `${pirRaw}% (${pirEval.status})` : "Offline",
      normalizedFeature: round2(pirNorm),
      reliabilityFactor: round2(rPir),
      weightedScore: round1(pirPoints),
      percentageShare: totalContrib > 0 ? Math.round(pirPoints / totalContrib * 100) : 0,
      activated: pirActivated,
      status: current.pir.status
    },
    {
      sensor: "Acoustic",
      rawReading: acHealthy ? `${round1(acDb)} dB (${acEval.status})` : "Offline",
      normalizedFeature: round2(acNorm),
      reliabilityFactor: round2(rAc),
      weightedScore: round1(acPoints),
      percentageShare: totalContrib > 0 ? Math.round(acPoints / totalContrib * 100) : 0,
      activated: acActivated,
      status: current.acoustic.status
    },
    {
      sensor: "Piezo Vibration",
      rawReading: vibHealthy ? `${vibRaw}% (${vibEval.status})` : "Offline",
      normalizedFeature: round2(vibNorm),
      reliabilityFactor: round2(rVib),
      weightedScore: round1(vibPoints),
      percentageShare: totalContrib > 0 ? Math.round(vibPoints / totalContrib * 100) : 0,
      activated: vibActivated,
      status: current.vibration.status
    }
  ];
  let classification = "Safe";
  if (threatScore <= settings.thresholds.safeMax) classification = "Safe";
  else if (threatScore <= settings.thresholds.lowRiskMax) classification = "Low Risk";
  else if (threatScore <= settings.thresholds.suspiciousMax) classification = "Suspicious";
  else classification = "Critical";
  const criticalChannels = sensorEvaluations.filter((s) => s.status === "Critical").length;
  const warningChannels = sensorEvaluations.filter((s) => s.status === "Warning").length;
  let overallStatus = "Normal";
  if (classification === "Critical" || criticalChannels >= 2) {
    overallStatus = "Critical";
  } else if (classification === "Suspicious" || classification === "Low Risk" || criticalChannels >= 1 || warningChannels >= 1) {
    overallStatus = "Warning";
  }
  const avgReliability = healthySensorCount > 0 ? (rPir + rAc + rVib) / healthySensorCount : 0;
  const agreementBonus = activeSensorCount === 0 || activeSensorCount >= 2 ? 12 : -10;
  const healthFactor = healthySensorCount / 3 * 100;
  const confidence = clampInt(healthFactor * 0.45 + avgReliability * 45 + agreementBonus, 25, 99);
  const evidence = [];
  if (!pirHealthy || !acHealthy || !vibHealthy) {
    evidence.push("Offline sensor channel detected — reliability weight redistributed across healthy modalities.");
  }
  evidence.push(pirEval.analysis);
  evidence.push(acEval.analysis);
  evidence.push(vibEval.analysis);
  if (correlatedWithinWindow) {
    evidence.push(
      `${windowCoincidentModalities} independent sensor modalities correlated within the ${settings.temporalWindowSec}s temporal window.`
    );
  }
  if (dampingReason) evidence.push(dampingReason);
  let explanation = "";
  let recommendedAction = "";
  if (overallStatus === "Critical") {
    explanation = `Critical status detected (Threat Score ${threatScore}/100): PIR Motion (${pirRaw}%), Acoustic (${round1(acDb)} dB), and Piezo Vibration (${vibRaw}%) exceeded critical thresholds.`;
    recommendedAction = "Trigger critical alarm & warning LEDs, secure perimeter access immediately, and verify physical entry zone.";
  } else if (overallStatus === "Warning") {
    explanation = falseAlarmDamped ? `Warning status (Threat Score ${threatScore}/100): ${dampingReason}` : `Warning status classified (Threat Score ${threatScore}/100): ${warningChannels + criticalChannels} sensor channel(s) exceeded configured warning thresholds (${pirRaw}% PIR, ${round1(acDb)} dB Acoustic, ${vibRaw}% Vibration).`;
    recommendedAction = "Monitor perimeter feed closely, activate warning indicator, and inspect zone if additional sensors escalate.";
  } else {
    explanation = `All active sensors are within Normal operating thresholds (Threat Score ${threatScore}/100; PIR ${pirRaw}%, Acoustic ${round1(acDb)} dB, Vibration ${vibRaw}%).`;
    recommendedAction = "No action required. Maintain standard monitoring posture.";
  }
  const willAlert = overallStatus === "Critical" && settings.alerts.autoGenerateOnCritical || overallStatus === "Warning" && (classification === "Suspicious" || criticalChannels >= 1) && settings.alerts.autoGenerateOnSuspicious;
  const stage5 = {
    stage: 5,
    name: "Multimodal Sensor Fusion",
    status: "completed",
    summary: falseAlarmDamped ? "Applied single-modality / authorized-entry false-alarm damping." : `Fused ${activeSensorCount} active sensor channels with ${round1(synergyBonus)} pts temporal synergy.`,
    metrics: { synergyBonus: round1(synergyBonus), falseAlarmDamped }
  };
  const stage6 = {
    stage: 6,
    name: "Threat Score Calculation",
    status: "completed",
    summary: `Computed bounded threat score ${threatScore}/100 with ${confidence}% confidence.`,
    metrics: { threatScore, confidence: `${confidence}%` }
  };
  const stage7 = {
    stage: 7,
    name: "Threshold & Status Classification",
    status: "completed",
    summary: `Classified overall status as ${overallStatus} (${classification}, score ${threatScore}).`,
    metrics: { overallStatus, classification }
  };
  const stage8 = {
    stage: 8,
    name: "Security Alert Generation",
    status: "completed",
    summary: willAlert ? `Generated ${overallStatus} alert with simulated actuators.` : "Within acceptable bounds; no alert escalated.",
    metrics: { alertTriggered: willAlert }
  };
  const stage9 = {
    stage: 9,
    name: "MongoDB Atlas Storage",
    status: "completed",
    summary: "Prepared manual sensor reading, threshold evaluation, and fusion record for edgeguard persistence.",
    metrics: { source: current.source }
  };
  return {
    threatScore,
    classification,
    overallStatus,
    confidence,
    confidenceNote: "Heuristic algorithmic confidence score derived from sensor channel health and cross-modal agreement (not a calibrated statistical probability).",
    activeSensorCount,
    healthySensorCount,
    temporalCorrelationFactor,
    correlatedWithinWindow,
    falseAlarmDamped,
    dampingReason,
    sensorEvaluations,
    contributions,
    evidence,
    explanation,
    recommendedAction,
    pipelineTrace: [stage1, stage2, stage3, stage4, stage5, stage6, stage7, stage8, stage9],
    analyzedAt
  };
}
function getMongoDbOrThrow() {
  if (!mongoDb) {
    throw new Error(mongoError || "MongoDB Atlas is not connected.");
  }
  return mongoDb;
}
function ownerFilter(ownerUserId) {
  return ownerUserId ? { ownerUserId } : {};
}
async function getSettings(ownerUserId) {
  const db = getMongoDbOrThrow();
  const docId = ownerUserId ? `settings_${ownerUserId}` : "default";
  const doc = await db.collection("system_settings").findOne({ _id: docId });
  if (doc) {
    let changed = false;
    if (!doc.sensorThresholds) {
      doc.sensorThresholds = createDefaultSensorThresholds();
      changed = true;
    }
    if (!doc.biometrics) {
      doc.biometrics = createDefaultBiometrics();
      changed = true;
    }
    if (changed) {
      await db.collection("system_settings").updateOne({ _id: docId }, { $set: doc });
    }
    return normalizeMongoDoc(doc);
  }
  const def = { ...createDefaultSettings(), id: docId };
  await db.collection("system_settings").updateOne(
    { _id: docId },
    { $set: ownerUserId ? { ...def, ownerUserId } : def },
    { upsert: true }
  );
  return def;
}
async function getUserPreferences(userId) {
  if (!userId) return createDefaultUserPreferences();
  const user = await findUserById(userId);
  return normalizeUserPreferences(user?.preferences);
}
async function getDatabaseStatus() {
  if (mongoDb) {
    const [sr, se, al, ss, fp, aa, rep, us, ual, qrs, dev] = await Promise.all([
      mongoDb.collection("sensor_readings").countDocuments(),
      mongoDb.collection("security_events").countDocuments(),
      mongoDb.collection("alerts").countDocuments(),
      mongoDb.collection("system_settings").countDocuments(),
      mongoDb.collection("face_profiles").countDocuments(),
      mongoDb.collection("access_attempts").countDocuments(),
      mongoDb.collection("security_reports").countDocuments(),
      mongoDb.collection("users").countDocuments(),
      mongoDb.collection("user_activity_logs").countDocuments(),
      mongoDb.collection("qr_sessions").countDocuments(),
      mongoDb.collection("devices").countDocuments()
    ]);
    return {
      storageMode: "mongodb",
      status: "connected",
      databaseName: mongoDb.databaseName,
      hostLabel: `MongoDB Atlas Cluster (${mongoDb.databaseName})`,
      uriConfigured: true,
      errorMessage: null,
      collections: {
        sensor_readings: sr,
        security_events: se,
        alerts: al,
        system_settings: ss,
        face_profiles: fp,
        access_attempts: aa,
        security_reports: rep,
        users: us,
        user_activity_logs: ual,
        qr_sessions: qrs,
        devices: dev
      }
    };
  }
  return {
    storageMode: "disconnected",
    status: mongoError ? "error" : "disconnected",
    databaseName: stripQuotes(process.env.MONGODB_DB_NAME) || "edgeguard",
    hostLabel: "MongoDB Atlas Disconnected",
    uriConfigured: Boolean(stripQuotes(process.env.MONGODB_URI)),
    errorMessage: mongoError || "MongoDB Atlas connection is offline. Configure MONGODB_URI and ensure network access to Atlas.",
    collections: {
      sensor_readings: 0,
      security_events: 0,
      alerts: 0,
      system_settings: 0,
      face_profiles: 0,
      access_attempts: 0,
      security_reports: 0,
      users: 0,
      user_activity_logs: 0,
      qr_sessions: 0,
      devices: 0
    }
  };
}
async function findUserById(userId) {
  const cleanId = String(userId || "").trim();
  if (!cleanId || !mongoDb) return null;
  const orFilters = [{ id: cleanId }, { _id: cleanId }];
  if (ObjectId.isValid(cleanId) && /^[a-fA-F0-9]{24}$/.test(cleanId)) {
    orFilters.push({ _id: new ObjectId(cleanId) });
  }
  const raw = await mongoDb.collection("users").findOne({ $or: orFilters });
  if (!raw) return null;
  const doc = normalizeMongoDoc(raw);
  return {
    ...doc,
    createdAt: String(doc.createdAt || (/* @__PURE__ */ new Date()).toISOString()),
    lastLoginAt: String(doc.lastLoginAt || doc.createdAt || (/* @__PURE__ */ new Date()).toISOString())
  };
}
async function findUserByEmail(email) {
  const norm = String(email || "").trim().toLowerCase();
  if (!norm || !mongoDb) return null;
  const col = mongoDb.collection("users");
  let raw = await col.findOne({ email: norm });
  if (!raw) {
    const escaped = norm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    raw = await col.findOne({ email: { $regex: new RegExp(`^${escaped}$`, "i") } });
  }
  if (!raw) return null;
  const doc = normalizeMongoDoc(raw);
  return {
    ...doc,
    createdAt: String(doc.createdAt || (/* @__PURE__ */ new Date()).toISOString()),
    lastLoginAt: String(doc.lastLoginAt || doc.createdAt || (/* @__PURE__ */ new Date()).toISOString())
  };
}
async function getAllUsersStored() {
  const db = getMongoDbOrThrow();
  const rows = await db.collection("users").find({}).sort({ createdAt: -1 }).toArray();
  return rows.map((row) => {
    const doc = normalizeMongoDoc(row);
    return {
      ...doc,
      createdAt: String(doc.createdAt || (/* @__PURE__ */ new Date()).toISOString()),
      lastLoginAt: String(doc.lastLoginAt || doc.createdAt || (/* @__PURE__ */ new Date()).toISOString())
    };
  });
}
async function getAllActivityLogsDesc() {
  const db = getMongoDbOrThrow();
  const rows = await db.collection("user_activity_logs").find({}).sort({ timestamp: -1 }).limit(500).toArray();
  return rows.map((row) => normalizeMongoDoc(row));
}
function getClientIp(req) {
  if (!req) return "system";
  const fwd = req.headers["x-forwarded-for"];
  const raw = Array.isArray(fwd) ? fwd[0] : typeof fwd === "string" ? fwd.split(",")[0] : req.ip || "";
  return (raw || "local").trim().slice(0, 64);
}
async function recordUserActivity(params) {
  if (!mongoDb) return null;
  try {
    const authReq = params.req;
    const actorUserId = params.actorUserId ?? authReq?.authUserId ?? null;
    const actorEmail = (params.actorEmail ?? authReq?.authUserEmail ?? "system@edgeguard.local").trim().toLowerCase();
    const actorName = params.actorName ?? authReq?.authUserName ?? (actorEmail === PRIMARY_ADMIN_EMAIL ? "Primary Admin" : "Operator");
    const actorRole = params.actorRole ?? authReq?.authUserRole ?? resolveSingleAdminRole(actorEmail);
    const existingCount = await mongoDb.collection("user_activity_logs").countDocuments();
    logSequence = Math.max(logSequence, 8e3 + existingCount) + 1;
    const entry = {
      id: `log-${crypto.randomUUID()}`,
      logCode: `LOG-${logSequence}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      actorUserId,
      actorName,
      actorEmail,
      actorRole,
      actionType: params.actionType,
      resource: params.resource,
      details: params.details,
      status: params.status ?? "SUCCESS",
      ipAddress: getClientIp(params.req),
      userAgent: String(params.req?.headers["user-agent"] || "EdgeGuard Client").slice(0, 120)
    };
    await mongoDb.collection("user_activity_logs").insertOne({ ...entry, _id: entry.id });
    return entry;
  } catch (err) {
    console.warn("Audit log write skipped:", err instanceof Error ? err.message : err);
    return null;
  }
}
function extractDocId(rawId) {
  if (typeof rawId === "string" && rawId.trim().length > 0) return rawId.trim();
  if (rawId != null && typeof rawId === "object" && "toHexString" in rawId) {
    const hex = rawId.toHexString?.();
    if (typeof hex === "string" && hex.trim().length > 0) return hex.trim();
  }
  if (typeof rawId === "number" || typeof rawId === "bigint") return String(rawId);
  return "";
}
function normalizeMongoDoc(doc) {
  const resolvedId = extractDocId(doc.id) || extractDocId(doc._id) || crypto.randomUUID();
  return { ...doc, id: resolvedId };
}
function signAuthToken(user, role, expiresInMs) {
  const subject = extractDocId(user.id) || crypto.randomUUID();
  return jwt.sign(
    {
      email: String(user.email || "").trim().toLowerCase(),
      fullName: String(user.fullName || "Operator"),
      role
    },
    JWT_SECRET,
    {
      subject,
      expiresIn: Math.max(60, Math.floor(expiresInMs / 1e3))
    }
  );
}
async function getAllEventsDesc(ownerUserId) {
  const db = getMongoDbOrThrow();
  const rows = await db.collection("security_events").find(ownerFilter(ownerUserId)).sort({ timestamp: -1 }).toArray();
  return rows.map((row) => normalizeMongoDoc(row));
}
async function getAllAlertsDesc(ownerUserId) {
  const db = getMongoDbOrThrow();
  const rows = await db.collection("alerts").find(ownerFilter(ownerUserId)).sort({ timestamp: -1 }).toArray();
  return rows.map((row) => normalizeMongoDoc(row));
}
async function getRecentReadingsAsc(limit, ownerUserId) {
  const db = getMongoDbOrThrow();
  const rows = await db.collection("sensor_readings").find(ownerFilter(ownerUserId)).sort({ timestamp: -1 }).limit(limit).toArray();
  return rows.reverse().map((row) => normalizeMongoDoc(row));
}
async function getHistoryReadingsDesc(limit, ownerUserId) {
  const db = getMongoDbOrThrow();
  const rows = await db.collection("sensor_readings").find(ownerFilter(ownerUserId)).sort({ timestamp: -1 }).limit(limit).toArray();
  return rows.map((row) => normalizeMongoDoc(row));
}
async function getFaceProfilesStored(ownerUserId) {
  const db = getMongoDbOrThrow();
  const rows = await db.collection("face_profiles").find(ownerFilter(ownerUserId)).sort({ enrolledAt: -1 }).toArray();
  return rows.map((row) => normalizeMongoDoc(row));
}
function toFaceProfileSummary(p) {
  return {
    id: p.id,
    userId: p.userId,
    fullName: p.fullName,
    role: p.role,
    department: p.department,
    authorized: p.authorized,
    consentGiven: p.consentGiven,
    consentTimestamp: p.consentTimestamp,
    enrolledBy: p.enrolledBy,
    enrolledAt: p.enrolledAt,
    descriptorLength: Array.isArray(p.descriptor) ? p.descriptor.length : 128,
    active: p.active
  };
}
async function getAccessAttemptsDesc(ownerUserId) {
  const db = getMongoDbOrThrow();
  const rows = await db.collection("access_attempts").find(ownerFilter(ownerUserId)).sort({ timestamp: -1 }).toArray();
  return rows.map((row) => normalizeMongoDoc(row));
}
async function getLivenessChecksDesc(ownerUserId) {
  const db = getMongoDbOrThrow();
  const rows = await db.collection("liveness_checks").find(ownerFilter(ownerUserId)).sort({ timestamp: -1 }).toArray();
  return rows.map((row) => normalizeMongoDoc(row));
}
async function getSecurityReportsDesc(ownerUserId) {
  const db = getMongoDbOrThrow();
  const rows = await db.collection("security_reports").find(ownerFilter(ownerUserId)).sort({ timestamp: -1 }).toArray();
  return rows.map((row) => normalizeMongoDoc(row));
}
async function nextReportCode() {
  const db = getMongoDbOrThrow();
  const existing = await db.collection("security_reports").countDocuments();
  reportSequence = Math.max(reportSequence, 5e3 + existing) + 1;
  return `RPT-${reportSequence}`;
}
async function getRegisteredDevicesStored() {
  const db = getMongoDbOrThrow();
  const rows = await db.collection("devices").find({}).sort({ updatedAt: -1, createdAt: -1 }).toArray();
  return rows.map((row) => normalizeMongoDoc(row));
}
async function saveAlertRecord(alert) {
  const db = getMongoDbOrThrow();
  await db.collection("alerts").insertOne({ ...alert, _id: alert.id });
}
async function processAndSaveReading(reading, owner, suppressOutputs = false) {
  const db = getMongoDbOrThrow();
  const existingDevice = reading.deviceId ? await db.collection("devices").findOne({ deviceId: reading.deviceId }) : null;
  if (existingDevice && existingDevice.active === false) {
    const err = new Error(`Device "${reading.deviceId}" has been deactivated by the administrator.`);
    err.statusCode = 403;
    throw err;
  }
  const currentOutputs = getUserOutputs(owner.userId);
  if (reading.submissionId) {
    const existingEvent = await db.collection("security_events").findOne({ submissionId: reading.submissionId, ownerUserId: owner.userId });
    if (existingEvent) {
      const existingAlert = await db.collection("alerts").findOne({ eventId: existingEvent.id, ownerUserId: owner.userId });
      return {
        reading: existingEvent.reading,
        event: normalizeMongoDoc(existingEvent),
        alert: existingAlert ? normalizeMongoDoc(existingAlert) : null,
        simulatedOutputs: currentOutputs,
        duplicate: true,
        duplicatePrevented: true,
        message: `Duplicate submission prevented for submissionId ${reading.submissionId}.`
      };
    }
  }
  if (existingDevice) {
    const devNow = (/* @__PURE__ */ new Date()).toISOString();
    await db.collection("devices").updateOne(
      { _id: existingDevice._id },
      { $set: { status: "Online", lastSeenAt: devNow, updatedAt: devNow } }
    );
  }
  const settings = await getSettings(owner.userId);
  const prefs = await getUserPreferences(owner.userId);
  const recentBuffer = await getRecentReadingsAsc(30, owner.userId);
  const analysis = analyzeFusion(reading, recentBuffer, settings);
  reading.overallStatus = analysis.overallStatus;
  const existingCount = await db.collection("security_events").countDocuments();
  eventSequence = Math.max(eventSequence, 1e3 + existingCount) + 1;
  const eventCode = `EG-${eventSequence}`;
  const event = {
    id: `evt-${crypto.randomUUID()}`,
    eventCode,
    submissionId: reading.submissionId,
    deviceId: reading.deviceId,
    timestamp: reading.timestamp,
    scenarioId: reading.scenarioId,
    source: reading.source,
    overallStatus: analysis.overallStatus,
    reading,
    analysis,
    status: analysis.overallStatus === "Normal" ? "Cleared" : "Logged"
  };
  let nextOutputs = currentOutputs;
  let generatedAlert = null;
  const criticalChannels = analysis.sensorEvaluations.filter((s) => s.status === "Critical").length;
  const alertsAllowed = prefs.notifications.securityNotifications && prefs.notifications.alertNotifications;
  const shouldAlert = alertsAllowed && (analysis.overallStatus === "Critical" && settings.alerts.autoGenerateOnCritical || analysis.overallStatus === "Warning" && (analysis.classification === "Suspicious" || criticalChannels >= 1) && settings.alerts.autoGenerateOnSuspicious);
  if (shouldAlert) {
    const isCrit = analysis.overallStatus === "Critical";
    const outputs = {
      buzzerActive: !suppressOutputs && isCrit && settings.alerts.buzzerSimulationEnabled,
      warningLedActive: !suppressOutputs && settings.alerts.ledSimulationEnabled,
      criticalAlarmActive: !suppressOutputs && isCrit
    };
    if (!suppressOutputs) {
      nextOutputs = outputs;
      setUserOutputs(owner.userId, outputs);
    }
    generatedAlert = {
      id: `alt-${crypto.randomUUID()}`,
      eventId: event.id,
      eventCode,
      deviceId: reading.deviceId,
      zone: reading.zone || "Perimeter Entry Zone A",
      category: "SENSOR_FUSION",
      source: reading.source,
      timestamp: reading.timestamp,
      severity: isCrit ? "Critical" : "Warning",
      threatScore: analysis.threatScore,
      title: isCrit ? `Critical Sensor Alert (${eventCode} · ${reading.deviceId})` : `Warning Sensor Threshold Exceeded (${eventCode} · ${reading.deviceId})`,
      message: analysis.explanation,
      recommendedResponse: analysis.recommendedAction,
      read: false,
      acknowledged: false,
      resolved: false,
      simulatedOutputs: outputs
    };
  }
  const offlineSensors = [];
  if (reading.pir.status === "offline") offlineSensors.push("PIR Motion");
  if (reading.acoustic.status === "offline") offlineSensors.push("Acoustic Sound");
  if (reading.vibration.status === "offline") offlineSensors.push("Piezo Vibration");
  let offlineAlert = null;
  if (offlineSensors.length > 0) {
    const outputs = {
      buzzerActive: false,
      warningLedActive: !suppressOutputs && settings.alerts.ledSimulationEnabled,
      criticalAlarmActive: false
    };
    offlineAlert = {
      id: `alt-${crypto.randomUUID()}`,
      eventId: `offline-${event.id}`,
      eventCode,
      deviceId: reading.deviceId,
      zone: reading.zone || "Perimeter Entry Zone A",
      category: "SENSOR_OFFLINE",
      source: reading.source,
      timestamp: reading.timestamp,
      severity: offlineSensors.length >= 2 ? "Critical" : "Warning",
      threatScore: analysis.threatScore,
      title: `Sensor Channel Offline (${offlineSensors.join(", ")} · ${eventCode})`,
      message: `${offlineSensors.join(" and ")} marked offline during ${eventCode}. Fault-tolerant fusion excluded offline channels and redistributed weights across ${analysis.healthySensorCount}/3 healthy sensors.`,
      recommendedResponse: "Inspect physical sensor wiring, power supply, and ESP32/edge node bus connectivity.",
      read: false,
      acknowledged: false,
      resolved: false,
      simulatedOutputs: outputs
    };
  }
  const reportCode = await nextReportCode();
  const report = {
    id: `rpt-${crypto.randomUUID()}`,
    reportCode,
    reportType: "SENSOR_FUSION",
    timestamp: reading.timestamp,
    securityZone: reading.zone || "Perimeter Entry Zone A",
    location: reading.location || "Main Entry Perimeter",
    sourceRefId: event.id,
    sourceRefCode: eventCode,
    sensorReadingsSummary: {
      deviceId: reading.deviceId,
      source: reading.source,
      pirIntensity: reading.pir.intensity,
      pirMotionDetected: reading.pir.motionDetected,
      pirStatus: reading.pir.status,
      acousticDb: reading.acoustic.decibels,
      acousticUnusual: reading.acoustic.unusualSound,
      acousticClassification: reading.acoustic.classification,
      acousticStatus: reading.acoustic.status,
      vibrationIntensity: reading.vibration.intensity,
      vibrationTampering: reading.vibration.tamperingDetected,
      vibrationStatus: reading.vibration.status
    },
    sensorAvailability: {
      pir: reading.pir.status,
      acoustic: reading.acoustic.status,
      vibration: reading.vibration.status,
      healthyCount: analysis.healthySensorCount
    },
    individualSensorAnalysis: analysis.sensorEvaluations,
    fusionResult: `${analysis.overallStatus} · ${analysis.classification} (Confidence ${analysis.confidence}% heuristic)`,
    threatScore: analysis.threatScore,
    threatClassification: analysis.classification,
    faceVerificationResult: null,
    matchedUserName: null,
    similarityScore: null,
    eyeLivenessResult: null,
    blinkCount: null,
    accessDecision: null,
    explanation: analysis.explanation,
    recommendedAction: analysis.recommendedAction
  };
  await db.collection("sensor_readings").insertOne({
    ...reading,
    _id: reading.id,
    ownerUserId: owner.userId,
    ownerEmail: owner.email
  });
  await db.collection("security_events").insertOne({
    ...event,
    _id: event.id,
    ownerUserId: owner.userId,
    ownerEmail: owner.email
  });
  if (generatedAlert) {
    await db.collection("alerts").insertOne({
      ...generatedAlert,
      _id: generatedAlert.id,
      ownerUserId: owner.userId,
      ownerEmail: owner.email
    });
  }
  if (offlineAlert) {
    await db.collection("alerts").insertOne({
      ...offlineAlert,
      _id: offlineAlert.id,
      ownerUserId: owner.userId,
      ownerEmail: owner.email
    });
  }
  await db.collection("security_reports").insertOne({
    ...report,
    _id: report.id,
    ownerUserId: owner.userId,
    ownerEmail: owner.email
  });
  return { reading, event, alert: generatedAlert ?? offlineAlert, simulatedOutputs: nextOutputs, report };
}
function resolveOverallStatus(ev) {
  if (ev.overallStatus) return ev.overallStatus;
  if (ev.analysis?.overallStatus) return ev.analysis.overallStatus;
  if (ev.analysis?.classification === "Critical") return "Critical";
  if (ev.analysis?.classification === "Suspicious" || ev.analysis?.classification === "Low Risk") return "Warning";
  return "Normal";
}
function extractQrToken(rawPayload) {
  const trimmed = (rawPayload || "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed.qrToken) return String(parsed.qrToken).trim();
      if (parsed.token) return String(parsed.token).trim();
    } catch {
    }
  }
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.includes("qrToken=")) {
    try {
      const qIdx = trimmed.indexOf("?");
      const query = qIdx >= 0 ? trimmed.slice(qIdx + 1) : "";
      const params = new URLSearchParams(query);
      const token = params.get("qrToken") ?? params.get("token");
      if (token) return token.trim();
    } catch {
    }
  }
  return trimmed;
}
const app = express();
app.use(express.json({ limit: "1mb" }));
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
const wsClientMeta = /* @__PURE__ */ new Map();
function broadcastWs(type, payload) {
  const frame = JSON.stringify({ type, payload });
  for (const client of wsClientMeta.keys()) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(frame);
    }
  }
}
function broadcastToUser(userId, type, payload) {
  if (!userId) return;
  const frame = JSON.stringify({ type, payload });
  for (const [client, meta] of wsClientMeta.entries()) {
    if (client.readyState === WebSocket.OPEN && (meta.userId === userId || meta.isAdmin)) {
      client.send(frame);
    }
  }
}
server.on("upgrade", (req, socket, head) => {
  const reqUrl = req.url || "/";
  if (!reqUrl.startsWith("/ws")) return;
  if (springReachable) {
    wss.handleUpgrade(req, socket, head, (clientWs) => {
      const wsBase = SPRING_TARGET.replace(/^http/i, "ws");
      const upstreamWs = new WebSocket(`${wsBase}${reqUrl}`);
      upstreamWs.on("open", () => {
        clientWs.on("message", (data) => {
          if (upstreamWs.readyState === WebSocket.OPEN) upstreamWs.send(data);
        });
      });
      upstreamWs.on("message", (data) => {
        if (clientWs.readyState === WebSocket.OPEN) clientWs.send(data.toString());
      });
      upstreamWs.on("close", () => clientWs.close());
      upstreamWs.on("error", () => clientWs.close());
      clientWs.on("close", () => upstreamWs.close());
    });
    return;
  }
  const parsed = new URL(reqUrl, `http://${req.headers.host || "localhost"}`);
  const token = parsed.searchParams.get("token") || "";
  let decodedUserId = "";
  let decodedAdmin = false;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    decodedUserId = String(decoded.sub || "");
    decodedAdmin = isPrimaryAdminEmail(String(decoded.email || ""));
  } catch {
    socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    wsClientMeta.set(ws, { userId: decodedUserId, isAdmin: decodedAdmin });
    ws.on("close", () => wsClientMeta.delete(ws));
  });
});
app.use("/api", async (req, res, next) => {
  if (!await isSpringBootAlive()) {
    next();
    return;
  }
  try {
    const targetUrl = `${SPRING_TARGET}/api${req.url}`;
    const headers = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (!v || k.toLowerCase() === "host" || k.toLowerCase() === "content-length") continue;
      headers[k] = Array.isArray(v) ? v.join(", ") : v;
    }
    const hasBody = !["GET", "HEAD"].includes(req.method.toUpperCase());
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: hasBody && req.body !== void 0 ? JSON.stringify(req.body) : void 0
    });
    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      if (["transfer-encoding", "content-encoding", "content-length"].includes(key.toLowerCase())) return;
      res.setHeader(key, value);
    });
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch {
    springReachable = false;
    next();
  }
});
async function requireAuth(req, res, next) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required. Please log in to access EdgeGuard AI." });
    return;
  }
  const token = auth.slice(7).trim();
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = String(decoded.sub || "");
    const user = await findUserById(userId);
    if (!user) {
      res.status(401).json({ error: "User account no longer exists. Please sign in again." });
      return;
    }
    if (user.active === false && !isPrimaryAdminEmail(user.email)) {
      res.status(403).json({ error: "This operator account has been suspended by the administrator." });
      return;
    }
    if (user.tokenInvalidBefore && typeof decoded.iat === "number") {
      const invalidBeforeMs = Date.parse(user.tokenInvalidBefore);
      if (Number.isFinite(invalidBeforeMs) && decoded.iat * 1e3 < invalidBeforeMs - 1e3) {
        res.status(401).json({ error: "Session expired after security update. Please sign in again." });
        return;
      }
    }
    const enforcedRole = resolveSingleAdminRole(user.email);
    req.authUserId = user.id;
    req.authUserRole = enforcedRole;
    req.authUserEmail = user.email.toLowerCase();
    req.authUserName = user.fullName;
    next();
  } catch {
    res.status(401).json({ error: "Your session token is invalid or expired. Please log in again." });
  }
}
function requireAdmin(req, res, next) {
  if (req.authUserRole !== "ADMIN" || !isPrimaryAdminEmail(req.authUserEmail)) {
    res.status(403).json({
      error: `Access restricted: Only the single primary administrator (${PRIMARY_ADMIN_EMAIL}) can access the Admin Dashboard.`
    });
    return;
  }
  next();
}
function extractOptionalAuth(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return null;
  try {
    const decoded = jwt.verify(auth.slice(7).trim(), JWT_SECRET);
    const userId = String(decoded.sub || "");
    const email = String(decoded.email || "").trim().toLowerCase();
    return userId ? { userId, email } : null;
  } catch {
    return null;
  }
}
app.post("/api/auth/register", async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const fullName = String(req.body?.fullName || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const confirmPassword = String(req.body?.confirmPassword || "");
  if (fullName.length < 2) {
    res.status(400).json({ error: "Full name must be at least 2 characters." });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Please provide a valid email address." });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: "Password and confirm password do not match." });
    return;
  }
  if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    res.status(400).json({
      error: "Password must be at least 8 characters and include uppercase, lowercase, and a number."
    });
    return;
  }
  const existing = await findUserByEmail(email);
  if (existing) {
    res.status(409).json({ error: "An account with this email address already exists." });
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const passwordHash = await bcrypt.hash(password, 10);
  const role = resolveSingleAdminRole(email);
  const user = {
    id: crypto.randomUUID(),
    fullName,
    email,
    passwordHash,
    role,
    active: true,
    createdAt: now,
    lastLoginAt: now
  };
  await db.collection("users").insertOne({ ...user, _id: user.id });
  await recordUserActivity({
    req,
    actorUserId: user.id,
    actorName: user.fullName,
    actorEmail: user.email,
    actorRole: role,
    actionType: "USER_REGISTERED",
    resource: `User ${user.email}`,
    details: role === "ADMIN" ? "Primary single-admin account registered and initialized." : `New operator account registered (${fullName}).`,
    status: "SUCCESS"
  });
  const token = signAuthToken(user, role, DEFAULT_EXPIRATION_MS);
  res.status(201).json({
    token,
    expiresInMs: DEFAULT_EXPIRATION_MS,
    user: toPublicAuthUser(user),
    message: role === "ADMIN" ? "Primary Administrator account registered successfully." : "Account registered successfully."
  });
});
app.post("/api/auth/login", async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const rememberMe = Boolean(req.body?.rememberMe);
  const user = await findUserByEmail(email);
  if (!user || !user.passwordHash || !await bcrypt.compare(password, user.passwordHash)) {
    await recordUserActivity({
      req,
      actorUserId: user?.id ?? null,
      actorName: user?.fullName ?? "Unknown Visitor",
      actorEmail: email || "unknown",
      actorRole: user ? resolveSingleAdminRole(user.email) : "ANONYMOUS",
      actionType: "USER_LOGIN_FAILED",
      resource: "Authentication Gate",
      details: `Failed login attempt for ${email || "empty email"}.`,
      status: "FAILED"
    });
    res.status(401).json({ error: "Invalid email address or password." });
    return;
  }
  if (user.active === false && !isPrimaryAdminEmail(user.email)) {
    await recordUserActivity({
      req,
      actorUserId: user.id,
      actorName: user.fullName,
      actorEmail: user.email,
      actorRole: "OPERATOR",
      actionType: "USER_LOGIN_FAILED",
      resource: "Authentication Gate",
      details: `Blocked sign-in for suspended operator ${user.email}.`,
      status: "WARNING"
    });
    res.status(403).json({
      error: "Your operator account has been suspended by the administrator."
    });
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const enforcedRole = resolveSingleAdminRole(user.email);
  user.lastLoginAt = now;
  user.role = enforcedRole;
  user.active = true;
  const rawId = user._id;
  const filter = rawId !== void 0 ? { _id: rawId } : { email: user.email };
  await db.collection("users").updateOne(filter, { $set: { id: user.id, email: user.email.toLowerCase(), lastLoginAt: now, role: enforcedRole, active: true } });
  await recordUserActivity({
    req,
    actorUserId: user.id,
    actorName: user.fullName,
    actorEmail: user.email,
    actorRole: enforcedRole,
    actionType: "USER_LOGIN",
    resource: "Authentication Gate",
    details: enforcedRole === "ADMIN" ? "Primary single administrator signed in." : `Operator ${user.fullName} signed in.`,
    status: "SUCCESS"
  });
  const expiresInMs = rememberMe ? REMEMBER_EXPIRATION_MS : DEFAULT_EXPIRATION_MS;
  const token = signAuthToken(user, enforcedRole, expiresInMs);
  res.json({
    token,
    expiresInMs,
    user: toPublicAuthUser(user),
    message: "Login successful."
  });
});
app.post("/api/auth/logout", requireAuth, async (req, res) => {
  await recordUserActivity({
    req,
    actorUserId: req.authUserId,
    actorName: req.authUserName,
    actorEmail: req.authUserEmail,
    actorRole: req.authUserRole,
    actionType: "USER_LOGOUT",
    resource: "Authentication Gate",
    details: `${req.authUserRole === "ADMIN" ? "Administrator" : "Operator"} ${req.authUserName} signed out.`,
    status: "SUCCESS"
  });
  res.json({ ok: true });
});
app.get("/api/auth/me", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const userId = req.authUserId || "";
  const user = await findUserById(userId);
  if (!user) {
    res.status(401).json({ error: "User account no longer exists." });
    return;
  }
  const enforcedRole = resolveSingleAdminRole(user.email);
  if (user.role !== enforcedRole) {
    user.role = enforcedRole;
    await db.collection("users").updateOne({ $or: [{ id: user.id }, { _id: user.id }] }, { $set: { role: enforcedRole } });
  }
  res.json({
    user: toPublicAuthUser(user)
  });
});
app.patch("/api/auth/profile", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const user = await findUserById(req.authUserId || "");
  if (!user) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  const nextName = String(req.body?.fullName ?? user.fullName).trim();
  const requestedEmail = String(req.body?.email ?? user.email).trim().toLowerCase();
  if (nextName.length < 2 || nextName.length > 80) {
    res.status(400).json({ error: "Full name must be between 2 and 80 characters." });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requestedEmail)) {
    res.status(400).json({ error: "Please provide a valid email address." });
    return;
  }
  const currentEmailNorm = user.email.trim().toLowerCase();
  const isAdmin = isPrimaryAdminEmail(currentEmailNorm);
  if (isAdmin && requestedEmail !== currentEmailNorm) {
    res.status(403).json({
      error: "The primary administrator email address is protected and cannot be changed."
    });
    return;
  }
  if (!isAdmin && isPrimaryAdminEmail(requestedEmail)) {
    res.status(403).json({ error: "This email address is reserved." });
    return;
  }
  if (requestedEmail !== currentEmailNorm) {
    const existing = await findUserByEmail(requestedEmail);
    if (existing && existing.id !== user.id) {
      res.status(409).json({ error: "Another account already uses this email address." });
      return;
    }
  }
  user.fullName = nextName;
  user.email = requestedEmail;
  const rawId = user._id;
  const filter = rawId !== void 0 ? { _id: rawId } : { id: user.id };
  await db.collection("users").updateOne(filter, { $set: { fullName: nextName, email: requestedEmail } });
  const enforcedRole = resolveSingleAdminRole(requestedEmail);
  const freshToken = signAuthToken(user, enforcedRole, DEFAULT_EXPIRATION_MS);
  await recordUserActivity({
    req,
    actorUserId: user.id,
    actorName: nextName,
    actorEmail: requestedEmail,
    actorRole: enforcedRole,
    actionType: "PROFILE_UPDATED",
    resource: "Account Profile",
    details: `Updated profile details (${nextName} · ${requestedEmail}).`,
    status: "SUCCESS"
  });
  res.json({
    user: toPublicAuthUser(user),
    token: freshToken,
    message: "Profile updated successfully."
  });
});
app.post("/api/auth/change-password", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const user = await findUserById(req.authUserId || "");
  if (!user) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  const currentPassword = String(req.body?.currentPassword || "");
  const newPassword = String(req.body?.newPassword || "");
  const confirmPassword = String(req.body?.confirmPassword || "");
  if (!currentPassword) {
    res.status(400).json({ error: "Please enter your current password." });
    return;
  }
  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    res.status(400).json({ error: "Current password is incorrect." });
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({ error: "New password and confirmation do not match." });
    return;
  }
  if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    res.status(400).json({
      error: "New password must be at least 8 characters and include uppercase, lowercase, and a number."
    });
    return;
  }
  if (currentPassword === newPassword) {
    res.status(400).json({ error: "New password must be different from your current password." });
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const passwordHash = await bcrypt.hash(newPassword, 10);
  user.passwordHash = passwordHash;
  user.passwordUpdatedAt = now;
  user.tokenInvalidBefore = now;
  const rawId = user._id;
  const filter = rawId !== void 0 ? { _id: rawId } : { id: user.id };
  await db.collection("users").updateOne(filter, {
    $set: {
      passwordHash,
      passwordUpdatedAt: now,
      tokenInvalidBefore: now
    }
  });
  const enforcedRole = resolveSingleAdminRole(user.email);
  const freshToken = signAuthToken(user, enforcedRole, DEFAULT_EXPIRATION_MS);
  await recordUserActivity({
    req,
    actorUserId: user.id,
    actorName: user.fullName,
    actorEmail: user.email,
    actorRole: enforcedRole,
    actionType: "PASSWORD_CHANGED",
    resource: "Account Security",
    details: "Password changed and older sessions invalidated.",
    status: "SUCCESS"
  });
  res.json({
    user: toPublicAuthUser(user),
    token: freshToken,
    message: "Password updated successfully."
  });
});
app.post("/api/auth/password-reset/request", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const user = await findUserById(req.authUserId || "");
  if (!user) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  const requestedEmail = String(req.body?.email ?? user.email).trim().toLowerCase();
  if (requestedEmail !== user.email.trim().toLowerCase()) {
    res.status(400).json({ error: "Email must match your signed-in account email address." });
    return;
  }
  const code = String(crypto.randomInt(1e5, 1e6));
  const codeHash = crypto.createHash("sha256").update(`${user.id}:${code}`).digest("hex");
  const now = /* @__PURE__ */ new Date();
  const expiresAt = new Date(now.getTime() + 10 * 6e4).toISOString();
  await db.collection("password_reset_tokens").deleteMany({ userId: user.id });
  await db.collection("password_reset_tokens").insertOne({
    _id: crypto.randomUUID(),
    userId: user.id,
    email: user.email.toLowerCase(),
    codeHash,
    attempts: 0,
    used: false,
    createdAt: now.toISOString(),
    expiresAt
  });
  let deliveryChannel = "in_app_verification";
  const webhookUrl = stripQuotes(process.env.SMTP_WEBHOOK_URL);
  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: user.email,
          subject: "EdgeGuard AI Password Reset Verification Code",
          code,
          expiresAt
        })
      });
      deliveryChannel = "email_webhook";
    } catch {
      deliveryChannel = "in_app_verification";
    }
  }
  res.json({
    sent: true,
    expiresAt,
    deliveryChannel,
    verificationChallenge: deliveryChannel === "in_app_verification" ? code : void 0,
    message: deliveryChannel === "email_webhook" ? `A 6-digit verification code has been dispatched to ${user.email}.` : `Verification code generated for ${user.email}. Enter the 6-digit code below within 10 minutes to confirm reset.`
  });
});
app.post("/api/auth/password-reset/confirm", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const user = await findUserById(req.authUserId || "");
  if (!user) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  const code = String(req.body?.code || "").trim();
  const newPassword = String(req.body?.newPassword || "");
  const confirmPassword = String(req.body?.confirmPassword || "");
  if (!/^\d{6}$/.test(code)) {
    res.status(400).json({ error: "Please enter the 6-digit verification code." });
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({ error: "New password and confirmation do not match." });
    return;
  }
  if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    res.status(400).json({
      error: "New password must be at least 8 characters and include uppercase, lowercase, and a number."
    });
    return;
  }
  const tokenDoc = await db.collection("password_reset_tokens").findOne({ userId: user.id, used: false });
  if (!tokenDoc) {
    res.status(400).json({ error: "No active reset request found. Request a new verification code." });
    return;
  }
  if (Date.now() > Date.parse(tokenDoc.expiresAt)) {
    await db.collection("password_reset_tokens").deleteOne({ _id: tokenDoc._id });
    res.status(400).json({ error: "Verification code has expired. Please request a new code." });
    return;
  }
  if ((tokenDoc.attempts || 0) >= 5) {
    await db.collection("password_reset_tokens").deleteOne({ _id: tokenDoc._id });
    res.status(429).json({ error: "Too many invalid verification attempts. Request a new code." });
    return;
  }
  const expectedHash = crypto.createHash("sha256").update(`${user.id}:${code}`).digest("hex");
  if (expectedHash !== tokenDoc.codeHash) {
    await db.collection("password_reset_tokens").updateOne({ _id: tokenDoc._id }, { $inc: { attempts: 1 } });
    res.status(400).json({ error: "Invalid verification code. Please check and try again." });
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const passwordHash = await bcrypt.hash(newPassword, 10);
  user.passwordHash = passwordHash;
  user.passwordUpdatedAt = now;
  user.tokenInvalidBefore = now;
  const rawId = user._id;
  const filter = rawId !== void 0 ? { _id: rawId } : { id: user.id };
  await db.collection("users").updateOne(filter, {
    $set: {
      passwordHash,
      passwordUpdatedAt: now,
      tokenInvalidBefore: now
    }
  });
  await db.collection("password_reset_tokens").updateOne({ _id: tokenDoc._id }, { $set: { used: true, usedAt: now } });
  const enforcedRole = resolveSingleAdminRole(user.email);
  const freshToken = signAuthToken(user, enforcedRole, DEFAULT_EXPIRATION_MS);
  await recordUserActivity({
    req,
    actorUserId: user.id,
    actorName: user.fullName,
    actorEmail: user.email,
    actorRole: enforcedRole,
    actionType: "PASSWORD_RESET",
    resource: "Account Security",
    details: "Password reset completed using verified 6-digit security code.",
    status: "SUCCESS"
  });
  res.json({
    user: toPublicAuthUser(user),
    token: freshToken,
    message: "Password reset verified and saved successfully."
  });
});
app.post("/api/auth/revoke-sessions", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const user = await findUserById(req.authUserId || "");
  if (!user) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  user.tokenInvalidBefore = now;
  const rawId = user._id;
  const filter = rawId !== void 0 ? { _id: rawId } : { id: user.id };
  await db.collection("users").updateOne(filter, { $set: { tokenInvalidBefore: now } });
  const enforcedRole = resolveSingleAdminRole(user.email);
  const freshToken = signAuthToken(user, enforcedRole, DEFAULT_EXPIRATION_MS);
  res.json({
    token: freshToken,
    user: toPublicAuthUser(user),
    message: "All previous sessions have been signed out."
  });
});
app.get("/api/user/preferences", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const prefs = await getUserPreferences(req.authUserId || "");
  res.json({ preferences: prefs });
});
app.put("/api/user/preferences", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const user = await findUserById(req.authUserId || "");
  if (!user) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  const existing = normalizeUserPreferences(user.preferences);
  const body = req.body ?? {};
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const merged = normalizeUserPreferences({
    theme: body.theme ?? existing.theme,
    notifications: {
      ...existing.notifications,
      ...body.notifications ?? {}
    },
    region: {
      ...existing.region,
      ...body.region ?? {}
    },
    updatedAt: now
  });
  user.preferences = merged;
  const rawId = user._id;
  const filter = rawId !== void 0 ? { _id: rawId } : { id: user.id };
  await db.collection("users").updateOne(filter, { $set: { preferences: merged } });
  const currentSettings = await getSettings(user.id);
  const docId = `settings_${user.id}`;
  const alertsActive = merged.notifications.securityNotifications && merged.notifications.alertNotifications;
  await db.collection("system_settings").updateOne(
    { _id: docId },
    {
      $set: {
        ...currentSettings,
        id: docId,
        ownerUserId: user.id,
        ownerEmail: user.email,
        alerts: {
          ...currentSettings.alerts,
          autoGenerateOnCritical: alertsActive,
          autoGenerateOnSuspicious: alertsActive,
          buzzerSimulationEnabled: alertsActive
        },
        updatedAt: now
      }
    },
    { upsert: true }
  );
  await recordUserActivity({
    req,
    actorUserId: user.id,
    actorName: user.fullName,
    actorEmail: user.email,
    actorRole: resolveSingleAdminRole(user.email),
    actionType: "PREFERENCES_UPDATED",
    resource: "User Preferences",
    details: `Updated appearance (${merged.theme}), notifications, and region (${merged.region.language} · ${merged.region.dateFormat} · ${merged.region.timeZone}).`,
    status: "SUCCESS"
  });
  broadcastToUser(user.id, "preferences:updated", merged);
  res.json({ preferences: merged, user: toPublicAuthUser(user) });
});
const OFFLINE_INQUIRIES_PATH = path.resolve(process.cwd(), "data", "contact_inquiries.json");

function readOfflineInquiries() {
  try {
    if (fs.existsSync(OFFLINE_INQUIRIES_PATH)) {
      return JSON.parse(fs.readFileSync(OFFLINE_INQUIRIES_PATH, "utf8"));
    }
  } catch {
    // fallback
  }
  return [];
}

function persistOfflineInquiry(item) {
  try {
    const dir = path.dirname(OFFLINE_INQUIRIES_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const current = readOfflineInquiries();
    current.push(item);
    fs.writeFileSync(OFFLINE_INQUIRIES_PATH, JSON.stringify(current, null, 2), "utf8");
  } catch (err) {
    console.warn("Failed persisting offline inquiry:", err);
  }
}

app.post("/api/contact", async (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const message = String(req.body?.message || "").trim();
  if (name.length < 2) {
    res.status(400).json({ error: "Please enter your full name (minimum 2 characters)." });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }
  if (message.length < 5) {
    res.status(400).json({ error: "Please enter your message (minimum 5 characters)." });
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const inquiry = {
    id: `inq-${crypto.randomUUID()}`,
    name,
    email,
    message,
    createdAt: now,
    ipAddress: getClientIp(req)
  };

  if (mongoDb) {
    try {
      await mongoDb.collection("contact_inquiries").insertOne({ ...inquiry, _id: inquiry.id });
      res.status(201).json({
        ok: true,
        inquiry,
        databaseName: mongoDb.databaseName,
        collection: "contact_inquiries",
        message: `Inquiry successfully submitted and saved to MongoDB Atlas database "${mongoDb.databaseName}".`
      });
      return;
    } catch (err) {
      console.warn("MongoDB Atlas insert failed, saving to local backup:", err);
    }
  }

  // Resilient fallback: Save to local persistent storage so inquiry is never dropped
  persistOfflineInquiry(inquiry);
  res.status(201).json({
    ok: true,
    inquiry,
    databaseName: "edgeguard (Local Storage Queue)",
    collection: "contact_inquiries",
    message: "Thank you! Your inquiry has been received and safely recorded. Our team will contact you shortly."
  });
});

app.get("/api/contact", async (req, res) => {
  if (mongoDb) {
    try {
      const records = await mongoDb.collection("contact_inquiries").find({}).sort({ createdAt: -1 }).toArray();
      res.json({ inquiries: records });
      return;
    } catch {
      // fallback
    }
  }
  res.json({ inquiries: readOfflineInquiries() });
});
app.post("/api/qr/generate", async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const auth = extractOptionalAuth(req);
  const nodeCode = String(req.body?.nodeCode || "").trim() || "EDGE-NODE-01";
  const purpose = String(req.body?.purpose || "").trim() || "MOBILE_QR_ACCESS";
  const now = /* @__PURE__ */ new Date();
  const expires = new Date(now.getTime() + 15 * 6e4);
  const token = `EGQR-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  const session = {
    id: crypto.randomUUID(),
    token,
    nodeCode,
    purpose,
    status: "PENDING",
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    scanCount: 0,
    ...auth ? { ownerUserId: auth.userId, ownerEmail: auth.email } : {}
  };
  await db.collection("qr_sessions").insertOne({ ...session, _id: session.id });
  const dbStatus = await getDatabaseStatus();
  res.status(201).json({
    session,
    databaseName: dbStatus.databaseName,
    collection: "qr_sessions"
  });
});
app.post("/api/qr/scan", async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const rawPayload = String(req.body?.rawPayload || "");
  const extractedToken = extractQrToken(rawPayload);
  if (!extractedToken) {
    res.status(400).json({ error: "Could not find a valid EdgeGuard QR token inside the scanned payload." });
    return;
  }
  const scanSource = String(req.body?.scanSource || "").trim() || "MOBILE_QR_SCAN";
  const deviceInfo = String(req.body?.deviceInfo || "").trim() || "Mobile Browser";
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const rawSession = await db.collection("qr_sessions").findOne({ token: extractedToken });
  const session = rawSession ? normalizeMongoDoc(rawSession) : null;
  let threatScore = 0;
  let classification = "Normal";
  if (session?.ownerUserId) {
    const eventsDesc = await getAllEventsDesc(session.ownerUserId);
    const latestEvent = eventsDesc[0];
    threatScore = latestEvent?.analysis.threatScore ?? 0;
    classification = latestEvent ? resolveOverallStatus(latestEvent) : "Normal";
  }
  if (!session) {
    const invalidLog = {
      id: crypto.randomUUID(),
      sessionId: null,
      token: extractedToken,
      nodeCode: "UNKNOWN",
      scannedAt: nowIso,
      scanSource,
      deviceInfo,
      threatScoreSnapshot: threatScore,
      classificationSnapshot: classification,
      verificationStatus: "INVALID"
    };
    await db.collection("qr_scan_logs").insertOne({ ...invalidLog, _id: invalidLog.id });
    res.status(404).json({ error: `QR code token "${extractedToken}" was not found. Please generate a fresh QR code.` });
    return;
  }
  if (session.expiresAt && Date.now() > Date.parse(session.expiresAt)) {
    session.status = "EXPIRED";
    const expiredLog = {
      id: crypto.randomUUID(),
      sessionId: session.id,
      token: session.token,
      nodeCode: session.nodeCode,
      scannedAt: nowIso,
      scanSource,
      deviceInfo,
      threatScoreSnapshot: threatScore,
      classificationSnapshot: classification,
      verificationStatus: "EXPIRED",
      ...session.ownerUserId ? { ownerUserId: session.ownerUserId, ownerEmail: session.ownerEmail } : {}
    };
    await db.collection("qr_sessions").updateOne({ token: session.token }, { $set: { status: "EXPIRED" } });
    await db.collection("qr_scan_logs").insertOne({ ...expiredLog, _id: expiredLog.id });
    res.status(410).json({ error: `QR token "${session.token}" has expired. Please generate a fresh QR code.` });
    return;
  }
  session.status = "VERIFIED";
  session.scanCount = (session.scanCount || 0) + 1;
  session.lastScannedAt = nowIso;
  session.lastDeviceInfo = deviceInfo;
  const scanLog = {
    id: crypto.randomUUID(),
    sessionId: session.id,
    token: session.token,
    nodeCode: session.nodeCode,
    scannedAt: nowIso,
    scanSource,
    deviceInfo,
    threatScoreSnapshot: threatScore,
    classificationSnapshot: classification,
    verificationStatus: "VERIFIED",
    ...session.ownerUserId ? { ownerUserId: session.ownerUserId, ownerEmail: session.ownerEmail } : {}
  };
  await db.collection("qr_sessions").updateOne(
    { token: session.token },
    {
      $set: {
        status: session.status,
        scanCount: session.scanCount,
        lastScannedAt: session.lastScannedAt,
        lastDeviceInfo: session.lastDeviceInfo
      }
    }
  );
  await db.collection("qr_scan_logs").insertOne({ ...scanLog, _id: scanLog.id });
  const dbStatus = await getDatabaseStatus();
  res.json({
    verified: true,
    message: "QR code verified and recorded.",
    session,
    scanLog,
    databaseName: dbStatus.databaseName,
    collectionsUpdated: ["qr_sessions", "qr_scan_logs"],
    latestThreatScore: threatScore,
    latestClassification: classification
  });
});
app.get("/api/qr/status/:token", async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const cleanToken = extractQrToken(String(req.params.token || ""));
  const session = await db.collection("qr_sessions").findOne({ token: cleanToken });
  if (!session) {
    res.status(404).json({ error: "QR session not found." });
    return;
  }
  if (session.status === "PENDING" && session.expiresAt && Date.now() > Date.parse(session.expiresAt)) {
    session.status = "EXPIRED";
    await db.collection("qr_sessions").updateOne({ token: session.token }, { $set: { status: "EXPIRED" } });
  }
  const dbStatus = await getDatabaseStatus();
  res.json({ session: normalizeMongoDoc(session), databaseName: dbStatus.databaseName });
});
app.get("/api/qr/history", async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const auth = extractOptionalAuth(req);
  const limit = clampInt(Number(req.query.limit || 8), 1, 25);
  const scopeFilter = auth ? { ownerUserId: auth.userId } : { ownerUserId: { $exists: false } };
  const dbStatus = await getDatabaseStatus();
  const [rawLogs, totalSessions, totalScans] = await Promise.all([
    db.collection("qr_scan_logs").find(scopeFilter).sort({ scannedAt: -1 }).limit(limit).toArray(),
    db.collection("qr_sessions").countDocuments(scopeFilter),
    db.collection("qr_scan_logs").countDocuments(scopeFilter)
  ]);
  const logs = rawLogs.map((row) => normalizeMongoDoc(row));
  res.json({ logs, totalSessions, totalScans, databaseName: dbStatus.databaseName });
});
function getLanNetworkInfo(frontendPort = PORT) {
  const ifaces = os.networkInterfaces();
  const preferred = [];
  const fallback = [];
  for (const [name, list] of Object.entries(ifaces)) {
    if (!list) continue;
    const lower = name.toLowerCase();
    const isVirtualName = lower.includes("virtual") || lower.includes("vbox") || lower.includes("vmware") || lower.includes("hyper-v") || lower.includes("wsl") || lower.includes("docker") || lower.includes("vethernet");
    const isWifi = lower.includes("wi-fi") || lower.includes("wifi") || lower.includes("wlan") || lower.includes("wireless") || lower.startsWith("en0");
    for (const info of list) {
      if (info.family !== "IPv4" || info.internal) continue;
      if (info.address.startsWith("169.254.")) continue;
      if (!isVirtualName && isWifi) {
        preferred.unshift(info.address);
      } else if (!isVirtualName) {
        preferred.push(info.address);
      } else {
        fallback.push(info.address);
      }
    }
  }
  const publicUrl = stripQuotes(process.env.PUBLIC_URL).replace(/\/+$/, "");
  const lanIps = Array.from(/* @__PURE__ */ new Set([...preferred, ...fallback]));
  const lanUrls = [
    ...publicUrl ? [publicUrl] : [],
    ...lanIps.map((ip) => `http://${ip}:${frontendPort}`)
  ];
  return {
    port: frontendPort,
    lanIps,
    lanUrls,
    recommendedOrigin: lanUrls[0] ?? null
  };
}
app.get("/api/network/info", (req, res) => {
  const reqPort = Number(req.query.frontendPort || PORT) || PORT;
  res.json(getLanNetworkInfo(reqPort));
});
app.get("/api/health", async (_req, res) => {
  res.json({
    status: "ok",
    service: "EdgeGuard AI Backend & MongoDB Gateway",
    uptimeSeconds: Math.floor((Date.now() - START_TIME) / 1e3),
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    wsClients: wsClientMeta.size,
    inputMode: "MANUAL",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    dbStatus: await getDatabaseStatus()
  });
});
app.get("/api/db/status", async (_req, res) => {
  res.json(await getDatabaseStatus());
});
app.post("/api/db/reconnect", async (req, res) => {
  const auth = extractOptionalAuth(req);
  if (!auth) {
    res.status(401).json({ error: "Authentication required to trigger database reconnect." });
    return;
  }
  await connectMongoIfConfigured();
  const status = await getDatabaseStatus();
  broadcastWs("db:status", status);
  res.json(status);
});
async function buildDashboardSummary(ownerUserId) {
  const [eventsAll, alerts, readings, settings, dbStatus, faceProfiles, accessAttempts, securityReports] = await Promise.all([
    getAllEventsDesc(ownerUserId),
    getAllAlertsDesc(ownerUserId),
    getRecentReadingsAsc(24, ownerUserId),
    getSettings(ownerUserId),
    getDatabaseStatus(),
    getFaceProfilesStored(ownerUserId),
    getAccessAttemptsDesc(ownerUserId),
    getSecurityReportsDesc(ownerUserId)
  ]);
  const events = eventsAll.slice(0, 500);
  const simulatedOutputs = getUserOutputs(ownerUserId);
  const normalReadings = events.filter((e) => resolveOverallStatus(e) === "Normal").length;
  const warningReadings = events.filter((e) => resolveOverallStatus(e) === "Warning").length;
  const criticalReadings = events.filter((e) => resolveOverallStatus(e) === "Critical").length;
  const safeEvents = events.filter((e) => e.analysis.classification === "Safe").length;
  const lowRiskEvents = events.filter((e) => e.analysis.classification === "Low Risk").length;
  const suspiciousEvents = events.filter((e) => e.analysis.classification === "Suspicious").length;
  const criticalEvents = events.filter((e) => e.analysis.classification === "Critical").length;
  const activeAlerts = alerts.filter((a) => !a.resolved);
  const unreadAlerts = alerts.filter((a) => !a.read).length;
  const successfulAccessAttempts = accessAttempts.filter((a) => a.accessDecision === "Access Granted").length;
  const failedAccessAttempts = accessAttempts.filter((a) => a.accessDecision === "Access Denied").length;
  const manualVerificationRequiredAttempts = accessAttempts.filter(
    (a) => a.accessDecision === "Manual Verification Required"
  ).length;
  const latestEvent = events[0] ?? null;
  const latest = readings[readings.length - 1] ?? null;
  const overallStatus = latestEvent ? resolveOverallStatus(latestEvent) : "Normal";
  const timeline = readings.map((r, idx) => {
    const matched = events.find((e) => e.reading?.id === r.id);
    const d = new Date(r.timestamp);
    const time = d.toTimeString().slice(0, 8);
    return {
      idx,
      time,
      pir: r.pir.intensity,
      acoustic: r.acoustic.decibels,
      vibration: r.vibration.intensity,
      threatScore: matched?.analysis.threatScore ?? 0
    };
  });
  const sensorComparison = readings.length === 0 ? [] : [
    {
      sensor: "PIR Motion (%)",
      avgIntensity: Math.round(readings.reduce((s, r) => s + r.pir.intensity, 0) / readings.length),
      activations: readings.filter((r) => r.pir.motionDetected).length,
      reliability: Math.round(settings.sensorReliability.pir * 100)
    },
    {
      sensor: "Acoustic (dB)",
      avgIntensity: Math.round(readings.reduce((s, r) => s + r.acoustic.decibels, 0) / readings.length),
      activations: readings.filter((r) => r.acoustic.unusualSound).length,
      reliability: Math.round(settings.sensorReliability.acoustic * 100)
    },
    {
      sensor: "Piezo Vibration (%)",
      avgIntensity: Math.round(readings.reduce((s, r) => s + r.vibration.intensity, 0) / readings.length),
      activations: readings.filter((r) => r.vibration.tamperingDetected).length,
      reliability: Math.round(settings.sensorReliability.vibration * 100)
    }
  ];
  const buckets = /* @__PURE__ */ new Map();
  for (let i = events.length - 1; i >= 0; i--) {
    const ev = events[i];
    const d = new Date(ev.timestamp);
    const label = `${String(d.getHours()).padStart(2, "0")}:${String(Math.floor(d.getMinutes() / 15) * 15).padStart(2, "0")}`;
    const b = buckets.get(label) ?? { normal: 0, warning: 0, critical: 0, sum: 0, count: 0 };
    const st = resolveOverallStatus(ev);
    if (st === "Normal") b.normal += 1;
    else if (st === "Warning") b.warning += 1;
    else b.critical += 1;
    b.sum += ev.analysis.threatScore;
    b.count += 1;
    buckets.set(label, b);
  }
  const trends = Array.from(buckets.entries()).map(([label, b]) => ({
    label,
    normal: b.normal,
    warning: b.warning,
    critical: b.critical,
    avgScore: b.count > 0 ? Math.round(b.sum / b.count) : 0
  }));
  return {
    kpis: {
      totalReadings: events.length,
      totalEvents: events.length,
      normalReadings,
      warningReadings,
      criticalReadings,
      safeEvents,
      lowRiskEvents,
      suspiciousEvents,
      criticalEvents,
      activeAlerts: activeAlerts.length,
      unreadAlerts,
      currentThreatScore: latestEvent?.analysis.threatScore ?? 0,
      currentClassification: latestEvent?.analysis.classification ?? "Safe",
      overallStatus,
      totalAccessAttempts: accessAttempts.length,
      successfulAccessAttempts,
      failedAccessAttempts,
      manualVerificationRequiredAttempts,
      enrolledFaceProfiles: faceProfiles.filter((p) => p.active && p.authorized).length,
      totalSecurityReports: securityReports.length
    },
    latestReading: latest,
    latestEvent,
    recentEvents: events.slice(0, 10),
    recentAlerts: alerts.slice(0, 8),
    recentAccessAttempts: accessAttempts.slice(0, 6),
    recentReports: securityReports.slice(0, 6),
    distribution: [
      { name: "Normal", value: normalReadings, color: "#10B981" },
      { name: "Warning", value: warningReadings, color: "#F59E0B" },
      { name: "Critical", value: criticalReadings, color: "#EF4444" }
    ],
    timeline,
    sensorComparison,
    trends,
    simulatedOutputs,
    dbStatus,
    settings
  };
}
app.post("/api/sensors/readings", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const ownerEmail = req.authUserEmail || "";
  const validation = validateManualInput(req.body);
  if (!validation.valid || !validation.parsed) {
    res.status(400).json({
      error: validation.error ?? "Invalid sensor reading input.",
      fieldErrors: validation.fieldErrors ?? {}
    });
    return;
  }
  const settings = await getSettings(ownerUserId);
  const hdrSource = String(req.headers["x-edgeguard-source"] || "").trim().toLowerCase();
  const sourceOverride = hdrSource === "esp32" ? "esp32_hardware" : hdrSource === "hardware" ? "HARDWARE" : validation.parsed.source;
  const reading = buildManualReadingPayload(validation.parsed, settings, sourceOverride);
  try {
    const result = await processAndSaveReading(reading, { userId: ownerUserId, email: ownerEmail }, false);
    await recordUserActivity({
      req,
      actionType: reading.source === "MANUAL" ? "SENSOR_SUBMITTED" : "HARDWARE_SENSOR_INGESTED",
      resource: `${result.event.eventCode} (${reading.deviceId})`,
      details: `Submitted ${reading.source} sensor data: PIR ${reading.pir.intensity}%, Acoustic ${reading.acoustic.decibels} dB, Vibration ${reading.vibration.intensity}% -> Score ${result.event.analysis.threatScore} (${result.event.analysis.overallStatus}).`,
      status: result.event.analysis.overallStatus === "Critical" ? "WARNING" : "SUCCESS"
    });
    broadcastToUser(ownerUserId, "event:created", result);
    res.status(201).json(result);
  } catch (err) {
    res.status(err?.statusCode || 500).json({ error: err instanceof Error ? err.message : "Failed to record reading." });
  }
});
app.post("/api/sensors/ingest", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const ownerEmail = req.authUserEmail || "";
  const validation = validateManualInput({ ...req.body, source: req.body?.source || "HARDWARE" });
  if (!validation.valid || !validation.parsed) {
    res.status(400).json({
      error: validation.error ?? "Invalid sensor reading input.",
      fieldErrors: validation.fieldErrors ?? {}
    });
    return;
  }
  const settings = await getSettings(ownerUserId);
  const hdrSource = String(req.headers["x-edgeguard-source"] || "").trim().toLowerCase();
  const sourceOverride = hdrSource === "esp32" ? "esp32_hardware" : hdrSource === "hardware" ? "HARDWARE" : validation.parsed.source;
  const reading = buildManualReadingPayload(validation.parsed, settings, sourceOverride);
  try {
    const result = await processAndSaveReading(reading, { userId: ownerUserId, email: ownerEmail }, false);
    await recordUserActivity({
      req,
      actionType: reading.source === "MANUAL" ? "SENSOR_SUBMITTED" : "HARDWARE_SENSOR_INGESTED",
      resource: `${result.event.eventCode} (${reading.deviceId})`,
      details: `Ingested ${reading.source} sensor data: PIR ${reading.pir.intensity}%, Acoustic ${reading.acoustic.decibels} dB, Vibration ${reading.vibration.intensity}% -> Score ${result.event.analysis.threatScore} (${result.event.analysis.overallStatus}).`,
      status: result.event.analysis.overallStatus === "Critical" ? "WARNING" : "SUCCESS"
    });
    broadcastToUser(ownerUserId, "event:created", result);
    res.status(201).json({
      ...result,
      actuatorCommands: {
        buzzer: Boolean(result.simulatedOutputs?.buzzerActive),
        warningLed: Boolean(result.simulatedOutputs?.warningLedActive),
        criticalAlarm: Boolean(result.simulatedOutputs?.criticalAlarmActive)
      }
    });
  } catch (err) {
    res.status(err?.statusCode || 500).json({ error: err instanceof Error ? err.message : "Failed to ingest reading." });
  }
});
async function ensureUserHardwareToken(db, user) {
  if (user.hardwareIngestToken && typeof user.hardwareIngestToken === "string" && user.hardwareIngestToken.startsWith("eghw_")) {
    return user.hardwareIngestToken;
  }
  const token = `eghw_${crypto.randomBytes(20).toString("hex")}`;
  const rawId = user._id;
  const filter = rawId !== void 0 ? { _id: rawId } : { id: user.id };
  await db.collection("users").updateOne(filter, {
    $set: { hardwareIngestToken: token, hardwareTokenUpdatedAt: (/* @__PURE__ */ new Date()).toISOString() }
  });
  return token;
}
app.get("/api/hardware/config", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const user = await findUserById(req.authUserId || "");
  if (!user) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  const deviceToken = await ensureUserHardwareToken(db, user);
  const eventsDesc = await getAllEventsDesc(user.id);
  const latestHardwareEvent = eventsDesc.find((ev) => ev.source && ev.source !== "MANUAL") ?? null;
  res.json({
    deviceToken,
    endpointPath: "/api/sensors/hardware",
    supportedProtocols: ["USB_SERIAL", "HTTP_JSON"],
    latestHardwareEvent
  });
});
app.post("/api/hardware/token/rotate", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const user = await findUserById(req.authUserId || "");
  if (!user) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  const deviceToken = `eghw_${crypto.randomBytes(20).toString("hex")}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const rawId = user._id;
  const filter = rawId !== void 0 ? { _id: rawId } : { id: user.id };
  await db.collection("users").updateOne(filter, {
    $set: { hardwareIngestToken: deviceToken, hardwareTokenUpdatedAt: now }
  });
  await recordUserActivity({
    req,
    actionType: "HARDWARE_TOKEN_ROTATED",
    resource: "Hardware Sensor Ingestion",
    details: "Rotated device pairing token for hardware sensor ingestion.",
    status: "SUCCESS"
  });
  res.json({
    deviceToken,
    updatedAt: now,
    message: "Hardware pairing token rotated successfully."
  });
});
app.post("/api/sensors/hardware", async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  let ownerUser = null;
  const auth = extractOptionalAuth(req);
  if (auth) {
    ownerUser = await findUserById(auth.userId);
  }
  if (!ownerUser) {
    const rawToken = String(
      req.headers["x-hardware-token"] || req.headers["x-device-token"] || req.body?.hardwareToken || req.body?.deviceToken || ""
    ).trim();
    if (!rawToken) {
      res.status(401).json({ error: "Hardware authentication required. Provide X-Hardware-Token header or Bearer JWT." });
      return;
    }
    const found = await db.collection("users").findOne({ hardwareIngestToken: rawToken });
    if (!found) {
      res.status(401).json({ error: "Invalid hardware pairing token." });
      return;
    }
    ownerUser = normalizeMongoDoc(found);
  }
  if (!ownerUser || ownerUser.active === false) {
    res.status(403).json({ error: "Associated operator account is inactive." });
    return;
  }
  const validation = validateManualInput({
    ...req.body,
    source: req.body?.source || "HARDWARE"
  });
  if (!validation.valid || !validation.parsed) {
    res.status(400).json({
      error: validation.error ?? "Invalid hardware sensor payload.",
      fieldErrors: validation.fieldErrors ?? {}
    });
    return;
  }
  const settings = await getSettings(ownerUser.id);
  const hdrSource = String(req.headers["x-edgeguard-source"] || "").trim().toLowerCase();
  const finalSource = hdrSource === "esp32" || validation.parsed.source === "esp32_hardware" ? "esp32_hardware" : "HARDWARE";
  const reading = buildManualReadingPayload(validation.parsed, settings, finalSource);
  try {
    const result = await processAndSaveReading(reading, { userId: ownerUser.id, email: ownerUser.email }, false);
    await recordUserActivity({
      req,
      actorUserId: ownerUser.id,
      actorName: ownerUser.fullName,
      actorEmail: ownerUser.email,
      actorRole: resolveSingleAdminRole(ownerUser.email),
      actionType: "HARDWARE_SENSOR_INGESTED",
      resource: `${result.event.eventCode} (${reading.deviceId})`,
      details: `Received ${reading.source} reading: PIR ${reading.pir.intensity}%, Acoustic ${reading.acoustic.decibels} dB, Vibration ${reading.vibration.intensity}% -> Score ${result.event.analysis.threatScore} (${result.event.analysis.overallStatus}).`,
      status: result.event.analysis.overallStatus === "Critical" ? "WARNING" : "SUCCESS"
    });
    broadcastToUser(ownerUser.id, "event:created", result);
    res.status(201).json({
      ...result,
      actuatorCommands: {
        buzzer: Boolean(result.simulatedOutputs?.buzzerActive),
        warningLed: Boolean(result.simulatedOutputs?.warningLedActive),
        criticalAlarm: Boolean(result.simulatedOutputs?.criticalAlarmActive)
      }
    });
  } catch (err) {
    res.status(err?.statusCode || 500).json({ error: err instanceof Error ? err.message : "Failed to analyze hardware reading." });
  }
});
app.get("/api/sensors/readings/latest", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const dash = await buildDashboardSummary(req.authUserId || "");
  const hasData = dash.latestReading !== null;
  res.json({
    hasData,
    latestReading: dash.latestReading,
    latestEvent: dash.latestEvent,
    overallStatus: hasData ? dash.kpis.overallStatus : null,
    ...hasData ? {} : { message: "No sensor readings available. Please enter sensor values manually." },
    dbStatus: dash.dbStatus
  });
});
app.get("/api/sensors/readings/history", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const limit = clampInt(Number(req.query.limit || 50), 1, 500);
  const filtered = filterEvents(await getAllEventsDesc(ownerUserId), req.query);
  const pageSize = clampInt(Number(req.query.pageSize || 20), 1, 100);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = clampInt(Number(req.query.page || 1), 1, totalPages);
  const start = (page - 1) * pageSize;
  const readings = await getHistoryReadingsDesc(limit, ownerUserId);
  const hasData = readings.length > 0;
  res.json({
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
    readings,
    hasData,
    ...hasData ? {} : { message: "No sensor readings available. Please enter sensor values manually." },
    dbStatus: await getDatabaseStatus()
  });
});
app.get("/api/sensors/dashboard", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  res.json(await buildDashboardSummary(req.authUserId || ""));
});
app.get("/api/sensors/alerts", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const severity = String(req.query.severity || "");
  const resolvedParam = req.query.resolved;
  let alerts = await getAllAlertsDesc(ownerUserId);
  if (severity && severity !== "All") {
    alerts = alerts.filter((a) => a.severity.toLowerCase() === severity.toLowerCase());
  }
  if (resolvedParam === "true" || resolvedParam === "false") {
    const flag = resolvedParam === "true";
    alerts = alerts.filter((a) => a.resolved === flag);
  }
  res.json({ alerts, simulatedOutputs: getUserOutputs(ownerUserId), dbStatus: await getDatabaseStatus() });
});
app.get("/api/dashboard/summary", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  res.json(await buildDashboardSummary(req.authUserId || ""));
});
app.get("/api/sensors/live", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const limit = clampInt(Number(req.query.limit || 30), 1, 100);
  const history = await getRecentReadingsAsc(limit, ownerUserId);
  const settings = await getSettings(ownerUserId);
  res.json({
    inputMode: "MANUAL",
    hasData: history.length > 0,
    latest: history[history.length - 1] ?? null,
    history,
    reliability: settings.sensorReliability,
    sensorThresholds: settings.sensorThresholds,
    thresholds: settings.sensorThresholds,
    dbStatus: await getDatabaseStatus()
  });
});
app.post("/api/fusion/analyze", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const ownerEmail = req.authUserEmail || "";
  const validation = validateManualInput(req.body);
  if (!validation.valid || !validation.parsed) {
    res.status(400).json({
      error: validation.error ?? "Invalid sensor reading input.",
      fieldErrors: validation.fieldErrors ?? {}
    });
    return;
  }
  const settings = await getSettings(ownerUserId);
  const reading = buildManualReadingPayload(validation.parsed, settings, "MANUAL");
  const result = await processAndSaveReading(reading, { userId: ownerUserId, email: ownerEmail }, false);
  broadcastToUser(ownerUserId, "event:created", result);
  res.status(201).json(result);
});
app.post("/api/fusion/explain-ai", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const eventId = String(req.body?.eventId || "").trim();
  if (!eventId) {
    res.status(400).json({ error: "eventId is required" });
    return;
  }
  const events = await getAllEventsDesc(ownerUserId);
  const ev = events.find((e) => e.id === eventId);
  if (!ev) {
    res.status(404).json({ error: "Security event not found" });
    return;
  }
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key) {
    res.json({
      available: false,
      modelUsed: null,
      briefing: "Optional Gemini API key is not configured. EdgeGuard AI continues operating fully using the deterministic threshold & multimodal sensor-fusion engine."
    });
    return;
  }
  try {
    const prompt = [
      "You are assisting an operator in EdgeGuard AI (Edge-Based Smart Security Using Multi-Modal Sensor Fusion).",
      "Summarize the following deterministic sensor-fusion event in 3 concise, factual sentences for a security operator log.",
      `Event Code: ${ev.eventCode}`,
      `Overall Status: ${resolveOverallStatus(ev)} | Classification: ${ev.analysis.classification} (Threat Score: ${ev.analysis.threatScore}/100, Confidence: ${ev.analysis.confidence}%)`,
      `PIR Motion: ${ev.reading.pir.intensity}%`,
      `Acoustic: ${ev.reading.acoustic.decibels} dB`,
      `Vibration: ${ev.reading.vibration.intensity}%`,
      `Fusion Explanation: ${ev.analysis.explanation}`
    ].join("\n");
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      }
    );
    if (resp.ok) {
      const data = await resp.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || ev.analysis.explanation;
      ev.aiBriefing = text;
      await db.collection("security_events").updateOne({ id: ev.id, ownerUserId }, { $set: { aiBriefing: text } });
      res.json({ available: true, modelUsed: "gemini-2.5-flash", briefing: text });
      return;
    }
  } catch {
  }
  res.json({ available: false, modelUsed: null, briefing: ev.analysis.explanation });
});
function filterEvents(all, query) {
  const search = String(query.search || "").trim().toLowerCase();
  const severity = String(query.severity || "");
  const dateFrom = String(query.dateFrom || "");
  const dateTo = String(query.dateTo || "");
  const sortBy = String(query.sortBy || "timestamp");
  const sortDir = String(query.sortDir || "desc");
  const fromMs = dateFrom ? Date.parse(`${dateFrom}T00:00:00Z`) : null;
  const toMs = dateTo ? Date.parse(`${dateTo}T23:59:59Z`) : null;
  const filtered = all.filter((ev) => {
    const overall = resolveOverallStatus(ev);
    if (severity && severity !== "All") {
      if (overall.toLowerCase() !== severity.toLowerCase() && ev.analysis.classification.toLowerCase() !== severity.toLowerCase()) {
        return false;
      }
    }
    const ts = Date.parse(ev.timestamp);
    if (fromMs !== null && ts < fromMs) return false;
    if (toMs !== null && ts > toMs) return false;
    if (search) {
      const hay = `${ev.eventCode} ${ev.deviceId || ""} ${ev.source} ${overall} ${ev.analysis.classification} ${ev.analysis.explanation} ${ev.status}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
  const asc = sortDir.toLowerCase() === "asc";
  filtered.sort((a, b) => {
    const cmp = sortBy === "threatScore" ? a.analysis.threatScore - b.analysis.threatScore : a.timestamp.localeCompare(b.timestamp);
    return asc ? cmp : -cmp;
  });
  return filtered;
}
app.get("/api/events", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const filtered = filterEvents(await getAllEventsDesc(req.authUserId || ""), req.query);
  const pageSize = clampInt(Number(req.query.pageSize || 15), 1, 100);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = clampInt(Number(req.query.page || 1), 1, totalPages);
  const start = (page - 1) * pageSize;
  res.json({
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages
  });
});
app.get("/api/events/export/csv", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const items = filterEvents(await getAllEventsDesc(req.authUserId || ""), req.query).slice(0, 1e3);
  const csvCell = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const lines = [
    "Event Code,Timestamp,Device ID,Source,Overall Status,PIR Intensity (%),Acoustic (dB),Vibration (%),Threat Score,Fusion Classification,Confidence (%),Status,Explanation",
    ...items.map(
      (ev) => [
        csvCell(ev.eventCode),
        csvCell(ev.timestamp),
        csvCell(ev.deviceId || ""),
        csvCell(ev.source),
        csvCell(resolveOverallStatus(ev)),
        ev.reading.pir.intensity,
        ev.reading.acoustic.decibels,
        ev.reading.vibration.intensity,
        ev.analysis.threatScore,
        csvCell(ev.analysis.classification),
        ev.analysis.confidence,
        csvCell(ev.status),
        csvCell(ev.analysis.explanation)
      ].join(",")
    )
  ];
  res.setHeader("Content-Disposition", 'attachment; filename="edgeguard-sensor-history.csv"');
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.send(lines.join("\n"));
});
app.get("/api/events/:id", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const events = await getAllEventsDesc(req.authUserId || "");
  const key = String(req.params.id || "").trim();
  const ev = events.find((e) => e.id === key || e.eventCode.toLowerCase() === key.toLowerCase());
  if (!ev) {
    res.status(404).json({ error: "Event not found" });
    return;
  }
  res.json(ev);
});
app.post("/api/events", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const ownerEmail = req.authUserEmail || "";
  const validation = validateManualInput(req.body);
  if (!validation.valid || !validation.parsed) {
    res.status(400).json({ error: validation.error ?? "Invalid sensor reading input." });
    return;
  }
  const settings = await getSettings(ownerUserId);
  try {
    const r = buildManualReadingPayload(validation.parsed, settings, "MANUAL");
    const result = await processAndSaveReading(r, { userId: ownerUserId, email: ownerEmail }, false);
    broadcastToUser(ownerUserId, "event:created", result);
    res.status(201).json(result);
  } catch (err) {
    res.status(err?.statusCode || 500).json({ error: err instanceof Error ? err.message : "Failed to save event." });
  }
});
app.get("/api/alerts", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const severity = String(req.query.severity || "");
  const category = String(req.query.category || "");
  const resolvedParam = req.query.resolved;
  let alerts = await getAllAlertsDesc(ownerUserId);
  if (severity && severity !== "All") {
    alerts = alerts.filter((a) => a.severity.toLowerCase() === severity.toLowerCase());
  }
  if (category && category !== "All") {
    alerts = alerts.filter((a) => (a.category || "SENSOR_FUSION").toLowerCase() === category.toLowerCase());
  }
  if (resolvedParam === "true" || resolvedParam === "false") {
    const flag = resolvedParam === "true";
    alerts = alerts.filter((a) => a.resolved === flag);
  }
  res.json({ alerts, simulatedOutputs: getUserOutputs(ownerUserId) });
});
async function updateAlertAction(id, action, ownerUserId) {
  const db = getMongoDbOrThrow();
  const now = (/* @__PURE__ */ new Date()).toISOString();
  let updated = null;
  const filter = { $and: [{ $or: [{ id }, { _id: id }] }, { ownerUserId }] };
  const rawFound = await db.collection("alerts").findOne(filter);
  if (rawFound) {
    const found = normalizeMongoDoc(rawFound);
    found.read = true;
    if (action === "acknowledge") {
      found.acknowledged = true;
      found.acknowledgedAt = now;
    } else if (action === "resolve") {
      found.acknowledged = true;
      found.acknowledgedAt = found.acknowledgedAt || now;
      found.resolved = true;
      found.resolvedAt = now;
      found.simulatedOutputs = { buzzerActive: false, warningLedActive: false, criticalAlarmActive: false };
    }
    await db.collection("alerts").updateOne(filter, { $set: found });
    if (found.eventId !== "manual" && action !== "read") {
      await db.collection("security_events").updateOne(
        { $and: [{ $or: [{ id: found.eventId }, { _id: found.eventId }] }, { ownerUserId }] },
        { $set: { status: action === "resolve" ? "Resolved" : "Acknowledged" } }
      );
    }
    updated = found;
  }
  if (action === "resolve") {
    const currentOutputs = getUserOutputs(ownerUserId);
    const active = (await getAllAlertsDesc(ownerUserId)).filter((a) => !a.resolved);
    if (!active.some((a) => a.severity === "Critical")) {
      currentOutputs.buzzerActive = false;
      currentOutputs.criticalAlarmActive = false;
    }
    if (active.length === 0) currentOutputs.warningLedActive = false;
    setUserOutputs(ownerUserId, currentOutputs);
  }
  return updated;
}
app.patch("/api/alerts/:id/acknowledge", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const updated = await updateAlertAction(String(req.params.id), "acknowledge", ownerUserId);
  if (!updated) {
    res.status(404).json({ error: "Alert not found" });
    return;
  }
  await recordUserActivity({
    req,
    actionType: "ALERT_ACKNOWLEDGED",
    resource: updated.eventCode || updated.id,
    details: `Acknowledged ${updated.severity} alert: ${updated.title}.`,
    status: "SUCCESS"
  });
  broadcastToUser(ownerUserId, "alert:updated", { alert: updated, simulatedOutputs: getUserOutputs(ownerUserId) });
  res.json(updated);
});
app.patch("/api/alerts/:id/resolve", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const updated = await updateAlertAction(String(req.params.id), "resolve", ownerUserId);
  if (!updated) {
    res.status(404).json({ error: "Alert not found" });
    return;
  }
  await recordUserActivity({
    req,
    actionType: "ALERT_RESOLVED",
    resource: updated.eventCode || updated.id,
    details: `Resolved ${updated.severity} alert: ${updated.title}.`,
    status: "SUCCESS"
  });
  broadcastToUser(ownerUserId, "alert:updated", { alert: updated, simulatedOutputs: getUserOutputs(ownerUserId) });
  res.json(updated);
});
app.patch("/api/alerts/:id/read", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const updated = await updateAlertAction(String(req.params.id), "read", ownerUserId);
  if (!updated) {
    res.status(404).json({ error: "Alert not found" });
    return;
  }
  broadcastToUser(ownerUserId, "alert:updated", { alert: updated, simulatedOutputs: getUserOutputs(ownerUserId) });
  res.json(updated);
});
app.post("/api/alerts/silence-outputs", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const outputs = { buzzerActive: false, warningLedActive: false, criticalAlarmActive: false };
  setUserOutputs(ownerUserId, outputs);
  await recordUserActivity({
    req,
    actionType: "OUTPUTS_SILENCED",
    resource: "Alert Outputs (Buzzer & LED)",
    details: "Silenced active buzzer and warning LED alert outputs.",
    status: "SUCCESS"
  });
  broadcastToUser(ownerUserId, "outputs:silenced", outputs);
  res.json({ simulatedOutputs: outputs });
});
app.get("/api/analytics", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const events = filterEvents(await getAllEventsDesc(ownerUserId), { ...req.query, severity: "All" }).slice(0, 500);
  const [settings, accessAttempts, faceProfiles] = await Promise.all([
    getSettings(ownerUserId),
    getAccessAttemptsDesc(ownerUserId),
    getFaceProfilesStored(ownerUserId)
  ]);
  const dateFrom = String(req.query.dateFrom || "");
  const dateTo = String(req.query.dateTo || "");
  const fromMs = dateFrom ? Date.parse(`${dateFrom}T00:00:00Z`) : null;
  const toMs = dateTo ? Date.parse(`${dateTo}T23:59:59Z`) : null;
  const filteredAttempts = accessAttempts.filter((a) => {
    const ts = Date.parse(a.timestamp);
    if (fromMs !== null && ts < fromMs) return false;
    if (toMs !== null && ts > toMs) return false;
    return true;
  });
  const scoreTrends = [...events].reverse().map((ev) => ({
    time: new Date(ev.timestamp).toTimeString().slice(0, 8),
    eventCode: ev.eventCode,
    threatScore: ev.analysis.threatScore,
    confidence: ev.analysis.confidence,
    overallStatus: resolveOverallStatus(ev),
    classification: ev.analysis.classification
  }));
  const sensorActivationFrequency = events.length === 0 ? [] : [
    {
      sensor: "PIR Motion",
      triggered: events.filter((e) => e.reading.pir.motionDetected).length,
      nominal: events.filter((e) => !e.reading.pir.motionDetected).length
    },
    {
      sensor: "Acoustic",
      triggered: events.filter((e) => e.reading.acoustic.unusualSound).length,
      nominal: events.filter((e) => !e.reading.acoustic.unusualSound).length
    },
    {
      sensor: "Piezo Vibration",
      triggered: events.filter((e) => e.reading.vibration.tamperingDetected).length,
      nominal: events.filter((e) => !e.reading.vibration.tamperingDetected).length
    }
  ];
  const count = Math.max(1, events.length);
  const reliabilityComparison = events.length === 0 ? [] : [
    {
      sensor: "PIR Motion",
      configuredReliability: Math.round(settings.sensorReliability.pir * 100),
      avgContribution: Math.round(
        events.reduce((s, e) => s + (e.analysis.contributions[0]?.percentageShare ?? 0), 0) / count
      )
    },
    {
      sensor: "Acoustic",
      configuredReliability: Math.round(settings.sensorReliability.acoustic * 100),
      avgContribution: Math.round(
        events.reduce((s, e) => s + (e.analysis.contributions[1]?.percentageShare ?? 0), 0) / count
      )
    },
    {
      sensor: "Piezo Vibration",
      configuredReliability: Math.round(settings.sensorReliability.vibration * 100),
      avgContribution: Math.round(
        events.reduce((s, e) => s + (e.analysis.contributions[2]?.percentageShare ?? 0), 0) / count
      )
    }
  ];
  res.json({
    evaluationNote: "Metrics are calculated strictly from actual manually submitted sensor readings and live biometric/QR access records persisted in MongoDB.",
    totalAnalyzedEvents: events.length,
    statusSummary: {
      normal: events.filter((e) => resolveOverallStatus(e) === "Normal").length,
      warning: events.filter((e) => resolveOverallStatus(e) === "Warning").length,
      critical: events.filter((e) => resolveOverallStatus(e) === "Critical").length
    },
    severitySummary: {
      safe: events.filter((e) => e.analysis.classification === "Safe").length,
      lowRisk: events.filter((e) => e.analysis.classification === "Low Risk").length,
      suspicious: events.filter((e) => e.analysis.classification === "Suspicious").length,
      critical: events.filter((e) => e.analysis.classification === "Critical").length
    },
    dampedFalseAlarmCount: events.filter((e) => e.analysis.falseAlarmDamped).length,
    accessStats: {
      totalAttempts: filteredAttempts.length,
      granted: filteredAttempts.filter((a) => a.accessDecision === "Access Granted").length,
      denied: filteredAttempts.filter((a) => a.accessDecision === "Access Denied").length,
      manualRequired: filteredAttempts.filter((a) => a.accessDecision === "Manual Verification Required").length,
      livenessPassed: filteredAttempts.filter((a) => a.livenessStatus === "Passed").length,
      livenessFailed: filteredAttempts.filter((a) => a.livenessStatus === "Failed").length,
      livenessUndetermined: filteredAttempts.filter((a) => a.livenessStatus === "Unable to determine").length,
      enrolledProfiles: faceProfiles.filter((p) => p.active && p.authorized).length
    },
    scoreTrends,
    sensorActivationFrequency,
    reliabilityComparison
  });
});
app.get("/api/analytics/export/csv", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const events = filterEvents(await getAllEventsDesc(ownerUserId), { ...req.query, severity: "All" }).slice(0, 1e3);
  const settings = await getSettings(ownerUserId);
  const csvCell = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const dateFrom = typeof req.query.dateFrom === "string" ? req.query.dateFrom.trim() : "";
  const dateTo = typeof req.query.dateTo === "string" ? req.query.dateTo.trim() : "";
  const rangeLabel = dateFrom || dateTo ? `${dateFrom || "Start"} to ${dateTo || "Present"}` : "All Recorded Dates";
  const normalCount = events.filter((e) => resolveOverallStatus(e) === "Normal").length;
  const warningCount = events.filter((e) => resolveOverallStatus(e) === "Warning").length;
  const criticalCount = events.filter((e) => resolveOverallStatus(e) === "Critical").length;
  const safeCount = events.filter((e) => e.analysis.classification === "Safe").length;
  const lowRiskCount = events.filter((e) => e.analysis.classification === "Low Risk").length;
  const suspiciousCount = events.filter((e) => e.analysis.classification === "Suspicious").length;
  const fusionCriticalCount = events.filter((e) => e.analysis.classification === "Critical").length;
  const dampedCount = events.filter((e) => e.analysis.falseAlarmDamped).length;
  const count = Math.max(1, events.length);
  const pirTriggered = events.filter((e) => e.reading.pir.motionDetected).length;
  const acousticTriggered = events.filter((e) => e.reading.acoustic.unusualSound).length;
  const vibTriggered = events.filter((e) => e.reading.vibration.tamperingDetected).length;
  const pirAvgShare = events.length === 0 ? 0 : Math.round(events.reduce((s, e) => s + (e.analysis.contributions[0]?.percentageShare ?? 0), 0) / count);
  const acousticAvgShare = events.length === 0 ? 0 : Math.round(events.reduce((s, e) => s + (e.analysis.contributions[1]?.percentageShare ?? 0), 0) / count);
  const vibAvgShare = events.length === 0 ? 0 : Math.round(events.reduce((s, e) => s + (e.analysis.contributions[2]?.percentageShare ?? 0), 0) / count);
  const lines = [
    "[CONSOLIDATED ANALYTICS SUMMARY]",
    "Metric,Value,Details",
    ["Generated At", csvCell((/* @__PURE__ */ new Date()).toISOString()), csvCell("EdgeGuard AI Consolidated Analytics Export")].join(","),
    ["Filter Range", csvCell(rangeLabel), csvCell("Persisted records matching selected date window")].join(","),
    ["Total Analyzed Submissions", events.length, csvCell("Real-time sensor submissions persisted in store")].join(","),
    ["Normal Submissions", normalCount, csvCell(`Fusion Safe: ${safeCount} | Low Risk: ${lowRiskCount}`)].join(","),
    ["Warning Submissions", warningCount, csvCell(`Fusion Suspicious: ${suspiciousCount}`)].join(","),
    ["Critical Submissions", criticalCount, csvCell(`Fusion Critical: ${fusionCriticalCount}`)].join(","),
    ["Damped Single-Sensor Spikes", dampedCount, csvCell("Single-channel anomalies suppressed from escalation")].join(","),
    "",
    "[SENSOR MODALITY SUMMARY]",
    "Sensor Modality,Warning / Critical Triggers,Normal Readings,Configured Reliability (%),Average Fusion Contribution (%)",
    [
      csvCell("PIR Motion"),
      pirTriggered,
      events.length - pirTriggered,
      Math.round(settings.sensorReliability.pir * 100),
      pirAvgShare
    ].join(","),
    [
      csvCell("Acoustic"),
      acousticTriggered,
      events.length - acousticTriggered,
      Math.round(settings.sensorReliability.acoustic * 100),
      acousticAvgShare
    ].join(","),
    [
      csvCell("Piezo Vibration"),
      vibTriggered,
      events.length - vibTriggered,
      Math.round(settings.sensorReliability.vibration * 100),
      vibAvgShare
    ].join(","),
    "",
    "[ALL PERSISTED SENSOR SUBMISSIONS & EVENTS]",
    "Event Code,Submission ID,Timestamp,Device ID,Zone,Source,Overall Status,Fusion Classification,Threat Score,Confidence (%),PIR Intensity (%),PIR Health,Acoustic (dB),Acoustic Health,Vibration (%),Vibration Health,Record Status,Analysis Explanation,Recommended Action",
    ...events.map(
      (ev) => [
        csvCell(ev.eventCode),
        csvCell(ev.submissionId ?? ""),
        csvCell(ev.timestamp),
        csvCell(ev.deviceId || ev.reading.deviceId || ""),
        csvCell(ev.reading.zone ?? ""),
        csvCell(ev.source),
        csvCell(resolveOverallStatus(ev)),
        csvCell(ev.analysis.classification),
        ev.analysis.threatScore,
        ev.analysis.confidence,
        ev.reading.pir.intensity,
        csvCell(ev.reading.pir.status),
        ev.reading.acoustic.decibels,
        csvCell(ev.reading.acoustic.status),
        ev.reading.vibration.intensity,
        csvCell(ev.reading.vibration.status),
        csvCell(ev.status),
        csvCell(ev.analysis.explanation),
        csvCell(ev.analysis.recommendedAction)
      ].join(",")
    )
  ];
  res.setHeader("Content-Disposition", 'attachment; filename="edgeguard-consolidated-report.csv"');
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.send(lines.join("\n"));
});
app.get("/api/settings", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  res.json({ settings: await getSettings(req.authUserId || ""), dbStatus: await getDatabaseStatus() });
});
app.put("/api/settings", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const ownerEmail = req.authUserEmail || "";
  const patch = req.body;
  if (patch.thresholds) {
    const t = patch.thresholds;
    if (!(t.safeMax < t.lowRiskMax && t.lowRiskMax < t.suspiciousMax)) {
      res.status(400).json({ error: "Fusion score thresholds must satisfy Safe Max < Low Risk Max < Suspicious Max" });
      return;
    }
  }
  if (patch.sensorThresholds) {
    const st = patch.sensorThresholds;
    if (st.pirWarningMin < 0 || st.pirCriticalMin > 100 || st.pirWarningMin >= st.pirCriticalMin) {
      res.status(400).json({ error: "PIR Motion thresholds must satisfy 0 <= Warning Min < Critical Min <= 100%." });
      return;
    }
    if (st.acousticWarningMin < 0 || st.acousticCriticalMin > 140 || st.acousticWarningMin >= st.acousticCriticalMin) {
      res.status(400).json({ error: "Acoustic thresholds must satisfy 0 <= Warning Min < Critical Min <= 140 dB." });
      return;
    }
    if (st.vibrationWarningMin < 0 || st.vibrationCriticalMin > 100 || st.vibrationWarningMin >= st.vibrationCriticalMin) {
      res.status(400).json({ error: "Piezo Vibration thresholds must satisfy 0 <= Warning Min < Critical Min <= 100%." });
      return;
    }
  }
  if (patch.biometrics) {
    const b = patch.biometrics;
    if (b.faceSimilarityThreshold < 30 || b.faceSimilarityThreshold > 95) {
      res.status(400).json({ error: "Face similarity threshold must be between 30% and 95%." });
      return;
    }
    if (b.requiredBlinks < 1 || b.requiredBlinks > 5) {
      res.status(400).json({ error: "Required blink count must be between 1 and 5." });
      return;
    }
    if (b.maxFailedAttemptsWindow < 2 || b.maxFailedAttemptsWindow > 10) {
      res.status(400).json({ error: "Repeated failed attempts threshold must be between 2 and 10." });
      return;
    }
  }
  const current = await getSettings(ownerUserId);
  const docId = `settings_${ownerUserId}`;
  const updated = {
    ...current,
    ...patch,
    id: docId,
    ownerUserId,
    ownerEmail,
    thresholds: patch.thresholds ?? current.thresholds,
    sensorThresholds: patch.sensorThresholds ?? current.sensorThresholds,
    sensorReliability: patch.sensorReliability ?? current.sensorReliability,
    biometrics: patch.biometrics ?? current.biometrics ?? createDefaultBiometrics(),
    alerts: patch.alerts ?? current.alerts,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  await db.collection("system_settings").updateOne({ _id: docId }, { $set: updated }, { upsert: true });
  await recordUserActivity({
    req,
    actionType: "SETTINGS_UPDATED",
    resource: "System Settings & Thresholds",
    details: `Updated system configuration (${updated.systemName} · ${updated.locationLabel}).`,
    status: "SUCCESS"
  });
  broadcastToUser(ownerUserId, "settings:updated", updated);
  res.json({ settings: updated });
});
function euclideanDistance(a, b) {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 9.9;
  let sum = 0;
  for (let i = 0; i < len; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}
function distanceToSimilarityPercent(distance) {
  return clampInt((1 - distance / 1.15) * 100, 0, 100);
}
function isValidDescriptor(arr) {
  return Array.isArray(arr) && arr.length === 128 && arr.every((v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 10);
}
app.get("/api/face/profiles", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const list = await getFaceProfilesStored(req.authUserId || "");
  res.json({
    profiles: list.map(toFaceProfileSummary),
    privacyNotice: "Only 128-D numeric facial feature descriptors and consent metadata are stored. Raw photos/video frames are never persisted."
  });
});
app.post("/api/face/enroll", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const ownerEmail = req.authUserEmail || "";
  const userId = String(req.body?.userId || "").trim();
  const fullName = String(req.body?.fullName || "").trim();
  const roleRaw = String(req.body?.role || "Authorized User").trim();
  const department = String(req.body?.department || "Security Operations").trim();
  const consentGiven = req.body?.consentGiven === true;
  const authorized = req.body?.authorized !== false;
  const descriptor = req.body?.descriptor;
  if (!userId || userId.length < 2) {
    res.status(400).json({ error: "Authorized User ID is required (minimum 2 characters)." });
    return;
  }
  if (!fullName || fullName.length < 2) {
    res.status(400).json({ error: "Full Name is required (minimum 2 characters)." });
    return;
  }
  if (!consentGiven) {
    res.status(400).json({ error: "Explicit biometric enrollment consent must be confirmed before storing a face descriptor." });
    return;
  }
  if (!isValidDescriptor(descriptor)) {
    res.status(400).json({ error: "Valid 128-D facial feature descriptor is required. Capture a clear centered face first." });
    return;
  }
  const existingList = await getFaceProfilesStored(ownerUserId);
  if (existingList.some((p) => p.userId.toLowerCase() === userId.toLowerCase())) {
    res.status(409).json({ error: `A face profile with User ID "${userId}" is already enrolled.` });
    return;
  }
  const role = roleRaw === "Admin" || roleRaw === "Operator" ? roleRaw : "Authorized User";
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const profile = {
    id: `fp-${crypto.randomUUID()}`,
    userId,
    fullName,
    role,
    department,
    authorized,
    consentGiven: true,
    consentTimestamp: now,
    enrolledBy: ownerUserId || "operator",
    enrolledAt: now,
    descriptorLength: descriptor.length,
    active: true,
    descriptor: descriptor.map((n) => Number(n.toFixed(6))),
    ownerUserId,
    ownerEmail
  };
  await db.collection("face_profiles").insertOne({ ...profile, _id: profile.id });
  await recordUserActivity({
    req,
    actionType: "FACE_ENROLLED",
    resource: `${fullName} (${userId})`,
    details: `Enrolled consented 128-D face descriptor for ${fullName} (${role}).`,
    status: "SUCCESS"
  });
  res.status(201).json({
    profile: toFaceProfileSummary(profile),
    message: `Enrolled numeric descriptor for ${fullName} (${userId}) with explicit consent.`
  });
});
app.patch("/api/face/profiles/:id", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const id = String(req.params.id || "").trim();
  const profiles = await getFaceProfilesStored(ownerUserId);
  const found = profiles.find((p) => p.id === id);
  if (!found) {
    res.status(404).json({ error: "Enrolled face profile not found." });
    return;
  }
  if (typeof req.body?.authorized === "boolean") found.authorized = req.body.authorized;
  if (typeof req.body?.active === "boolean") found.active = req.body.active;
  await db.collection("face_profiles").updateOne({ id, ownerUserId }, { $set: { authorized: found.authorized, active: found.active } });
  await recordUserActivity({
    req,
    actionType: "FACE_PROFILE_UPDATED",
    resource: `${found.fullName} (${found.userId})`,
    details: `Updated biometric profile authorization=${found.authorized}, active=${found.active}.`,
    status: found.authorized ? "SUCCESS" : "WARNING"
  });
  res.json({ profile: toFaceProfileSummary(found) });
});
app.delete("/api/face/profiles/:id", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const id = String(req.params.id || "").trim();
  const result = await db.collection("face_profiles").deleteOne({ id, ownerUserId });
  if (result.deletedCount === 0) {
    res.status(404).json({ error: "Enrolled face profile not found." });
    return;
  }
  await recordUserActivity({
    req,
    actionType: "FACE_PROFILE_DELETED",
    resource: id,
    details: `Deleted enrolled biometric descriptor ${id}.`,
    status: "WARNING"
  });
  res.json({ deleted: true, id });
});
app.get("/api/liveness/history", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const limit = clampInt(Number(req.query.limit || 50), 1, 200);
  const items = (await getLivenessChecksDesc(req.authUserId || "")).slice(0, limit);
  res.json({ items, total: items.length });
});
app.post("/api/liveness/record", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const ownerEmail = req.authUserEmail || "";
  const settings = await getSettings(ownerUserId);
  const requiredBlinks = settings.biometrics?.requiredBlinks ?? 2;
  const securityZone = String(req.body?.securityZone || "Perimeter Entry Zone A").trim() || "Perimeter Entry Zone A";
  const faceDetected = Boolean(req.body?.faceDetected);
  const eyeRegionDetected = Boolean(req.body?.eyeRegionDetected);
  const blinkCount = clampInt(Number(req.body?.blinkCount || 0), 0, 25);
  const avgEarOpen = round3(clampDouble(Number(req.body?.avgEarOpen || 0), 0, 1));
  const minEarBlink = round3(clampDouble(Number(req.body?.minEarBlink || 0), 0, 1));
  const lightingScore = clampInt(Number(req.body?.lightingScore || 0), 0, 100);
  const statusRaw = String(req.body?.livenessStatus || "Unable to determine");
  const livenessStatus = statusRaw === "Passed" || statusRaw === "Failed" ? statusRaw : "Unable to determine";
  const explanation = livenessStatus === "Passed" ? `Observed ${blinkCount}/${requiredBlinks} deliberate eye-blink EAR transition(s) within eye landmark geometry.` : livenessStatus === "Failed" ? `Eye-liveness check failed (${blinkCount}/${requiredBlinks} blinks observed; possible static image or uncompleted challenge).` : "Unable to determine eye liveness due to camera permission denial, occlusion, or insufficient lighting.";
  const count = await db.collection("liveness_checks").countDocuments();
  const record = {
    id: `liv-${crypto.randomUUID()}`,
    checkCode: `LIV-${3001 + count}`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    securityZone,
    faceDetected,
    eyeRegionDetected,
    blinkCount,
    requiredBlinks,
    avgEarOpen,
    minEarBlink,
    livenessStatus,
    lightingScore,
    explanation,
    ownerUserId,
    ownerEmail
  };
  await db.collection("liveness_checks").insertOne({ ...record, _id: record.id });
  const prefs = await getUserPreferences(ownerUserId);
  let generatedAlert = null;
  if (livenessStatus === "Failed" && prefs.notifications.securityNotifications && prefs.notifications.alertNotifications) {
    generatedAlert = {
      id: `alt-${crypto.randomUUID()}`,
      eventId: `acc-${record.id}`,
      eventCode: record.checkCode,
      deviceId: "BIOMETRIC-CAM-01",
      zone: securityZone,
      category: "LIVENESS_CHECK",
      source: "EYE_LIVENESS",
      timestamp: record.timestamp,
      severity: "Warning",
      threatScore: 68,
      title: `Eye-Liveness Verification Failed (${record.checkCode} · ${securityZone})`,
      message: explanation,
      recommendedResponse: "Require fresh live camera blink challenge or fallback QR / Manual Security Verification.",
      read: false,
      acknowledged: false,
      resolved: false,
      simulatedOutputs: { buzzerActive: false, warningLedActive: true, criticalAlarmActive: false }
    };
    await saveAlertRecord({ ...generatedAlert, ownerUserId, ownerEmail });
    broadcastToUser(ownerUserId, "alert:created", { alert: generatedAlert, simulatedOutputs: getUserOutputs(ownerUserId) });
  }
  await recordUserActivity({
    req,
    actionType: "LIVENESS_RECORDED",
    resource: `${record.checkCode} (${securityZone})`,
    details: `Eye-liveness ${livenessStatus}: ${blinkCount}/${requiredBlinks} blinks (lighting ${lightingScore}%).`,
    status: livenessStatus === "Passed" ? "SUCCESS" : livenessStatus === "Failed" ? "FAILED" : "WARNING"
  });
  res.status(201).json({ record, alert: generatedAlert });
});
app.post("/api/access/verify", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const ownerEmail = req.authUserEmail || "";
  const settings = await getSettings(ownerUserId);
  const bio = settings.biometrics ?? createDefaultBiometrics();
  const thresholdUsed = bio.faceSimilarityThreshold;
  const requiredBlinks = clampInt(Number(req.body?.requiredBlinks || bio.requiredBlinks), 1, 5);
  const securityZone = String(req.body?.securityZone || "Perimeter Entry Zone A").trim() || "Perimeter Entry Zone A";
  const cameraPermission = req.body?.cameraPermission === "DENIED" ? "DENIED" : "GRANTED";
  const faceDetected = Boolean(req.body?.faceDetected);
  const faceCount = clampInt(Number(req.body?.faceCount || (faceDetected ? 1 : 0)), 0, 10);
  const imageQualityRaw = String(req.body?.imageQuality || "GOOD");
  const imageQuality = ["GOOD", "POOR_LIGHTING", "PARTIAL_FACE", "UNAVAILABLE"].includes(imageQualityRaw) ? imageQualityRaw : "GOOD";
  const lightingScore = clampInt(Number(req.body?.lightingScore ?? 70), 0, 100);
  const eyeRegionDetected = Boolean(req.body?.eyeRegionDetected);
  const blinkCount = clampInt(Number(req.body?.blinkCount ?? 0), 0, 25);
  const livenessRaw = String(req.body?.livenessStatus || "Unable to determine");
  let livenessStatus = livenessRaw === "Passed" || livenessRaw === "Failed" ? livenessRaw : "Unable to determine";
  const descriptor = req.body?.descriptor;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const existingAttempts = await getAccessAttemptsDesc(ownerUserId);
  const totalAttemptsCount = await db.collection("access_attempts").countDocuments();
  accessSequence = Math.max(accessSequence, 2e3 + totalAttemptsCount) + 1;
  const attemptCode = `ACC-${accessSequence}`;
  let matchedUserId = null;
  let matchedUserName = null;
  let similarityScore = 0;
  let euclideanDist = null;
  let faceOutcome = "Verification failed";
  let accessDecision = "Access Denied";
  let explanation = "";
  let recommendedAction = "";
  if (cameraPermission === "DENIED" || imageQuality === "UNAVAILABLE") {
    faceOutcome = "Manual verification required";
    livenessStatus = "Unable to determine";
    accessDecision = "Manual Verification Required";
    explanation = "Camera permission was denied or video stream unavailable. Automated biometric verification cannot proceed.";
    recommendedAction = "Complete Manual Verification or authenticate via QR Access Control.";
  } else if (!faceDetected || faceCount === 0) {
    faceOutcome = "Face not detected";
    livenessStatus = livenessStatus === "Passed" ? "Unable to determine" : livenessStatus;
    accessDecision = "Access Denied";
    explanation = "No face was detected inside the verification frame. Access cannot be granted without a valid live face.";
    recommendedAction = "Center one face inside the frame under balanced front lighting and retry.";
  } else if (faceCount > 1) {
    faceOutcome = "Insufficient image quality";
    livenessStatus = "Unable to determine";
    accessDecision = "Manual Verification Required";
    explanation = `Multiple faces (${faceCount}) detected in frame. Single-subject isolation is required for access control.`;
    recommendedAction = "Ensure only the requesting user stands in front of the camera and retry.";
  } else if (imageQuality === "POOR_LIGHTING" || imageQuality === "PARTIAL_FACE" || lightingScore < 20) {
    faceOutcome = "Insufficient image quality";
    livenessStatus = "Unable to determine";
    accessDecision = "Manual Verification Required";
    explanation = imageQuality === "POOR_LIGHTING" || lightingScore < 20 ? `Insufficient frame illumination (lighting score ${lightingScore}/100). Face and eye landmarks are unreliable.` : "Partial or obscured face detected inside verification boundary.";
    recommendedAction = "Improve front lighting / align full face in frame, or use QR Fallback Verification.";
  } else if (!isValidDescriptor(descriptor)) {
    faceOutcome = "Verification failed";
    accessDecision = "Manual Verification Required";
    explanation = "Could not extract a valid 128-D face feature vector from the live frame.";
    recommendedAction = "Retry camera capture or route through Manual / QR verification.";
  } else {
    const profiles = (await getFaceProfilesStored(ownerUserId)).filter((p) => p.active);
    if (profiles.length === 0) {
      faceOutcome = "Unknown user";
      accessDecision = "Access Denied";
      explanation = "No enrolled authorized face profiles exist in MongoDB. Identity cannot be verified.";
      recommendedAction = "Enroll an authorized face profile with explicit consent or use QR Access Control.";
    } else {
      let bestProfile = null;
      let bestDistance = 99;
      for (const prof of profiles) {
        if (!Array.isArray(prof.descriptor) || prof.descriptor.length !== 128) continue;
        const d = euclideanDistance(descriptor, prof.descriptor);
        if (d < bestDistance) {
          bestDistance = d;
          bestProfile = prof;
        }
      }
      euclideanDist = round3(bestDistance);
      similarityScore = distanceToSimilarityPercent(bestDistance);
      if (!bestProfile || similarityScore < thresholdUsed) {
        faceOutcome = "Unknown user";
        accessDecision = "Access Denied";
        explanation = `Unknown user: highest descriptor similarity (${similarityScore}%) is below configured threshold (${thresholdUsed}%).`;
        recommendedAction = "Deny perimeter entry; require operator verification or authorized QR token.";
      } else if (!bestProfile.authorized) {
        matchedUserId = bestProfile.userId;
        matchedUserName = bestProfile.fullName;
        faceOutcome = "Verification failed";
        accessDecision = "Access Denied";
        explanation = `Matched profile ${bestProfile.fullName} (${bestProfile.userId}) is currently revoked / unauthorized.`;
        recommendedAction = "Do not grant access; confirm authorization status with security administrator.";
      } else {
        matchedUserId = bestProfile.userId;
        matchedUserName = bestProfile.fullName;
        faceOutcome = "Authorized user verified";
        if (livenessStatus === "Passed") {
          accessDecision = "Access Granted";
          explanation = `Authorized user ${bestProfile.fullName} (${bestProfile.userId}) verified (${similarityScore}% similarity >= ${thresholdUsed}%) with Passed eye-blink liveness (${blinkCount}/${requiredBlinks} blinks).`;
          recommendedAction = "Log entry event and permit zone access.";
        } else if (livenessStatus === "Failed") {
          accessDecision = "Access Denied";
          explanation = `Face matched ${bestProfile.fullName} (${similarityScore}%), but Eye-Liveness Verification FAILED. Face recognition alone never grants access.`;
          recommendedAction = "Reject attempt as possible static-photo replay and trigger security review.";
        } else {
          accessDecision = "Manual Verification Required";
          explanation = `Face matched ${bestProfile.fullName} (${similarityScore}%), but eye-liveness state could not be determined (${blinkCount}/${requiredBlinks} blinks).`;
          recommendedAction = "Complete blink challenge or authenticate via QR Access Control.";
        }
      }
    }
  }
  const attempt = {
    id: `acc-${crypto.randomUUID()}`,
    attemptCode,
    timestamp: nowIso,
    securityZone,
    verificationMethod: "FACE_LIVENESS",
    cameraPermission,
    faceDetected,
    faceCount,
    imageQuality,
    lightingScore,
    matchedUserId,
    matchedUserName,
    similarityScore,
    euclideanDistance: euclideanDist,
    thresholdUsed,
    faceOutcome,
    eyeRegionDetected,
    blinkCount,
    requiredBlinks,
    livenessStatus,
    accessDecision,
    explanation,
    recommendedAction,
    qrToken: null,
    ownerUserId,
    ownerEmail
  };
  const recentEvents = await getAllEventsDesc(ownerUserId);
  const latestEvent = recentEvents[0] ?? null;
  const reportCode = await nextReportCode();
  const report = {
    id: `rpt-${crypto.randomUUID()}`,
    reportCode,
    reportType: "ACCESS_CONTROL",
    timestamp: nowIso,
    securityZone,
    location: securityZone,
    sourceRefId: attempt.id,
    sourceRefCode: attemptCode,
    sensorReadingsSummary: latestEvent ? {
      deviceId: latestEvent.reading.deviceId,
      source: latestEvent.source,
      pirIntensity: latestEvent.reading.pir.intensity,
      pirMotionDetected: latestEvent.reading.pir.motionDetected,
      pirStatus: latestEvent.reading.pir.status,
      acousticDb: latestEvent.reading.acoustic.decibels,
      acousticUnusual: latestEvent.reading.acoustic.unusualSound,
      acousticClassification: latestEvent.reading.acoustic.classification,
      acousticStatus: latestEvent.reading.acoustic.status,
      vibrationIntensity: latestEvent.reading.vibration.intensity,
      vibrationTampering: latestEvent.reading.vibration.tamperingDetected,
      vibrationStatus: latestEvent.reading.vibration.status
    } : null,
    sensorAvailability: latestEvent ? {
      pir: latestEvent.reading.pir.status,
      acoustic: latestEvent.reading.acoustic.status,
      vibration: latestEvent.reading.vibration.status,
      healthyCount: latestEvent.analysis.healthySensorCount
    } : null,
    individualSensorAnalysis: latestEvent?.analysis.sensorEvaluations ?? null,
    fusionResult: latestEvent ? `${resolveOverallStatus(latestEvent)} · ${latestEvent.analysis.classification} (Latest Sensor Context)` : "No sensor readings submitted yet",
    threatScore: latestEvent?.analysis.threatScore ?? null,
    threatClassification: latestEvent?.analysis.classification ?? null,
    faceVerificationResult: faceOutcome,
    matchedUserName,
    similarityScore,
    eyeLivenessResult: livenessStatus,
    blinkCount,
    accessDecision,
    explanation,
    recommendedAction,
    ownerUserId,
    ownerEmail
  };
  await db.collection("access_attempts").insertOne({ ...attempt, _id: attempt.id });
  await db.collection("security_reports").insertOne({ ...report, _id: report.id });
  const prefs = await getUserPreferences(ownerUserId);
  let alert = null;
  if (accessDecision === "Access Denied" && prefs.notifications.securityNotifications && prefs.notifications.accessNotifications && prefs.notifications.alertNotifications) {
    const isLivenessFail = livenessStatus === "Failed";
    const cat = isLivenessFail ? "LIVENESS_CHECK" : "FACE_VERIFICATION";
    const tenMinAgo = Date.now() - 10 * 6e4;
    const recentDeniedCount = existingAttempts.filter(
      (a) => a.accessDecision === "Access Denied" && Date.parse(a.timestamp) >= tenMinAgo
    ).length + 1;
    const isRepeated = recentDeniedCount >= bio.maxFailedAttemptsWindow;
    const outputs = {
      buzzerActive: isRepeated && settings.alerts.buzzerSimulationEnabled,
      warningLedActive: settings.alerts.ledSimulationEnabled,
      criticalAlarmActive: isRepeated
    };
    if (isRepeated) {
      setUserOutputs(ownerUserId, outputs);
    }
    alert = {
      id: `alt-${crypto.randomUUID()}`,
      eventId: `acc-${attempt.id}`,
      eventCode: attemptCode,
      deviceId: "BIOMETRIC-GATE-01",
      zone: securityZone,
      category: isRepeated ? "REPEATED_ACCESS_FAILURE" : cat,
      source: "BIOMETRIC_ACCESS",
      timestamp: nowIso,
      severity: isRepeated ? "Critical" : "Warning",
      threatScore: isRepeated ? 88 : isLivenessFail ? 70 : 62,
      title: isRepeated ? `Repeated Failed Access Attempts (${recentDeniedCount} in 10m · ${securityZone})` : isLivenessFail ? `Liveness Verification Failed (${attemptCode} · ${securityZone})` : `Face Verification Access Denied (${attemptCode} · ${faceOutcome})`,
      message: explanation,
      recommendedResponse: recommendedAction,
      read: false,
      acknowledged: false,
      resolved: false,
      simulatedOutputs: outputs
    };
    await saveAlertRecord({ ...alert, ownerUserId, ownerEmail });
    broadcastToUser(ownerUserId, "alert:created", { alert, simulatedOutputs: getUserOutputs(ownerUserId) });
  }
  await recordUserActivity({
    req,
    actionType: "ACCESS_VERIFIED",
    resource: `${attemptCode} (${securityZone})`,
    details: `${accessDecision} · ${faceOutcome} · Liveness ${livenessStatus} (${blinkCount}/${requiredBlinks} blinks).`,
    status: accessDecision === "Access Granted" ? "SUCCESS" : accessDecision === "Manual Verification Required" ? "WARNING" : "FAILED"
  });
  broadcastToUser(ownerUserId, "access:recorded", attempt);
  res.status(201).json({ attempt, report, alert });
});
app.post("/api/access/verify-qr", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const ownerUserId = req.authUserId || "";
  const ownerEmail = req.authUserEmail || "";
  const rawPayload = String(req.body?.rawPayload || "");
  const securityZone = String(req.body?.securityZone || "Perimeter Entry Zone A").trim() || "Perimeter Entry Zone A";
  const extractedToken = extractQrToken(rawPayload);
  if (!extractedToken) {
    res.status(400).json({ error: "Valid QR token or URL payload is required for fallback verification." });
    return;
  }
  const session = await db.collection("qr_sessions").findOne({ token: extractedToken });
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const isExpired = session?.expiresAt ? Date.now() > Date.parse(session.expiresAt) : false;
  const valid = Boolean(session && !isExpired);
  const totalAttemptsCount = await db.collection("access_attempts").countDocuments();
  accessSequence = Math.max(accessSequence, 2e3 + totalAttemptsCount) + 1;
  const attemptCode = `ACC-${accessSequence}`;
  const accessDecision = valid ? "Access Granted" : "Access Denied";
  const faceOutcome = valid ? "Manual verification required" : "Verification failed";
  const explanation = valid ? `Alternative QR Access Verification succeeded for token ${session.token} (Node ${session.nodeCode}).` : session ? `QR fallback token ${session.token} has expired. Access denied.` : `QR fallback token "${extractedToken}" was not recognized. Access denied.`;
  const recommendedAction = valid ? "Permitted via verified QR access fallback token; biometric fallback recorded." : "Generate a fresh QR token in QR Access Control and re-verify.";
  const attempt = {
    id: `acc-${crypto.randomUUID()}`,
    attemptCode,
    timestamp: nowIso,
    securityZone,
    verificationMethod: "QR_FALLBACK",
    cameraPermission: "DENIED",
    faceDetected: false,
    faceCount: 0,
    imageQuality: "UNAVAILABLE",
    lightingScore: 0,
    matchedUserId: valid ? `QR-${session.nodeCode}` : null,
    matchedUserName: valid ? `QR Verified Session (${session.nodeCode})` : null,
    similarityScore: 0,
    euclideanDistance: null,
    thresholdUsed: 55,
    faceOutcome,
    eyeRegionDetected: false,
    blinkCount: 0,
    requiredBlinks: 2,
    livenessStatus: "Unable to determine",
    accessDecision,
    explanation,
    recommendedAction,
    qrToken: extractedToken,
    ownerUserId,
    ownerEmail
  };
  if (valid && session) {
    session.status = "VERIFIED";
    session.scanCount = (session.scanCount || 0) + 1;
    session.lastScannedAt = nowIso;
    await db.collection("qr_sessions").updateOne({ token: session.token }, { $set: { status: "VERIFIED", scanCount: session.scanCount, lastScannedAt: nowIso } });
  }
  const reportCode = await nextReportCode();
  const report = {
    id: `rpt-${crypto.randomUUID()}`,
    reportCode,
    reportType: "ACCESS_CONTROL",
    timestamp: nowIso,
    securityZone,
    location: securityZone,
    sourceRefId: attempt.id,
    sourceRefCode: attemptCode,
    sensorReadingsSummary: null,
    sensorAvailability: null,
    individualSensorAnalysis: null,
    fusionResult: "QR Access Control Fallback",
    threatScore: null,
    threatClassification: null,
    faceVerificationResult: faceOutcome,
    matchedUserName: attempt.matchedUserName,
    similarityScore: 0,
    eyeLivenessResult: "Unable to determine",
    blinkCount: 0,
    accessDecision,
    explanation,
    recommendedAction,
    ownerUserId,
    ownerEmail
  };
  await db.collection("access_attempts").insertOne({ ...attempt, _id: attempt.id });
  await db.collection("security_reports").insertOne({ ...report, _id: report.id });
  const prefs = await getUserPreferences(ownerUserId);
  let alert = null;
  if (!valid && prefs.notifications.securityNotifications && prefs.notifications.accessNotifications && prefs.notifications.alertNotifications) {
    alert = {
      id: `alt-${crypto.randomUUID()}`,
      eventId: `acc-${attempt.id}`,
      eventCode: attemptCode,
      deviceId: "QR-ACCESS-GATE",
      zone: securityZone,
      category: "ACCESS_DENIED",
      source: "QR_FALLBACK",
      timestamp: nowIso,
      severity: "Warning",
      threatScore: 60,
      title: `QR Fallback Access Denied (${attemptCode})`,
      message: explanation,
      recommendedResponse: recommendedAction,
      read: false,
      acknowledged: false,
      resolved: false,
      simulatedOutputs: { buzzerActive: false, warningLedActive: true, criticalAlarmActive: false }
    };
    await saveAlertRecord({ ...alert, ownerUserId, ownerEmail });
    broadcastToUser(ownerUserId, "alert:created", { alert, simulatedOutputs: getUserOutputs(ownerUserId) });
  }
  await recordUserActivity({
    req,
    actionType: "QR_ACCESS_VERIFIED",
    resource: `${attemptCode} (${securityZone})`,
    details: `${accessDecision} via QR fallback token (${extractedToken}).`,
    status: valid ? "SUCCESS" : "FAILED"
  });
  res.status(valid ? 200 : 403).json({ attempt, report, alert });
});
app.get("/api/access/attempts", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const limit = clampInt(Number(req.query.limit || 100), 1, 300);
  const attempts = (await getAccessAttemptsDesc(req.authUserId || "")).slice(0, limit);
  res.json({ attempts, total: attempts.length });
});
app.get("/api/reports", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const reportType = String(req.query.reportType || "").trim();
  const search = String(req.query.search || "").trim().toLowerCase();
  let reports = await getSecurityReportsDesc(req.authUserId || "");
  if (reportType && reportType !== "ALL") {
    reports = reports.filter((r) => r.reportType === reportType);
  }
  if (search) {
    reports = reports.filter(
      (r) => `${r.reportCode} ${r.sourceRefCode} ${r.securityZone} ${r.explanation} ${r.accessDecision || ""} ${r.matchedUserName || ""} ${r.threatClassification || ""}`.toLowerCase().includes(search)
    );
  }
  res.json({ reports: reports.slice(0, 200), total: reports.length });
});
app.get("/api/reports/:id", requireAuth, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const id = String(req.params.id || "").trim();
  const reports = await getSecurityReportsDesc(req.authUserId || "");
  const found = reports.find((r) => r.id === id || r.reportCode.toLowerCase() === id.toLowerCase());
  if (!found) {
    res.status(404).json({ error: "Security report not found." });
    return;
  }
  res.json(found);
});
function resolveAlertPriority(alert) {
  const sev = String(alert.severity || "").toLowerCase();
  if (sev === "critical") return "Critical";
  if (sev === "high") return "High";
  if (sev === "medium") return "Medium";
  if (sev === "low" || sev === "info") return "Low";
  if (sev === "warning") return Number(alert.threatScore || 0) >= 60 ? "High" : "Medium";
  return "Medium";
}
function resolveIncidentStatus(alert) {
  if (alert.resolved) return "Resolved";
  if (alert.incidentStatus && ["Open", "Investigating", "Resolved"].includes(alert.incidentStatus)) {
    return alert.incidentStatus;
  }
  if (alert.acknowledged) return "Investigating";
  return "Open";
}
function toBucketKey(isoString, granularity = "daily") {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "Unknown";
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  if (granularity === "yearly") return `${y}`;
  if (granularity === "monthly") return `${y}-${m}`;
  return `${y}-${m}-${day}`;
}
function buildDeviceView(deviceDoc, readings, alerts, usersById) {
  const devReadings = readings.filter((r) => String(r.deviceId || "").trim() === String(deviceDoc.deviceId || "").trim());
  const latestReading = devReadings[0] ?? null;
  const devAlerts = alerts.filter((a) => String(a.deviceId || "").trim() === String(deviceDoc.deviceId || "").trim());
  const activeAlertsCount = devAlerts.filter((a) => !a.resolved).length;
  const owner = deviceDoc.ownerUserId ? usersById.get(deviceDoc.ownerUserId) ?? null : null;
  const isActive = deviceDoc.active !== false;
  const resolvedStatus = !isActive ? "Offline" : deviceDoc.status === "Offline" ? "Offline" : "Online";
  return {
    id: deviceDoc.id,
    deviceId: deviceDoc.deviceId,
    name: deviceDoc.name || deviceDoc.deviceId,
    deviceType: deviceDoc.deviceType || "Multi-Sensor Node (PIR + Acoustic + Piezo)",
    zone: deviceDoc.zone || latestReading?.zone || "Sector A",
    location: deviceDoc.location || latestReading?.location || "Main Perimeter",
    ownerUserId: deviceDoc.ownerUserId ?? null,
    ownerName: owner?.fullName || deviceDoc.ownerName || null,
    ownerEmail: owner?.email || deviceDoc.ownerEmail || null,
    active: isActive,
    status: resolvedStatus,
    totalReadings: devReadings.length,
    totalAlerts: devAlerts.length,
    activeAlertsCount,
    latestReading: latestReading ? {
      timestamp: latestReading.timestamp,
      pirIntensity: latestReading.pir?.intensity ?? 0,
      acousticDb: latestReading.acoustic?.decibels ?? 0,
      vibrationIntensity: latestReading.vibration?.intensity ?? 0,
      overallStatus: latestReading.overallStatus || "Normal",
      pirStatus: latestReading.pir?.status || "online",
      acousticStatus: latestReading.acoustic?.status || "online",
      vibrationStatus: latestReading.vibration?.status || "online"
    } : null,
    createdAt: deviceDoc.createdAt,
    updatedAt: deviceDoc.updatedAt || deviceDoc.createdAt,
    lastSeenAt: deviceDoc.lastSeenAt || latestReading?.timestamp || null
  };
}
app.get("/api/admin/overview", requireAuth, requireAdmin, async (_req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const [users, logs, readings, events, alerts, faceProfiles, accessAttempts, securityReports, dbStatus, settings, rawQrSessions, registeredDevices] = await Promise.all([
    getAllUsersStored(),
    getAllActivityLogsDesc(),
    getHistoryReadingsDesc(1e3),
    getAllEventsDesc(),
    getAllAlertsDesc(),
    getFaceProfilesStored(),
    getAccessAttemptsDesc(),
    getSecurityReportsDesc(),
    getDatabaseStatus(),
    getSettings(),
    db.collection("qr_sessions").find({}).toArray(),
    getRegisteredDevicesStored()
  ]);
  const qrSessions = rawQrSessions.map((d) => normalizeMongoDoc(d));
  const nowMs = Date.now();
  const dayAgoMs = nowMs - 864e5;
  const activeUsers = users.filter((u) => u.active !== false || isPrimaryAdminEmail(u.email)).length;
  const suspendedUsers = users.filter((u) => u.active === false && !isPrimaryAdminEmail(u.email)).length;
  const recentLogins24h = users.filter((u) => Date.parse(u.lastLoginAt) >= dayAgoMs).length;
  const activeAlerts = alerts.filter((a) => !a.resolved);
  const criticalAlerts = activeAlerts.filter((a) => resolveAlertPriority(a) === "Critical");
  const criticalAlertsTotal = alerts.filter((a) => resolveAlertPriority(a) === "Critical").length;
  const accessGrantedCount = accessAttempts.filter((a) => a.accessDecision === "Access Granted").length;
  const accessDeniedCount = accessAttempts.filter((a) => a.accessDecision === "Access Denied").length;
  const manualRequiredCount = accessAttempts.filter((a) => a.accessDecision === "Manual Verification Required").length;
  const activeQrSessions = qrSessions.filter(
    (q) => q.status === "PENDING" && Date.parse(q.expiresAt) > nowMs
  ).length;
  const onlineDevices = registeredDevices.filter((d) => d.active !== false && d.status !== "Offline").length;
  const offlineDevices = registeredDevices.length - onlineDevices;

  // Date-bucketed User Registration Trends (strictly from users collection)
  const regMap = new Map();
  for (const u of users) {
    const key = toBucketKey(u.createdAt, "daily");
    const entry = regMap.get(key) ?? { date: key, count: 0, active: 0 };
    entry.count += 1;
    if (u.active !== false || isPrimaryAdminEmail(u.email)) entry.active += 1;
    regMap.set(key, entry);
  }
  const userRegistrationTrend = Array.from(regMap.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);

  // Date-bucketed Security Alert Trends (strictly from alerts collection)
  const alertMap = new Map();
  for (const al of alerts) {
    const key = toBucketKey(al.timestamp, "daily");
    const entry = alertMap.get(key) ?? { date: key, critical: 0, high: 0, medium: 0, low: 0, total: 0 };
    const p = resolveAlertPriority(al);
    if (p === "Critical") entry.critical += 1;
    else if (p === "High") entry.high += 1;
    else if (p === "Medium") entry.medium += 1;
    else entry.low += 1;
    entry.total += 1;
    alertMap.set(key, entry);
  }
  const securityAlertTrend = Array.from(alertMap.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);

  // Device status distribution
  const deviceStatusDistribution = registeredDevices.length === 0 ? [] : [
    { name: "Online", value: onlineDevices, color: "#10B981" },
    { name: "Offline", value: offlineDevices, color: "#EF4444" }
  ];

  // Access decision breakdown
  const accessDecisionBreakdown = accessAttempts.length === 0 ? [] : [
    { name: "Access Granted", value: accessGrantedCount, color: "#10B981" },
    { name: "Access Denied", value: accessDeniedCount, color: "#EF4444" },
    ...(manualRequiredCount > 0 ? [{ name: "Manual Review", value: manualRequiredCount, color: "#F59E0B" }] : [])
  ];

  // Incident statistics by priority & resolution
  const priorities = ["Critical", "High", "Medium", "Low"];
  const incidentStats = alerts.length === 0 ? [] : priorities.map((sev) => {
    const group = alerts.filter((a) => resolveAlertPriority(a) === sev);
    return {
      severity: sev,
      open: group.filter((a) => resolveIncidentStatus(a) === "Open").length,
      investigating: group.filter((a) => resolveIncidentStatus(a) === "Investigating").length,
      resolved: group.filter((a) => resolveIncidentStatus(a) === "Resolved").length,
      total: group.length
    };
  }).filter((row) => row.total > 0);

  const recentIncidents = alerts.slice(0, 8).map((a) => ({
    id: a.id,
    eventCode: a.eventCode,
    title: a.title,
    severity: resolveAlertPriority(a),
    incidentStatus: resolveIncidentStatus(a),
    zone: a.zone || "Main Perimeter",
    deviceId: a.deviceId || "EDGE-NODE-01",
    ownerEmail: a.ownerEmail || null,
    timestamp: a.timestamp
  }));

  const recentAdminActivities = logs.filter(
    (l) => l.actorRole === "ADMIN" || String(l.actionType || "").startsWith("ADMIN_")
  ).slice(0, 10);

  res.json({
    primaryAdminEmail: PRIMARY_ADMIN_EMAIL,
    singleAdminEnforced: true,
    usersSummary: {
      totalUsers: users.length,
      activeUsers,
      inactiveUsers: suspendedUsers,
      suspendedUsers,
      recentLogins24h
    },
    devicesSummary: {
      totalDevices: registeredDevices.length,
      onlineDevices,
      offlineDevices
    },
    telemetrySummary: {
      totalReadings: readings.length,
      totalEvents: events.length,
      totalAlerts: alerts.length,
      activeAlerts: activeAlerts.length,
      criticalAlerts: criticalAlerts.length,
      criticalAlertsTotal,
      enrolledFaceProfiles: faceProfiles.filter((p) => p.active && p.authorized).length,
      totalAccessAttempts: accessAttempts.length,
      accessGrantedCount,
      accessDeniedCount,
      manualRequiredCount,
      totalSecurityReports: securityReports.length,
      totalQrSessions: qrSessions.length,
      activeQrSessions,
      totalActivityLogs: logs.length
    },
    charts: {
      userRegistrationTrend,
      securityAlertTrend,
      deviceStatusDistribution,
      accessDecisionBreakdown,
      incidentStats
    },
    recentIncidents,
    recentAdminActivities,
    systemHealth: {
      uptimeSeconds: Math.floor((Date.now() - START_TIME) / 1e3),
      wsClients: wsClientMeta.size,
      nodeVersion: process.version,
      memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      springBootProxyActive: springReachable,
      monitoringEnabled: settings.monitoringEnabled !== false,
      storageMode: dbStatus.storageMode,
      databaseName: dbStatus.databaseName,
      collections: dbStatus.collections
    },
    recentLogs: logs.slice(0, 12)
  });
});
app.get("/api/admin/users", requireAuth, requireAdmin, async (_req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const [users, logs, devices, events, alerts] = await Promise.all([
    getAllUsersStored(),
    getAllActivityLogsDesc(),
    getRegisteredDevicesStored(),
    getAllEventsDesc(),
    getAllAlertsDesc()
  ]);
  const enriched = users.map((u) => {
    const emailLower = u.email.trim().toLowerCase();
    const userLogs = logs.filter(
      (l) => l.actorUserId === u.id || String(l.actorEmail || "").trim().toLowerCase() === emailLower
    );
    const latestLog = userLogs[0] ?? null;
    const isPrimary = isPrimaryAdminEmail(u.email);
    const pub = toPublicAuthUser(u);
    const assignedDevices = devices.filter((d) => d.ownerUserId === u.id).length;
    const eventCount = events.filter((e) => e.ownerUserId === u.id).length;
    const alertCount = alerts.filter((a) => a.ownerUserId === u.id).length;
    return {
      id: pub.id,
      fullName: pub.fullName,
      email: pub.email,
      role: pub.role,
      roleTitle: pub.roleTitle,
      permissions: pub.permissions,
      active: pub.active,
      isPrimaryAdmin: isPrimary,
      createdAt: pub.createdAt,
      lastLoginAt: pub.lastLoginAt,
      totalActions: userLogs.length,
      assignedDevices,
      eventCount,
      alertCount,
      lastActionAt: latestLog?.timestamp ?? null,
      lastActionType: latestLog?.actionType ?? null
    };
  });
  enriched.sort((a, b) => {
    if (a.isPrimaryAdmin !== b.isPrimaryAdmin) return a.isPrimaryAdmin ? -1 : 1;
    return String(b.lastLoginAt || "").localeCompare(String(a.lastLoginAt || ""));
  });
  res.json({
    users: enriched,
    primaryAdminEmail: PRIMARY_ADMIN_EMAIL,
    availableRoles: OPERATOR_ROLE_TITLES,
    availablePermissions: AVAILABLE_PERMISSIONS
  });
});
app.get("/api/admin/users/:id/activity", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const targetId = String(req.params.id || "").trim();
  const user = await findUserById(targetId);
  if (!user) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  const emailLower = user.email.trim().toLowerCase();
  const [logs, events, alerts, accessAttempts, devices] = await Promise.all([
    getAllActivityLogsDesc(),
    getAllEventsDesc(user.id),
    getAllAlertsDesc(user.id),
    getAccessAttemptsDesc(user.id),
    getRegisteredDevicesStored()
  ]);
  const userLogs = logs.filter(
    (l) => l.actorUserId === user.id || String(l.actorEmail || "").trim().toLowerCase() === emailLower
  );
  const assignedDevices = devices.filter((d) => d.ownerUserId === user.id);
  res.json({
    user: toPublicAuthUser(user),
    activityLogs: userLogs.slice(0, 60),
    recentEvents: events.slice(0, 20),
    recentAlerts: alerts.slice(0, 20).map((a) => ({
      ...a,
      priorityLevel: resolveAlertPriority(a),
      incidentStatus: resolveIncidentStatus(a)
    })),
    recentAccessAttempts: accessAttempts.slice(0, 20),
    assignedDevices
  });
});
app.patch("/api/admin/users/:id/role", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const targetId = String(req.params.id || "").trim();
  const target = await findUserById(targetId);
  if (!target) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  if (isPrimaryAdminEmail(target.email)) {
    res.status(403).json({
      error: "Primary administrator role and permissions are immutable."
    });
    return;
  }
  const requestedRole = String(req.body?.roleTitle || "").trim().toUpperCase();
  if (!OPERATOR_ROLE_TITLES.includes(requestedRole)) {
    res.status(400).json({
      error: `Invalid role. Allowed operator roles: ${OPERATOR_ROLE_TITLES.join(", ")}.`
    });
    return;
  }
  const rawPerms = Array.isArray(req.body?.permissions) ? req.body.permissions : getDefaultPermissionsForRole(requestedRole, false);
  const sanitizedPerms = Array.from(new Set(rawPerms.filter((p) => AVAILABLE_PERMISSIONS.includes(p))));
  target.roleTitle = requestedRole;
  target.permissions = sanitizedPerms;
  const rawId = target._id;
  const filter = rawId !== void 0 ? { $or: [{ id: target.id }, { _id: rawId }] } : { id: target.id };
  await db.collection("users").updateOne(filter, {
    $set: {
      id: target.id,
      roleTitle: requestedRole,
      permissions: sanitizedPerms
    }
  });
  await recordUserActivity({
    req,
    actionType: "ADMIN_ROLE_UPDATED",
    resource: target.email,
    details: `Updated role for ${target.fullName} to ${requestedRole} with ${sanitizedPerms.length} permission(s): ${sanitizedPerms.join(", ") || "Read-only"}.`,
    status: "SUCCESS"
  });
  res.json({
    user: toPublicAuthUser(target),
    message: `Updated role & permissions for ${target.email} (${requestedRole}).`
  });
});
app.patch("/api/admin/users/:id/status", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const targetId = String(req.params.id || "").trim();
  const nextActive = req.body?.active;
  if (typeof nextActive !== "boolean") {
    res.status(400).json({ error: 'Boolean "active" field is required.' });
    return;
  }
  const users = await getAllUsersStored();
  const target = users.find((u) => u.id === targetId);
  if (!target) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  if (isPrimaryAdminEmail(target.email)) {
    res.status(403).json({
      error: "Single primary administrator account cannot be suspended or modified."
    });
    return;
  }
  target.active = nextActive;
  const rawId = target._id;
  const filter = rawId !== void 0 ? { $or: [{ id: target.id }, { _id: rawId }] } : { id: target.id };
  await db.collection("users").updateOne(filter, { $set: { id: target.id, active: nextActive } });
  await recordUserActivity({
    req,
    actionType: "ADMIN_USER_UPDATED",
    resource: target.email,
    details: `${nextActive ? "Reactivated" : "Suspended"} operator account ${target.fullName} (${target.email}).`,
    status: nextActive ? "SUCCESS" : "WARNING"
  });
  res.json({
    user: toPublicAuthUser(target),
    message: `Operator ${target.email} is now ${nextActive ? "Active" : "Suspended"}.`
  });
});
app.delete("/api/admin/users/:id", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const targetId = String(req.params.id || "").trim();
  const users = await getAllUsersStored();
  const target = users.find((u) => u.id === targetId);
  if (!target) {
    res.status(404).json({ error: "User account not found." });
    return;
  }
  if (isPrimaryAdminEmail(target.email)) {
    res.status(403).json({
      error: "Single primary administrator account cannot be deleted."
    });
    return;
  }
  const rawId = target._id;
  const filter = rawId !== void 0 ? { $or: [{ id: target.id }, { _id: rawId }] } : { id: target.id };
  await db.collection("users").deleteOne(filter);
  await recordUserActivity({
    req,
    actionType: "ADMIN_USER_DELETED",
    resource: target.email,
    details: `Removed operator account ${target.fullName} (${target.email}).`,
    status: "WARNING"
  });
  res.json({ deleted: true, id: target.id });
});
app.get("/api/admin/devices", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const [rawDevices, readings, alerts, users] = await Promise.all([
    getRegisteredDevicesStored(),
    getHistoryReadingsDesc(1e3),
    getAllAlertsDesc(),
    getAllUsersStored()
  ]);
  const usersById = new Map(users.map((u) => [u.id, u]));
  const registeredIds = new Set(rawDevices.map((d) => String(d.deviceId || "").trim()));
  const unregisteredTelemetryDeviceIds = Array.from(
    new Set(readings.map((r) => String(r.deviceId || "").trim()).filter((id) => id && !registeredIds.has(id)))
  ).sort();
  let devices = rawDevices.map((d) => buildDeviceView(d, readings, alerts, usersById));
  const search = String(req.query.search || "").trim().toLowerCase();
  const statusFilter = String(req.query.status || "All").trim().toLowerCase();
  const ownerFilterId = String(req.query.ownerUserId || "All").trim();
  if (statusFilter !== "all") {
    devices = devices.filter((d) => {
      if (statusFilter === "inactive") return !d.active;
      return d.status.toLowerCase() === statusFilter;
    });
  }
  if (ownerFilterId && ownerFilterId !== "All") {
    devices = devices.filter((d) => d.ownerUserId === ownerFilterId);
  }
  if (search) {
    devices = devices.filter((d) =>
      `${d.deviceId} ${d.name} ${d.zone} ${d.location} ${d.ownerName || ""} ${d.ownerEmail || ""}`.toLowerCase().includes(search)
    );
  }
  res.json({
    devices,
    unregisteredTelemetryDeviceIds,
    summary: {
      total: rawDevices.length,
      online: rawDevices.filter((d) => d.active !== false && d.status !== "Offline").length,
      offline: rawDevices.filter((d) => d.active === false || d.status === "Offline").length
    }
  });
});
app.post("/api/admin/devices", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const deviceId = String(req.body?.deviceId || "").trim();
  const name = String(req.body?.name || deviceId).trim();
  const zone = String(req.body?.zone || "Sector A").trim();
  const location = String(req.body?.location || "Main Perimeter").trim();
  const deviceType = String(req.body?.deviceType || "Multi-Sensor Node (PIR + Acoustic + Piezo)").trim();
  const ownerUserId = req.body?.ownerUserId ? String(req.body.ownerUserId).trim() : null;
  if (!deviceId || deviceId.length > 64) {
    res.status(400).json({ error: "Device ID is required (1 to 64 characters)." });
    return;
  }
  const existing = await db.collection("devices").findOne({ deviceId });
  if (existing) {
    res.status(409).json({ error: `Device "${deviceId}" is already registered.` });
    return;
  }
  const owner = ownerUserId ? await findUserById(ownerUserId) : null;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const doc = {
    id: `dev-${crypto.randomUUID()}`,
    deviceId,
    name: name || deviceId,
    deviceType,
    zone,
    location,
    ownerUserId: owner ? owner.id : null,
    ownerName: owner ? owner.fullName : null,
    ownerEmail: owner ? owner.email : null,
    active: true,
    status: "Online",
    createdAt: now,
    updatedAt: now,
    lastSeenAt: null
  };
  await db.collection("devices").insertOne({ ...doc, _id: doc.id });
  await recordUserActivity({
    req,
    actionType: "ADMIN_DEVICE_REGISTERED",
    resource: `${doc.deviceId} (${doc.zone})`,
    details: `Registered edge device "${doc.name}" (${doc.deviceId}) in ${doc.zone}${owner ? `, assigned to ${owner.email}` : ""}.`,
    status: "SUCCESS"
  });
  broadcastWs("admin:devices:updated", { deviceId: doc.deviceId });
  res.status(201).json({ device: doc, message: `Device "${doc.deviceId}" registered successfully.` });
});
app.patch("/api/admin/devices/:id", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const id = String(req.params.id || "").trim();
  const rawFound = await db.collection("devices").findOne({ $or: [{ id }, { _id: id }, { deviceId: id }] });
  if (!rawFound) {
    res.status(404).json({ error: "Registered device not found." });
    return;
  }
  const doc = normalizeMongoDoc(rawFound);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const updates = { updatedAt: now };
  if (typeof req.body?.active === "boolean") {
    updates.active = req.body.active;
    updates.status = req.body.active ? "Online" : "Offline";
  }
  if (req.body?.status === "Online" || req.body?.status === "Offline") {
    updates.status = req.body.status;
  }
  if (typeof req.body?.name === "string" && req.body.name.trim()) updates.name = req.body.name.trim();
  if (typeof req.body?.zone === "string" && req.body.zone.trim()) updates.zone = req.body.zone.trim();
  if (typeof req.body?.location === "string" && req.body.location.trim()) updates.location = req.body.location.trim();
  if (typeof req.body?.deviceType === "string" && req.body.deviceType.trim()) updates.deviceType = req.body.deviceType.trim();
  if (req.body && Object.prototype.hasOwnProperty.call(req.body, "ownerUserId")) {
    const nextOwnerId = req.body.ownerUserId ? String(req.body.ownerUserId).trim() : null;
    const owner = nextOwnerId ? await findUserById(nextOwnerId) : null;
    updates.ownerUserId = owner ? owner.id : null;
    updates.ownerName = owner ? owner.fullName : null;
    updates.ownerEmail = owner ? owner.email : null;
  }
  await db.collection("devices").updateOne({ _id: rawFound._id }, { $set: updates });
  const merged = { ...doc, ...updates };
  await recordUserActivity({
    req,
    actionType: "ADMIN_DEVICE_UPDATED",
    resource: merged.deviceId,
    details: `Updated device ${merged.deviceId} (${merged.active ? "Active" : "Deactivated"}, Status: ${merged.status}, Zone: ${merged.zone}).`,
    status: merged.active ? "SUCCESS" : "WARNING"
  });
  broadcastWs("admin:devices:updated", { deviceId: merged.deviceId });
  res.json({ device: merged, message: `Updated device "${merged.deviceId}".` });
});
app.delete("/api/admin/devices/:id", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const id = String(req.params.id || "").trim();
  const rawFound = await db.collection("devices").findOne({ $or: [{ id }, { _id: id }, { deviceId: id }] });
  if (!rawFound) {
    res.status(404).json({ error: "Registered device not found." });
    return;
  }
  const doc = normalizeMongoDoc(rawFound);
  await db.collection("devices").deleteOne({ _id: rawFound._id });
  await recordUserActivity({
    req,
    actionType: "ADMIN_DEVICE_DELETED",
    resource: doc.deviceId,
    details: `Removed device registration "${doc.name}" (${doc.deviceId}).`,
    status: "WARNING"
  });
  broadcastWs("admin:devices:updated", { deviceId: doc.deviceId });
  res.json({ deleted: true, id: doc.id });
});
app.get("/api/admin/monitoring", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const [eventsAll, alertsAll, users, settings, devices] = await Promise.all([
    getAllEventsDesc(),
    getAllAlertsDesc(),
    getAllUsersStored(),
    getSettings(),
    getRegisteredDevicesStored()
  ]);
  const usersById = new Map(users.map((u) => [u.id, u]));
  const search = String(req.query.search || "").trim().toLowerCase();
  const severity = String(req.query.severity || "All").trim();
  const userEmailFilter = String(req.query.userEmail || "All").trim().toLowerCase();
  const deviceFilter = String(req.query.deviceId || "All").trim();
  const dateFrom = String(req.query.dateFrom || "").trim();
  const dateTo = String(req.query.dateTo || "").trim();
  const fromMs = dateFrom ? Date.parse(`${dateFrom}T00:00:00Z`) : null;
  const toMs = dateTo ? Date.parse(`${dateTo}T23:59:59Z`) : null;

  const filteredEvents = eventsAll.filter((ev) => {
    const overall = resolveOverallStatus(ev);
    if (severity !== "All" && overall.toLowerCase() !== severity.toLowerCase() && String(ev.analysis?.classification || "").toLowerCase() !== severity.toLowerCase()) {
      return false;
    }
    if (userEmailFilter !== "all" && String(ev.ownerEmail || "").trim().toLowerCase() !== userEmailFilter) {
      return false;
    }
    const devId = ev.deviceId || ev.reading?.deviceId || "";
    if (deviceFilter !== "All" && devId !== deviceFilter) {
      return false;
    }
    const ts = Date.parse(ev.timestamp);
    if (fromMs !== null && Number.isFinite(fromMs) && ts < fromMs) return false;
    if (toMs !== null && Number.isFinite(toMs) && ts > toMs) return false;
    if (search) {
      const owner = ev.ownerUserId ? usersById.get(ev.ownerUserId) : null;
      const hay = `${ev.eventCode} ${devId} ${ev.ownerEmail || ""} ${owner?.fullName || ""} ${ev.reading?.zone || ""} ${overall} ${ev.analysis?.classification || ""} ${ev.analysis?.explanation || ""}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const enrichedEvents = filteredEvents.slice(0, 150).map((ev) => {
    const owner = ev.ownerUserId ? usersById.get(ev.ownerUserId) : null;
    return {
      ...ev,
      overallStatus: resolveOverallStatus(ev),
      ownerName: owner?.fullName || ev.ownerEmail || "Unassigned"
    };
  });

  const criticalIncidents = alertsAll.filter((a) => !a.resolved && resolveAlertPriority(a) === "Critical").slice(0, 15).map((a) => ({
    ...a,
    priorityLevel: resolveAlertPriority(a),
    incidentStatus: resolveIncidentStatus(a)
  }));

  const distinctUsers = Array.from(new Set(users.map((u) => u.email.toLowerCase()))).sort();
  const distinctDevices = Array.from(new Set([
    ...devices.map((d) => d.deviceId),
    ...eventsAll.map((e) => e.deviceId || e.reading?.deviceId).filter(Boolean)
  ])).sort();

  res.json({
    events: enrichedEvents,
    totalEvents: filteredEvents.length,
    criticalIncidents,
    monitoringEnabled: settings.monitoringEnabled !== false,
    wsClients: wsClientMeta.size,
    distinctUsers,
    distinctDevices
  });
});
app.get("/api/admin/alerts", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const [alertsAll, users] = await Promise.all([getAllAlertsDesc(), getAllUsersStored()]);
  const usersById = new Map(users.map((u) => [u.id, u]));
  const search = String(req.query.search || "").trim().toLowerCase();
  const severity = String(req.query.severity || "All").trim().toLowerCase();
  const statusFilter = String(req.query.status || "All").trim().toLowerCase();
  const assignedFilter = String(req.query.assignedTo || "All").trim().toLowerCase();

  let enriched = alertsAll.map((a) => {
    const owner = a.ownerUserId ? usersById.get(a.ownerUserId) : null;
    const priorityLevel = resolveAlertPriority(a);
    const incidentStatus = resolveIncidentStatus(a);
    return {
      ...a,
      priorityLevel,
      incidentStatus,
      ownerName: owner?.fullName || a.ownerEmail || "Operator",
      assignedToEmail: a.assignedToEmail || null,
      assignedToName: a.assignedToName || null,
      actionHistory: Array.isArray(a.actionHistory) ? a.actionHistory : []
    };
  });

  if (severity !== "all") {
    enriched = enriched.filter((a) =>
      a.priorityLevel.toLowerCase() === severity || String(a.severity || "").toLowerCase() === severity
    );
  }
  if (statusFilter !== "all") {
    enriched = enriched.filter((a) => a.incidentStatus.toLowerCase() === statusFilter);
  }
  if (assignedFilter !== "all") {
    if (assignedFilter === "unassigned") {
      enriched = enriched.filter((a) => !a.assignedToEmail);
    } else {
      enriched = enriched.filter((a) => String(a.assignedToEmail || "").toLowerCase() === assignedFilter);
    }
  }
  if (search) {
    enriched = enriched.filter((a) =>
      `${a.eventCode} ${a.title} ${a.message} ${a.zone || ""} ${a.deviceId || ""} ${a.ownerEmail || ""} ${a.assignedToEmail || ""}`.toLowerCase().includes(search)
    );
  }

  const authorizedAssignees = users.filter((u) => u.active !== false || isPrimaryAdminEmail(u.email)).map((u) => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    role: resolveSingleAdminRole(u.email)
  }));

  res.json({
    alerts: enriched.slice(0, 200),
    total: enriched.length,
    counts: {
      total: alertsAll.length,
      open: alertsAll.filter((a) => resolveIncidentStatus(a) === "Open").length,
      investigating: alertsAll.filter((a) => resolveIncidentStatus(a) === "Investigating").length,
      resolved: alertsAll.filter((a) => resolveIncidentStatus(a) === "Resolved").length,
      critical: alertsAll.filter((a) => resolveAlertPriority(a) === "Critical" && !a.resolved).length
    },
    authorizedAssignees
  });
});
app.patch("/api/admin/alerts/:id/incident", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const id = String(req.params.id || "").trim();
  const rawFound = await db.collection("alerts").findOne({ $or: [{ id }, { _id: id }] });
  if (!rawFound) {
    res.status(404).json({ error: "Security alert not found." });
    return;
  }
  const found = normalizeMongoDoc(rawFound);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const history = Array.isArray(found.actionHistory) ? [...found.actionHistory] : [];
  const nextStatus = req.body?.incidentStatus;
  const note = String(req.body?.note || "").trim();
  const actionsTaken = [];

  if (req.body?.acknowledge === true && !found.acknowledged) {
    found.read = true;
    found.acknowledged = true;
    found.acknowledgedAt = now;
    if (!nextStatus) found.incidentStatus = "Investigating";
    actionsTaken.push("Acknowledged alert");
  }
  if (nextStatus && ["Open", "Investigating", "Resolved"].includes(nextStatus)) {
    found.incidentStatus = nextStatus;
    found.read = true;
    if (nextStatus === "Investigating") {
      found.acknowledged = true;
      found.acknowledgedAt = found.acknowledgedAt || now;
      found.resolved = false;
    } else if (nextStatus === "Resolved") {
      found.acknowledged = true;
      found.acknowledgedAt = found.acknowledgedAt || now;
      found.resolved = true;
      found.resolvedAt = now;
      found.simulatedOutputs = { buzzerActive: false, warningLedActive: false, criticalAlarmActive: false };
    } else {
      found.resolved = false;
    }
    actionsTaken.push(`Status changed to ${nextStatus}`);
  }
  if (req.body && Object.prototype.hasOwnProperty.call(req.body, "assignedToEmail")) {
    const emailRaw = String(req.body.assignedToEmail || "").trim().toLowerCase();
    if (!emailRaw) {
      found.assignedToEmail = null;
      found.assignedToName = null;
      actionsTaken.push("Cleared assignee");
    } else {
      const assignee = await findUserByEmail(emailRaw);
      if (!assignee) {
        res.status(400).json({ error: `Assignee "${emailRaw}" not found among registered users.` });
        return;
      }
      found.assignedToEmail = assignee.email;
      found.assignedToName = assignee.fullName;
      actionsTaken.push(`Assigned to ${assignee.fullName} (${assignee.email})`);
    }
  }

  if (actionsTaken.length === 0 && !note) {
    res.status(400).json({ error: "Provide at least one incident update (acknowledge, status, assignee, or note)." });
    return;
  }

  history.unshift({
    id: `hist-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: now,
    actorName: req.authUserName || "Primary Admin",
    actorEmail: req.authUserEmail || PRIMARY_ADMIN_EMAIL,
    action: actionsTaken.join(" · ") || "Incident note added",
    note: note || null
  });
  found.actionHistory = history.slice(0, 30);

  await db.collection("alerts").updateOne({ _id: rawFound._id }, { $set: found });
  if (found.eventId && found.eventId !== "manual") {
    const evStatus = found.resolved ? "Resolved" : found.acknowledged ? "Acknowledged" : "Active";
    await db.collection("security_events").updateOne(
      { $or: [{ id: found.eventId }, { _id: found.eventId }] },
      { $set: { status: evStatus } }
    );
  }

  await recordUserActivity({
    req,
    actionType: "ADMIN_INCIDENT_UPDATED",
    resource: found.eventCode || found.id,
    details: `${actionsTaken.join("; ") || "Added incident note"} on "${found.title}"${note ? ` (Note: ${note})` : ""}.`,
    status: found.resolved ? "SUCCESS" : "WARNING"
  });
  broadcastWs("alert:updated", { alert: found });
  res.json({
    alert: {
      ...found,
      priorityLevel: resolveAlertPriority(found),
      incidentStatus: resolveIncidentStatus(found)
    },
    message: "Incident updated."
  });
});
app.get("/api/admin/access", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const [attemptsAll, profilesAll, rawQrSessions, users] = await Promise.all([
    getAccessAttemptsDesc(),
    getFaceProfilesStored(),
    db.collection("qr_sessions").find({}).sort({ createdAt: -1 }).limit(100).toArray(),
    getAllUsersStored()
  ]);
  const usersById = new Map(users.map((u) => [u.id, u]));
  const search = String(req.query.search || "").trim().toLowerCase();
  const decision = String(req.query.decision || "All").trim();
  const userEmailFilter = String(req.query.userEmail || "All").trim().toLowerCase();
  const deviceFilter = String(req.query.deviceId || "All").trim();
  const dateFrom = String(req.query.dateFrom || "").trim();
  const dateTo = String(req.query.dateTo || "").trim();
  const fromMs = dateFrom ? Date.parse(`${dateFrom}T00:00:00Z`) : null;
  const toMs = dateTo ? Date.parse(`${dateTo}T23:59:59Z`) : null;

  const filteredAttempts = attemptsAll.filter((a) => {
    if (decision !== "All" && a.accessDecision !== decision) return false;
    if (userEmailFilter !== "all" && String(a.ownerEmail || "").trim().toLowerCase() !== userEmailFilter) return false;
    if (deviceFilter !== "All" && String(a.securityZone || "") !== deviceFilter && String(a.verificationMethod || "") !== deviceFilter) return false;
    const ts = Date.parse(a.timestamp);
    if (fromMs !== null && Number.isFinite(fromMs) && ts < fromMs) return false;
    if (toMs !== null && Number.isFinite(toMs) && ts > toMs) return false;
    if (search) {
      const hay = `${a.attemptCode} ${a.matchedUserName || ""} ${a.ownerEmail || ""} ${a.securityZone || ""} ${a.verificationMethod || ""} ${a.accessDecision} ${a.decisionReason || ""}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const faceProfiles = profilesAll.map((p) => {
    const owner = p.ownerUserId ? usersById.get(p.ownerUserId) : null;
    return {
      ...toFaceProfileSummary(p),
      ownerUserId: p.ownerUserId || null,
      ownerEmail: p.ownerEmail || owner?.email || null
    };
  });

  const qrSessions = rawQrSessions.map((d) => normalizeMongoDoc(d));
  res.json({
    attempts: filteredAttempts.slice(0, 200),
    totalAttempts: filteredAttempts.length,
    summary: {
      total: attemptsAll.length,
      granted: attemptsAll.filter((a) => a.accessDecision === "Access Granted").length,
      denied: attemptsAll.filter((a) => a.accessDecision === "Access Denied").length,
      manualRequired: attemptsAll.filter((a) => a.accessDecision === "Manual Verification Required").length,
      authorizedProfiles: faceProfiles.filter((p) => p.active && p.authorized).length,
      totalProfiles: faceProfiles.length
    },
    faceProfiles,
    qrSessions,
    distinctZones: Array.from(new Set(attemptsAll.map((a) => a.securityZone).filter(Boolean))).sort(),
    distinctUsers: Array.from(new Set(attemptsAll.map((a) => String(a.ownerEmail || "").toLowerCase()).filter(Boolean))).sort()
  });
});
app.patch("/api/admin/access/profiles/:id", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const id = String(req.params.id || "").trim();
  const rawFound = await db.collection("face_profiles").findOne({ $or: [{ id }, { _id: id }] });
  if (!rawFound) {
    res.status(404).json({ error: "Biometric profile not found." });
    return;
  }
  const updates = {};
  if (typeof req.body?.active === "boolean") updates.active = req.body.active;
  if (typeof req.body?.authorized === "boolean") updates.authorized = req.body.authorized;
  await db.collection("face_profiles").updateOne({ _id: rawFound._id }, { $set: updates });
  const updated = { ...normalizeMongoDoc(rawFound), ...updates };
  await recordUserActivity({
    req,
    actionType: "ADMIN_BIOMETRIC_UPDATED",
    resource: updated.fullName || updated.id,
    details: `Admin updated face profile "${updated.fullName}" (Active: ${updated.active !== false}, Authorized: ${updated.authorized !== false}).`,
    status: updated.authorized !== false && updated.active !== false ? "SUCCESS" : "WARNING"
  });
  res.json({ profile: toFaceProfileSummary(updated) });
});
app.patch("/api/admin/access/qr/:id/expire", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const id = String(req.params.id || "").trim();
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const result = await db.collection("qr_sessions").updateOne(
    { $or: [{ id }, { _id: id }] },
    { $set: { status: "EXPIRED", expiresAt: now } }
  );
  if (result.matchedCount === 0) {
    res.status(404).json({ error: "QR session not found." });
    return;
  }
  await recordUserActivity({
    req,
    actionType: "ADMIN_QR_EXPIRED",
    resource: id,
    details: `Admin revoked active QR session ${id}.`,
    status: "WARNING"
  });
  res.json({ ok: true });
});
app.get("/api/admin/reports", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const granularity = ["daily", "monthly", "yearly"].includes(String(req.query.granularity || "").toLowerCase()) ? String(req.query.granularity).toLowerCase() : "daily";
  const dateFrom = String(req.query.dateFrom || "").trim();
  const dateTo = String(req.query.dateTo || "").trim();
  const search = String(req.query.search || "").trim().toLowerCase();
  const fromMs = dateFrom ? Date.parse(`${dateFrom}T00:00:00Z`) : null;
  const toMs = dateTo ? Date.parse(`${dateTo}T23:59:59Z`) : null;
  const inDateRange = (iso) => {
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return false;
    if (fromMs !== null && Number.isFinite(fromMs) && ts < fromMs) return false;
    if (toMs !== null && Number.isFinite(toMs) && ts > toMs) return false;
    return true;
  };

  const [usersAll, devicesAll, eventsAll, alertsAll, attemptsAll, reportsAll] = await Promise.all([
    getAllUsersStored(),
    getRegisteredDevicesStored(),
    getAllEventsDesc(),
    getAllAlertsDesc(),
    getAccessAttemptsDesc(),
    getSecurityReportsDesc()
  ]);

  const users = usersAll.filter((u) => inDateRange(u.createdAt));
  const events = eventsAll.filter((e) => {
    if (!inDateRange(e.timestamp)) return false;
    if (!search) return true;
    return `${e.eventCode} ${e.deviceId || ""} ${e.ownerEmail || ""} ${e.analysis?.classification || ""} ${e.analysis?.explanation || ""}`.toLowerCase().includes(search);
  });
  const alerts = alertsAll.filter((a) => {
    if (!inDateRange(a.timestamp)) return false;
    if (!search) return true;
    return `${a.eventCode} ${a.title} ${a.deviceId || ""} ${a.ownerEmail || ""} ${a.severity}`.toLowerCase().includes(search);
  });
  const attempts = attemptsAll.filter((a) => {
    if (!inDateRange(a.timestamp)) return false;
    if (!search) return true;
    return `${a.attemptCode} ${a.matchedUserName || ""} ${a.ownerEmail || ""} ${a.accessDecision} ${a.securityZone || ""}`.toLowerCase().includes(search);
  });
  const reports = reportsAll.filter((r) => {
    if (!inDateRange(r.timestamp)) return false;
    if (!search) return true;
    return `${r.reportCode} ${r.reportType} ${r.securityZone} ${r.explanation || ""}`.toLowerCase().includes(search);
  });

  // Grouped multi-series timeline across period buckets
  const bucketMap = new Map();
  const ensureBucket = (key) => {
    if (!bucketMap.has(key)) {
      bucketMap.set(key, {
        period: key,
        registrations: 0,
        events: 0,
        alerts: 0,
        criticalIncidents: 0,
        accessGranted: 0,
        accessDenied: 0
      });
    }
    return bucketMap.get(key);
  };
  for (const u of users) ensureBucket(toBucketKey(u.createdAt, granularity)).registrations += 1;
  for (const e of events) ensureBucket(toBucketKey(e.timestamp, granularity)).events += 1;
  for (const a of alerts) {
    const b = ensureBucket(toBucketKey(a.timestamp, granularity));
    b.alerts += 1;
    if (resolveAlertPriority(a) === "Critical") b.criticalIncidents += 1;
  }
  for (const att of attempts) {
    const b = ensureBucket(toBucketKey(att.timestamp, granularity));
    if (att.accessDecision === "Access Granted") b.accessGranted += 1;
    else if (att.accessDecision === "Access Denied") b.accessDenied += 1;
  }
  const timeSeries = Array.from(bucketMap.values()).sort((a, b) => a.period.localeCompare(b.period));

  // Device activity & performance from real events & alerts
  const deviceStatsMap = new Map();
  for (const d of devicesAll) {
    deviceStatsMap.set(d.deviceId, {
      deviceId: d.deviceId,
      name: d.name || d.deviceId,
      zone: d.zone || "Sector A",
      status: d.active === false ? "Offline" : d.status || "Online",
      eventCount: 0,
      alertCount: 0,
      threatSum: 0,
      avgThreatScore: 0
    });
  }
  for (const ev of events) {
    const devId = ev.deviceId || ev.reading?.deviceId || "EDGE-NODE-01";
    const row = deviceStatsMap.get(devId) ?? {
      deviceId: devId,
      name: devId,
      zone: ev.reading?.zone || "Perimeter",
      status: "Recorded",
      eventCount: 0,
      alertCount: 0,
      threatSum: 0,
      avgThreatScore: 0
    };
    row.eventCount += 1;
    row.threatSum += Number(ev.analysis?.threatScore || 0);
    row.avgThreatScore = Math.round(row.threatSum / row.eventCount);
    deviceStatsMap.set(devId, row);
  }
  for (const al of alerts) {
    const devId = al.deviceId || "EDGE-NODE-01";
    const row = deviceStatsMap.get(devId);
    if (row) row.alertCount += 1;
  }
  const devicePerformance = Array.from(deviceStatsMap.values()).filter((d) => !search || `${d.deviceId} ${d.name} ${d.zone}`.toLowerCase().includes(search));

  res.json({
    granularity,
    dateRange: { dateFrom, dateTo },
    summary: {
      registrations: users.length,
      events: events.length,
      alerts: alerts.length,
      criticalIncidents: alerts.filter((a) => resolveAlertPriority(a) === "Critical").length,
      resolvedAlerts: alerts.filter((a) => a.resolved).length,
      accessAttempts: attempts.length,
      accessGranted: attempts.filter((a) => a.accessDecision === "Access Granted").length,
      accessDenied: attempts.filter((a) => a.accessDecision === "Access Denied").length,
      securityReports: reports.length,
      activeDevices: devicesAll.filter((d) => d.active !== false).length
    },
    timeSeries,
    devicePerformance,
    recentReports: reports.slice(0, 60)
  });
});
app.get("/api/admin/reports/export/csv", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const granularity = ["daily", "monthly", "yearly"].includes(String(req.query.granularity || "").toLowerCase()) ? String(req.query.granularity).toLowerCase() : "daily";
  const dateFrom = String(req.query.dateFrom || "").trim();
  const dateTo = String(req.query.dateTo || "").trim();
  const fromMs = dateFrom ? Date.parse(`${dateFrom}T00:00:00Z`) : null;
  const toMs = dateTo ? Date.parse(`${dateTo}T23:59:59Z`) : null;
  const inRange = (iso) => {
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return false;
    if (fromMs !== null && Number.isFinite(fromMs) && ts < fromMs) return false;
    if (toMs !== null && Number.isFinite(toMs) && ts > toMs) return false;
    return true;
  };
  const [users, events, alerts, attempts] = await Promise.all([
    getAllUsersStored(),
    getAllEventsDesc(),
    getAllAlertsDesc(),
    getAccessAttemptsDesc()
  ]);
  const bucketMap = new Map();
  const ensure = (k) => {
    if (!bucketMap.has(k)) bucketMap.set(k, { period: k, registrations: 0, events: 0, alerts: 0, critical: 0, granted: 0, denied: 0 });
    return bucketMap.get(k);
  };
  for (const u of users.filter((x) => inRange(x.createdAt))) ensure(toBucketKey(u.createdAt, granularity)).registrations += 1;
  for (const e of events.filter((x) => inRange(x.timestamp))) ensure(toBucketKey(e.timestamp, granularity)).events += 1;
  for (const a of alerts.filter((x) => inRange(x.timestamp))) {
    const b = ensure(toBucketKey(a.timestamp, granularity));
    b.alerts += 1;
    if (resolveAlertPriority(a) === "Critical") b.critical += 1;
  }
  for (const at of attempts.filter((x) => inRange(x.timestamp))) {
    const b = ensure(toBucketKey(at.timestamp, granularity));
    if (at.accessDecision === "Access Granted") b.granted += 1;
    else if (at.accessDecision === "Access Denied") b.denied += 1;
  }
  const rows = Array.from(bucketMap.values()).sort((a, b) => a.period.localeCompare(b.period));
  const csvCell = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const lines = [
    `Period (${granularity}),User Registrations,Security Events,Security Alerts,Critical Incidents,Access Granted,Access Denied`,
    ...rows.map((r) => [csvCell(r.period), r.registrations, r.events, r.alerts, r.critical, r.granted, r.denied].join(","))
  ];
  res.setHeader("Content-Disposition", `attachment; filename="edgeguard-admin-report-${granularity}.csv"`);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.send(lines.join("\n"));
});
function filterAdminLogs(logs, query) {
  const search = String(query.search || "").trim().toLowerCase();
  const actionType = String(query.actionType || "").trim();
  const actorEmail = String(query.actorEmail || "").trim().toLowerCase();
  const status = String(query.status || "").trim().toUpperCase();
  const dateFrom = String(query.dateFrom || "").trim();
  const dateTo = String(query.dateTo || "").trim();
  const fromMs = dateFrom ? Date.parse(`${dateFrom}T00:00:00Z`) : null;
  const toMs = dateTo ? Date.parse(`${dateTo}T23:59:59Z`) : null;
  return logs.filter((l) => {
    if (actionType && actionType !== "ALL" && l.actionType !== actionType) return false;
    if (actorEmail && actorEmail !== "all" && String(l.actorEmail || "").trim().toLowerCase() !== actorEmail) return false;
    if (status && status !== "ALL" && l.status !== status) return false;
    const ts = Date.parse(l.timestamp);
    if (fromMs !== null && Number.isFinite(fromMs) && ts < fromMs) return false;
    if (toMs !== null && Number.isFinite(toMs) && ts > toMs) return false;
    if (search) {
      const hay = `${l.logCode} ${l.actorName} ${l.actorEmail} ${l.actorRole} ${l.actionType} ${l.resource} ${l.details} ${l.ipAddress}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}
app.get("/api/admin/logs", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const allLogs = await getAllActivityLogsDesc();
  const limit = clampInt(Number(req.query.limit || 200), 1, 500);
  const filtered = filterAdminLogs(allLogs, req.query);
  const actors = Array.from(new Set(allLogs.map((l) => l.actorEmail).filter(Boolean))).sort();
  const actionTypes = Array.from(new Set(allLogs.map((l) => l.actionType).filter(Boolean))).sort();
  res.json({
    logs: filtered.slice(0, limit),
    total: filtered.length,
    actors,
    actionTypes
  });
});
app.get("/api/admin/logs/export/csv", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const logs = filterAdminLogs(await getAllActivityLogsDesc(), req.query);
  const csvCell = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const lines = [
    "Log Code,Timestamp,Actor Name,Actor Email,Actor Role,Action Type,Resource,Details,Outcome Status,IP Address,User Agent",
    ...logs.map(
      (l) => [
        csvCell(l.logCode),
        csvCell(l.timestamp),
        csvCell(l.actorName),
        csvCell(l.actorEmail),
        csvCell(l.actorRole),
        csvCell(l.actionType),
        csvCell(l.resource),
        csvCell(l.details),
        csvCell(l.status),
        csvCell(l.ipAddress),
        csvCell(l.userAgent)
      ].join(",")
    )
  ];
  res.setHeader("Content-Disposition", 'attachment; filename="edgeguard-admin-user-logs.csv"');
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.send(lines.join("\n"));
});
app.get("/api/admin/application", requireAuth, requireAdmin, async (_req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const [settings, dbStatus, faceProfiles, alerts, rawQr] = await Promise.all([
    getSettings(),
    getDatabaseStatus(),
    getFaceProfilesStored(),
    getAllAlertsDesc(),
    db.collection("qr_sessions").find({}).sort({ createdAt: -1 }).limit(30).toArray()
  ]);
  const qrSessions = rawQr.map((d) => normalizeMongoDoc(d));
  const activeVals = Array.from(userSimulatedOutputs.values());
  const aggregatedOutputs = {
    buzzerActive: activeVals.some((o) => o.buzzerActive),
    warningLedActive: activeVals.some((o) => o.warningLedActive),
    criticalAlarmActive: activeVals.some((o) => o.criticalAlarmActive)
  };
  res.json({
    settings,
    dbStatus,
    simulatedOutputs: aggregatedOutputs,
    faceProfiles: faceProfiles.map(toFaceProfileSummary),
    qrSessions,
    activeAlertsCount: alerts.filter((a) => !a.resolved).length
  });
});
app.post("/api/admin/maintenance", requireAuth, requireAdmin, async (req, res) => {
  const db = requireMongo(res);
  if (!db) return;
  const action = String(req.body?.action || "").trim();
  const now = (/* @__PURE__ */ new Date()).toISOString();
  if (action === "TOGGLE_MONITORING") {
    const current = await getSettings();
    const nextEnabled = typeof req.body?.monitoringEnabled === "boolean" ? req.body.monitoringEnabled : !current.monitoringEnabled;
    const updated = { ...current, monitoringEnabled: nextEnabled, updatedAt: now };
    await db.collection("system_settings").updateOne({ _id: "default" }, { $set: updated }, { upsert: true });
    await db.collection("system_settings").updateMany({}, { $set: { monitoringEnabled: nextEnabled, updatedAt: now } });
    await recordUserActivity({
      req,
      actionType: "ADMIN_MAINTENANCE",
      resource: "Monitoring Master Switch",
      details: `Admin ${nextEnabled ? "enabled" : "paused"} global monitoring pipeline.`,
      status: nextEnabled ? "SUCCESS" : "WARNING"
    });
    broadcastWs("settings:updated", updated);
    res.json({ ok: true, message: `Global monitoring ${nextEnabled ? "enabled" : "paused"}.`, settings: updated });
    return;
  }
  if (action === "SILENCE_ALL_OUTPUTS") {
    userSimulatedOutputs.clear();
    const cleanOutputs = { ...DEFAULT_OUTPUTS };
    await recordUserActivity({
      req,
      actionType: "ADMIN_MAINTENANCE",
      resource: "Alarm & Buzzer Outputs",
      details: "Admin silenced all buzzer, warning LED, and critical alarm outputs.",
      status: "SUCCESS"
    });
    broadcastWs("outputs:silenced", cleanOutputs);
    res.json({ ok: true, message: "All audible buzzer and LED outputs silenced.", simulatedOutputs: cleanOutputs });
    return;
  }
  if (action === "RESOLVE_ALL_ALERTS") {
    await db.collection("alerts").updateMany(
      { resolved: false },
      {
        $set: {
          read: true,
          acknowledged: true,
          acknowledgedAt: now,
          incidentStatus: "Resolved",
          resolved: true,
          resolvedAt: now,
          simulatedOutputs: { buzzerActive: false, warningLedActive: false, criticalAlarmActive: false }
        }
      }
    );
    userSimulatedOutputs.clear();
    await recordUserActivity({
      req,
      actionType: "ADMIN_MAINTENANCE",
      resource: "Security Alerts Queue",
      details: "Admin bulk-resolved all active security alerts and cleared alarm outputs.",
      status: "SUCCESS"
    });
    broadcastWs("outputs:silenced", { ...DEFAULT_OUTPUTS });
    res.json({ ok: true, message: "All active alerts resolved and outputs cleared." });
    return;
  }
  if (action === "EXPIRE_PENDING_QR") {
    await db.collection("qr_sessions").updateMany(
      { status: "PENDING" },
      { $set: { status: "EXPIRED", expiresAt: now } }
    );
    await recordUserActivity({
      req,
      actionType: "ADMIN_MAINTENANCE",
      resource: "QR Access Sessions",
      details: "Admin expired all pending mobile QR access sessions.",
      status: "WARNING"
    });
    res.json({ ok: true, message: "All pending QR access sessions marked expired." });
    return;
  }
  if (action === "RECONNECT_DB") {
    await connectMongoIfConfigured();
    const dbStatus = await getDatabaseStatus();
    await recordUserActivity({
      req,
      actionType: "ADMIN_MAINTENANCE",
      resource: "MongoDB Atlas Connection",
      details: `Admin triggered database health check (${dbStatus.storageMode}: ${dbStatus.status}).`,
      status: dbStatus.status === "connected" ? "SUCCESS" : "WARNING"
    });
    broadcastWs("db:status", dbStatus);
    res.json({ ok: true, message: `Database mode: ${dbStatus.storageMode} (${dbStatus.status}).`, dbStatus });
    return;
  }
  if (action === "CLEAR_ACTIVITY_LOGS") {
    await db.collection("user_activity_logs").deleteMany({});
    await recordUserActivity({
      req,
      actionType: "ADMIN_MAINTENANCE",
      resource: "User Activity Audit Trail",
      details: "Admin cleared historical user activity logs.",
      status: "WARNING"
    });
    res.json({ ok: true, message: "Historical user activity logs cleared." });
    return;
  }
  res.status(400).json({ error: `Unsupported maintenance action "${action}".` });
});
app.use("/api", (err, _req, res, _next) => {
  const message = err instanceof Error ? err.message : "Unexpected server error";
  console.error("EdgeGuard API Error:", err);
  if (!res.headersSent) {
    res.status(500).json({ error: message });
  }
});
async function startServer() {
  await connectMongoIfConfigured();
  await isSpringBootAlive(true);
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api/") || req.path === "/ws") {
        next();
        return;
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
  server.listen(PORT, "0.0.0.0", () => {
   console.log(`Frontend URL: http://localhost:${PORT}`);
    console.log(
      springReachable ? `Proxying /api requests to Java Spring Boot at ${SPRING_TARGET}` : `Spring Boot (${SPRING_TARGET}) unreachable — Backend Gateway active (${mongoDb ? "MongoDB Atlas: edgeguard" : "MongoDB Disconnected"})`
    );
  });
}
void startServer();
