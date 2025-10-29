// Stop and Wait ARQ Protocol Implementation
class StopAndWaitProtocol extends ARQProtocol {
  constructor() {
    super();
    this.sequenceNumber = 0;
    this.expectedSeqNum = 0;
    this.waitingForAck = false;
    this.currentPacket = null;
    this.timeout = null;
  }

  async sendPacketInternal(data, sender, receiver, onSuccess) {
    // Wait if currently transmitting
    while (this.waitingForAck) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    const vizSection = document.getElementById("visualizationSection");
    if (vizSection) vizSection.style.display = "block";
    
    this.waitingForAck = true;
    this.currentPacket = { data, sender, receiver, onSuccess };
    this.updateState("SENDING");
    this.updateSenderWindow();
    
    await this.transmitPacket(false);
  }

  async transmitPacket(isRetransmission) {
    const { data, sender, receiver, onSuccess } = this.currentPacket;
    
    if (isRetransmission) {
      this.stats.retransmissions++;
      this.addLog(`Timeout! Retransmitting packet ${this.sequenceNumber}`, "error");
    } else {
      this.stats.packetsSent++;
      this.addLog(`Sending packet ${this.sequenceNumber}: "${data}"`, "info");
    }
    this.updateStats();

    // Simulate packet transmission
    const packetReceived = await this.visualizePacket(
      sender,
      receiver,
      this.sequenceNumber,
      Math.random() < this.packetLossRate
    );

    if (!packetReceived) {
      this.addLog(`Packet ${this.sequenceNumber} lost during transmission!`, "error");
      this.startTimeout();
      return;
    }

    this.addLog(`Packet ${this.sequenceNumber} received by receiver`, "success");
    
    // Check if packet is in order
    if (this.sequenceNumber === this.expectedSeqNum) {
      this.stats.packetsDelivered++;
      this.updateStats();
      onSuccess(data);
      this.expectedSeqNum = 1 - this.expectedSeqNum; // Toggle between 0 and 1
      this.updateReceiverInfo();
    } else {
      this.addLog(`Packet ${this.sequenceNumber} out of order, discarded`, "info");
    }

    // Simulate ACK transmission
    const ackReceived = await this.visualizeAck(
      receiver,
      sender,
      this.sequenceNumber,
      Math.random() < this.packetLossRate
    );

    if (!ackReceived) {
      this.addLog(`ACK ${this.sequenceNumber} lost during transmission!`, "error");
      this.startTimeout();
      return;
    }

    this.addLog(`ACK ${this.sequenceNumber} received by sender`, "success");
    clearTimeout(this.timeout);
    this.waitingForAck = false;
    this.sequenceNumber = 1 - this.sequenceNumber; // Toggle between 0 and 1
    this.updateSenderWindow();
    this.updateState("IDLE");
  }

  startTimeout() {
    clearTimeout(this.timeout);
    this.updateState("TIMEOUT");
    this.timeout = setTimeout(() => {
      this.transmitPacket(true);
    }, 2000);
  }

  updateSenderWindow() {
    const senderInfo = document.getElementById("senderInfo");
    if (senderInfo) {
      senderInfo.textContent = `Next Seq: ${this.sequenceNumber}`;
    }
    
    const windowDiv = document.getElementById("senderWindow");
    if (windowDiv) {
      windowDiv.innerHTML = `<div class="buffer-slot ${this.waitingForAck ? "filled" : ""}">${this.sequenceNumber}</div>`;
    }
  }

  updateReceiverInfo() {
    const receiverInfo = document.getElementById("receiverInfo");
    if (receiverInfo) {
      receiverInfo.textContent = `Expected: ${this.expectedSeqNum}`;
    }
  }
}