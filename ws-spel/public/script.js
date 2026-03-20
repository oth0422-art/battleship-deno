const ws = new WebSocket('ws://localhost:8000/ws');

let player = null;
let myTurn = false;
let myShips = [];
let placedShips = [];
let gameStarted = false;

const SHIP_TYPES = [
    { name: 'Carrier', size: 4, shape: true },
    { name: 'Cruiser', size: 3 },
    { name: 'Destroyer', size: 3 },
    { name: 'Submarine', size: 2 },
    { name: 'Patrol Boat', size: 2 }
];

const BATTLESHIP_SHAPES = [
    [[0,0], [1,0], [0,1], [0,2]],
    [[0,0], [0,1], [1,1], [2,1]], 
    [[0,2], [1,2], [1,1], [1,0]],
    [[2,0], [2,1], [1,1], [0,1]]
];

let currentShipIndex = 0;
let currentRotation = 0;

const statusDiv = document.getElementById('status');
const gameArea = document.getElementById('gameArea');
const myBoard = document.getElementById('myBoard');
const enemyBoard = document.getElementById('enemyBoard');
const shipPlacement = document.getElementById('shipPlacement');
const gameControls = document.getElementById('gameControls');
const currentShipSpan = document.getElementById('currentShip');
const donePlacing = document.getElementById('donePlacing');
const undoPlacement = document.getElementById('undoPlacement');
const rotationHint = document.getElementById('rotationHint');
const directionRadios = document.querySelectorAll('input[name="direction"]');

const turnMessage = gameControls.querySelector('h3');

function createBoard(boardElement) {
    const table = document.createElement('table');
    table.classList.add('board-table');

    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    const emptyTh = document.createElement('th');
    headerRow.appendChild(emptyTh);
    for (let x = 0; x < 10; x++) {
        const th = document.createElement('th');
        th.textContent = String.fromCharCode(65 + x);
        headerRow.appendChild(th);
    }
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (let y = 0; y < 10; y++) {
        const row = document.createElement('tr');
        
        const rowTh = document.createElement('th');
        rowTh.textContent = (y + 1).toString();
        row.appendChild(rowTh);
        
        for (let x = 0; x < 10; x++) {
            const cell = document.createElement('td');
            cell.dataset.x = x;
            cell.dataset.y = y;
            row.appendChild(cell);
        }
        tbody.appendChild(row);
    }
    table.appendChild(tbody);
    boardElement.appendChild(table);
}

createBoard(myBoard);
createBoard(enemyBoard);

function getShipCells(startX, startY, shipIndex, isHorizontal, rotation = 0) {
    const ship = SHIP_TYPES[shipIndex];
    const cells = [];
    
    if (ship.shape) {
        const shape = BATTLESHIP_SHAPES[rotation];
        for (let coord of shape) {
            const x = startX + coord[0];
            const y = startY + coord[1];
            
            if (x < 0 || x >= 10 || y < 0 || y >= 10) {
                return null;
            }
            cells.push({ x, y });
        }
        return cells;
    }
    
    const size = ship.size;
    for (let i = 0; i < size; i++) {
        const x = isHorizontal ? startX + i : startX;
        const y = isHorizontal ? startY : startY + i;
        
        if (x < 0 || x >= 10 || y < 0 || y >= 10) {
            return null;
        }
        cells.push({ x, y });
    }
    return cells;
}

function shipOverlaps(newShip) {
    for (let placedShip of placedShips) {
        for (let cell1 of newShip) {
            for (let cell2 of placedShip) {
                if (cell1.x === cell2.x && cell1.y === cell2.y) {
                    return true;
                }
            }
        }
    }
    return false;
}

function clearPreview() {
    const cells = myBoard.querySelectorAll('td');
    cells.forEach(cell => {
        cell.classList.remove('preview', 'invalid');
        cell.style.opacity = '1';
    });
}

