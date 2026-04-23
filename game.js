// --- Constants and Config ---
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30; // matches CSS

// Tetromino shapes and colors
const SHAPES = {
    I: { matrix: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], color: 'piece-I' },
    J: { matrix: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], color: 'piece-J' },
    L: { matrix: [[0, 0, 1], [1, 1, 1], [0, 0, 0]], color: 'piece-L' },
    O: { matrix: [[1, 1], [1, 1]], color: 'piece-O' },
    S: { matrix: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], color: 'piece-S' },
    T: { matrix: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], color: 'piece-T' },
    Z: { matrix: [[1, 1, 0], [0, 1, 1], [0, 0, 0]], color: 'piece-Z' }
};

const SHAPE_KEYS = Object.keys(SHAPES);

// --- Game Variables ---
let board = [];
let currentPiece = null;
let nextPiece = null;
let score = 0;
let level = 1;
let lines = 0;
let isPaused = false;
let isGameOver = false;
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;
let animationId = null;

// --- DOM Elements ---
const boardEl = document.getElementById('game-board');
const nextBoardEl = document.getElementById('next-piece-board');
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const overlayEl = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayDesc = document.getElementById('overlay-desc');
const startBtn = document.getElementById('start-btn');

// --- Initialization ---
function init() {
    createBoard(boardEl, ROWS, COLS);
    createBoard(nextBoardEl, 4, 4);
    resetGame();

    startBtn.addEventListener('click', startGame);
    document.addEventListener('keydown', handleInput);
}

function createBoard(container, rows, cols) {
    container.innerHTML = '';
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const cell = document.createElement('div');
            cell.classList.add('cell');
            cell.dataset.row = r;
            cell.dataset.col = c;
            container.appendChild(cell);
        }
    }
}

// --- Tetromino Class ---
class Tetromino {
    constructor(type) {
        this.type = type;
        this.matrix = SHAPES[type].matrix;
        this.color = SHAPES[type].color;
        this.row = 0;
        // Start roughly in the middle
        this.col = Math.floor(COLS / 2) - Math.floor(this.matrix[0].length / 2);
    }
}

function getRandomPiece() {
    const type = SHAPE_KEYS[Math.floor(Math.random() * SHAPE_KEYS.length)];
    return new Tetromino(type);
}

function resetGame() {
    // Empty board (ROWS x COLS filled with null)
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    score = 0;
    level = 1;
    lines = 0;
    dropInterval = 1000;
    updateStats();

    currentPiece = getRandomPiece();
    nextPiece = getRandomPiece();

    draw();
}

function startGame() {
    overlayEl.classList.add('hidden');
    isPaused = false;
    isGameOver = false;
    resetGame();
    lastTime = performance.now();
    cancelAnimationFrame(animationId);
    update();
}

function pauseGame() {
    if (isGameOver) return;
    isPaused = !isPaused;
    if (isPaused) {
        cancelAnimationFrame(animationId);
        showOverlay('PAUSED', 'Press P to Resume');
    } else {
        overlayEl.classList.add('hidden');
        lastTime = performance.now();
        update();
    }
}

function gameOver() {
    isGameOver = true;
    cancelAnimationFrame(animationId);
    showOverlay('GAME OVER', `Final Score: ${score}`);
    startBtn.textContent = 'PLAY AGAIN';
}

function showOverlay(title, desc) {
    overlayTitle.textContent = title;
    overlayDesc.textContent = desc;
    overlayEl.classList.remove('hidden');
}

// --- Game Logic ---
function update(time = 0) {
    if (isPaused || isGameOver) return;

    const deltaTime = time - lastTime;
    lastTime = time;
    dropCounter += deltaTime;

    if (dropCounter > dropInterval) {
        moveDown();
        dropCounter = 0;
    }

    draw();
    animationId = requestAnimationFrame(update);
}

function moveDown() {
    currentPiece.row++;
    if (hasCollision()) {
        currentPiece.row--; // Move back
        mergePiece();
        clearLines();
        spawnNextPiece();
    }
    dropCounter = 0;
}

function moveLeft() {
    currentPiece.col--;
    if (hasCollision()) currentPiece.col++;
}

function moveRight() {
    currentPiece.col++;
    if (hasCollision()) currentPiece.col--;
}

function rotate() {
    const originalMatrix = currentPiece.matrix;
    // Transpose and reverse rows (Clockwise rotation)
    const newMatrix = currentPiece.matrix[0].map((_, i) =>
        currentPiece.matrix.map(row => row[i]).reverse()
    );

    currentPiece.matrix = newMatrix;
    // Wall kick logic (very basic: push back if colliding)
    if (hasCollision()) {
        currentPiece.matrix = originalMatrix; // Revert if rotation fails
    }
}

function hardDrop() {
    while (!hasCollision()) {
        currentPiece.row++;
    }
    currentPiece.row--;
    mergePiece();
    clearLines();
    spawnNextPiece();
    dropCounter = 0;
}

function hasCollision() {
    for (let r = 0; r < currentPiece.matrix.length; r++) {
        for (let c = 0; c < currentPiece.matrix[r].length; c++) {
            if (!currentPiece.matrix[r][c]) continue; // Empty part of matrix

            const boardR = currentPiece.row + r;
            const boardC = currentPiece.col + c;

            // Check boundaries
            if (boardR >= ROWS || boardC < 0 || boardC >= COLS) return true;
            // Check existing blocks on board
            if (boardR >= 0 && board[boardR][boardC] !== null) return true;
        }
    }
    return false;
}

