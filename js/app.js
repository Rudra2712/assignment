// Main application logic and UI management
class DataTransmissionApp {
  constructor() {
    this.currentProtocol = null;
    this.currentProtocolType = "stopwait";
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.initializeProtocol();
  }

  setupEventListeners() {
    // Protocol selection cards
    document.querySelectorAll(".protocol-card").forEach(card => {
      card.addEventListener("click", () => this.selectProtocol(card));
    });

    // Send buttons
    const sendBtnA = document.getElementById("sendBtnA");
    const sendBtnB = document.getElementById("sendBtnB");
    if (sendBtnA) sendBtnA.addEventListener("click", () => this.sendMessage("A"));
    if (sendBtnB) sendBtnB.addEventListener("click", () => this.sendMessage("B"));

    // Input fields
    const inputA = document.getElementById("inputA");
    const inputB = document.getElementById("inputB");
    if (inputA) {
      inputA.addEventListener("keydown", (e) => {
        if (e.key === "Enter") this.sendMessage("A");
      });
    }
    if (inputB) {
      inputB.addEventListener("keydown", (e) => {
        if (e.key === "Enter") this.sendMessage("B");
      });
    }

    // Window size number input controls
    const decreaseBtn = document.getElementById("decreaseWindow");
    const increaseBtn = document.getElementById("increaseWindow");
    if (decreaseBtn) {
      decreaseBtn.addEventListener("click", () => {
        const input = document.getElementById("windowSize");
        if (input && parseInt(input.value) > 1) {
          input.value = parseInt(input.value) - 1;
          this.updateWindowSize(input.value);
        }
      });
    }
    if (increaseBtn) {
      increaseBtn.addEventListener("click", () => {
        const input = document.getElementById("windowSize");
        if (input && parseInt(input.value) < 8) {
          input.value = parseInt(input.value) + 1;
          this.updateWindowSize(input.value);
        }
      });
    }

    // Additional action buttons
    const resetBtn = document.getElementById("resetBtn");
    const clearBtn = document.getElementById("clearMessages");
    const pauseBtn = document.getElementById("pauseSimulation");
    const burstBtn = document.getElementById("burstTest");
    
    if (resetBtn) {
      resetBtn.addEventListener("click", () => this.resetSimulation());
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", () => this.clearMessages());
    }
    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => this.togglePause());
    }
    if (burstBtn) {
      burstBtn.addEventListener("click", () => this.runBurstTest());
    }

    // Control sliders
    const lossRate = document.getElementById("lossRate");
    const transmissionDelay = document.getElementById("transmissionDelay");
    const windowSize = document.getElementById("windowSize");

    if (lossRate) {
      lossRate.addEventListener("input", (e) => this.updateLossRate(e.target.value));
      this.updateLossRate(lossRate.value);
    }

    if (transmissionDelay) {
      transmissionDelay.addEventListener("input", (e) => this.updateDelay(e.target.value));
      this.updateDelay(transmissionDelay.value);
    }

    if (windowSize) {
      windowSize.addEventListener("input", (e) => this.updateWindowSize(e.target.value));
    }

    // Analytics panel toggle
    const toggleBtn = document.getElementById("toggleDetailsBtn");
    const detailsPanel = document.getElementById("detailsPanel");
    const closeBtn = document.getElementById("closeDetailsBtn");

    if (toggleBtn && detailsPanel) {
      toggleBtn.addEventListener("click", () => {
        const isOpen = detailsPanel.classList.contains("open");
        if (isOpen) {
          detailsPanel.classList.remove("open");
          toggleBtn.querySelector(".toggle-text").textContent = "View Analytics";
          toggleBtn.querySelector(".toggle-arrow").textContent = "→";
        } else {
          detailsPanel.classList.add("open");
          toggleBtn.querySelector(".toggle-text").textContent = "Hide Analytics";
          toggleBtn.querySelector(".toggle-arrow").textContent = "←";
        }
      });
    }

    if (closeBtn && detailsPanel) {
      closeBtn.addEventListener("click", () => {
        detailsPanel.classList.remove("open");
        const toggleBtn = document.getElementById("toggleDetailsBtn");
        if (toggleBtn) {
          toggleBtn.querySelector(".toggle-text").textContent = "View Analytics";
          toggleBtn.querySelector(".toggle-arrow").textContent = "→";
        }
      });
    }
  }

  selectProtocol(card) {
    const protocolType = card.dataset.protocol;
    if (!protocolType) return;

    this.currentProtocolType = protocolType;
    
    // Update active card
    document.querySelectorAll(".protocol-card").forEach(c => {
      c.classList.remove("active");
    });
    card.classList.add("active");

    // Clear previous data
    this.clearAllData();
    
    // Initialize new protocol
    this.initializeProtocol();
  }

  initializeProtocol() {
    const protocolInfo = this.getProtocolInfo(this.currentProtocolType);
    
    // Create protocol instance
    switch (this.currentProtocolType) {
      case "stopwait":
        this.currentProtocol = new StopAndWaitProtocol();
        break;
      case "gobackn":
        this.currentProtocol = new GoBackNProtocol();
        break;
      case "selectiverepeat":
        this.currentProtocol = new SelectiveRepeatProtocol();
        break;
      default:
        this.currentProtocol = new StopAndWaitProtocol();
    }

    // Update UI
    this.updateProtocolInfo(protocolInfo);
    this.updateControlsVisibility();
    this.applyCurrentSettings();
    
    // Initialize protocol state
    this.currentProtocol.addLog(`${protocolInfo.name} initialized`, "success");
    this.currentProtocol.updateStats();
    this.currentProtocol.updateQueueDisplay();
    
    if (this.currentProtocol.updateSenderWindow) {
      this.currentProtocol.updateSenderWindow();
    }
    if (this.currentProtocol.updateReceiverInfo) {
      this.currentProtocol.updateReceiverInfo();
    }
    if (this.currentProtocol.updateReceiverBuffer) {
      this.currentProtocol.updateReceiverBuffer();
    }
  }

  getProtocolInfo(type) {
    const protocols = {
      stopwait: {
        name: "Stop & Wait Protocol",
        description: "Sends one packet at a time and waits for acknowledgment before sending the next packet. Simple but inefficient for high-latency networks."
      },
      gobackn: {
        name: "Go-Back-N Protocol", 
        description: "Uses a sliding window to send multiple packets. If any packet is lost, all subsequent packets are retransmitted from the lost packet onwards."
      },
      selectiverepeat: {
        name: "Selective Repeat Protocol",
        description: "Uses a sliding window but only retransmits the specific packets that were lost or corrupted, making it the most efficient protocol."
      }
    };
    return protocols[type] || protocols.stopwait;
  }

  updateProtocolInfo(info) {
    const titleEl = document.getElementById("protocolTitle");
    const descEl = document.getElementById("protocolDescription");
    
    if (titleEl) titleEl.textContent = info.name;
    if (descEl) descEl.textContent = info.description;
  }

  updateControlsVisibility() {
    const windowControl = document.getElementById("windowControl");
    if (windowControl) {
      // Show window size control for windowed protocols
      windowControl.style.display = 
        (this.currentProtocolType === "gobackn" || this.currentProtocolType === "selectiverepeat") 
        ? "flex" : "none";
    }
  }

  resetSimulation() {
    this.clearAllData();
    this.initializeProtocol();
    if (this.currentProtocol) {
      this.currentProtocol.addLog("Simulation reset", "info");
    }
  }

  clearMessages() {
    const messagesA = document.getElementById("messagesA");
    const messagesB = document.getElementById("messagesB");
    if (messagesA) messagesA.innerHTML = "";
    if (messagesB) messagesB.innerHTML = "";
    if (this.currentProtocol) {
      this.currentProtocol.clearQueue();
      this.currentProtocol.addLog("Messages and queue cleared", "info");
    }
  }

  togglePause() {
    const pauseBtn = document.getElementById("pauseSimulation");
    if (pauseBtn && this.currentProtocol) {
      const isPaused = pauseBtn.textContent.includes("Resume");
      pauseBtn.textContent = isPaused ? "Pause" : "Resume";
      
      if (isPaused) {
        this.currentProtocol.resumeQueue();
      } else {
        this.currentProtocol.pauseQueue();
      }
    }
  }

  runBurstTest() {
    if (!this.currentProtocol) return;
    
    const burstBtn = document.getElementById("burstTest");
    if (burstBtn) {
      burstBtn.disabled = true;
      burstBtn.textContent = "Testing...";
    }
    
    // Send 5 rapid messages from User A
    const testMessages = [
      "Burst message 1",
      "Burst message 2", 
      "Burst message 3",
      "Burst message 4",
      "Burst message 5"
    ];
    
    testMessages.forEach((msg, index) => {
      setTimeout(() => {
        this.addMessageToDisplay("A", msg, "sent");
        this.currentProtocol.sendPacket(msg, "A", "B", (data) => {
          this.addMessageToDisplay("B", data, "received");
        });
        
        // Re-enable button after last message
        if (index === testMessages.length - 1) {
          setTimeout(() => {
            if (burstBtn) {
              burstBtn.disabled = false;
              burstBtn.textContent = "Burst Test";
            }
          }, 1000);
        }
      }, index * 50); // 50ms between each message
    });
    
    this.currentProtocol.addLog("Burst test initiated: 5 rapid messages", "info");
  }

  applyCurrentSettings() {
    const transmissionDelay = document.getElementById("transmissionDelay");
    const lossRate = document.getElementById("lossRate");
    const windowSize = document.getElementById("windowSize");

    if (transmissionDelay) {
      this.currentProtocol.transmissionDelay = parseInt(transmissionDelay.value);
    }
    if (lossRate) {
      this.currentProtocol.packetLossRate = parseFloat(lossRate.value) / 100;
    }
    if (windowSize && this.currentProtocol.windowSize !== undefined) {
      this.currentProtocol.windowSize = parseInt(windowSize.value);
    }
  }

  sendMessage(user) {
    const input = document.getElementById(user === "A" ? "inputA" : "inputB");
    if (!input) return;

    const message = input.value.trim();
    if (!message) return;

    const sender = user;
    const receiver = user === "A" ? "B" : "A";

    // Add message to sender's display immediately
    this.addMessageToDisplay(sender, message, "sent");

    // Show visualization section
    const vizSection = document.getElementById("visualizationSection");
    if (vizSection) vizSection.style.display = "block";

    // Send packet through protocol (now queued)
    if (!this.currentProtocol) this.initializeProtocol();
    
    const messageId = this.currentProtocol.sendPacket(message, sender, receiver, (data) => {
      this.addMessageToDisplay(receiver, data, "received");
    });

    // Clear input immediately to allow rapid message entry
    input.value = "";
    
    // Add visual feedback for queued message
    const button = document.getElementById(user === "A" ? "sendBtnA" : "sendBtnB");
    if (button) {
      button.style.transform = "scale(0.95)";
      setTimeout(() => {
        button.style.transform = "scale(1)";
      }, 150);
    }
  }

  addMessageToDisplay(user, message, type) {
    const messagesArea = document.getElementById(user === "A" ? "messagesA" : "messagesB");
    if (!messagesArea) return;

    const messageDiv = document.createElement("div");
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    messagesArea.appendChild(messageDiv);
    messagesArea.scrollTop = messagesArea.scrollHeight;
  }

  updateLossRate(value) {
    const display = document.getElementById("lossDisplay");
    if (display) display.textContent = value + "%";
    
    if (this.currentProtocol) {
      this.currentProtocol.packetLossRate = parseFloat(value) / 100;
      this.currentProtocol.addLog(`Packet loss rate set to ${value}%`, "info");
    }
  }

  updateDelay(value) {
    const display = document.getElementById("delayDisplay");
    if (display) display.textContent = value + "ms";
    
    if (this.currentProtocol) {
      this.currentProtocol.transmissionDelay = parseInt(value);
      this.currentProtocol.addLog(`Transmission delay set to ${value}ms`, "info");
    }
  }

  updateWindowSize(value) {
    if (this.currentProtocol && this.currentProtocol.windowSize !== undefined) {
      this.currentProtocol.windowSize = parseInt(value);
      this.currentProtocol.addLog(`Window size set to ${value}`, "info");
      
      if (this.currentProtocol.updateSenderWindow) {
        this.currentProtocol.updateSenderWindow();
      }
      if (this.currentProtocol.updateReceiverBuffer) {
        this.currentProtocol.updateReceiverBuffer();
      }
    }
  }

  clearAllData() {
    // Clear logs
    const logContainer = document.getElementById("logContainer");
    if (logContainer) logContainer.innerHTML = "";

    // Clear messages
    const messagesA = document.getElementById("messagesA");
    const messagesB = document.getElementById("messagesB");
    if (messagesA) messagesA.innerHTML = "";
    if (messagesB) messagesB.innerHTML = "";

    // Clear windows
    const senderWindow = document.getElementById("senderWindow");
    const receiverBuffer = document.getElementById("receiverBuffer");
    if (senderWindow) senderWindow.innerHTML = "";
    if (receiverBuffer) receiverBuffer.innerHTML = "";

    // Hide visualization
    const vizSection = document.getElementById("visualizationSection");
    if (vizSection) vizSection.style.display = "none";
  }
}

// Initialize the application when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
  new DataTransmissionApp();
});