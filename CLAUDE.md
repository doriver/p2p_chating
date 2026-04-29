# CLAUDE.md

이 파일은 이 저장소에서 작업할 때 Claude Code(claude.ai/code)에게 제공되는 안내 문서입니다.

## Commands

```bash
go run .          # 서버 실행 (기본 :8080, ADDR 환경변수로 변경 가능)
go build          # 바이너리 빌드
go vet ./...      # 린트
go mod tidy       # 의존성 동기화
```

테스트 스위트는 아직 없습니다.

## Architecture

인증된 사용자 간 WebRTC 피어 연결을 중개하는 Go HTTP 서버입니다. 채팅 메시지는 WebRTC DataChannel을 통해 P2P로 전달되며, 서버에는 저장되지 않습니다.

**진입점**: `main.go` — SQLite DB, 인증 핸들러, 시그널링 허브, HTTP 라우트를 연결하고 `:8080`에서 수신 대기합니다.

### Internal packages

- **`internal/db/sqlite.go`** — `app.db`를 열고 `users`, `sessions` 두 테이블을 자동 생성합니다.
- **`internal/auth/`** — register/login/logout/me HTTP 핸들러(`handler.go`)와 bcrypt 비밀번호를 사용하는 사용자/세션 CRUD(`store.go`). 미들웨어는 두 종류: `Require()`는 HTML 페이지를 리다이렉트, `RequireAPI()`는 JSON 401을 반환합니다.
- **`internal/signaling/hub.go`** — 사용자명 기반 WebSocket 허브. WebRTC 핸드셰이크(invite → offer → answer → ice-candidate)를 위해 JSON 봉투(`{type, to, from, payload}`)를 클라이언트 간 라우팅합니다. 접속/해제 시 온라인 사용자 목록을 브로드캐스트합니다.

### HTTP endpoints

```
GET  /           → index.html (로그인/회원가입)
GET  /chat       → chat.html (인증 필요)
GET  /ws         → WebSocket 업그레이드 (인증 필요)
POST /api/register, /api/login, /api/logout, GET /api/me
GET  /css/*, /js/*  → web/ 의 정적 파일
```

### Frontend (`web/`)

빌드 도구 없이 순수 JS로 작성되었습니다. 주요 파일:
- `js/signaling.js` — WebSocket 클라이언트, 시그널링 봉투 송수신
- `js/webrtc.js` — `RTCPeerConnection` + DataChannel 설정, Google STUN 서버 사용
- `js/chat.js` — UI 컨트롤러(메시지 렌더링, 사용자 목록)
- `js/auth.js` — 로그인/회원가입 폼 로직

### Dependencies

- `github.com/gorilla/websocket` — WebSocket 업그레이드
- `modernc.org/sqlite` — CGO 없는 순수 Go SQLite 드라이버
- `golang.org/x/crypto/bcrypt` — 비밀번호 해싱
