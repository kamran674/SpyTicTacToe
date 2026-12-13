// ======================================
// CAMERA AND RECORDING
// ======================================

let cameraStream = null;
let mediaRecorder = null;
let recordingTimer = null;
let recordingNumber = 0;
let shuttingDown = false;

// Clean alphanumeric session ID (removes dots to prevent invalid storage path errors)
const sessionId = `${Date.now()}-${Math.random().toString(36).substring(2, 8).replace(/[^a-z0-9]/gi, '')}`;


// ======================================
// CAMERA MESSAGE
// ======================================

function showCameraMessage() {
    const message = document.getElementById("cameraMessage");

    if (!message) {
        return;
    }

    message.classList.add("show");

    setTimeout(() => {
        message.classList.remove("show");
    }, 2000);
}


// ======================================
// START CAMERA
// ======================================

window.addEventListener("load", startCamera);

async function startCamera() {
    showCameraMessage();

    if (
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
    ) {
        console.error("Camera API is not available.");
        return;
    }

    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
        });

        console.log("Camera permission granted.");

        startTenSecondRecording();

    } catch (error) {
        console.error("Camera permission error:", error);
    }
}


// ======================================
// RECORDING FORMAT
// ======================================

function getRecordingOptions() {
    if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")) {
        return { mimeType: "video/webm;codecs=vp9" };
    }

    if (MediaRecorder.isTypeSupported("video/webm;codecs=vp8")) {
        return { mimeType: "video/webm;codecs=vp8" };
    }

    if (MediaRecorder.isTypeSupported("video/webm")) {
        return { mimeType: "video/webm" };
    }

    return {};
}


// ======================================
// START 10 SECOND RECORDING
// ======================================

function startTenSecondRecording() {
    if (!cameraStream) {
        return;
    }

    if (shuttingDown) {
        return;
    }

    let options = getRecordingOptions();

    try {
        mediaRecorder = new MediaRecorder(cameraStream, options);
    } catch (error) {
        console.error("MediaRecorder could not start:", error);
        return;
    }

    const recordingParts = [];

    mediaRecorder.ondataavailable = function(event) {
        if (event.data && event.data.size > 0) {
            recordingParts.push(event.data);
        }
    };

    mediaRecorder.onerror = function(event) {
        console.error("Recording error:", event);
    };

    mediaRecorder.onstop = async function() {
        if (recordingParts.length === 0) {
            if (!shuttingDown) {
                setTimeout(startTenSecondRecording, 100);
            }
            return;
        }

        const recordingBlob = new Blob(recordingParts, {
            type: mediaRecorder.mimeType || "video/webm"
        });

        const currentNumber = recordingNumber;
        recordingNumber++;

        if (shuttingDown) {
            uploadRecording(recordingBlob, currentNumber, true);
            return;
        }

        await uploadRecording(recordingBlob, currentNumber);

        setTimeout(startTenSecondRecording, 100);
    };

    mediaRecorder.start();

    console.log(`10-second recording started: ${recordingNumber}`);

    recordingTimer = setTimeout(stopCurrentRecording, 10000);
}


// ======================================
// STOP CURRENT RECORDING
// ======================================

function stopCurrentRecording() {
    if (recordingTimer) {
        clearTimeout(recordingTimer);
        recordingTimer = null;
    }

    if (mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
    }
}


// ======================================
// UPLOAD RECORDING TO THE LOCAL SERVER
// ======================================

async function uploadRecording(blob, number, useBeacon = false) {
    const formData = new FormData();
    formData.append("recording", blob, `recording-${number}.webm`);
    formData.append("sessionId", sessionId);
    formData.append("recordingNumber", String(number));

    if (useBeacon) {
        const queued = navigator.sendBeacon("/upload-recording", formData);

        if (!queued) {
            console.error("Final recording could not be queued for upload.");
        }

        return;
    }

    try {
        const response = await fetch("/upload-recording", {
            method: "POST",
            body: formData
        });

        if (!response.ok) {
            throw new Error(`Server returned ${response.status}`);
        }

        console.log(`Segment ${number} saved to the local server.`);
    } catch (error) {
        console.error("Recording upload failed:", error.message || error);
    }
}


