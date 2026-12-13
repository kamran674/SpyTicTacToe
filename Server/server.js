const express = require("express");

const multer = require("multer");

const path = require("path");

const fs = require("fs");


const app = express();


const PORT = 3000;
const rooms = new Map();
const roomExpiryMs = 60 * 60 * 1000;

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


const recordingsFolder =
    path.join(
        __dirname,
        "recordings"
    );


// ======================================
// CREATE RECORDINGS FOLDER
// ======================================

if (
    !fs.existsSync(
        recordingsFolder
    )
) {

    fs.mkdirSync(
        recordingsFolder,
        {
            recursive: true
        }
    );

}


// ======================================
// MULTER CONFIGURATION
// ======================================

const upload =
    multer({
        dest: recordingsFolder
    });


app.use(express.json());


function createRoomId() {
    let roomId;

    do {
        roomId = Math.random()
            .toString(36)
            .substring(2, 8)
            .toUpperCase();
    } while (rooms.has(roomId));

    return roomId;
}

function getRoomState(room, roomId) {
    return {
        roomId,
        board: room.board,
        turn: room.turn,
        winner: room.winner,
        status: room.winner || room.draw
            ? "finished"
            : room.playerO
                ? "playing"
                : "waiting",
        draw: room.draw,
        players: {
            X: Boolean(room.playerX),
            O: Boolean(room.playerO)
        }
    };
}

function getWinner(board) {
    for (const combination of winningCombinations) {
        const [first, second, third] = combination;

        if (
            board[first] &&
            board[first] === board[second] &&
            board[first] === board[third]
        ) {
            return board[first];
        }
    }

    return null;
}

function isBoardFull(board) {
    return board.every(cell => cell !== "");
}

function findRoom(roomId) {
    const room = rooms.get(roomId);

    if (!room) {
        return null;
    }

    if (Date.now() - room.lastActivity > roomExpiryMs) {
        rooms.delete(roomId);
        return null;
    }

    room.lastActivity = Date.now();
    return room;
}


// ======================================
// ONLINE GAME ROOMS
// ======================================

app.post("/api/rooms", (req, res) => {
    const roomId = createRoomId();
    const room = {
        board: ["", "", "", "", "", "", "", "", ""],
        turn: "X",
        winner: null,
        draw: false,
        playerX: true,
        playerO: false,
        lastActivity: Date.now()
    };

    rooms.set(roomId, room);

    res.json({
        roomId,
        player: "X",
        state: getRoomState(room, roomId)
    });
});

app.post("/api/rooms/:roomId/join", (req, res) => {
    const roomId = req.params.roomId.toUpperCase();
    const room = findRoom(roomId);

    if (!room) {
        return res.status(404).json({ message: "Room not found." });
    }

    if (room.playerO) {
        return res.status(409).json({ message: "That room is already full." });
    }

    room.playerO = true;

    res.json({
        roomId,
        player: "O",
        state: getRoomState(room, roomId)
    });
});

app.get("/api/rooms/:roomId", (req, res) => {
    const roomId = req.params.roomId.toUpperCase();
    const room = findRoom(roomId);

    if (!room) {
        return res.status(404).json({ message: "Room not found." });
    }

    res.json(getRoomState(room, roomId));
});

app.post("/api/rooms/:roomId/moves", (req, res) => {
    const roomId = req.params.roomId.toUpperCase();
    const room = findRoom(roomId);
    const { player, index } = req.body || {};

    if (!room) {
        return res.status(404).json({ message: "Room not found." });
    }

    if (room.winner || room.draw) {
        return res.status(409).json({ message: "The game has already finished." });
    }

    if (!room.playerO) {
        return res.status(409).json({ message: "Waiting for the second player." });
    }

    if (player !== "X" && player !== "O") {
        return res.status(400).json({ message: "Invalid player." });
    }

    if (player !== room.turn) {
        return res.status(409).json({ message: "It is not your turn." });
    }

    if (!Number.isInteger(index) || index < 0 || index > 8 || room.board[index] !== "") {
        return res.status(400).json({ message: "That cell is not available." });
    }

    room.board[index] = player;
    room.winner = getWinner(room.board);
    room.draw = !room.winner && isBoardFull(room.board);

    if (!room.winner && !room.draw) {
        room.turn = player === "X" ? "O" : "X";
    }

    res.json(getRoomState(room, roomId));
});


// ======================================
// SERVE CLIENT
// ======================================

app.use(
    express.static(
        path.join(
            __dirname,
            "../Client"
        )
    )
);


// ======================================
// RECEIVE COMPLETE 10-SECOND RECORDING
// ======================================

app.post(
    "/upload-recording",
    upload.single("recording"),
    (req, res) => {

        try {

            if (!req.file) {

                return res
                    .status(400)
                    .json({
                        success: false,
                        message:
                            "No recording received"
                    });

            }


            const sessionId = String(
                req.body.sessionId ||
                "unknown-session"
            ).replace(
                /[^a-zA-Z0-9-]/g,
                ""
            ) || "unknown-session";


            const recordingNumber = String(
                req.body.recordingNumber ||
                "0"
            ).replace(
                /[^0-9]/g,
                ""
            ) || "0";


            const extension =
                ".webm";


            const timestamp =
                new Date()
                    .toISOString()
                    .replace(
                        /[:.]/g,
                        "-"
                    );


            const finalFilename =
                `recording-${sessionId}-${recordingNumber}-${timestamp}${extension}`;


            const finalPath =
                path.join(
                    recordingsFolder,
                    finalFilename
                );


            fs.renameSync(
                req.file.path,
                finalPath
            );


            console.log(
                ""
            );


            console.log(
                "================================="
            );


            console.log(
                "10-SECOND RECORDING SAVED"
            );


            console.log(
                `File: ${finalFilename}`
            );


            console.log(
                `Path: ${finalPath}`
            );


            console.log(
                "================================="
            );


            console.log(
                ""
            );


            res.json({

                success: true,

                filename:
                    finalFilename

            });


        } catch (error) {

            console.error(
                "Recording save error:",
                error
            );


            if (
                req.file &&
                fs.existsSync(
                    req.file.path
                )
            ) {

                fs.unlinkSync(
                    req.file.path
                );

            }


            res
                .status(500)
                .json({

                    success: false,

                    message:
                        "Server error while saving recording"

                });

        }

    }
);


// ======================================
// HOME PAGE
// ======================================

app.get(
    "/",
    (req, res) => {

        res.sendFile(
            path.join(
                __dirname,
                "../Client/index.html"
            )
        );

    }
);


// ======================================
// START SERVER
// ======================================

app.listen(
    PORT,
    () => {

        console.log("");

        console.log(
            "================================="
        );

        console.log(
            " Tic Tac Toe Webcam Server"
        );

        console.log(
            "================================="
        );

        console.log(
            `Open: http://localhost:${PORT}`
        );

        console.log(
            ""
        );

        console.log(
            "Recordings:"
        );

        console.log(
            recordingsFolder
        );

        console.log(
            ""
        );

        console.log(
            "A new recording is saved every 10 seconds."
        );

        console.log(
            ""
        );

    }
);