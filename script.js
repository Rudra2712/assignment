// Entire clean script: single consistent implementation (no duplicates)

class ARQProtocol {
  constructor() {
    this.transmissionDelay = 800;
    this.packetLossRate = 0.15;
    this.stats = { packetsSent: 0, packetsDelivered: 0, retransmissions: 0 };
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
    const st = document.getElementById("statusText");
    if (st) st.textContent = state;
  }

  updateStats() {
    const s = this.stats;
    const sent = document.getElementById("packetsSent");
    const delivered = document.getElementById("packetsDelivered");
    const retrans = document.getElementById("retransmissions");
    const eff = document.getElementById("efficiency");
    if (sent) sent.textContent = s.packetsSent;
    if (delivered) delivered.textContent = s.packetsDelivered;
    if (retrans) retrans.textContent = s.retransmissions;
    const total = s.packetsSent + s.retransmissions;
    if (eff)
      eff.textContent =
        (total > 0 ? Math.round((s.packetsDelivered / total) * 100) : 100) +
        "%";
  }

  visualizePacket(from, to, seqNum, lost, yOffset = 0) {
    return new Promise((resolve) => {
      const viz = document.getElementById("visualizationCanvas");
      if (!viz) return resolve(!lost);
      const packet = document.createElement("div");
      packet.className = "packet" + (lost ? " lost" : "");
      packet.textContent = `${seqNum}`;
      packet.style.top = 140 + yOffset + "px";
      packet.style.left = from === "A" ? "140px" : "calc(100% - 200px)";
      viz.appendChild(packet);

      setTimeout(() => {
        const targetLeft = to === "B" ? "calc(100% - 200px)" : "140px";
        packet.style.left = targetLeft;
        if (lost) {
          packet.style.opacity = "0";
          packet.style.transform = "translateY(50px)";
        }
      }, 50);

      setTimeout(() => {
        if (packet.parentNode) packet.parentNode.removeChild(packet);
        resolve(!lost);
      }, this.transmissionDelay);
    });
  }

  visualizeAck(from, to, ackNum, lost, yOffset = 0) {
    return new Promise((resolve) => {
      const viz = document.getElementById("visualizationCanvas");
      if (!viz) return resolve(!lost);
      const ack = document.createElement("div");
      ack.className = "packet ack" + (lost ? " lost" : "");
      ack.textContent = `ACK${ackNum}`;
      ack.style.top = 190 + yOffset + "px";
      ack.style.left = from === "B" ? "calc(100% - 200px)" : "140px";
      viz.appendChild(ack);

      setTimeout(() => {
        const targetLeft = to === "A" ? "140px" : "calc(100% - 200px)";
        ack.style.left = targetLeft;
        if (lost) {
          ack.style.opacity = "0";
          ack.style.transform = "translateY(50px)";
        }
      }, 50);

      setTimeout(() => {
        if (ack.parentNode) ack.parentNode.removeChild(ack);
        resolve(!lost);
      }, this.transmissionDelay);
    });
  }
}

class StopAndWaitProtocol extends ARQProtocol {
  constructor() {
    super();
    this.sequenceNumber = 0;
    this.expectedSeqNum = 0;
    this.waitingForAck = false;
    this.currentPacket = null;
    this.timeout = null;
  }

  async sendPacket(data, sender, receiver, onSuccess) {
    if (this.waitingForAck) {
      this.addLog("Busy, waiting for ACK...", "info");
      return;
    }
    const vizSection = document.getElementById("visualizationSection");
    if (vizSection) vizSection.style.display = "block";
    this.waitingForAck = true;
    this.currentPacket = { data, sender, receiver, onSuccess };
    this.updateSenderWindow();
    await this.transmitPacket(false);
  }

