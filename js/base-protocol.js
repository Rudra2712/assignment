// Base ARQ Protocol class with common functionality
class ARQProtocol {
  constructor() {
    this.transmissionDelay = 800;
    this.packetLossRate = 0.15;
    this.stats = { packetsSent: 0, packetsDelivered: 0, retransmissions: 0 };

    // Message queue system for handling burst messages
    this.messageQueue = [];
    this.isProcessingQueue = false;
    this.isPaused = false;
  }

  addLog(message, type = "info") {
    const log = document.getElementById("logContainer");
    if (!log) return;
    const timestamp = new Date().toLocaleTimeString();
    const entry = document.createElement("div");
    entry.className = `log-entry log-${type}`;
    entry.innerHTML = `<span class="log-timestamp">[${timestamp}]</span> ${message}`;
    log.appendChild(entry);
    log.scrollTop = log.scrollHeight;
  }

  updateState(state) {
    const statusText = document.getElementById("statusText");
    if (statusText) statusText.textContent = state;
    this.updateQueueDisplay();
  }

  updateQueueDisplay() {
    const queueStatus = document.getElementById("queueStatus");
    if (queueStatus) {
      const status = this.getQueueStatus();
      let statusText = `Queue: ${status.queueLength}`;
      if (status.isProcessing) statusText += " (Processing)";
      if (status.isPaused) statusText += " (Paused)";
      queueStatus.textContent = statusText;

      // Update color based on queue length
      queueStatus.style.color =
        status.queueLength > 5
          ? "var(--warning-color)"
          : status.queueLength > 0
          ? "var(--accent-color)"
          : "var(--text-muted)";
    }
  }

  updateStats() {
    const stats = this.stats;
    const packetsSentEl = document.getElementById("packetsSent");
    const packetsDeliveredEl = document.getElementById("packetsDelivered");
    const retransmissionsEl = document.getElementById("retransmissions");
    const efficiencyEl = document.getElementById("efficiency");

    if (packetsSentEl) packetsSentEl.textContent = stats.packetsSent;
    if (packetsDeliveredEl)
      packetsDeliveredEl.textContent = stats.packetsDelivered;
    if (retransmissionsEl)
      retransmissionsEl.textContent = stats.retransmissions;

    const totalTransmissions = stats.packetsSent + stats.retransmissions;
    const efficiency =
      totalTransmissions > 0
        ? Math.round((stats.packetsDelivered / totalTransmissions) * 100)
        : 100;

    if (efficiencyEl) efficiencyEl.textContent = efficiency + "%";
  }

  visualizePacket(from, to, seqNum, isLost, yOffset = 0) {
    return new Promise((resolve) => {
      const canvas = document.getElementById("visualizationCanvas");
      if (!canvas) return resolve(!isLost);

      const packet = document.createElement("div");
      packet.className = "packet" + (isLost ? " lost" : "");
      packet.textContent = `${seqNum}`;
      packet.style.top = 150 + yOffset + "px";
      packet.style.left = from === "A" ? "120px" : "calc(100% - 180px)";
      canvas.appendChild(packet);

      setTimeout(() => {
        const targetLeft = to === "B" ? "calc(100% - 180px)" : "120px";
        packet.style.left = targetLeft;
        if (isLost) {
          packet.style.opacity = "0";
          packet.style.transform = "translateY(50px)";
        }
      }, 50);

      setTimeout(() => {
        if (packet.parentNode) {
          packet.parentNode.removeChild(packet);
        }
        resolve(!isLost);
      }, this.transmissionDelay);
    });
  }

  visualizeAck(from, to, ackNum, isLost, yOffset = 0) {
    return new Promise((resolve) => {
      const canvas = document.getElementById("visualizationCanvas");
      if (!canvas) return resolve(!isLost);

      const ack = document.createElement("div");
      ack.className = "packet ack" + (isLost ? " lost" : "");
      ack.textContent = `ACK${ackNum}`;
      ack.style.top = 200 + yOffset + "px";
      ack.style.left = from === "B" ? "calc(100% - 180px)" : "120px";
      canvas.appendChild(ack);

      setTimeout(() => {
        const targetLeft = to === "A" ? "120px" : "calc(100% - 180px)";
        ack.style.left = targetLeft;
        if (isLost) {
          ack.style.opacity = "0";
          ack.style.transform = "translateY(50px)";
        }
      }, 50);

      setTimeout(() => {
        if (ack.parentNode) {
          ack.parentNode.removeChild(ack);
        }
        resolve(!isLost);
      }, this.transmissionDelay);
    });
  }

  // Queue management for burst messages
  queueMessage(data, sender, receiver, onSuccess) {
    const messageId = Date.now() + Math.random();
    this.messageQueue.push({
      id: messageId,
      data,
      sender,
      receiver,
      onSuccess,
      timestamp: Date.now(),
    });

    this.addLog(
      `Message queued: "${data}" (Queue size: ${this.messageQueue.length})`,
      "info"
    );
    this.updateQueueDisplay();

    // Start processing if not already processing
    if (!this.isProcessingQueue && !this.isPaused) {
      this.processMessageQueue();
    }

    return messageId;
  }

  async processMessageQueue() {
    if (this.isProcessingQueue || this.isPaused) return;

    this.isProcessingQueue = true;
    this.updateState("PROCESSING_QUEUE");

    while (this.messageQueue.length > 0 && !this.isPaused) {
      const message = this.messageQueue.shift();
      this.addLog(`Processing message: "${message.data}"`, "info");
      this.updateQueueDisplay();

      try {
        await this.sendPacketInternal(
          message.data,
          message.sender,
          message.receiver,
          message.onSuccess
        );
      } catch (error) {
        this.addLog(`Error processing message: ${error.message}`, "error");
      }

      // Small delay between messages to prevent overwhelming
      if (this.messageQueue.length > 0) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    this.isProcessingQueue = false;
    this.updateState("IDLE");

    if (this.messageQueue.length > 0) {
      this.addLog(
        `Queue processing paused. ${this.messageQueue.length} messages remaining.`,
        "info"
      );
    }
  }

  pauseQueue() {
    this.isPaused = true;
    this.addLog("Message queue paused", "info");
  }

  resumeQueue() {
    this.isPaused = false;
    this.addLog("Message queue resumed", "info");
    if (this.messageQueue.length > 0 && !this.isProcessingQueue) {
      this.processMessageQueue();
    }
  }

  clearQueue() {
    const clearedCount = this.messageQueue.length;
    this.messageQueue = [];
    this.updateQueueDisplay();
    this.addLog(`Cleared ${clearedCount} messages from queue`, "info");
  }

  getQueueStatus() {
    return {
      queueLength: this.messageQueue.length,
      isProcessing: this.isProcessingQueue,
      isPaused: this.isPaused,
    };
  }

  // Public method that adds to queue
  async sendPacket(data, sender, receiver, onSuccess) {
    return this.queueMessage(data, sender, receiver, onSuccess);
  }

  // Abstract method to be implemented by subclasses - now internal
  async sendPacketInternal(data, sender, receiver, onSuccess) {
    throw new Error(
      "sendPacketInternal method must be implemented by subclass"
    );
  }
}
