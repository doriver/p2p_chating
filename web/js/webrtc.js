class PeerChat extends EventTarget {
  constructor(signaling, peerName, isInitiator) {
    super();
    this.signaling = signaling;
    this.peer = peerName;
    this.isInitiator = isInitiator;
    this.pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
    this.channel = null;

    this.pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.signaling.send({
          type: "ice-candidate",
          to: this.peer,
          payload: e.candidate,
        });
      }
    };
    this.pc.onconnectionstatechange = () => {
      this.dispatchEvent(
        new CustomEvent("state", { detail: this.pc.connectionState })
      );
    };

    if (isInitiator) {
      this.channel = this.pc.createDataChannel("chat");
      this._setupChannel(this.channel);
    } else {
      this.pc.ondatachannel = (e) => {
        this.channel = e.channel;
        this._setupChannel(this.channel);
      };
    }
  }

  _setupChannel(ch) {
    ch.onopen = () => this.dispatchEvent(new Event("open"));
    ch.onclose = () => this.dispatchEvent(new Event("close"));
    ch.onmessage = (e) =>
      this.dispatchEvent(new CustomEvent("message", { detail: e.data }));
  }

  async start() {
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    this.signaling.send({ type: "offer", to: this.peer, payload: offer });
  }

  async handleOffer(offer) {
    await this.pc.setRemoteDescription(offer);
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    this.signaling.send({ type: "answer", to: this.peer, payload: answer });
  }

  async handleAnswer(answer) {
    await this.pc.setRemoteDescription(answer);
  }

  async addIce(candidate) {
    try {
      await this.pc.addIceCandidate(candidate);
    } catch (e) {
      console.warn("ice add failed", e);
    }
  }

  send(text) {
    if (this.channel && this.channel.readyState === "open") {
      this.channel.send(text);
      return true;
    }
    return false;
  }

  close() {
    if (this.channel) this.channel.close();
    this.pc.close();
  }
}

window.PeerChat = PeerChat;
