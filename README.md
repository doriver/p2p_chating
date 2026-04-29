# P2P 1대1채팅 
* Claude Code를 이용해 만든 아주 작은 toy프로젝트

## 소프트웨어 정보
* 주요기능 : 회원/인증 , p2p 1:1 채팅
* 기술스택 : Vanilla JS + Go + WebRTC DataChannel + SQLite

 <img width= 70%; alt="image" src="demo/view.png" />

 ### Go
* 프레임워크를 사용하지않고, 라이브러리 net/http로 간단히 HTTP서버를 구현
* 사용자 간 WebRTC DataChannel 피어 연결을 중개하는 Go HTTP 서버

 ### WebRTC
* 브라우저가 제공하는 RTCPeerConnection 사용
* ICE(Interactive Connectivity Establishment)서버로 Google STUN 서버 사용


 