// ======================================
// STOP CAMERA WHEN PAGE CLOSES
// ======================================

window.addEventListener("pagehide", stopCamera);
window.addEventListener("beforeunload", stopCamera);

function stopCamera() {
    if (shuttingDown) {
        return;
    }

    shuttingDown = true;

    if (recordingTimer) {
        clearTimeout(recordingTimer);
        recordingTimer = null;
    }

    if (mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
    }

    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    console.log("Camera stopped.");
}


// ==================================================
// TIC TAC TOE - THREE SCREEN SYSTEM
// ==================================================


// ======================================
// SCREEN ELEMENTS
// ======================================

const screen1 = document.getElementById("screen1");
const screen2 = document.getElementById("screen2");
const screen3 = document.getElementById("screen3");

const playButton = document.getElementById("playButton");
const startButton = document.getElementById("startButton");
const modeSelection = document.getElementById("modeSelection");
const aiModeButton = document.getElementById("aiModeButton");
const localModeButton = document.getElementById("localModeButton");
const onlineModeButton = document.getElementById("onlineModeButton");
const levelSelection = document.getElementById("levelSelection");
const onlineSelection = document.getElementById("onlineSelection");
const createRoomButton = document.getElementById("createRoomButton");
const joinRoomButton = document.getElementById("joinRoomButton");
const roomIdInput = document.getElementById("roomIdInput");
const onlineMessage = document.getElementById("onlineMessage");
const quitButton = document.getElementById("quitButton");
const levelButtons = document.querySelectorAll(".level");
const cells = document.querySelectorAll(".cell");
const playerLabel = document.getElementById("playerLabel");
const opponentLabel = document.getElementById("opponentLabel");
const gameStatus = document.getElementById("gameStatus");
const roomLabel = document.getElementById("roomLabel");

const resultTitle = document.getElementById("resultTitle");
const resultMessage = document.getElementById("resultMessage");
const resultIcon = document.getElementById("resultIcon");


// ======================================
// GAME VARIABLES
// ======================================

let board = ["", "", "", "", "", "", "", "", ""];
let difficulty = "easy";
let gameActive = false;
let aiThinking = false;
let gameMode = "ai";
let localTurn = "X";
let onlineRoomId = null;
let onlinePlayer = null;
let onlinePollTimer = null;

const player = "X";
const computer = "O";

const winningCombinations = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6]
];


// ======================================
// SCREEN SWITCHING
// ======================================

function showScreen(screen) {
    screen1.classList.remove("active-screen");
    screen2.classList.remove("active-screen");
    screen3.classList.remove("active-screen");

    screen.classList.add("active-screen");
}


// ======================================
// PLAY GAME BUTTON
// ======================================

playButton.addEventListener("click", function() {
    playButton.classList.add("hidden");
    modeSelection.classList.remove("hidden");
});

aiModeButton.addEventListener("click", function() {
    gameMode = "ai";
    modeSelection.classList.add("hidden");
    onlineSelection.classList.add("hidden");
    levelSelection.classList.remove("hidden");
});

localModeButton.addEventListener("click", function() {
    gameMode = "local";
    startGame();
});

onlineModeButton.addEventListener("click", function() {
    modeSelection.classList.add("hidden");
    levelSelection.classList.add("hidden");
    onlineSelection.classList.remove("hidden");
    onlineMessage.textContent = "Create a room or enter a friend's room ID.";
});

createRoomButton.addEventListener("click", createOnlineRoom);
joinRoomButton.addEventListener("click", joinOnlineRoom);


// ======================================
// LEVEL SELECTION
// ======================================

