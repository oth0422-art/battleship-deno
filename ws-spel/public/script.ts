const ws = new WebSocket("wss://din-app.deno.dev/ws");



let player: number | null = null;
let myTurn = false;

ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);

  console.log("Server:", msg);

  if (msg.type === "joined") {
    player = msg.player;
  }

  if (msg.type === "startGame") {
    myTurn = msg.turn === player;
  }
};

export function fire(x: number, y: number) {
  if (!myTurn) return;

  ws.send(JSON.stringify({
    type: "fire",
    x,
    y
  }));
}