  async transmitPacket(isRetransmission) {
    const { data, sender, receiver, onSuccess } = this.currentPacket;
    if (isRetransmission) {
      this.stats.retransmissions++;
      this.addLog(`Retransmitting packet ${this.sequenceNumber}`, "error");
    } else {
      this.stats.packetsSent++;
      this.addLog(`Sending packet ${this.sequenceNumber}: "${data}"`, "info");
    }
    this.updateStats();

    const packetReceived = await this.visualizePacket(
      sender,
      receiver,
      this.sequenceNumber,
      Math.random() < this.packetLossRate
    );
    if (!packetReceived) {
      this.addLog(`Packet ${this.sequenceNumber} lost!`, "error");
      this.startTimeout();
      return;
    }

    this.addLog(`Packet ${this.sequenceNumber} received`, "success");
    if (this.sequenceNumber === this.expectedSeqNum) {
      this.stats.packetsDelivered++;
      this.updateStats();
      onSuccess(data);
      this.expectedSeqNum = 1 - this.expectedSeqNum;
    }

    const ackReceived = await this.visualizeAck(
      receiver,
      sender,
      this.sequenceNumber,
      Math.random() < this.packetLossRate
    );
    if (!ackReceived) {
      this.addLog(`ACK ${this.sequenceNumber} lost!`, "error");
      this.startTimeout();
      return;
    }

    this.addLog(`ACK ${this.sequenceNumber} received`, "success");
    clearTimeout(this.timeout);
    this.waitingForAck = false;
    this.sequenceNumber = 1 - this.sequenceNumber;
    this.updateSenderWindow();
    this.updateState("IDLE");
  }

  startTimeout() {
    clearTimeout(this.timeout);
    this.timeout = setTimeout(() => {
      this.addLog("Timeout! Retransmitting...", "error");
      this.transmitPacket(true);
    }, 2000);
  }

  updateSenderWindow() {
    const si = document.getElementById("senderInfo");
    if (si) si.textContent = `Seq: ${this.sequenceNumber}`;
    const w = document.getElementById("senderWindow");
    if (w)
      w.innerHTML = `<div class="buffer-slot ${
        this.waitingForAck ? "filled" : ""
      }">${this.sequenceNumber}</div>`;
  }
}

class GoBackNProtocol extends ARQProtocol {
  constructor() {
    super();
    this.windowSize = 4;
    this.base = 0;
    this.nextSeqNum = 0;
    this.expectedSeqNum = 0;
    this.packets = [];
    this.timeout = null;
    this.isSending = false;
  }

  async sendPacket(data, sender, receiver, onSuccess) {
    if (this.nextSeqNum >= this.base + this.windowSize) {
      this.addLog("Window full, waiting...", "info");
      return;
    }
    const seqNum = this.nextSeqNum++;
    this.packets[seqNum] = {
      data,
      sender,
      receiver,
      onSuccess,
      delivered: false,
    };
    this.updateSenderWindow();
    if (!this.isSending) {
      this.isSending = true;
      await this.sendFromWindow();
    }
  }

  async sendFromWindow() {
    while (this.base < this.nextSeqNum && !this.timeout) {
      const seqNum = this.base;
      const packet = this.packets[seqNum];
      if (!packet) break;
      this.stats.packetsSent++;
      this.addLog(`Sending packet ${seqNum}: "${packet.data}"`, "info");
      this.updateStats();
      const received = await this.visualizePacket(
        packet.sender,
        packet.receiver,
        seqNum,
        Math.random() < this.packetLossRate,
        (seqNum % 3) * 15
      );
      if (received) {
        this.addLog(`Packet ${seqNum} received`, "success");
        if (seqNum === this.expectedSeqNum) {
          this.stats.packetsDelivered++;
          this.updateStats();
          packet.onSuccess(packet.data);
          this.expectedSeqNum++;
          this.updateReceiverInfo();
        }
        const ackReceived = await this.visualizeAck(
          packet.receiver,
          packet.sender,
          this.expectedSeqNum - 1,
          Math.random() < this.packetLossRate,
          (seqNum % 3) * 15
        );
        if (ackReceived) {
          this.addLog(
            `ACK ${this.expectedSeqNum - 1} received (cumulative)`,
            "success"
          );
          this.base = this.expectedSeqNum;
          clearTimeout(this.timeout);
          this.updateSenderWindow();
        }
      } else {
        this.addLog(
          `Packet ${seqNum} lost! Going back to ${this.base}`,
          "error"
        );
        await this.goBack();
        break;
      }
    }
    this.isSending = false;
    this.updateState("IDLE");
  }