function mergePiece() {
    for (let r = 0; r < currentPiece.matrix.length; r++) {
        for (let c = 0; c < currentPiece.matrix[r].length; c++) {
            if (currentPiece.matrix[r][c]) {
                const boardR = currentPiece.row + r;
                const boardC = currentPiece.col + c;
                if (boardR >= 0 && boardR < ROWS && boardC >= 0 && boardC < COLS) {
                    board[boardR][boardC] = currentPiece.color;
                }
            }
        }
    }
}

function spawnNextPiece() {
    currentPiece = nextPiece;
    nextPiece = getRandomPiece();

    // Check game over
    if (hasCollision()) {
        gameOver();
    }
}

function clearLines() {
    let linesCleared = 0;

    outer: for (let r = ROWS - 1; r >= 0; r--) {
        for (let c = 0; c < COLS; c++) {
            if (board[r][c] === null) continue outer; // Found an empty spot, not full
        }

        // This row is full!
        // Apply animation class (will implement timeout logic later for visual delay)
        const rowCells = Array.from(boardEl.children).filter(cell => parseInt(cell.dataset.row) === r);
        rowCells.forEach(cell => cell.classList.add('clear-anim'));

        board.splice(r, 1);
        board.unshift(Array(COLS).fill(null));
        linesCleared++;
        r++; // Check same row index again because we shifted down
    }

    if (linesCleared > 0) {
        lines += linesCleared;

        // Simple scoring
        const scores = [0, 40, 100, 300, 1200];
        score += scores[linesCleared] * level;

        // Level up every 10 lines
        level = Math.floor(lines / 10) + 1;
        dropInterval = Math.max(100, 1000 - (level - 1) * 100);

        updateStats();
    }
}

function updateStats() {
    scoreEl.textContent = score;
    levelEl.textContent = level;
    linesEl.textContent = lines;
}

// --- Input Handling ---
function handleInput(e) {
    if (isGameOver) return;

    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        pauseGame();
        return;
    }

    if (isPaused) return;

    switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
            moveLeft();
            draw();
            break;
        case 'ArrowRight':
        case 'd':
        case 'D':
            moveRight();
            draw();
            break;
        case 'ArrowDown':
        case 's':
        case 'S':
            moveDown();
            draw();
            break;
        case 'ArrowUp':
        case 'w':
        case 'W':
            rotate();
            draw();
            break;
        case ' ':
            hardDrop();
            draw();
            break;
    }
}

// --- Rendering ---
function draw() {
    // 1. Clear both boards
    const cells = boardEl.children;
    for (let i = 0; i < cells.length; i++) {
        cells[i].className = 'cell'; // remove all piece classes
    }

    const nextCells = nextBoardEl.children;
    for (let i = 0; i < nextCells.length; i++) {
        nextCells[i].className = 'cell';
    }

    // 2. Draw static board
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (board[r][c]) {
                const index = r * COLS + c;
                cells[index].classList.add(board[r][c]);
            }
        }
    }

    // 3. Draw Ghost Piece (Preview of drop)
    if (currentPiece && !isGameOver) {
        drawGhostPiece(cells);
        // 4. Draw current piece
        drawPiece(currentPiece, cells, COLS);
    }

    // 5. Draw next piece
    if (nextPiece) {
        // Center the next piece in 4x4 box
        const offsetX = Math.floor((4 - nextPiece.matrix[0].length) / 2);
        const offsetY = Math.floor((4 - nextPiece.matrix.length) / 2);

        for (let r = 0; r < nextPiece.matrix.length; r++) {
            for (let c = 0; c < nextPiece.matrix[r].length; c++) {
                if (nextPiece.matrix[r][c]) {
                    const index = (r + offsetY) * 4 + (c + offsetX);
                    if (index >= 0 && index < 16) {
                        nextCells[index].classList.add(nextPiece.color);
                    }
                }
            }
        }
    }
}

function drawPiece(piece, cells, cols) {
    for (let r = 0; r < piece.matrix.length; r++) {
        for (let c = 0; c < piece.matrix[r].length; c++) {
            if (piece.matrix[r][c]) {
                const boardR = piece.row + r;
                const boardC = piece.col + c;
                if (boardR >= 0 && boardR < ROWS && boardC >= 0 && boardC < COLS) {
                    const index = boardR * cols + boardC;
                    cells[index].classList.add(piece.color);
                }
            }
        }
    }
}

function drawGhostPiece(cells) {
    let ghostR = currentPiece.row;

    // Simulate hard drop to find ghost position
    while (true) {
        ghostR++;
        let collision = false;
        for (let r = 0; r < currentPiece.matrix.length; r++) {
            for (let c = 0; c < currentPiece.matrix[r].length; c++) {
                if (!currentPiece.matrix[r][c]) continue;
                const br = ghostR + r;
                const bc = currentPiece.col + c;
                if (br >= ROWS || bc < 0 || bc >= COLS || (br >= 0 && board[br][bc])) {
                    collision = true;
                    break;
                }
            }
            if (collision) break;
        }
        if (collision) {
            ghostR--;
            break;
        }
    }

    // Draw ghost
    for (let r = 0; r < currentPiece.matrix.length; r++) {
        for (let c = 0; c < currentPiece.matrix[r].length; c++) {
            if (currentPiece.matrix[r][c]) {
                const boardR = ghostR + r;
                const boardC = currentPiece.col + c;
                if (boardR >= 0 && boardR < ROWS && boardC >= 0 && boardC < COLS) {
                    const index = boardR * COLS + boardC;
                    cells[index].classList.add('piece-ghost');
                }
            }
        }
    }
}

// Start app
init();
