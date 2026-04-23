# P2P Chatting - 프로젝트 개요

빌드와 vet 모두 통과.

## 생성된 구조
```
p2p_chatting/
├── go.mod / go.sum
├── main.go
├── internal/
│   ├── db/sqlite.go
│   ├── auth/{store.go, handler.go}
│   └── signaling/hub.go
└── web/
    ├── index.html, chat.html
    ├── css/style.css
    └── js/{auth.js, signaling.js, webrtc.js, chat.js}
```

## 실행 방법
```bash
go run .
```
브라우저 2개(일반창 + 시크릿창)에서 `http://localhost:8080` → 각각 다른 계정 생성 → 상대 이름 클릭해 채팅 요청 → 수락하면 P2P 채팅 시작.

## 주요 설계 포인트
- **백엔드**: `net/http` (Go 1.22+ 패턴 라우팅), `gorilla/websocket`, `modernc.org/sqlite`(CGO 불필요), `bcrypt`
- **시그널링**: 서버는 SDP/ICE를 투명하게 중계만 함. 유저명 기반 라우팅
- **메시지는 서버에 저장하지 않음** — 실제 대화는 WebRTC DataChannel로 브라우저 간 직통
