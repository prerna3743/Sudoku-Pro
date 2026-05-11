const boardContainer = document.getElementById('sudoku-board');
const numpad = document.getElementById('numpad');
const mistakesDisplay = document.getElementById('mistakes');
const timerDisplay = document.getElementById('timer');
const difficultySelect = document.getElementById('difficulty');
const btnNewGame = document.getElementById('btn-new-game');
const btnErase = document.getElementById('btn-erase');
const btnHint = document.getElementById('btn-hint');
const overlay = document.getElementById('game-overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMessage = document.getElementById('overlay-message');
const overlayBtn = document.getElementById('overlay-btn');

let solution = [];
let puzzle = [];
let selectedCell = null;
let mistakes = 0;
const MAX_MISTAKES = 3;
let timer;
let seconds = 0;
let gameActive = false;

const DIFFICULTIES = {
    easy: 35, // missing cells
    medium: 45,
    hard: 55
};

// --- Sudoku Generator Logic ---

class SudokuGenerator {
    constructor() {
        this.grid = Array.from({ length: 9 }, () => Array(9).fill(0));
    }

    // Helper to get a random number 1-9
    randomNum() {
        return Math.floor(Math.random() * 9) + 1;
    }

    // Check if it's safe to put 'num' in grid[row][col]
    isSafe(row, col, num) {
        // Check row
        for (let x = 0; x < 9; x++) {
            if (this.grid[row][x] === num) return false;
        }
        // Check col
        for (let x = 0; x < 9; x++) {
            if (this.grid[x][col] === num) return false;
        }
        // Check 3x3 block
        let startRow = row - row % 3;
        let startCol = col - col % 3;
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
                if (this.grid[i + startRow][j + startCol] === num) return false;
            }
        }
        return true;
    }

    // Fill the diagonal 3x3 matrices
    fillDiagonal() {
        for (let i = 0; i < 9; i = i + 3) {
            this.fillBox(i, i);
        }
    }

    // Fill a 3x3 matrix
    fillBox(rowStart, colStart) {
        let num;
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
                do {
                    num = this.randomNum();
                } while (!this.isSafe(rowStart, colStart, num)); // Since diagonal boxes are independent, we just need to ensure no duplicates in the 3x3
                // Wait, the standard isSafe checks the whole row/col. But for diagonal boxes at the START, the rest of the board is empty.
                // Actually, a simpler way for an empty box is just shuffling 1-9.
            }
        }
    }
    
    // Better way to fill a box with 1-9
    fillBoxRandomly(rowStart, colStart) {
        let nums = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        // Shuffle
        for (let i = nums.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [nums[i], nums[j]] = [nums[j], nums[i]];
        }
        let count = 0;
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
                this.grid[rowStart + i][colStart + j] = nums[count++];
            }
        }
    }

    fillDiagonalBlocks() {
        for(let i = 0; i < 9; i+=3) {
            this.fillBoxRandomly(i, i);
        }
    }

    // A recursive function to fill remaining matrix
    fillRemaining(i, j) {
        if (j >= 9 && i < 8) {
            i = i + 1;
            j = 0;
        }
        if (i >= 9 && j >= 9) return true;
        if (i < 3) {
            if (j < 3) j = 3;
        } else if (i < 6) {
            if (j === Math.floor(i / 3) * 3) j += 3;
        } else {
            if (j === 6) {
                i = i + 1;
                j = 0;
                if (i >= 9) return true;
            }
        }

        for (let num = 1; num <= 9; num++) {
            if (this.isSafe(i, j, num)) {
                this.grid[i][j] = num;
                if (this.fillRemaining(i, j + 1)) return true;
                this.grid[i][j] = 0;
            }
        }
        return false;
    }

    // Remove K digits
    removeKDigits(k) {
        let count = k;
        while (count !== 0) {
            let cellId = Math.floor(Math.random() * 81);
            let i = Math.floor(cellId / 9);
            let j = cellId % 9;
            if (this.grid[i][j] !== 0) {
                count--;
                this.grid[i][j] = 0;
            }
        }
    }

    generate(difficulty) {
        this.grid = Array.from({ length: 9 }, () => Array(9).fill(0));
        this.fillDiagonalBlocks();
        this.fillRemaining(0, 3);
        
        // Deep copy solution
        const fullSolution = this.grid.map(row => [...row]);
        
        this.removeKDigits(DIFFICULTIES[difficulty]);
        
        return {
            puzzle: this.grid,
            solution: fullSolution
        };
    }
}

// --- Game Initialization ---

function initGame() {
    // Reset state
    mistakes = 0;
    seconds = 0;
    selectedCell = null;
    gameActive = true;
    updateMistakesDisplay();
    updateTimerDisplay();
    clearInterval(timer);
    timer = setInterval(incrementTimer, 1000);
    overlay.classList.add('hidden');

    const diff = difficultySelect.value;
    const gen = new SudokuGenerator();
    const data = gen.generate(diff);
    
    solution = data.solution;
    puzzle = data.puzzle;

    renderBoard();
}