levelButtons.forEach(button => {
    button.addEventListener("click", function() {
        levelButtons.forEach(btn => {
            btn.classList.remove("active");
        });

        this.classList.add("active");
        difficulty = this.dataset.level;
    });
});


// ======================================
// START GAME
// ======================================

startButton.addEventListener("click", startGame);

function startGame() {
    board = ["", "", "", "", "", "", "", "", ""];
    gameActive = true;
    aiThinking = false;
    localTurn = "X";

    cells.forEach(cell => {
        cell.textContent = "";
        cell.disabled = false;
    });

    playerLabel.textContent = gameMode === "local" ? "PLAYER X" : "YOU";
    opponentLabel.textContent = gameMode === "local" ? "PLAYER O" : "AI";
    gameStatus.textContent = gameMode === "local" ? "Player X starts" : "Your turn";
    roomLabel.classList.add("hidden");
    showScreen(screen2);
}


// ======================================
// CELL CLICK
// ======================================

cells.forEach(cell => {
    cell.addEventListener("click", function() {
        const index = Number(this.dataset.index);
        playerMove(index);
    });
});


// ======================================
// PLAYER MOVE
// ======================================

function playerMove(index) {
    if (gameMode === "local") {
        localPlayerMove(index);
        return;
    }

    if (gameMode === "online") {
        onlinePlayerMove(index);
        return;
    }

    if (!gameActive) {
        return;
    }

    if (aiThinking) {
        return;
    }

    if (board[index] !== "") {
        return;
    }

    board[index] = player;
    cells[index].textContent = player;

    if (checkWinner(board, player)) {
        finishGame(
            "YOU WIN!",
            "Congratulations! You defeated the AI.",
            "🏆"
        );
        return;
    }

    if (isDraw(board)) {
        finishGame(
            "DRAW!",
            "The game ended in a draw.",
            "🤝"
        );
        return;
    }

    aiThinking = true;
    setTimeout(computerMove, 400);
}


// ======================================
// COMPUTER MOVE
// ======================================

function computerMove() {
    if (!gameActive) {
        return;
    }

    let move;

    if (difficulty === "easy") {
        move = getRandomMove();
    } else if (difficulty === "medium") {
        move = getMediumMove();
    } else {
        move = getBestMove();
    }

    if (move === undefined) {
        aiThinking = false;
        return;
    }

    board[move] = computer;
    cells[move].textContent = computer;

    if (checkWinner(board, computer)) {
        finishGame(
            "AI WINS!",
            "The AI defeated you. Try again!",
            "🤖"
        );
        return;
    }

    if (isDraw(board)) {
        finishGame(
            "DRAW!",
            "The game ended in a draw.",
            "🤝"
        );
        return;
    }

    aiThinking = false;
}


// ======================================
// EASY AI
// ======================================

function getRandomMove() {
    const empty = getEmptyCells(board);

    if (empty.length === 0) {
        return undefined;
    }

    const randomIndex = Math.floor(Math.random() * empty.length);
    return empty[randomIndex];
}


// ======================================
// MEDIUM AI
// ======================================

function getMediumMove() {
    const empty = getEmptyCells(board);

    // Try to win
    for (const index of empty) {
        const testBoard = [...board];
        testBoard[index] = computer;
        if (checkWinner(testBoard, computer)) {
            return index;
        }
    }

    // Block the player
    for (const index of empty) {
        const testBoard = [...board];
        testBoard[index] = player;
        if (checkWinner(testBoard, player)) {
            return index;
        }
    }

    // Center
    if (board[4] === "") {
        return 4;
    }

    // Corners
    const corners = [0, 2, 6, 8];
    const availableCorners = corners.filter(index => board[index] === "");

    if (availableCorners.length > 0) {
        return availableCorners[
            Math.floor(Math.random() * availableCorners.length)
        ];
    }

    return getRandomMove();
}


// ======================================
// HARD AI - MINIMAX
// ======================================