function showPreview(startX, startY, shipIndex, isHorizontal, rotation = 0) {
    clearPreview();
    const cells = getShipCells(startX, startY, shipIndex, isHorizontal, rotation);
    if (!cells || cells.length === 0) return;
    
    const overlaps = shipOverlaps(cells);
    cells.forEach(coord => {
        const cell = myBoard.querySelector(`[data-x="${coord.x}"][data-y="${coord.y}"]`);
        if (cell) {
            cell.classList.add('preview');
            if (overlaps) {
                cell.classList.add('invalid');
            }
        }
    });
}

myBoard.addEventListener('mousemove', (e) => {
    if (gameStarted || currentShipIndex >= SHIP_TYPES.length) return;
    
    const cell = e.target;
    if (cell.tagName !== 'TD') return;
    
    const x = parseInt(cell.dataset.x);
    const y = parseInt(cell.dataset.y);
    const isHorizontal = document.querySelector('input[name="direction"]:checked').value === 'horizontal';
    
    showPreview(x, y, currentShipIndex, isHorizontal, currentRotation);
});

myBoard.addEventListener('click', (e) => {
    if (gameStarted || currentShipIndex >= SHIP_TYPES.length) return;
    
    const cell = e.target;
    if (cell.tagName !== 'TD') return;
    
    const x = parseInt(cell.dataset.x);
    const y = parseInt(cell.dataset.y);
    const isHorizontal = document.querySelector('input[name="direction"]:checked').value === 'horizontal';
    
    const shipCells = getShipCells(x, y, currentShipIndex, isHorizontal, currentRotation);
    if (!shipCells) {
        alert('Ship goes out of bounds!');
        return;
    }
    
    if (shipOverlaps(shipCells)) {
        alert('Ship overlaps with another!');
        return;
    }
    
    placedShips.push(shipCells);
    shipCells.forEach(coord => {
        const cell = myBoard.querySelector(`[data-x="${coord.x}"][data-y="${coord.y}"]`);
        cell.classList.add('ship', `ship-${currentShipIndex}`);
    });
    
    currentShipIndex++;
    currentRotation = 0;
    clearPreview();
    
    if (currentShipIndex >= SHIP_TYPES.length) {
        currentShipSpan.textContent = 'All ships placed!';
        donePlacing.style.display = 'inline-block';
        rotationHint.style.display = 'none';
    } else {
        const ship = SHIP_TYPES[currentShipIndex];
        currentShipSpan.textContent = `${ship.name} (${ship.size} cells)`;
        rotationHint.style.display = currentShipIndex === 0 ? 'block' : 'none';
    }
});

myBoard.addEventListener('mouseleave', () => {
    clearPreview();
});

document.addEventListener('keydown', (e) => {
    if (gameStarted || currentShipIndex !== 0) return;
    
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        currentRotation = (currentRotation - 1 + 4) % 4;
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        currentRotation = (currentRotation + 1) % 4;
    } else {
        return;
    }
    
    const firstCell = myBoard.querySelector('td');
    if (firstCell) {
        const rect = myBoard.getBoundingClientRect();
        const event = new MouseEvent('mousemove', {
            bubbles: true,
            clientX: firstCell.getBoundingClientRect().left,
            clientY: firstCell.getBoundingClientRect().top
        });
        myBoard.dispatchEvent(event);
    }
});

undoPlacement.addEventListener('click', () => {
    if (currentShipIndex === 0) return;
    
    currentShipIndex--;
    currentRotation = 0;
    const shipToRemove = placedShips.pop();
    
    shipToRemove.forEach(coord => {
        const cell = myBoard.querySelector(`[data-x="${coord.x}"][data-y="${coord.y}"]`);
        cell.classList.remove('ship', `ship-${currentShipIndex}`);
    });
    
    const ship = SHIP_TYPES[currentShipIndex];
    currentShipSpan.textContent = `${ship.name} (${ship.size} cells)`;
    donePlacing.style.display = 'none';
});

donePlacing.addEventListener('click', () => {
    if (currentShipIndex !== SHIP_TYPES.length) {
        alert('Place all ships first!');
        return;
    }
    
    myShips = placedShips;
    
    clearPreview();
    ws.send(JSON.stringify({ type: 'place', ships: myShips }));
    shipPlacement.style.display = 'none';
});

