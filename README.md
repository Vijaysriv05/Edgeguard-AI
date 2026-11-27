<div align="center">

# 🛡️ EdgeGuard AI
### **Next-Generation Edge-Based Smart Security Powered by Multi-Modal Sensor Fusion & Biometric Intelligence**

[![Java](https://img.shields.io/badge/Java-17%2B-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)](https://www.oracle.com/java/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.3.5-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-7.0-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/atlas)
[![Gemini AI](https://img.shields.io/badge/Google_Gemini-AI_Analysis-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)
[![WebSocket](https://img.shields.io/badge/WebSocket-Live_Telemetry-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

<br/>

<p align="center">
  <img src="src/assets/images/hero_edgeguard_security_1794652085209.jpg" alt="EdgeGuard AI Command Center Banner" width="90%" style="border-radius: 12px; box-shadow: 0 8px 30px rgba(0, 240, 255, 0.2);" />
</p>

<p align="center">
  <b>EdgeGuard AI</b> bridges low-latency edge sensor telemetry with centralized AI situational intelligence.<br/>
  Detect intrusions, analyze threats through 9-stage weighted sensor fusion, verify personnel via holographic face liveness, and deploy military-grade dynamic QR credentials in real time.
</p>

---

[🚀 Quick Start](#-quick-start) •
[✨ Key Features](#-key-features) •
[🧠 9-Stage Fusion Engine](#-9-stage-sensor-fusion-architecture) •
[📸 Visual Showcase](#-visual-showcase) •
[🔌 API Documentation](#-rest-api-documentation) •
[⚙️ System Architecture](#-system-architecture)

---

</div>

<br/>

## 🌟 Executive Summary

Traditional edge security systems suffer from high false-positive alarms caused by single-point sensor failures, environmental noise, and uncoordinated telemetry. **EdgeGuard AI** solves this with a **fault-tolerant, multi-layered security ecosystem**:

* **Multi-Modal Edge Sensor Fusion**: Cross-correlates PIR motion detectors, acoustic glass-break microphones, and piezoelectric seismic vibration sensors with dynamic channel-health weighting.
* **Autonomous Edge Simulator**: Ingests live telemetry or reproduces complex real-world threat vectors (Stealth Infiltration, Explosive Intrusion, Tamper Attempts) with millimeter precision.
* **Biometric & Holographic Liveness Verification**: In-browser neural vision with facial landmark tracking and holographic eye liveness verification (`@vladmandic/face-api`).
* **Dynamic Time-Bound Access Passes**: High-entropy rotating QR security badges with 15-minute invalidation TTL and full cryptographic scan auditing.
* **Gemini-Powered Threat Briefings**: Instant natural-language situational incident reports explaining threat origin, fusion confidence, and tactical response actions.

---

## 📸 Visual Showcase

<div align="center">
<table>
  <tr>
    <td width="50%" align="center">
      <b>🔬 Multi-Modal Sensor Fusion Engine</b><br/><br/>
      <img src="src/assets/images/feature_sensor_fusion_1794652086284.jpg" alt="Sensor Fusion Engine" width="100%" style="border-radius: 8px;" />
    </td>
    <td width="50%" align="center">
      <b>🤖 AI Threat Monitor & Neural Analysis</b><br/><br/>
      <img src="src/assets/images/feature_ai_threat_monitor_1794652087262.jpg" alt="AI Threat Monitor" width="100%" style="border-radius: 8px;" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <b>👁️ Holographic Eye Liveness Verification</b><br/><br/>
      <img src="src/assets/images/eye_liveness_module_1794824961303.jpg" alt="Eye Liveness Module" width="100%" style="border-radius: 8px;" />
    </td>
    <td width="50%" align="center">
      <b>👤 Neural Face Biometric Matching</b><br/><br/>
      <img src="src/assets/images/face_verification_module_1794824961376.jpg" alt="Face Verification" width="100%" style="border-radius: 8px;" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <b>📊 Tactical Security Operations & Reporting</b><br/><br/>
      <img src="src/assets/images/security_reports_ops_1794824963090.jpg" alt="Security Reports" width="100%" style="border-radius: 8px;" />
    </td>
    <td width="50%" align="center">
      <b>📡 Edge Multi-Channel Fusion Hardware</b><br/><br/>
      <img src="src/assets/images/about_edgeguard_fusion_1794652086081.jpg" alt="Sensor Hardware" width="100%" style="border-radius: 8px;" />
    </td>
  </tr>
</table>
</div>

---

## ⚙️ System Architecture

```mermaid
flowchart TB
    subgraph Edge Layer ["📡 EDGE TELEMETRY & SENSORS"]
        PIR["🏃 PIR Motion Sensor"]
        MIC["🔊 Acoustic Microphone (dB)"]
        PZ["⚡ Piezoelectric Vibration (g)"]
        ESP["📶 ESP32 / Edge Node / Simulator"]
        PIR --> ESP
        MIC --> ESP
        PZ --> ESP
    end

    subgraph Backend Layer ["🛡️ SPRING BOOT 3.3.5 APPLICATION BACKEND"]
        INGEST["/api/sensors/ingest API & WebSocket"]
        ESP -->|Telemetry REST/WS| INGEST
        
        subgraph FusionCore ["🧠 9-Stage Fusion Engine"]
            S1["1. Signal Conditioning & Noise Filter"]
            S2["2. Dynamic Channel Health Check"]
            S3["3. Temporal Cross-Correlation"]
            S4["4. Adaptive Weighting Matrix"]
            S5["5. Threat Classification & Confidence"]
            S1 --> S2 --> S3 --> S4 --> S5
        end
        
        INGEST --> FusionCore
        
        AUTH["🔐 Spring Security + JWT + BCrypt"]
        QR_MGR["📱 QR Session & Token Service"]
        GEMINI["✨ Gemini AI Explanations Engine"]
        
        FusionCore --> GEMINI
    end

    subgraph Data Layer ["💾 DATA PERSISTENCE & STORAGE"]
        MONGO[("🍃 MongoDB Atlas Cluster\n- users\n- sensor_readings\n- security_events\n- alerts\n- qr_sessions")]
        DEMO[("🔄 Fallback In-Memory Demo Store")]
    end

    Backend Layer --> MONGO
    Backend Layer -.->|Fallback if Offline| DEMO

    subgraph Client Layer ["💻 REACT 19 + TAILWIND V4 DASHBOARD"]
        DASH["📊 Operations HUD & Analytics"]
        LIVE["📡 Real-Time Waveforms & WebSockets"]
        VISION["👁️ Face Biometrics & Holographic Eye Liveness"]
        SIM["🧪 Scenario Simulator & Infiltration Lab"]
        REPORTS["📑 PDF / CSV Security Incident Generator"]
    end

    Backend Layer <===>|Bi-directional WebSocket & REST| Client Layer
```

---

## 🧠 9-Stage Sensor Fusion Architecture

The EdgeGuard AI proprietary fusion algorithm synthesizes low-level physical signals into high-confidence actionable threat intelligence:

| Stage | Process Name | Functionality |
| :---: | :--- | :--- |
| **01** | **Signal Ingestion** | Ingest raw telemetry (PIR boolean state, Acoustic SPL in dB, Piezoelectric amplitude in g). |
| **02** | **Noise Filtering** | Removes spurious electrical spikes, transient drops, and sensor jitter. |
| **03** | **Health Diagnostic** | Continuously evaluates channel packet intervals; automatically downgrades faulty sensors. |
| **04** | **Dynamic Weighting** | Computes adaptive weights $W_{pir}, W_{mic}, W_{piezo}$ according to current channel reliability. |
| **05** | **Temporal Windowing** | Sliding-window evaluation to correlate multi-sensor occurrences within $\Delta t < 800\text{ms}$. |
| **06** | **Spatial Mapping** | Assesses location zone metadata (Perimeter, Vault, Server Room, Exterior). |
| **07** | **Confidence Scoring** | Aggregates threat score from $0\%$ to $100\%$ with false-positive penalty mitigation. |
| **08** | **Threat Level Assignment** | Triggers discrete states: `NORMAL` ➔ `LOW` ➔ `GUARDED` ➔ `ELEVATED` ➔ `CRITICAL`. |
| **09** | **Automated Dispatch** | Emits live WebSockets, persists forensic audit trail, and flashes audible/visual hardware alerts. |

---

## ✨ Key Features

### 1. 👁️ Biometric Neural Vision & Holographic Liveness
- **Facial Feature Detection**: Powered by client-side WebGL acceleration (`@vladmandic/face-api`).
- **Holographic Eye Liveness**: Interactive eye-gaze and blink-ratio analysis preventing photorealistic spoofing.
- **Access Control Decision**: Immediate authorization/denial logged with timestamp and confidence metrics.

### 2. 📱 Dynamic 15-Minute QR Code Pass
- **Cryptographic Ephemeral Tokens**: Generates non-reusable QR passes valid strictly for 15 minutes.
- **One-Click Mobile Verification**: Integrated camera scanner reads and validates QR authenticity instantly.
- **Audit Trails**: Full tracking of issuing operator, scanner device, access location, and pass state.

### 3. 🧪 Multi-Scenario Attack Simulation Lab
Pre-configured, single-click forensic incident testbeds:
- 🟢 **Normal / Baseline Ambient**: Routine operational fluctuations.
- 🟡 **Subtle Perimeter Tamper**: Piezoelectric anomaly without PIR visual trigger.
- 🟠 **Acoustic Glass Shatter**: Sudden sound spike exceeding 85dB with seismic acoustic echo.
- 🔴 **Full Facility Breach**: Synchronized PIR, 95dB glass break, and heavy structural vibration.
- 🟣 **Faulty Sensor Resilience**: Simulates dead battery or corrupted data feed to showcase auto-recalibration.

### 4. 🤖 AI Natural Language Briefing (Google Gemini)
- Transforms cold telemetry arrays into human-readable executive incident summaries.
- Suggests immediate counter-measures (e.g., *"Deploy armed security to Sector 4; isolate HVAC vents"*).

### 5. 📑 Military-Grade Incident Reporting & Export
- **Instant PDF Generation**: One-click professional security audits with tables, KPIs, and official disclaimers (`jspdf` + `jspdf-autotable`).
- **CSV Data Export**: Complete raw telemetry event stream for SIEM / external audit integration.

---

## 🛠️ Technology Stack

```
EDGEGUARD AI
├── Frontend
│   ├── React 19 (Concurrent Rendering, Component Architecture)
│   ├── Vite 8 (Ultra-fast HMR & Optimized Bundling)
│   ├── TypeScript 5 & Modern ES Modules
│   ├── Tailwind CSS v4 (Cyberpunk Security Theme)
│   ├── Recharts (Real-time telemetry charts & analytics)
│   ├── @vladmandic/face-api (Client-side Neural Network Vision)
│   └── Lucide React (Clean tactical iconography)
│
├── Backend
│   ├── Java 17 LTS (High-concurrency virtualized runtime)
│   ├── Spring Boot 3.3.5 (Enterprise REST & Dependency Injection)
│   ├── Spring Security + BCrypt + JWT (HS256 Sessionless Auth)
│   ├── Spring WebSocket / STOMP (Sub-50ms Telemetry Stream)
│   └── Jakarta Validation (Strict boundary schema verification)
│
├── Database & Cloud
│   ├── MongoDB Atlas (Collections: users, sensor_readings, events, alerts, qr_sessions)
│   └── Google Gemini 1.5 Flash (Incident summary generation)
│
└── Edge Simulation & Hardware Ready
    ├── Node.js / Express Telemetry Daemon (`server.js`)
    └── ESP32 Microcontroller Ready (PIR, Sound Detector, Piezoelectric Sensor)
```

---

## 🚀 Quick Start

### Prerequisites
- **Java JDK 17+** (`java -version`)
- **Apache Maven 3.8+** (`mvn -version`)
- **Node.js 20+ & npm** (`node -version`)
- *(Optional)* **MongoDB Atlas URI** (The system will smoothly operate in **Automated Demo Mode** if not provided)

---

### 💻 Option 1: Dual-Terminal Development Mode (Recommended)

#### Terminal 1 — Java Spring Boot Backend
```powershell
# Navigate into backend directory
cd backend-spring-boot

# (Optional) Export your MongoDB Atlas string & JWT Secret
$env:MONGODB_URI="mongodb+srv://<user>:<password>@cluster0.mongodb.net/?retryWrites=true&w=majority"
$env:JWT_SECRET="YourUltraSecure32CharacterJWTSecretKey!"

# Launch Spring Boot (Runs on http://localhost:8080)
mvn spring-boot:run
```

#### Terminal 2 — React 19 Frontend
```powershell
# In the project root directory
npm install

# Start Vite Dev Server (Runs on http://localhost:3000)
npm run dev
```

> **Open [http://localhost:3000](http://localhost:3000)** in your browser. All API requests are automatically reverse-proxied to Spring Boot on port `8080`.

---

### 📦 Option 2: Unified Production Mode (Single Java Jar)

Build the entire client into Spring Boot's static distribution — no Node.js runtime needed in production!

```powershell
# 1. Build the frontend production assets
npm install
npm run build

# 2. Bundle frontend into Spring Boot static web directory
New-Item -ItemType Directory -Force -Path backend-spring-boot\src\main\resources\static
Copy-Item -Recurse -Force dist\* backend-spring-boot\src\main\resources\static\

# 3. Package and run executable Spring Boot application
cd backend-spring-boot
mvn clean package -DskipTests
java -jar target/edgeguard-backend-1.0.0.jar
```

> Access everything on **[http://localhost:8080](http://localhost:8080)**.

---

### 🧪 Option 3: Lightweight Node.js Dev Engine

EdgeGuard AI also includes an integrated high-performance Node.js daemon for rapid headless testing:
```powershell
npm install
node server.js
```

---

## 🔌 REST API Documentation

### 🔑 Authentication & Operator Identity
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register new security officer with BCrypt password hashing |
| `POST` | `/api/auth/login` | Authenticate credentials and receive Bearer JWT token |
| `GET` | `/api/auth/me` | Fetch active operator session profile |

### 📱 Dynamic QR Pass Subsystem
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/qr/generate` | Generate high-entropy 15-minute dynamic access QR pass |
| `POST` | `/api/qr/scan` | Verify scanned security token & record forensic scan log |
| `GET` | `/api/qr/status/{token}` | Poll live verification status & remaining validity |
| `GET` | `/api/qr/history` | Retrieve historical access verification log |

### 📡 Sensors, Telemetry & Simulation
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/sensors/live` | Stream current multi-modal sensor telemetry buffer |
| `POST` | `/api/sensors/ingest` | Ingest external reading from hardware ESP32 or edge bridge |
| `POST` | `/api/simulator/scenario` | Execute scripted attack vector (e.g. `INTRUDER_BREACH`) |
| `POST` | `/api/simulator/custom` | Inject synthetic telemetry values & override sensor health |
| `POST` | `/api/fusion/analyze` | Execute 9-stage fusion pipeline across custom payload |
| `POST` | `/api/fusion/explain-ai` | Generate Google Gemini natural language tactical brief |

### 🚨 Incident Management & Analytics
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/events` | Filter, sort, and paginate historical security events |
| `GET` | `/api/events/export/csv` | Download complete event log in standard CSV format |
| `GET` | `/api/alerts` | List unacknowledged / active security alerts |
| `PATCH` | `/api/alerts/{id}/resolve`| Resolve critical incident and silence active alarms |
| `GET` | `/api/analytics` | Retrieve KPI metrics, threat distributions, and sensor uptime |

---

## 🔒 Security & Reliability Measures

- **No Plaintext Passwords**: Every credential is salt-hashed using **BCrypt** with adaptive cost factors.
- **Stateless Bearer Tokens**: **JWT (HS256)** authentication prevents CSRF attacks.
- **Fail-Safe Sensor Grace**: Faulty hardware channels are gracefully degraded without interrupting the remaining sensor matrix.
- **Air-Gapped Demo Fallback**: When MongoDB Atlas is unreachable, the system automatically runs an internal thread-safe fallback engine so your security interface never goes black.

---

## 📁 Repository Structure

```
edgeguard-ai/
├── backend-spring-boot/              # Java 17 + Spring Boot 3.3.5 Backend
│   ├── src/main/java/com/edgeguard/  # Controllers, Services, Models, Repositories
│   │   ├── config/                   # Spring Security & WebSocket Configuration
│   │   ├── controller/               # Auth, Security, Sensor, QR REST Controllers
│   │   ├── model/                    # MongoDB Entity Documents & DTOs
│   │   ├── repository/               # Spring Data Mongo Repositories
│   │   └── service/                  # Fusion Engine, Simulator, QR Service
│   ├── pom.xml                       # Maven Dependency Management
│   └── README.md                     # Backend-specific architecture guide
│
├── src/                              # React 19 + TypeScript + Tailwind v4 Frontend
│   ├── assets/                       # UI Graphics, Diagrams & Sensor Imagery
│   ├── components/                   # 3D Visualizer, HUD Elements, Sensor Panels
│   ├── pages/                        # Dashboard, Biometrics, Simulator, Reports
│   ├── services/                     # REST API Client & WebSocket Handlers
│   ├── utils/                        # FaceVision, PDF Reports & Formatting
│   └── App.jsx                       # Routing & State Management
│
├── server.js                         # Node.js/Express Telemetry Bridge & Server
├── vite.config.js                    # Vite Build Configuration & API Proxying
├── package.json                      # Frontend NPM Dependencies
└── README.md                         # Main Project Documentation
```

---

## 👨‍💻 Author & Contributions

**Developed by [Vijay Sri V](https://github.com/Vijaysriv05)**  
*Computer Science & Engineering • Smart Edge Security & AI Research*

- GitHub: [@Vijaysriv05](https://github.com/Vijaysriv05)
- Repository: [Edgeguard-AI](https://github.com/Vijaysriv05/Edgeguard-AI)

<br/>

<div align="center">
  <sub>Built with ❤️ for modern security operations. Star ⭐ the repository if you found this project helpful!</sub>
</div>