function getBestMove() {
    let bestScore = -Infinity;
    let bestMove;
    const empty = getEmptyCells(board);

    for (const index of empty) {
        const testBoard = [...board];
        testBoard[index] = computer;
        const score = minimax(testBoard, 0, false);

        if (score > bestScore) {
            bestScore = score;
            bestMove = index;
        }
    }

    return bestMove;
}

function minimax(currentBoard, depth, maximizing) {
    if (checkWinner(currentBoard, computer)) {
        return 10 - depth;
    }

    if (checkWinner(currentBoard, player)) {
        return depth - 10;
    }

    if (isDraw(currentBoard)) {
        return 0;
    }

    const empty = getEmptyCells(currentBoard);

    if (maximizing) {
        let bestScore = -Infinity;
        for (const index of empty) {
            const testBoard = [...currentBoard];
            testBoard[index] = computer;
            const score = minimax(testBoard, depth + 1, false);
            bestScore = Math.max(bestScore, score);
        }
        return bestScore;
    }

    let bestScore = Infinity;
    for (const index of empty) {
        const testBoard = [...currentBoard];
        testBoard[index] = player;
        const score = minimax(testBoard, depth + 1, true);
        bestScore = Math.min(bestScore, score);
    }
    return bestScore;
}


// ======================================
// GAME HELPERS
// ======================================

function getEmptyCells(currentBoard) {
    const empty = [];
    currentBoard.forEach((cell, index) => {
        if (cell === "") {
            empty.push(index);
        }
    });
    return empty;
}

function checkWinner(currentBoard, symbol) {
    return winningCombinations.some(combination => {
        return combination.every(index => {
            return currentBoard[index] === symbol;
        });
    });
}

function isDraw(currentBoard) {
    return currentBoard.every(cell => cell !== "");
}


// ======================================
// FINISH GAME
// ======================================

function finishGame(title, message, icon) {
    gameActive = false;
    aiThinking = false;
    stopOnlinePolling();

    resultTitle.textContent = title;
    resultMessage.textContent = message;
    resultIcon.textContent = icon;

    showScreen(screen3);

    setTimeout(returnToWelcome, 2500);
}


// ======================================
// QUIT GAME
// ======================================

quitButton.addEventListener("click", function() {
    gameActive = false;
    aiThinking = false;
    returnToWelcome();
});


// ======================================
// RETURN TO SCREEN 1
// ======================================

function returnToWelcome() {
    gameActive = false;
    aiThinking = false;
    stopOnlinePolling();
    gameMode = "ai";
    onlineRoomId = null;
    onlinePlayer = null;
    board = ["", "", "", "", "", "", "", "", ""];

    cells.forEach(cell => {
        cell.textContent = "";
        cell.disabled = false;
    });

    difficulty = "easy";

    levelButtons.forEach(button => {
        button.classList.remove("active");
    });

    const easyButton = document.querySelector('.level[data-level="easy"]');
    if (easyButton) {
        easyButton.classList.add("active");
    }

    levelSelection.classList.add("hidden");
    modeSelection.classList.add("hidden");
    onlineSelection.classList.add("hidden");
    playButton.classList.remove("hidden");
    roomIdInput.value = "";
    onlineMessage.textContent = "";
    roomLabel.classList.add("hidden");

    showScreen(screen1);
}


// ======================================
// LOCAL TWO PLAYER MODE
// ======================================

function localPlayerMove(index) {
    if (!gameActive || board[index] !== "") {
        return;
    }

    const symbol = localTurn;
    board[index] = symbol;
    cells[index].textContent = symbol;

    if (checkWinner(board, symbol)) {
        finishGame(
            `${symbol === "X" ? "PLAYER X" : "PLAYER O"} WINS!`,
            "Great game!",
            symbol === "X" ? "X" : "O"
        );
        return;
    }

    if (isDraw(board)) {
        finishGame("DRAW!", "The game ended in a draw.", "🤝");
        return;
    }

    localTurn = symbol === "X" ? "O" : "X";
    gameStatus.textContent = `Player ${localTurn}'s turn`;
}


