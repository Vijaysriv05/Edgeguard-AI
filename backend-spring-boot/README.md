# EdgeGuard AI — Java + Spring Boot Backend

Complete **Java 17 + Spring Boot 3.3.5 + REST API + WebSocket + MongoDB Atlas** backend for EdgeGuard AI.

## Prerequisites (Windows / macOS / Linux)
- **Java JDK 17+** (`java -version`)
- **Apache Maven 3.8+** (`mvn -version`) — or open `backend-spring-boot/pom.xml` in IntelliJ IDEA / Eclipse / VS Code Java Extension Pack.

---

## Option A: Run Spring Boot Backend (Port 8080) + React Frontend (Port 5173)

### Terminal 1 — Start Java Spring Boot Backend (No Node.js backend!)
```powershell
cd backend-spring-boot
mvn spring-boot:run
```
*(Optional: Set MongoDB Atlas URI in PowerShell before running if you want cloud persistence instead of Demo Mode:)*
```powershell
$env:MONGODB_URI="mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/?retryWrites=true&w=majority"
$env:MONGODB_DB_NAME="edgeguard"
mvn spring-boot:run
```

### Terminal 2 — Start React Frontend (Proxied to Spring Boot)
```powershell
$env:VITE_BACKEND_URL="http://localhost:8080"
npm run frontend
```
Open **`http://localhost:5173`** in your browser. All `/api/*` REST calls and `/ws` WebSocket connections go directly to your **Java Spring Boot** backend on port 8080.

---

## Option B: Serve React Directly From Spring Boot (Single Java Process, Zero Node.js at Runtime)

1. Build the static React bundle once:
   ```powershell
   npm run build
   ```
2. Copy `dist/*` into `backend-spring-boot/src/main/resources/static/`:
   ```powershell
   New-Item -ItemType Directory -Force -Path backend-spring-boot\src\main\resources\static
   Copy-Item -Recurse -Force dist\* backend-spring-boot\src\main\resources\static\
   ```
3. Run only Java Spring Boot:
   ```powershell
   cd backend-spring-boot
   mvn spring-boot:run
   ```
4. Open **`http://localhost:8080`** — Spring Boot serves both the React UI and all REST/WebSocket APIs!

---

## Run JUnit 5 Sensor-Fusion Tests
```powershell
cd backend-spring-boot
mvn test
```
