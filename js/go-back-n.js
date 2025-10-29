// Go-Back-N ARQ Protocol Implementation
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
    this.pendingPackets = new Set(); // Track packets currently being transmitted
  }

  async sendPacketInternal(data, sender, receiver, onSuccess) {
    // Wait if window is full
    while (this.nextSeqNum >= this.base + this.windowSize) {
      this.addLog("Sender window is full, waiting...", "info");
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    const vizSection = document.getElementById("visualizationSection");
    if (vizSection) vizSection.style.display = "block";

    const seqNum = this.nextSeqNum++;
    this.packets[seqNum] = {
      data,
      sender,
      receiver,
      onSuccess,
      delivered: false,
      acked: false
    };

    this.updateSenderWindow();
    this.addLog(`Packet ${seqNum} added to sender window`, "info");

    // Send this specific packet
    await this.sendSinglePacket(seqNum);
  }

  async sendSinglePacket(seqNum, isRetransmission = false) {
    const packet = this.packets[seqNum];
    if (!packet || this.pendingPackets.has(seqNum)) return;

    this.pendingPackets.add(seqNum);
    this.updateState("SENDING");

    if (isRetransmission) {
      this.stats.retransmissions++;
      this.addLog(`Retransmitting packet ${seqNum}: "${packet.data}"`, "error");
    } else {
      this.stats.packetsSent++;
      this.addLog(`Sending packet ${seqNum}: "${packet.data}"`, "info");
    }
    this.updateStats();

    const received = await this.visualizePacket(
      packet.sender,
      packet.receiver,
      seqNum,
      Math.random() < this.packetLossRate,
      (seqNum % 3) * 15
    );

    this.pendingPackets.delete(seqNum);

    if (!received) {
      this.addLog(`Packet ${seqNum} lost! Go-Back-N will retransmit from ${this.base}`, "error");
      await this.goBack();
      return;
    }

    this.addLog(`Packet ${seqNum} received at receiver`, "success");
    
    // Process packet at receiver - Go-Back-N only accepts in-order packets
    if (seqNum === this.expectedSeqNum) {
      // Deliver this packet and any consecutive buffered packets
      let deliverySeq = this.expectedSeqNum;
      while (this.packets[deliverySeq] && !this.packets[deliverySeq].delivered) {
        const deliverPacket = this.packets[deliverySeq];
        if (!deliverPacket.delivered) {
          this.stats.packetsDelivered++;
          this.updateStats();
          deliverPacket.onSuccess(deliverPacket.data);
          deliverPacket.delivered = true;
          this.addLog(`Packet ${deliverySeq} delivered to application`, "success");
        }
        deliverySeq++;
      }
      this.expectedSeqNum = deliverySeq;
      this.updateReceiverInfo();
    } else {
      this.addLog(`Packet ${seqNum} out of order (expected ${this.expectedSeqNum}), discarded by receiver`, "info");
    }

    // Send cumulative ACK for the highest in-order packet received
    const ackNum = this.expectedSeqNum - 1;
    const ackReceived = await this.visualizeAck(
      packet.receiver,
      packet.sender,
      ackNum,
      Math.random() < this.packetLossRate,
      (seqNum % 3) * 15
    );

    if (ackReceived && ackNum >= this.base - 1) {
      this.addLog(`Cumulative ACK ${ackNum} received`, "success");
      // Mark all packets up to ackNum as acknowledged
      for (let i = this.base; i <= ackNum + 1; i++) {
        if (this.packets[i]) {
          this.packets[i].acked = true;
        }
      }
      this.base = Math.max(this.base, ackNum + 1);
      clearTimeout(this.timeout);
      this.updateSenderWindow();
    } else if (!ackReceived) {
      this.addLog(`ACK ${ackNum} lost!`, "error");
      // Don't trigger go-back immediately on ACK loss, let timeout handle it
      this.startTimeout();
    }

    this.updateState("IDLE");
  }

  async goBack() {
    this.addLog(`Go-Back-N: Retransmitting all unacknowledged packets from ${this.base}`, "error");
    
    // Clear any pending transmissions
    this.pendingPackets.clear();
    
    // Wait a bit before retransmitting
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Retransmit all unacknowledged packets in the window
    const retransmissionPromises = [];
    for (let i = this.base; i < this.nextSeqNum; i++) {
      if (this.packets[i] && !this.packets[i].acked) {
        retransmissionPromises.push(this.sendSinglePacket(i, true));
      }
    }
    
    // Wait for all retransmissions to complete
    await Promise.all(retransmissionPromises);
  }

  startTimeout() {
    clearTimeout(this.timeout);
    this.timeout = setTimeout(() => {
      this.addLog("Timeout occurred! Triggering Go-Back-N retransmission", "error");
      this.goBack();
    }, 3000); // 3 second timeout
  }

  updateSenderWindow() {
    const senderInfo = document.getElementById("senderInfo");
    if (senderInfo) {
      senderInfo.textContent = `Window: [${this.base}, ${this.base + this.windowSize - 1}] Next: ${this.nextSeqNum}`;
    }

    const windowDiv = document.getElementById("senderWindow");
    if (!windowDiv) return;

    windowDiv.innerHTML = "";
    for (let i = this.base; i < this.base + this.windowSize; i++) {
      const slot = document.createElement("div");
      slot.className = "buffer-slot";
      slot.textContent = i;
      
      if (this.packets[i]) {
        if (this.packets[i].acked) {
          slot.classList.add("received"); // Acknowledged
        } else if (i < this.nextSeqNum) {
          slot.classList.add("filled"); // Sent but not acknowledged
        }
      }
      windowDiv.appendChild(slot);
    }
  }

  updateReceiverInfo() {
    const receiverInfo = document.getElementById("receiverInfo");
    if (receiverInfo) {
      receiverInfo.textContent = `Expected: ${this.expectedSeqNum}`;
    }
    this.updateReceiverBuffer();
  }

  updateReceiverBuffer() {
    const bufferDiv = document.getElementById("receiverBuffer");
    if (!bufferDiv) return;

    bufferDiv.innerHTML = "";
    // Show the expected sequence number and a few slots around it
    const startSeq = Math.max(0, this.expectedSeqNum - 2);
    const endSeq = this.expectedSeqNum + this.windowSize;
    
    for (let i = startSeq; i < endSeq; i++) {
      const slot = document.createElement("div");
      slot.className = "buffer-slot";
      slot.textContent = i;
      
      if (this.packets[i] && this.packets[i].delivered) {
        slot.classList.add("received"); // Delivered to application
      } else if (i === this.expectedSeqNum) {
        slot.classList.add("filled"); // Next expected packet
        slot.style.border = "2px solid var(--primary-color)";
      }
      
      bufferDiv.appendChild(slot);
    }
  }
}