// ======================================
// ONLINE TWO PLAYER MODE
// ======================================

async function createOnlineRoom() {
    setOnlineMessage("Creating room...");

    try {
        const response = await fetch("/api/rooms", {
            method: "POST"
        });

        if (!response.ok) {
            throw new Error("Could not create room");
        }

        const data = await response.json();
        startOnlineGame(data);
    } catch (error) {
        setOnlineMessage(error.message);
    }
}

async function joinOnlineRoom() {
    const roomId = roomIdInput.value.trim().toUpperCase();

    if (!/^[A-Z0-9]{6}$/.test(roomId)) {
        setOnlineMessage("Enter a valid 6-character room ID.");
        return;
    }

    setOnlineMessage("Joining room...");

    try {
        const response = await fetch(`/api/rooms/${roomId}/join`, {
            method: "POST"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not join room");
        }

        startOnlineGame(data);
    } catch (error) {
        setOnlineMessage(error.message);
    }
}

function startOnlineGame(data) {
    gameMode = "online";
    onlineRoomId = data.roomId;
    onlinePlayer = data.player;
    gameActive = true;

    playerLabel.textContent = `YOU (${onlinePlayer})`;
    opponentLabel.textContent = `OPPONENT (${onlinePlayer === "X" ? "O" : "X"})`;
    roomLabel.textContent = `ROOM ID: ${onlineRoomId}`;
    roomLabel.classList.remove("hidden");
    showScreen(screen2);
    renderOnlineState(data.state);

    if (onlinePollTimer) {
        clearInterval(onlinePollTimer);
    }

    onlinePollTimer = setInterval(syncOnlineGame, 700);
}

async function syncOnlineGame() {
    if (!onlineRoomId || gameMode !== "online") {
        return;
    }

    try {
        const response = await fetch(`/api/rooms/${onlineRoomId}?player=${onlinePlayer}`);

        if (!response.ok) {
            throw new Error("Room is no longer available.");
        }

        renderOnlineState(await response.json());
    } catch (error) {
        stopOnlinePolling();
        gameActive = false;
        gameStatus.textContent = error.message;
    }
}

async function onlinePlayerMove(index) {
    if (!gameActive || !onlineRoomId || board[index] !== "") {
        return;
    }

    try {
        const response = await fetch(`/api/rooms/${onlineRoomId}/moves`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                player: onlinePlayer,
                index
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "That move is not available.");
        }

        renderOnlineState(data);
    } catch (error) {
        gameStatus.textContent = error.message;
    }
}

function renderOnlineState(state) {
    board = state.board;

    cells.forEach((cell, index) => {
        cell.textContent = board[index];
        cell.disabled = state.status !== "playing" || state.turn !== onlinePlayer || board[index] !== "";
    });

    if (state.status === "waiting") {
        gameStatus.textContent = "Waiting for the second player...";
        return;
    }

    if (state.status === "finished") {
        const title = state.winner
            ? `${state.winner === onlinePlayer ? "YOU" : "OPPONENT"} WIN${state.winner === onlinePlayer ? "" : "S"}!`
            : "DRAW!";
        const message = state.winner
            ? `Player ${state.winner} completed the line.`
            : "The game ended in a draw.";

        finishGame(title, message, state.winner || "🤝");
        return;
    }

    gameStatus.textContent = state.turn === onlinePlayer
        ? `Your turn (${onlinePlayer})`
        : `Opponent's turn (${onlinePlayer === "X" ? "O" : "X"})`;
}

function stopOnlinePolling() {
    if (onlinePollTimer) {
        clearInterval(onlinePollTimer);
        onlinePollTimer = null;
    }
}

function setOnlineMessage(message) {
    onlineMessage.textContent = message;
}