  async goBack() {
    this.addLog(`Go-Back-N: Retransmitting from ${this.base}`, "error");
    this.nextSeqNum = this.base;
    for (
      let i = this.base;
      i < this.base + this.windowSize && this.packets[i];
      i++
    )
      this.stats.retransmissions++;
    this.updateStats();
    await new Promise((r) => setTimeout(r, 500));
    await this.sendFromWindow();
  }

  updateSenderWindow() {
    const si = document.getElementById("senderInfo");
    if (si)
      si.textContent = `Window: [${this.base}, ${
        this.base + this.windowSize - 1
      }]`;
    const windowDiv = document.getElementById("senderWindow");
    if (!windowDiv) return;
    windowDiv.innerHTML = "";
    for (let i = this.base; i < this.base + this.windowSize; i++) {
      const slot = document.createElement("div");
      slot.className = "buffer-slot";
      slot.textContent = i;
      if (i < this.nextSeqNum) slot.classList.add("filled");
      windowDiv.appendChild(slot);
    }
  }

  updateReceiverInfo() {
    const ri = document.getElementById("receiverInfo");
    if (ri) ri.textContent = `Expect: ${this.expectedSeqNum}`;
  }
}

class SelectiveRepeatProtocol extends ARQProtocol {
  constructor() {
    super();
    this.windowSize = 4;
    this.senderBase = 0;
    this.nextSeqNum = 0;
    this.receiverBase = 0;
    this.packets = [];
    this.receiverBuffer = {};
    this.acks = {};
    this.isSending = false;
  }

  async sendPacket(data, sender, receiver, onSuccess) {
    if (this.nextSeqNum >= this.senderBase + this.windowSize) {
      this.addLog("Window full, waiting...", "info");
      return;
    }
    const seqNum = this.nextSeqNum++;
    this.packets[seqNum] = { data, sender, receiver, onSuccess, acked: false };
    this.updateSenderWindow();
    if (!this.isSending) {
      this.isSending = true;
      await this.sendPackets();
    }
  }

  async sendPackets() {
    const promises = [];
    for (let i = this.senderBase; i < this.nextSeqNum; i++)
      if (!this.packets[i].acked) promises.push(this.sendSinglePacket(i));
    await Promise.all(promises);
    this.isSending = false;
    this.updateState("IDLE");
  }

  async sendSinglePacket(seqNum) {
    const packet = this.packets[seqNum];
    this.stats.packetsSent++;
    this.addLog(`Sending packet ${seqNum}: "${packet.data}"`, "info");
    this.updateStats();
    const received = await this.visualizePacket(
      packet.sender,
      packet.receiver,
      seqNum,
      Math.random() < this.packetLossRate,
      (seqNum % 3) * 15
    );
    if (received) {
      this.addLog(`Packet ${seqNum} received`, "success");
      this.receiverBuffer[seqNum] = packet;
      this.updateReceiverBuffer();
      while (this.receiverBuffer[this.receiverBase]) {
        const pkt = this.receiverBuffer[this.receiverBase];
        this.stats.packetsDelivered++;
        this.updateStats();
        pkt.onSuccess(pkt.data);
        delete this.receiverBuffer[this.receiverBase];
        this.receiverBase++;
        this.updateReceiverInfo();
      }
      const ackReceived = await this.visualizeAck(
        packet.receiver,
        packet.sender,
        seqNum,
        Math.random() < this.packetLossRate,
        (seqNum % 3) * 15
      );
      if (ackReceived) {
        this.addLog(`ACK ${seqNum} received (selective)`, "success");
        this.packets[seqNum].acked = true;
        this.acks[seqNum] = true;
        while (
          this.packets[this.senderBase] &&
          this.packets[this.senderBase].acked
        )
          this.senderBase++;
        this.updateSenderWindow();
      }
    } else {
      this.addLog(
        `Packet ${seqNum} lost! Will retransmit selectively`,
        "error"
      );
      this.stats.retransmissions++;
      this.updateStats();
      await new Promise((r) => setTimeout(r, 1000));
      await this.sendSinglePacket(seqNum);
    }
  }

