// Selective Repeat ARQ Protocol Implementation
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

  async sendPacketInternal(data, sender, receiver, onSuccess) {
    // Wait if window is full
    while (this.nextSeqNum >= this.senderBase + this.windowSize) {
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
      acked: false 
    };

    this.updateSenderWindow();
    this.addLog(`Packet ${seqNum} added to sender window`, "info");

    if (!this.isSending) {
      this.isSending = true;
      await this.sendPackets();
    }
  }

  async sendPackets() {
    this.updateState("SENDING");
    
    // Send all unacknowledged packets in parallel
    const promises = [];
    for (let i = this.senderBase; i < this.nextSeqNum; i++) {
      if (this.packets[i] && !this.packets[i].acked) {
        promises.push(this.sendSinglePacket(i));
      }
    }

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

    if (!received) {
      this.addLog(`Packet ${seqNum} lost! Will retransmit selectively`, "error");
      this.stats.retransmissions++;
      this.updateStats();
      
      // Wait and retry this specific packet
      await new Promise(resolve => setTimeout(resolve, 1000));
      await this.sendSinglePacket(seqNum);
      return;
    }

    this.addLog(`Packet ${seqNum} received`, "success");
    
    // Buffer the packet at receiver
    this.receiverBuffer[seqNum] = packet;
    this.updateReceiverBuffer();

    // Deliver packets in order from receiver buffer
    while (this.receiverBuffer[this.receiverBase]) {
      const deliverPacket = this.receiverBuffer[this.receiverBase];
      this.stats.packetsDelivered++;
      this.updateStats();
      deliverPacket.onSuccess(deliverPacket.data);
      this.addLog(`Packet ${this.receiverBase} delivered to application`, "success");
      delete this.receiverBuffer[this.receiverBase];
      this.receiverBase++;
      this.updateReceiverInfo();
    }

    // Send selective ACK
    const ackReceived = await this.visualizeAck(
      packet.receiver,
      packet.sender,
      seqNum,
      Math.random() < this.packetLossRate,
      (seqNum % 3) * 15
    );

    if (!ackReceived) {
      this.addLog(`ACK ${seqNum} lost!`, "error");
      // In selective repeat, we don't retransmit on ACK loss
      // The sender will timeout and retransmit if needed
      return;
    }

    this.addLog(`Selective ACK ${seqNum} received`, "success");
    this.packets[seqNum].acked = true;
    this.acks[seqNum] = true;

    // Slide sender window
    while (this.packets[this.senderBase] && this.packets[this.senderBase].acked) {
      this.senderBase++;
    }
    this.updateSenderWindow();
  }

  updateSenderWindow() {
    const senderInfo = document.getElementById("senderInfo");
    if (senderInfo) {
      senderInfo.textContent = `Window: [${this.senderBase}, ${this.senderBase + this.windowSize - 1}]`;
    }

    const windowDiv = document.getElementById("senderWindow");
    if (!windowDiv) return;

    windowDiv.innerHTML = "";
    for (let i = this.senderBase; i < this.senderBase + this.windowSize; i++) {
      const slot = document.createElement("div");
      slot.className = "buffer-slot";
      slot.textContent = i;
      
      if (this.packets[i]) {
        if (this.packets[i].acked) {
          slot.classList.add("received");
        } else {
          slot.classList.add("filled");
        }
      }
      windowDiv.appendChild(slot);
    }
  }

  updateReceiverInfo() {
    const receiverInfo = document.getElementById("receiverInfo");
    if (receiverInfo) {
      receiverInfo.textContent = `Expected: ${this.receiverBase}`;
    }
  }

  updateReceiverBuffer() {
    const bufferDiv = document.getElementById("receiverBuffer");
    if (!bufferDiv) return;

    bufferDiv.innerHTML = "";
    for (let i = this.receiverBase; i < this.receiverBase + this.windowSize; i++) {
      const slot = document.createElement("div");
      slot.className = "buffer-slot";
      slot.textContent = i;
      
      if (this.receiverBuffer[i]) {
        slot.classList.add("received");
      }
      bufferDiv.appendChild(slot);
    }
  }
}