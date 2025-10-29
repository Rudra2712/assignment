# ARQ Protocol Simulator

A modern, professional-grade web application for simulating and visualizing Automatic Repeat Request (ARQ) protocols used in computer networks. Features a sleek dark theme interface with advanced interactive controls and real-time analytics.

## ✨ Features

### Core Functionality
- **Three ARQ Protocols**: Stop & Wait, Go-Back-N, and Selective Repeat
- **Real-time Simulation**: Interactive message transmission between network nodes
- **Advanced Visualization**: Animated packet flow with 3D-style network nodes
- **Configurable Parameters**: Dynamic control of network conditions
- **Comprehensive Analytics**: Professional metrics dashboard with real-time statistics

### Modern UI/UX
- **Dark Theme Interface**: Professional-grade design with smooth animations
- **Card-based Protocol Selection**: Visual protocol cards with difficulty badges
- **Terminal-style Communication**: Realistic network node interfaces
- **Slide-out Analytics Panel**: Dedicated space for performance monitoring
- **Responsive Design**: Optimized for desktop, tablet, and mobile devices

### Interactive Controls
- **Custom Sliders**: Real-time parameter adjustment with visual feedback
- **Number Input Controls**: Precise window size configuration with +/- buttons
- **Simulation Management**: Reset, pause/resume, and clear functions
- **Zoom & Fullscreen**: Enhanced visualization controls

## Project Structure

```
├── index.html              # Main HTML file
├── styles.css              # CSS styling
├── js/
│   ├── base-protocol.js    # Base ARQ protocol class
│   ├── stop-and-wait.js    # Stop & Wait protocol implementation
│   ├── go-back-n.js        # Go-Back-N protocol implementation
│   ├── selective-repeat.js # Selective Repeat protocol implementation
│   └── app.js              # Main application logic and UI management
└── README.md               # This file
```

## Protocols Implemented

### 1. Stop & Wait
- Sends one packet at a time
- Waits for acknowledgment before sending next packet
- Simple but inefficient for high-latency networks
- Uses sequence numbers 0 and 1

### 2. Go-Back-N
- Uses a sliding window to send multiple packets
- Cumulative acknowledgments
- If any packet is lost, retransmits from that packet onwards
- More efficient than Stop & Wait but may retransmit unnecessary packets

### 3. Selective Repeat
- Uses a sliding window with selective acknowledgments
- Only retransmits the specific packets that were lost
- Most efficient protocol but requires more complex buffering
- Individual acknowledgments for each packet

## How to Use

1. Open `index.html` in a web browser
2. Select a protocol from the sidebar
3. Adjust network parameters (packet loss rate, transmission delay, window size)
4. Type messages in either User A or User B chat boxes
5. Watch the packet transmission visualization
6. Click "Show Protocol Details" to view statistics and logs

## Network Parameters

- **Packet Loss Rate**: Simulates network unreliability (0-100%)
- **Transmission Delay**: Time for packets to travel between nodes (200-2000ms)
- **Window Size**: Number of packets that can be sent without acknowledgment (for windowed protocols)

## Educational Value

This simulator helps understand:
- How different ARQ protocols handle packet loss
- The trade-offs between simplicity and efficiency
- The importance of window size in throughput
- How acknowledgment strategies affect performance
- Real-world network reliability challenges