  updateSenderWindow() {
    const si = document.getElementById("senderInfo");
    if (si)
      si.textContent = `Window: [${this.senderBase}, ${
        this.senderBase + this.windowSize - 1
      }]`;
    const windowDiv = document.getElementById("senderWindow");
    if (!windowDiv) return;
    windowDiv.innerHTML = "";
    for (let i = this.senderBase; i < this.senderBase + this.windowSize; i++) {
      const slot = document.createElement("div");
      slot.className = "buffer-slot";
      slot.textContent = i;
      if (this.packets[i])
        slot.classList.add(this.packets[i].acked ? "received" : "filled");
      windowDiv.appendChild(slot);
    }
  }

  updateReceiverInfo() {
    const ri = document.getElementById("receiverInfo");
    if (ri) ri.textContent = `Expect: ${this.receiverBase}`;
  }

  updateReceiverBuffer() {
    const bufferDiv = document.getElementById("receiverBuffer");
    if (!bufferDiv) return;
    bufferDiv.innerHTML = "";
    for (
      let i = this.receiverBase;
      i < this.receiverBase + this.windowSize;
      i++
    ) {
      const slot = document.createElement("div");
      slot.className = "buffer-slot";
      slot.textContent = i;
      if (this.receiverBuffer[i]) slot.classList.add("received");
      bufferDiv.appendChild(slot);
    }
  }
}

// Globals
let currentProtocol = null;
let currentProtocolType = "stopwait";

function initializeProtocol() {
  switch (currentProtocolType) {
    case "stopwait":
      currentProtocol = new StopAndWaitProtocol();
      const wc = document.getElementById("windowControl");
      if (wc) wc.style.display = "none";
      const pt = document.getElementById("protocolTitle");
      if (pt) pt.textContent = "Stop & Wait Protocol";
      const pd = document.getElementById("protocolDescription");
      if (pd)
        pd.textContent = "Stop and Wait: Send one packet and wait for ACK.";
      break;
    case "gobackn":
      currentProtocol = new GoBackNProtocol();
      const wc2 = document.getElementById("windowControl");
      if (wc2) wc2.style.display = "flex";
      if (pt) pt.textContent = "Go-Back-N Protocol";
      if (pd)
        pd.textContent = "Go-Back-N: Sliding window with cumulative ACKs.";
      break;
    case "selectiverepeat":
      currentProtocol = new SelectiveRepeatProtocol();
      const wc3 = document.getElementById("windowControl");
      if (wc3) wc3.style.display = "flex";
      if (pt) pt.textContent = "Selective Repeat Protocol";
      if (pd)
        pd.textContent = "Selective Repeat: Retransmit only lost packets.";
      break;
  }

  const td = document.getElementById("transmissionDelay");
  const lr = document.getElementById("lossRate");
  if (td) currentProtocol.transmissionDelay = parseInt(td.value);
  if (lr) currentProtocol.packetLossRate = parseFloat(lr.value) / 100;
  const ws = document.getElementById("windowSize");
  if (ws && currentProtocol.windowSize !== undefined)
    currentProtocol.windowSize = parseInt(ws.value);

  currentProtocol.addLog(
    `${currentProtocolType.toUpperCase()} Protocol initialized`,
    "success"
  );
  currentProtocol.updateStats();
  if (currentProtocol.updateSenderWindow) currentProtocol.updateSenderWindow();
  if (currentProtocol.updateReceiverInfo) currentProtocol.updateReceiverInfo();
  if (currentProtocol.updateReceiverBuffer)
    currentProtocol.updateReceiverBuffer();
}

function selectProtocolFromButton(btn) {
  const type = btn.dataset.protocol;
  if (!type) return;
  currentProtocolType = type;
  document
    .querySelectorAll(".protocol-option")
    .forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  const log = document.getElementById("logContainer");
  if (log) log.innerHTML = "";
  const mA = document.getElementById("messagesA");
  if (mA) mA.innerHTML = "";
  const mB = document.getElementById("messagesB");
  if (mB) mB.innerHTML = "";
  const sw = document.getElementById("senderWindow");
  if (sw) sw.innerHTML = "";
  const rb = document.getElementById("receiverBuffer");
  if (rb) rb.innerHTML = "";
  initializeProtocol();
}

