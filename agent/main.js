const { app } = require("electron");
const WebSocket = require("ws");
const { exec } = require("child_process");
const path = require("path");
const fs = require("fs");

// ─── Configuration ──────────────────────────────────────────────────────
const WS_URL = "ws://localhost:8000/ws";
const TOKEN_PATH = path.join(app.getPath("userData"), "agent-config.json");
const RECONNECT_INTERVAL = 5000; // ms

// ─── Settings Persistence (naive, for MVP — move to safeStorage later) ───

function saveConfig(config) {
  try {
    fs.writeFileSync(TOKEN_PATH, JSON.stringify(config));
  } catch (err) {
    console.error("Failed to save config:", err.message);
  }
}

function loadConfig() {
  try {
    if (fs.existsSync(TOKEN_PATH)) {
      return JSON.parse(fs.readFileSync(TOKEN_PATH, "utf-8"));
    }
  } catch (err) {
    console.error("Failed to load config:", err.message);
  }
  return {};
}

// ─── OS Command Execution ──────────────────────────────────────────────

function runCommand(command) {
  return new Promise((resolve, reject) => {
    exec(command, { timeout: 10000 }, (error, stdout, stderr) => {
      if (error) {
        reject(error);
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
}

async function executeAction(action) {
  switch (action) {
    case "lock":
      // Lock the Windows workstation
      await runCommand("rundll32.exe user32.dll,LockWorkStation");
      return "locked";
    case "restart":
      await runCommand("shutdown /r /t 0");
      return "restarting";
    // Note: "unlock" is intentionally not supported at the OS level
    // as it requires credentials or a kiosk-shell setup (see docs).
    default:
      throw new Error(`Unsupported action: ${action}`);
  }
}

// ─── WebSocket Agent ────────────────────────────────────────────────────

class AgentConnection {
  constructor(wsUrl, token) {
    this.wsUrl = wsUrl;
    this.token = token;
    this.ws = null;
    this.reconnectTimer = null;
  }

  connect() {
    const url = `${this.wsUrl}?type=agent&token=${encodeURIComponent(this.token)}`;
    this.ws = new WebSocket(url);

    this.ws.on("open", () => {
      console.log("Agent connected to Nexus backend");
    });

    this.ws.on("message", (data) => {
      try {
        const msg = JSON.parse(data);
        if (msg.type === "command" && msg.action) {
          this.handleCommand(msg.action, msg.seat_id);
        }
      } catch (err) {
        console.error("Invalid message from server:", err.message);
      }
    });

    this.ws.on("close", () => {
      console.log("Agent disconnected, will retry...");
      this.scheduleReconnect();
    });

    this.ws.on("error", (err) => {
      console.error("WebSocket error:", err.message);
    });
  }

  async handleCommand(action, seatId) {
    try {
      const result = await executeAction(action);
      this.send({ type: "command_ack", action, status: "success", result });
    } catch (err) {
      this.send({ type: "command_ack", action, status: "error", error: err.message });
    }
  }

  send(msg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  scheduleReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.connect(), RECONNECT_INTERVAL);
  }

  disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ws) this.ws.close();
  }
}

// ─── Application Entry ──────────────────────────────────────────────────

app.whenReady().then(() => {
  console.log("Nexus agent started (headless)");

  const config = loadConfig();
  const token = config.token;

  if (!token) {
    console.error("No agent token found. Run the setup script to provision one.");
    console.error(`Config path: ${TOKEN_PATH}`);
    return;
  }

  const agent = new AgentConnection(WS_URL, token);
  agent.connect();

  app.on("before-quit", () => {
    agent.disconnect();
  });
});

app.on("window-all-closed", () => {
  // Headless: keep alive even without windows
});
