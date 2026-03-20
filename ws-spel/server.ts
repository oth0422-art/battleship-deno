type Coord = { x: number; y: number };
type Ship = Coord[];

type Player = {
  socket: WebSocket;
  room?: Room;
  index?: number;
};

type Room = {
  players: Player[];
  ships: (Ship[] | null)[];
  hitCells: Set<string>[];
  turn: number;
};

const rooms: Room[] = [];

function createRoom(): Room {
  const room: Room = {
    players: [],
    ships: [null, null],
    hitCells: [new Set(), new Set()],
    turn: 0,
  };
  rooms.push(room);
  return room;
}

function findRoom(): Room {
  return rooms.find(r => r.players.length < 2) ?? createRoom();
}

function cellToKey(x: number, y: number): string {
  return `${x},${y}`;
}

function isShipSunk(ship: Ship, hitCells: Set<string>): boolean {
  return ship.every(cell => hitCells.has(cellToKey(cell.x, cell.y)));
}

Deno.serve((req: Request) => {
  const { pathname } = new URL(req.url);

  // WebSocket endpoint
  if (pathname === "/ws") {
    const { socket, response } = Deno.upgradeWebSocket(req);
    const player: Player = { socket };

    const room = findRoom();
    const index = room.players.length;

    player.room = room;
    player.index = index;
    room.players.push(player);

    socket.onopen = () => {
      socket.send(JSON.stringify({ type: "joined", player: index }));

      if (room.players.length === 2) {
        room.players.forEach(p =>
          p.socket.send(JSON.stringify({ type: "startPlace" }))
        );
      }
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      const room = player.room!;
      const me = player.index!;
      const opponent = me === 0 ? 1 : 0;

      // Spelare placerar skepp
      if (data.type === "place") {
        room.ships[me] = data.ships;

        if (room.ships[0] && room.ships[1]) {
          room.players.forEach(p =>
            p.socket.send(JSON.stringify({
              type: "startGame",
              turn: room.turn
            }))
          );
        }
      }

      // Skjuta
      if (data.type === "fire") {
        if (room.turn !== me) return;

        const { x, y } = data;
        const enemies = room.ships[opponent]!;
        const enemyHitCells = room.hitCells[opponent];

        const cellKey = cellToKey(x, y);
        if (enemyHitCells.has(cellKey)) return;

        let hit = false;
        let sunkShip: number | null = null;

        for (let i = 0; i < enemies.length; i++) {
          const ship = enemies[i];

          if (ship.find(c => c.x === x && c.y === y)) {
            hit = true;
            enemyHitCells.add(cellKey);

            if (isShipSunk(ship, enemyHitCells)) {
              sunkShip = i;
            }
            break;
          }
        }

        if (!hit) {
          enemyHitCells.add(cellKey);
        }

        const allSunk = enemies.every(ship =>
          isShipSunk(ship, enemyHitCells)
        );

        if (allSunk) {
          room.players.forEach(p =>
            p.socket.send(JSON.stringify({
              type: "gameOver",
              winner: me
            }))
          );
          return;
        }

        if (!hit) {
          room.turn = opponent;
        }

        room.players.forEach(p =>
          p.socket.send(JSON.stringify({
            type: "result",
            x,
            y,
            by: me,
            hit,
            sunkShip,
            nextTurn: room.turn
          }))
        );
      }
    };

    socket.onclose = () => {
      if (!player.room) return;

      player.room.players.forEach(p => {
        if (p !== player) {
          p.socket.send(JSON.stringify({ type: "opponentLeft" }));
        }
      });
    };

    return response;
  }

  // Default route (för test i browser)
  return new Response("Battleship server is running 🚢");
});