function sendMessage(user) {
  const input = document.getElementById(user === "A" ? "inputA" : "inputB");
  if (!input) return;
  const message = input.value.trim();
  if (!message) return;
  const sender = user;
  const receiver = user === "A" ? "B" : "A";
  addMessageToDisplay(sender, message, "sent");
  const vizSection = document.getElementById("visualizationSection");
  if (vizSection) vizSection.style.display = "block";
  if (!currentProtocol) initializeProtocol();
  currentProtocol.sendPacket(message, sender, receiver, (data) => {
    addMessageToDisplay(receiver, data, "received");
  });
  input.value = "";
}

function addMessageToDisplay(user, message, type) {
  const display = document.getElementById(
    user === "A" ? "messagesA" : "messagesB"
  );
  if (!display) return;
  const msgDiv = document.createElement("div");
  msgDiv.className = `message ${type}`;
  msgDiv.textContent = message;
  display.appendChild(msgDiv);
  display.scrollTop = display.scrollHeight;
}

function updateLossRate(value) {
  const el = document.getElementById("lossDisplay");
  if (el) el.textContent = value + "%";
  if (currentProtocol) currentProtocol.packetLossRate = value / 100;
  if (currentProtocol)
    currentProtocol.addLog(`Packet loss rate set to ${value}%`, "info");
}

function updateDelay(value) {
  const el = document.getElementById("delayDisplay");
  if (el) el.textContent = value + "ms";
  if (currentProtocol) currentProtocol.transmissionDelay = parseInt(value);
  if (currentProtocol)
    currentProtocol.addLog(`Transmission delay set to ${value}ms`, "info");
}

function updateWindowSize(value) {
  const ws = document.getElementById("windowSize");
  if (ws && currentProtocol && currentProtocol.windowSize !== undefined) {
    currentProtocol.windowSize = parseInt(value);
    currentProtocol.addLog(`Window size set to ${value}`, "info");
    if (currentProtocol.updateSenderWindow)
      currentProtocol.updateSenderWindow();
    if (currentProtocol.updateReceiverBuffer)
      currentProtocol.updateReceiverBuffer();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document
    .querySelectorAll(".protocol-option")
    .forEach((btn) =>
      btn.addEventListener("click", () => selectProtocolFromButton(btn))
    );
  const sendA = document.getElementById("sendBtnA");
  if (sendA) sendA.addEventListener("click", () => sendMessage("A"));
  const sendB = document.getElementById("sendBtnB");
  if (sendB) sendB.addEventListener("click", () => sendMessage("B"));
  const inA = document.getElementById("inputA");
  if (inA)
    inA.addEventListener("keydown", (e) => {
      if (e.key === "Enter") sendMessage("A");
    });
  const inB = document.getElementById("inputB");
  if (inB)
    inB.addEventListener("keydown", (e) => {
      if (e.key === "Enter") sendMessage("B");
    });
  const loss = document.getElementById("lossRate");
  if (loss) {
    loss.addEventListener("input", (e) => updateLossRate(e.target.value));
    updateLossRate(loss.value);
  }
  const delay = document.getElementById("transmissionDelay");
  if (delay) {
    delay.addEventListener("input", (e) => updateDelay(e.target.value));
    updateDelay(delay.value);
  }
  const win = document.getElementById("windowSize");
  if (win)
    win.addEventListener("input", (e) => updateWindowSize(e.target.value));
  const toggle = document.getElementById("toggleDetailsBtn");
  const details = document.getElementById("detailsPanel");
  const close = document.getElementById("closeDetailsBtn");
  if (toggle && details)
    toggle.addEventListener("click", () => {
      details.style.display =
        details.style.display === "block" ? "none" : "block";
    });
  if (close && details)
    close.addEventListener("click", () => {
      details.style.display = "none";
    });
  initializeProtocol();
});