function renderBoard() {
    boardContainer.innerHTML = '';
    
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const cell = document.createElement('div');
            cell.classList.add('cell');
            cell.dataset.row = r;
            cell.dataset.col = c;
            
            const val = puzzle[r][c];
            if (val !== 0) {
                cell.textContent = val;
                cell.dataset.given = 'true';
            } else {
                cell.dataset.given = 'false';
            }

            cell.addEventListener('click', () => selectCell(r, c, cell));
            boardContainer.appendChild(cell);
        }
    }
}

// --- Interaction Logic ---

function selectCell(r, c, cellElement) {
    if (!gameActive) return;
    
    // Deselect old
    document.querySelectorAll('.cell').forEach(el => {
        el.classList.remove('selected', 'highlighted', 'same-number');
    });

    selectedCell = { r, c, element: cellElement };
    
    // Highlight logic
    cellElement.classList.add('selected');
    
    const currentValue = cellElement.textContent;

    document.querySelectorAll('.cell').forEach(el => {
        const elR = parseInt(el.dataset.row);
        const elC = parseInt(el.dataset.col);
        
        // Highlight row, col, block
        if (elR === r || elC === c || 
           (Math.floor(elR / 3) === Math.floor(r / 3) && Math.floor(elC / 3) === Math.floor(c / 3))) {
            if (el !== cellElement) {
                el.classList.add('highlighted');
            }
        }

        // Highlight same numbers
        if (currentValue && el.textContent === currentValue && el !== cellElement) {
            el.classList.add('same-number');
        }
    });
}

function inputNumber(num) {
    if (!selectedCell || !gameActive) return;
    
    const { r, c, element } = selectedCell;
    
    if (element.dataset.given === 'true') return;

    if (num === solution[r][c]) {
        // Correct
        element.textContent = num;
        element.classList.add('user-input');
        puzzle[r][c] = num;
        
        // Re-select to update highlights
        selectCell(r, c, element);
        
        checkWin();
    } else {
        // Incorrect
        mistakes++;
        updateMistakesDisplay();
        
        element.classList.add('error');
        setTimeout(() => {
            element.classList.remove('error');
        }, 400);

        if (mistakes >= MAX_MISTAKES) {
            gameOver(false);
        }
    }
}

function eraseCell() {
    if (!selectedCell || !gameActive) return;
    const { r, c, element } = selectedCell;
    if (element.dataset.given === 'true') return;
    
    element.textContent = '';
    element.classList.remove('user-input');
    puzzle[r][c] = 0;
    selectCell(r, c, element); // update highlights
}

function giveHint() {
    if (!selectedCell || !gameActive) return;
    const { r, c, element } = selectedCell;
    if (element.dataset.given === 'true' || puzzle[r][c] !== 0) return;
    
    const correctVal = solution[r][c];
    inputNumber(correctVal);
}

// --- Utilities & State ---

function incrementTimer() {
    seconds++;
    updateTimerDisplay();
}

function updateTimerDisplay() {
    const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    timerDisplay.textContent = `${mins}:${secs}`;
}

function updateMistakesDisplay() {
    mistakesDisplay.textContent = `${mistakes}/${MAX_MISTAKES}`;
}

function checkWin() {
    let isFull = true;
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (puzzle[r][c] === 0) {
                isFull = false;
                break;
            }
        }
    }
    if (isFull) {
        gameOver(true);
    }
}

function gameOver(isWin) {
    gameActive = false;
    clearInterval(timer);
    
    overlay.classList.remove('hidden');
    if (isWin) {
        overlayTitle.textContent = 'You Win!';
        overlayMessage.textContent = `Completed in ${timerDisplay.textContent} with ${mistakes} mistakes.`;
        overlayTitle.style.color = 'var(--success-color)';
    } else {
        overlayTitle.textContent = 'Game Over';
        overlayMessage.textContent = 'You made 3 mistakes.';
        overlayTitle.style.color = 'var(--error-color)';
    }
}

// --- Event Listeners ---

btnNewGame.addEventListener('click', initGame);
difficultySelect.addEventListener('change', initGame);
overlayBtn.addEventListener('click', initGame);
btnErase.addEventListener('click', eraseCell);
btnHint.addEventListener('click', giveHint);

// Numpad listener
document.querySelectorAll('.num-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        inputNumber(parseInt(btn.textContent));
    });
});

// Keyboard listener
window.addEventListener('keydown', (e) => {
    if (!gameActive) return;
    
    if (e.key >= '1' && e.key <= '9') {
        inputNumber(parseInt(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
        eraseCell();
    } else if (e.key.startsWith('Arrow') && selectedCell) {
        let { r, c } = selectedCell;
        if (e.key === 'ArrowUp') r = Math.max(0, r - 1);
        if (e.key === 'ArrowDown') r = Math.min(8, r + 1);
        if (e.key === 'ArrowLeft') c = Math.max(0, c - 1);
        if (e.key === 'ArrowRight') c = Math.min(8, c + 1);
        
        // Find new cell element
        const newCellEl = document.querySelector(`.cell[data-row="${r}"][data-col="${c}"]`);
        selectCell(r, c, newCellEl);
    }
});

// Start initial game
initGame();
