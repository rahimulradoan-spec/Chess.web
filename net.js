/**
 * Aether Chess — Hybrid Multiplayer Transport
 * Supports:
 * 1. Cross-device P2P via PeerJS WebRTC (automatic room codes + invite URLs)
 * 2. Instant zero-network multi-tab sync via BroadcastChannel (same room code)
 * 3. Direct Manual WebRTC Offer/Answer SDP fallback (works offline on LAN without signaling server)
 */
(function (global) {
  'use strict';

  const PEER_PREFIX = 'aether-chess-v1-';
  const PEERJS_CDN = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';

  function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }

  function loadPeerJS() {
    if (global.Peer) return Promise.resolve(global.Peer);
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-peerjs]');
      if (existing) {
        existing.addEventListener('load', () => resolve(global.Peer));
        existing.addEventListener('error', () => reject(new Error('PeerJS load failed')));
        return;
      }
      const script = document.createElement('script');
      script.src = PEERJS_CDN;
      script.async = true;
      script.dataset.peerjs = '1';
      const timer = setTimeout(() => reject(new Error('PeerJS CDN timeout')), 7000);
      script.onload = () => {
        clearTimeout(timer);
        if (global.Peer) resolve(global.Peer);
        else reject(new Error('PeerJS unavailable'));
      };
      script.onerror = () => {
        clearTimeout(timer);
        reject(new Error('PeerJS network error'));
      };
      document.head.appendChild(script);
    });
  }

  class ChessNetwork {
    constructor(callbacks = {}) {
      this.callbacks = callbacks;
      this.mode = null; // 'peerjs' | 'broadcast' | 'manual_rtc'
      this.role = null; // 'host' | 'guest'
      this.roomCode = '';
      this.connected = false;
      this.peer = null;
      this.conn = null;
      this.bc = null;
      this.rtcPc = null;
      this.rtcDc = null;
      this.clientId = Math.random().toString(36).slice(2, 10);
    }

    emit(event, payload) {
      if (typeof this.callbacks[event] === 'function') {
        this.callbacks[event](payload);
      }
    }

    disconnect() {
      this.connected = false;
      if (this.conn) {
        try { this.conn.close(); } catch (_) {}
        this.conn = null;
      }
      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }
      if (this.bc) {
        try {
          this.bc.postMessage({ sender: this.clientId, type: 'bye' });
          this.bc.close();
        } catch (_) {}
        this.bc = null;
      }
      if (this.rtcDc) {
        try { this.rtcDc.close(); } catch (_) {}
        this.rtcDc = null;
      }
      if (this.rtcPc) {
        try { this.rtcPc.close(); } catch (_) {}
        this.rtcPc = null;
      }
      this.mode = null;
      this.role = null;
      this.roomCode = '';
    }

    send(type, data = {}) {
      const msg = { sender: this.clientId, type, data, ts: Date.now() };
      if (this.conn && this.conn.open) {
        this.conn.send(msg);
      }
      if (this.rtcDc && this.rtcDc.readyState === 'open') {
        this.rtcDc.send(JSON.stringify(msg));
      }
      if (this.bc) {
        this.bc.postMessage(msg);
      }
    }

    handleIncoming(msg) {
      if (!msg || msg.sender === this.clientId) return;
      if (msg.type === 'bc_join' && this.role === 'host') {
        if (!this.connected) {
          this.connected = true;
          this.mode = this.mode || 'broadcast';
          this.bc.postMessage({ sender: this.clientId, type: 'bc_ack', ts: Date.now() });
          this.emit('connected', { transport: 'Same-Browser Tab Sync' });
        }
        return;
      }
      if (msg.type === 'bc_ack' && this.role === 'guest') {
        if (!this.connected) {
          this.connected = true;
          this.mode = 'broadcast';
          this.emit('connected', { transport: 'Same-Browser Tab Sync' });
        }
        return;
      }
      if (msg.type === 'bye') {
        this.connected = false;
        this.emit('disconnected', { reason: 'Opponent left the room' });
        return;
      }
      this.emit('message', msg);
    }

    setupBroadcastChannel(roomCode) {
      if (typeof BroadcastChannel === 'undefined') return;
      if (this.bc) this.bc.close();
      this.bc = new BroadcastChannel(PEER_PREFIX + roomCode);
      this.bc.onmessage = (e) => this.handleIncoming(e.data);
    }

    async hostRoom(customCode) {
      this.disconnect();
      this.role = 'host';
      this.roomCode = (customCode || generateRoomCode()).toUpperCase().replace(/[^A-Z0-9]/g, '');
      this.setupBroadcastChannel(this.roomCode);

      this.emit('status', { text: 'Opening room & signaling channel...' });

      try {
        const Peer = await loadPeerJS();
        await new Promise((resolve, reject) => {
          const peer = new Peer(PEER_PREFIX + this.roomCode, { debug: 0 });
          this.peer = peer;
          let settled = false;

          const timeout = setTimeout(() => {
            if (!settled) {
              settled = true;
              reject(new Error('Signaling timeout'));
            }
          }, 8000);

          peer.on('open', () => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            this.mode = 'peerjs';
            this.emit('ready', { roomCode: this.roomCode, onlineReady: true });
            resolve();
          });

          peer.on('connection', (conn) => {
            if (this.conn && this.conn.open) {
              conn.close();
              return;
            }
            this.conn = conn;
            this.bindPeerConn(conn);
          });

          peer.on('error', (err) => {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              reject(err);
            } else {
              this.emit('status', { text: `Network notice: ${err.type || err.message}` });
            }
          });
        });
      } catch (err) {
        // Fallback: BroadcastChannel is still active for same-browser tabs, and manual WebRTC is available
        this.mode = 'broadcast';
        this.emit('ready', {
          roomCode: this.roomCode,
          onlineReady: false,
          note: 'Online signaling unreachable — Same-Browser Tab Sync & Direct Code Exchange ready.'
        });
      }

      return this.roomCode;
    }

    async joinRoom(code) {
      this.disconnect();
      this.role = 'guest';
      this.roomCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!this.roomCode) throw new Error('Please enter a valid room code.');

      this.setupBroadcastChannel(this.roomCode);
      if (this.bc) {
        this.bc.postMessage({ sender: this.clientId, type: 'bc_join', ts: Date.now() });
      }

      this.emit('status', { text: `Connecting to room ${this.roomCode}...` });

      // Wait briefly to see if a local BroadcastChannel host responds first
      const bcConnected = await new Promise((resolve) => {
        const check = setInterval(() => {
          if (this.connected) {
            clearInterval(check);
            resolve(true);
          }
        }, 40);
        setTimeout(() => {
          clearInterval(check);
          resolve(false);
        }, 350);
      });

      if (bcConnected) return true;

      // Connect via PeerJS
      const Peer = await loadPeerJS();
      return new Promise((resolve, reject) => {
        const peer = new Peer(undefined, { debug: 0 });
        this.peer = peer;
        let done = false;

        const timeout = setTimeout(() => {
          if (!done) {
            done = true;
            reject(new Error('Could not reach room. Verify the Room Code or use Direct Link/Manual Sync.'));
          }
        }, 10000);

        peer.on('open', () => {
          const conn = peer.connect(PEER_PREFIX + this.roomCode, { reliable: true });
          this.conn = conn;
          conn.on('open', () => {
            if (done) return;
            done = true;
            clearTimeout(timeout);
            this.mode = 'peerjs';
            this.connected = true;
            this.bindPeerConn(conn, true);
            this.emit('connected', { transport: 'PeerJS P2P WebRTC' });
            resolve(true);
          });
          conn.on('error', (err) => {
            if (!done) {
              done = true;
              clearTimeout(timeout);
              reject(err);
            }
          });
        });

        peer.on('error', (err) => {
          if (!done) {
            done = true;
            clearTimeout(timeout);
            reject(new Error(err.type === 'peer-unavailable' ? `Room "${this.roomCode}" not found.` : err.message));
          }
        });
      });
    }

    bindPeerConn(conn, alreadyOpen = false) {
      const onOpen = () => {
        this.connected = true;
        this.emit('connected', { transport: 'PeerJS P2P WebRTC' });
      };
      if (!alreadyOpen) conn.on('open', onOpen);
      conn.on('data', (data) => this.handleIncoming(data));
      conn.on('close', () => {
        if (this.connected) {
          this.connected = false;
          this.emit('disconnected', { reason: 'Connection closed by opponent' });
        }
      });
      conn.on('error', () => {
        if (this.connected) {
          this.connected = false;
          this.emit('disconnected', { reason: 'Connection lost' });
        }
      });
    }

    // Manual Serverless WebRTC SDP Offer/Answer (works on LAN or anywhere without PeerJS server)
    async createManualOffer() {
      this.disconnect();
      this.role = 'host';
      this.mode = 'manual_rtc';
      const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      this.rtcPc = pc;
      const dc = pc.createDataChannel('chess');
      this.rtcDc = dc;
      this.bindDataChannel(dc);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this.waitIceComplete(pc);
      return btoa(unescape(encodeURIComponent(JSON.stringify(pc.localDescription))));
    }

    async acceptManualOffer(offerB64) {
      this.disconnect();
      this.role = 'guest';
      this.mode = 'manual_rtc';
      const offer = JSON.parse(decodeURIComponent(escape(atob(offerB64.trim()))));
      const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      this.rtcPc = pc;
      pc.ondatachannel = (ev) => {
        this.rtcDc = ev.channel;
        this.bindDataChannel(ev.channel);
      };
      await pc.setRemoteDescription(offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await this.waitIceComplete(pc);
      return btoa(unescape(encodeURIComponent(JSON.stringify(pc.localDescription))));
    }

    async finalizeManualAnswer(answerB64) {
      if (!this.rtcPc) throw new Error('No pending offer found');
      const answer = JSON.parse(decodeURIComponent(escape(atob(answerB64.trim()))));
      await this.rtcPc.setRemoteDescription(answer);
    }

    waitIceComplete(pc) {
      return new Promise((resolve) => {
        if (pc.iceGatheringState === 'complete') return resolve();
        const timer = setTimeout(resolve, 2500);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === 'complete') {
            clearTimeout(timer);
            resolve();
          }
        };
      });
    }

    bindDataChannel(dc) {
      dc.onopen = () => {
        this.connected = true;
        this.emit('connected', { transport: 'Direct WebRTC DataChannel' });
      };
      dc.onmessage = (ev) => {
        try {
          this.handleIncoming(JSON.parse(ev.data));
        } catch (_) {}
      };
      dc.onclose = () => {
        if (this.connected) {
          this.connected = false;
          this.emit('disconnected', { reason: 'Direct P2P channel closed' });
        }
      };
    }
  }

  global.ChessNetwork = ChessNetwork;
})(window);
