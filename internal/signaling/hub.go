package signaling

import (
	"encoding/json"
	"log"
	"net/http"
	"sync"

	"github.com/gorilla/websocket"

	"p2p_chatting/internal/auth"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

// Envelope is the JSON wire format.
// - For server→client presence: type="user-list", users=[...]
// - For routed messages: type in {invite, invite-accept, invite-reject, offer, answer, ice-candidate, peer-disconnect},
//   to=<username>, from=<username>, payload=<opaque>
type Envelope struct {
	Type    string          `json:"type"`
	To      string          `json:"to,omitempty"`
	From    string          `json:"from,omitempty"`
	Payload json.RawMessage `json:"payload,omitempty"`
	Users   []string        `json:"users,omitempty"`
}

type client struct {
	username string
	conn     *websocket.Conn
	send     chan []byte
}

type Hub struct {
	mu      sync.RWMutex
	clients map[string]*client
}

func NewHub() *Hub {
	return &Hub{clients: make(map[string]*client)}
}

func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
	user := auth.UserFrom(r.Context())
	if user == nil {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("ws upgrade: %v", err)
		return
	}
	c := &client{username: user.Username, conn: conn, send: make(chan []byte, 32)}
	h.add(c)
	defer h.remove(c)

	go c.writePump()
	h.broadcastUserList()
	c.readPump(h)
}

func (h *Hub) add(c *client) {
	h.mu.Lock()
	// Disconnect any existing connection for the same user.
	if old, ok := h.clients[c.username]; ok {
		close(old.send)
		_ = old.conn.Close()
	}
	h.clients[c.username] = c
	h.mu.Unlock()
}

func (h *Hub) remove(c *client) {
	h.mu.Lock()
	if cur, ok := h.clients[c.username]; ok && cur == c {
		delete(h.clients, c.username)
		close(c.send)
	}
	h.mu.Unlock()
	_ = c.conn.Close()
	h.broadcastUserList()
}

func (h *Hub) usernames() []string {
	h.mu.RLock()
	defer h.mu.RUnlock()
	out := make([]string, 0, len(h.clients))
	for u := range h.clients {
		out = append(out, u)
	}
	return out
}

func (h *Hub) broadcastUserList() {
	users := h.usernames()
	msg, _ := json.Marshal(Envelope{Type: "user-list", Users: users})
	h.mu.RLock()
	defer h.mu.RUnlock()
	for _, c := range h.clients {
		select {
		case c.send <- msg:
		default:
		}
	}
}

func (h *Hub) routeTo(target string, msg []byte) bool {
	h.mu.RLock()
	c, ok := h.clients[target]
	h.mu.RUnlock()
	if !ok {
		return false
	}
	select {
	case c.send <- msg:
		return true
	default:
		return false
	}
}

func (c *client) readPump(h *Hub) {
	for {
		_, data, err := c.conn.ReadMessage()
		if err != nil {
			return
		}
		var env Envelope
		if err := json.Unmarshal(data, &env); err != nil {
			continue
		}
		switch env.Type {
		case "invite", "invite-accept", "invite-reject",
			"offer", "answer", "ice-candidate", "peer-disconnect":
			env.From = c.username
			if env.To == "" {
				continue
			}
			out, _ := json.Marshal(env)
			h.routeTo(env.To, out)
		}
	}
}

func (c *client) writePump() {
	for msg := range c.send {
		if err := c.conn.WriteMessage(websocket.TextMessage, msg); err != nil {
			return
		}
	}
}
