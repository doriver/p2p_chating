class Signaling extends EventTarget {
  constructor() {
    super();
    this.ws = null;
  }
  connect() {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    this.ws = new WebSocket(`${proto}//${location.host}/ws`);
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      this.dispatchEvent(new CustomEvent("message", { detail: msg }));
      this.dispatchEvent(new CustomEvent(msg.type, { detail: msg }));
    };
    this.ws.onclose = () => this.dispatchEvent(new Event("close"));
    return new Promise((resolve, reject) => {
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(e);
    });
  }
  send(obj) {
    this.ws.send(JSON.stringify(obj));
  }
}

window.Signaling = Signaling;