enemyBoard.addEventListener('click', (e) => {
    if (!myTurn || !gameStarted) return;
    const cell = e.target;
    if (cell.tagName !== 'TD') return;
    if (cell.classList.contains('hit') || cell.classList.contains('miss')) return;
    const x = parseInt(cell.dataset.x);
    const y = parseInt(cell.dataset.y);
    ws.send(JSON.stringify({ type: 'fire', x, y }));
});

function updateTurnMessage() {
    turnMessage.textContent = myTurn ? 'Your turn: Click on enemy board to fire' : 'Opponent\'s turn: Wait for enemy to fire';
}

ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    console.log('Server:', msg);

    if (msg.type === 'joined') {
        player = msg.player;
        statusDiv.textContent = `You are player ${player + 1}. Waiting for opponent...`;
    }

    if (msg.type === 'startPlace') {
        gameArea.style.display = 'block';
        shipPlacement.style.display = 'block';
        statusDiv.textContent = 'Place your ships!';
        currentShipSpan.textContent = `${SHIP_TYPES[0].name} (${SHIP_TYPES[0].size} cells)`;
        rotationHint.style.display = 'block';
    }

    if (msg.type === 'startGame') {
        gameStarted = true;
        myTurn = msg.turn === player;
        shipPlacement.style.display = 'none';
        gameControls.style.display = 'block';
        statusDiv.textContent = myTurn ? 'Your turn!' : 'Opponent\'s turn';
        updateTurnMessage();
    }

    if (msg.type === 'result') {
        const board = msg.by === player ? enemyBoard : myBoard;
        const cell = board.querySelector(`[data-x="${msg.x}"][data-y="${msg.y}"]`);
        if (msg.hit) {
            cell.classList.remove('ship');
            cell.classList.add('hit');
        } else {
            cell.classList.add('miss');
        }
        if (msg.sunkShip !== null) {
            const shipName = SHIP_TYPES[msg.sunkShip].name;
            if (msg.by === player) {
                statusDiv.textContent = `You sank the ${shipName}!`;
            } else {
                statusDiv.textContent = `Your ${shipName} was sunk!`;
            }
            setTimeout(() => {
                statusDiv.textContent = myTurn ? 'Your turn!' : 'Opponent\'s turn';
            }, 2000);
        } else {
            statusDiv.textContent = myTurn ? 'Your turn!' : 'Opponent\'s turn';
        }
        myTurn = msg.nextTurn === player;
        updateTurnMessage();
    }

    if (msg.type === 'gameOver') {
        gameStarted = false;
        const won = msg.winner === player;
        statusDiv.textContent = won ? '🎉 YOU WIN! 🎉' : '💔 YOU LOSE! 💔';
        statusDiv.style.color = won ? '#FFD700' : '#FF6B6B';
        statusDiv.style.fontSize = '1.2em';
        statusDiv.style.fontWeight = 'bold';
        statusDiv.style.animation = 'pulse 1s infinite';
        gameControls.style.display = 'none';
        shipPlacement.style.display = 'none';
        
        myBoard.style.pointerEvents = 'none';
        enemyBoard.style.pointerEvents = 'none';
        
        const doneBtn = document.createElement('button');
        doneBtn.textContent = 'New Game';
        doneBtn.style.marginTop = '10px';
        doneBtn.onclick = () => location.reload();
        gameArea.appendChild(doneBtn);
    }

    if (msg.type === 'opponentLeft') {
        statusDiv.textContent = 'Opponent left. Game over.';
    }
};

ws.onopen = () => {
    console.log('WebSocket connected');
    statusDiv.textContent = 'Connected. Waiting for game...';
};

ws.onerror = (error) => {
    console.log('WebSocket error:', error);
    statusDiv.textContent = 'Connection failed. Check server.';
    console.error('WebSocket error:', error);
};

ws.onclose = () => {
    console.log('WebSocket closed');
    statusDiv.textContent = 'Connection closed.';
};
