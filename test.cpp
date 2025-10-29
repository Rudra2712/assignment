
#include <iostream>
#include <vector>
#include <thread>      // For std::this_thread
#include <chrono>      // For std::chrono
#include <cstdlib>
#include <ctime>
#include <deque>       // For std::deque
#include <random>      // For std::random_device, std::mt19937, std::uniform_real_distribution

// No using namespace std; to be explicit and avoid potential conflicts
// Instead, we will qualify with std:: where needed.

struct Packet {
    int id;
    bool sent_for_first_time; // To track if it's an initial send or retransmission
    std::chrono::steady_clock::time_point send_time; // To track timeout for this packet
};

// Simplified receiver model - just to simulate ACKs
// In a real scenario, this would be a separate process/thread
std::deque<int> received_acks; // A queue of ACKs the sender receives

// Simulate packet transmission and potential loss/delay
void simulate_transmission(int packet_id, double loss_prob, int delay_ms, bool retransmission) {
    static std::random_device rd;
    static std::mt19937 gen(rd());
    static std::uniform_real_distribution<> dis(0.0, 1.0);

    double rnd = dis(gen);
    if (rnd < loss_prob) {
        std::cout << (retransmission ? "[Retransmission Loss] " : "[Packet Loss] ") << "Packet " << packet_id << " lost!" << std::endl;
    } else {
        // Simulate network delay for ACK to return
        std::this_thread::sleep_for(std::chrono::milliseconds(delay_ms + (rand() % 50))); // Add some jitter
        std::cout << (retransmission ? "[Retransmission ACK] " : "[ACK Received] ") << "Receiver ACKs packet " << packet_id << std::endl;
        received_acks.push_back(packet_id); // Simulate receiver sending ACK
    }
}


int main() {
    std::srand(std::time(0)); // Seed for rand

    int totalPackets, windowSize, timeoutMs;
    double lossProb;

    std::cout << "Enter total packets: ";
    std::cin >> totalPackets;
    std::cout << "Enter window size: ";
    std::cin >> windowSize;
    std::cout << "Enter packet loss probability (0-1): ";
    std::cin >> lossProb;
    std::cout << "Enter timeout duration (ms): ";
    std::cin >> timeoutMs;
    std::cout << std::endl;

    std::vector<Packet> packets(totalPackets);
    for (int i = 0; i < totalPackets; i++) {
        packets[i] = {i, false, std::chrono::steady_clock::now()}; // Initialize send_time
    }

    int base = 0; // The oldest unacknowledged packet
    int nextSeqNum = 0; // The next sequence number to send

    std::chrono::steady_clock::time_point timer_start; // Timer for the base packet
    bool timer_running = false;

    std::cout << "[Simulation Started]" << std::endl;

    while (base < totalPackets) {
        // 1. Send new packets if window allows
        while (nextSeqNum < base + windowSize && nextSeqNum < totalPackets) {
            std::cout << "[Sender] Sending packet " << nextSeqNum << std::endl;
            packets[nextSeqNum].send_time = std::chrono::steady_clock::now(); // Start timer for this packet
            packets[nextSeqNum].sent_for_first_time = true;

            // Simulate transmission (this would ideally be asynchronous)
            // For simplicity, we directly simulate ACK/loss here, but it's not truly asynchronous
            simulate_transmission(nextSeqNum, lossProb, 100, false);

            if (!timer_running) { // Start timer if not already running for the base packet
                timer_start = std::chrono::steady_clock::now();
                timer_running = true;
            }
            nextSeqNum++;
        }

        // 2. Check for ACKs
        while (!received_acks.empty() && received_acks.front() >= base) {
            int ack_id = received_acks.front();
            received_acks.pop_front();

            // In Go-Back-N, any ACK for P_k implicitly ACKs all P_i where i < k
            // This simulation simplifies by advancing base only when the base packet itself is ACKed.
            // A more rigorous Go-Back-N would only advance base if ack_id == base,
            // and subsequent ACKs (ack_id > base) would be discarded as out of order,
            // or confirm prior packets. For simplicity, we'll advance base if we see its ACK.
            std::cout << "[Receiver] Acknowledged packet " << ack_id << std::endl;
            if (ack_id == base) {
                base++;
                // If base advances, restart timer for new base, or stop if window is empty
                if (base < nextSeqNum) { // Still unacknowledged packets in flight
                    timer_start = std::chrono::steady_clock::now();
                    timer_running = true;
                } else { // All packets in current window ACKed
                    timer_running = false;
                }
            }
        }
        // Remove ACKs for packets outside the current window (already ACKed or future)
        while (!received_acks.empty() && received_acks.front() < base) {
            received_acks.pop_front(); // Discard old ACKs
        }


        // 3. Check for Timeout
        if (timer_running && (std::chrono::steady_clock::now() - timer_start) > std::chrono::milliseconds(timeoutMs)) {
            std::cout << "[Timeout] ACK for packet " << base << " not received. Retransmitting entire window!" << std::endl;
            
            // Retransmit all packets from 'base' up to 'nextSeqNum - 1'
            // The simulation currently sends packets one by one; in reality, a burst.
            for (int i = base; i < nextSeqNum; i++) {
                std::cout << "[Retransmission] Sending packet " << i << std::endl;
                packets[i].send_time = std::chrono::steady_clock::now(); // Reset send time for retransmitted packet
                simulate_transmission(i, lossProb, 100, true);
            }
            
            timer_start = std::chrono::steady_clock::now(); // Restart timer after retransmission
            timer_running = true; // Ensure timer is running
        }

        // Small delay to prevent busy-waiting
        std::this_thread::sleep_for(std::chrono::milliseconds(50));
    }

    std::cout << std::endl << "[Simulation Completed] All packets transmitted successfully!" << std::endl;
    return 0;
}