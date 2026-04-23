(async () => {
  const meEl = document.getElementById("me");
  const usersEl = document.getElementById("users");
  const statusEl = document.getElementById("status");
  const msgsEl = document.getElementById("messages");
  const sendForm = document.getElementById("send");
  const inputEl = document.getElementById("input");
  const logoutBtn = document.getElementById("logout");

  let me = "";
  let selected = null; // peer username
  let peer = null; // PeerChat

  try {
    const res = await fetch("/api/me");
    if (!res.ok) throw new Error();
    const data = await res.json();
    me = data.username;
    meEl.textContent = me;
  } catch {
    location.href = "/";
    return;
  }

  logoutBtn.addEventListener("click", async () => {
    await fetch("/api/logout", { method: "POST" });
    location.href = "/";
  });

  const sig = new Signaling();
  await sig.connect();

  sig.addEventListener("user-list", (e) => {
    renderUsers(e.detail.users || []);
  });

  sig.addEventListener("invite", (e) => {
    const from = e.detail.from;
    if (confirm(`${from}님이 채팅을 요청했습니다. 수락할까요?`)) {
      sig.send({ type: "invite-accept", to: from });
      startPeer(from, true); // receiver waits for offer; but we need to create PC first
      // Actually, the initiator (the one who sent invite) creates the offer.
      // Here 'from' is the inviter, so we (accepter) wait for the offer.
    } else {
      sig.send({ type: "invite-reject", to: from });
    }
  });

  sig.addEventListener("invite-accept", async (e) => {
    // We invited e.detail.from; they accepted. We're the initiator.
    await startPeer(e.detail.from, false); // receiver=false => initiator
  });

  sig.addEventListener("invite-reject", (e) => {
    sysMsg(`${e.detail.from}님이 요청을 거절했습니다.`);
  });

  sig.addEventListener("offer", async (e) => {
    if (!peer) {
      // Late arrival: we must be the accepter that hasn't created PC yet.
      // Create as non-initiator.
      ensurePeer(e.detail.from, false);
    }
    await peer.handleOffer(e.detail.payload);
  });

  sig.addEventListener("answer", async (e) => {
    if (peer) await peer.handleAnswer(e.detail.payload);
  });

  sig.addEventListener("ice-candidate", async (e) => {
    if (peer) await peer.addIce(e.detail.payload);
  });

  sig.addEventListener("peer-disconnect", () => {
    sysMsg("상대방이 연결을 종료했습니다.");
    closePeer();
  });

  function renderUsers(users) {
    usersEl.innerHTML = "";
    users
      .filter((u) => u !== me)
      .forEach((u) => {
        const li = document.createElement("li");
        li.textContent = u;
        if (u === selected) li.classList.add("active");
        li.addEventListener("click", () => invite(u));
        usersEl.appendChild(li);
      });
  }

  function invite(username) {
    if (peer) {
      if (!confirm(`현재 ${selected}님과 연결 중입니다. 종료하고 ${username}님에게 요청할까요?`))
        return;
      closePeer();
    }
    sig.send({ type: "invite", to: username });
    statusEl.textContent = `${username}님에게 요청 중...`;
  }

  function ensurePeer(peerName, isAccepter) {
    if (peer) return;
    selected = peerName;
    peer = new PeerChat(sig, peerName, !isAccepter); // initiator = !isAccepter
    peer.addEventListener("open", () => {
      statusEl.textContent = `${peerName}님과 연결됨`;
      sendForm.hidden = false;
      inputEl.focus();
    });
    peer.addEventListener("close", () => {
      sysMsg("연결 종료");
      closePeer();
    });
    peer.addEventListener("message", (e) => addMsg(e.detail, false));
    peer.addEventListener("state", (e) => {
      if (["failed", "disconnected"].includes(e.detail)) {
        sysMsg(`연결 상태: ${e.detail}`);
      }
    });
    highlight();
  }

  async function startPeer(peerName, isAccepter) {
    ensurePeer(peerName, isAccepter);
    if (!isAccepter) {
      // initiator sends offer
      await peer.start();
    }
  }

  function closePeer() {
    if (peer) {
      try {
        sig.send({ type: "peer-disconnect", to: selected });
      } catch {}
      peer.close();
    }
    peer = null;
    selected = null;
    sendForm.hidden = true;
    statusEl.textContent = "대화 상대를 선택하세요";
    highlight();
  }

  function highlight() {
    [...usersEl.querySelectorAll("li")].forEach((li) => {
      li.classList.toggle("active", li.textContent === selected);
    });
  }

  function addMsg(text, mine) {
    const div = document.createElement("div");
    div.className = "msg" + (mine ? " me" : "");
    div.textContent = text;
    msgsEl.appendChild(div);
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function sysMsg(text) {
    const div = document.createElement("div");
    div.className = "msg sys";
    div.textContent = text;
    msgsEl.appendChild(div);
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  sendForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = inputEl.value.trim();
    if (!text || !peer) return;
    if (peer.send(text)) {
      addMsg(text, true);
      inputEl.value = "";
    }
  });
})();
