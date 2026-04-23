package main

import (
	"log"
	"net/http"
	"os"

	"p2p_chatting/internal/auth"
	"p2p_chatting/internal/db"
	"p2p_chatting/internal/signaling"
)

func main() {
	conn, err := db.Open("app.db")
	if err != nil {
		log.Fatalf("db open: %v", err)
	}
	defer conn.Close()

	store := auth.NewStore(conn)
	authH := &auth.Handler{Store: store}
	hub := signaling.NewHub()

	mux := http.NewServeMux()

	// API
	mux.HandleFunc("POST /api/register", authH.Register)
	mux.HandleFunc("POST /api/login", authH.Login)
	mux.HandleFunc("POST /api/logout", authH.Logout)
	mux.Handle("GET /api/me", authH.RequireAPI(http.HandlerFunc(authH.Me)))

	// WS signaling (auth required)
	mux.Handle("GET /ws", authH.RequireAPI(http.HandlerFunc(hub.ServeWS)))

	// Pages
	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		if auth.UserFrom(r.Context()) != nil {
			http.Redirect(w, r, "/chat", http.StatusFound)
			return
		}
		http.ServeFile(w, r, "web/index.html")
	})
	mux.Handle("GET /chat", authH.Require(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "web/chat.html")
	})))

	// Static assets
	mux.Handle("GET /css/", http.StripPrefix("/css/", http.FileServer(http.Dir("web/css"))))
	mux.Handle("GET /js/", http.StripPrefix("/js/", http.FileServer(http.Dir("web/js"))))

	handler := authH.Middleware(mux)

	addr := os.Getenv("ADDR")
	if addr == "" {
		addr = ":8080"
	}
	log.Printf("listening on %s", addr)
	if err := http.ListenAndServe(addr, handler); err != nil {
		log.Fatal(err)
	}
}
