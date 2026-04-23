# P2P 1:1 채팅 웹 프로젝트 계획

## Context
빈 디렉토리(`D:\devGo\p2p_chatting`)에서 새로 시작하는 학습용 웹 프로젝트.
목표: **로그인 기능**과 **WebRTC 기반 P2P 1:1 텍스트 채팅**을 갖춘 간단한 웹앱.

서버는 회원 정보와 시그널링만 담당하고, 실제 메시지는 브라우저 간 P2P(DataChannel)로 주고받는다. 서버에 대화 내용이 저장되지 않아 개인정보 면에서 이점이 있음.

**선택된 스택**: Go 백엔드 + Vanilla HTML/CSS/JS 프론트엔드 + SQLite. 부가 기능 없이 기본 기능만.

---

## 주요 기능 리스트

### 1. 인증
- 회원가입 (username / password)
- 로그인 / 로그아웃
- 비밀번호 해싱 (bcrypt)
- 세션 쿠키 기반 인증

### 2. 사용자 / 접속 상태
- 현재 온라인 사용자 목록 표시
- 접속/해제 시 목록 실시간 갱신 (WebSocket 브로드캐스트)

### 3. 시그널링
- WebSocket 기반 시그널링 서버
- SDP Offer/Answer, ICE candidate 중계
- 채팅 요청(invite) / 수락(accept) / 거절(reject) 메시지 라우팅

### 4. P2P 채팅 (WebRTC DataChannel)
- RTCPeerConnection 수립 (public STUN 서버 사용)
- DataChannel로 텍스트 송수신
- 연결 상태 UI 표시 (연결 중 / 연결됨 / 종료)
- 연결 종료 처리

### 5. UI
- 로그인 / 회원가입 페이지
- 메인 페이지: 온라인 사용자 목록 + 채팅할 상대 선택
- 채팅창: 메시지 목록 + 입력창

---

## 기술 스택
- **백엔드**: Go (`net/http`, `github.com/gorilla/websocket`, `github.com/mattn/go-sqlite3`, `golang.org/x/crypto/bcrypt`)
- **프론트엔드**: Vanilla HTML/CSS/JS (빌드 도구 없음)
- **DB**: SQLite (파일 1개)
- **WebRTC**: 브라우저 네이티브 API + Google public STUN (`stun:stun.l.google.com:19302`)

---

## 프로젝트 구조 (예정)
```
p2p_chatting/
├── go.mod
├── main.go                 # 엔트리 포인트, 라우팅
├── internal/
│   ├── auth/               # 회원가입/로그인/세션
│   │   ├── handler.go
│   │   └── store.go        # SQLite 유저 CRUD
│   ├── signaling/          # WebSocket 허브
│   │   ├── hub.go          # 연결 관리, 메시지 라우팅
│   │   └── handler.go
│   └── db/
│       └── sqlite.go       # DB 초기화, 스키마
└── web/                    # 정적 파일 (서버가 서빙)
    ├── index.html          # 로그인/회원가입
    ├── chat.html           # 메인 + 채팅 UI
    ├── css/style.css
    └── js/
        ├── auth.js
        ├── signaling.js    # WebSocket 클라이언트
        └── webrtc.js       # PeerConnection, DataChannel
```

---

## 데이터 모델
```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```
채팅 메시지는 DB에 저장하지 않음 (P2P).

---

## HTTP / WS 엔드포인트
| Method | Path | 설명 |
|--------|------|------|
| GET  | `/`              | 로그인 페이지 |
| POST | `/api/register`  | 회원가입 |
| POST | `/api/login`     | 로그인 (세션 쿠키 발급) |
| POST | `/api/logout`    | 로그아웃 |
| GET  | `/api/me`        | 현재 로그인 사용자 |
| GET  | `/chat`          | 메인 페이지 (인증 필요) |
| WS   | `/ws`            | 시그널링 + presence |

### WebSocket 메시지 타입
- `user-list`: 서버 → 클라. 현재 온라인 유저 목록
- `invite` / `invite-accept` / `invite-reject`: 채팅 요청 플로우
- `offer` / `answer` / `ice-candidate`: WebRTC 시그널링 중계
- `peer-disconnect`: 상대 종료 알림

---

## 구현 순서
1. `go mod init` + 의존성 추가
2. `internal/db/sqlite.go` — 스키마 초기화
3. `internal/auth` — 회원가입/로그인/세션 미들웨어
4. `main.go` — 라우팅 + 정적 파일 서빙
5. `web/index.html` + `auth.js` — 로그인/회원가입 UI
6. `internal/signaling` — WebSocket 허브 (presence + 메시지 라우팅)
7. `web/chat.html` + `signaling.js` — 유저 목록, invite 플로우
8. `web/js/webrtc.js` — PeerConnection, DataChannel, 채팅 UI

---

## 검증 방법
1. `go run .` 으로 서버 기동 (기본 `:8080`)
2. 두 개의 브라우저(또는 일반창 + 시크릿창)에서 `http://localhost:8080` 접속
3. 각각 다른 계정으로 회원가입 → 로그인
4. 메인 페이지에서 서로가 온라인 유저 목록에 보이는지 확인
5. 한쪽에서 상대를 선택해 채팅 요청 → 수락
6. 양방향 메시지 송수신 확인
7. 브라우저 DevTools → `chrome://webrtc-internals`에서 DataChannel 상태가 `open`인지 확인
8. 한쪽 탭 닫았을 때 상대 UI에서 연결 종료가 표시되는지 확인
