const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { Pool } = require("pg");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const cors = require("cors");
require("dotenv").config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

app.use(cors());
app.use(express.json());

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) return res.sendStatus(401);

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password, role } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await pool.query(
      "INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id, email, role",
      [email, hashedPassword, role || "player"],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: "User already exists or DB error" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const result = await pool.query("SELECT * FROM users WHERE email = $1", [
    email,
  ]);
  const user = result.rows[0];

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(400).json({ error: "Invalid credentials" });
  }

  const token = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "24h" },
  );
  res.json({
    token,
    user: { id: user.id, email: user.email, role: user.role },
  });
});

app.post("/api/quizzes", authenticateToken, async (req, res) => {
  if (req.user.role !== "organizer")
    return res.status(403).json({ error: "Only for organizers" });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { title, category, time_limit_seconds, questions } = req.body;

    const quizRes = await client.query(
      "INSERT INTO quizzes (creator_id, title, category, time_limit_seconds) VALUES ($1, $2, $3, $4) RETURNING id",
      [req.user.id, title, category, time_limit_seconds || 30],
    );
    const quizId = quizRes.rows[0].id;

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const qRes = await client.query(
        "INSERT INTO questions (quiz_id, type, question_text, image_url, points, sort_order) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
        [
          quizId,
          q.type,
          q.question_text,
          q.image_url || null,
          q.points || 100,
          i,
        ],
      );
      const questionId = qRes.rows[0].id;

      for (const ans of q.answers) {
        await client.query(
          "INSERT INTO answers (question_id, answer_text, is_correct) VALUES ($1, $2, $3)",
          [questionId, ans.answer_text, ans.is_correct],
        );
      }
    }

    await client.query("COMMIT");
    res.status(201).json({ success: true, quizId });
  } catch (err) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

const activeTimers = {};

io.on("connection", (socket) => {
  console.log(`Connected: ${socket.id}`);

  socket.on("create_room", async ({ quizId, token }) => {
    try {
      const user = jwt.decode(token);
      if (!user || user.role !== "organizer")
        return socket.emit("error", "Unauthorized");

      const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();

      await pool.query(
        "INSERT INTO game_sessions (quiz_id, room_code, status) VALUES ($1, $2, 'waiting')",
        [quizId, roomCode],
      );

      socket.join(roomCode);
      socket.emit("room_created", { roomCode });
    } catch (err) {
      console.error("ERROR BACKEND:", err.message);
      socket.emit("error", "Failed to create room: " + err.message);
    }
  });

  socket.on("join_room", async ({ roomCode, token }) => {
    try {
      const user = jwt.decode(token);
      if (!user) return socket.emit("error", "Invalid token");

      const sessionRes = await pool.query(
        "SELECT * FROM game_sessions WHERE room_code = $1",
        [roomCode.toUpperCase()],
      );
      if (sessionRes.rows.length === 0)
        return socket.emit("error", "Room not found");

      const session = sessionRes.rows[0];
      if (session.status !== "waiting")
        return socket.emit("error", "Game already started or finished");

      await pool.query(
        "INSERT INTO player_results (session_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [session.id, user.id],
      );

      socket.join(roomCode.toUpperCase());
      io.to(roomCode.toUpperCase()).emit("player_joined", { userId: user.id });
    } catch (err) {
      console.error("ERROR JOIN_ROOM:", err.message);
      socket.emit("error", "Failed to join room");
    }
  });

  socket.on("next_question", async ({ roomCode, token }) => {
    try {
      const user = jwt.decode(token);
      if (!user || user.role !== "organizer") return;

      if (activeTimers[roomCode])
        clearInterval(activeTimers[roomCode].intervalId);

      const sessionRes = await pool.query(
        `SELECT gs.*, q.time_limit_seconds FROM game_sessions gs 
         JOIN quizzes q ON gs.quiz_id = q.id WHERE gs.room_code = $1`,
        [roomCode.toUpperCase()],
      );

      if (sessionRes.rows.length === 0) return;
      const session = sessionRes.rows[0];

      let nextQuestionQuery = `
        SELECT q.* FROM questions q 
        WHERE q.quiz_id = $1 
        ${session.current_question_id ? "AND q.sort_order > (SELECT sort_order FROM questions WHERE id = $2)" : ""} 
        ORDER BY q.sort_order ASC LIMIT 1`;

      const queryParams = session.current_question_id
        ? [session.quiz_id, session.current_question_id]
        : [session.quiz_id];
      const questionRes = await pool.query(nextQuestionQuery, queryParams);

      if (questionRes.rows.length === 0) {
        await pool.query(
          "UPDATE game_sessions SET status = 'finished' WHERE id = $1",
          [session.id],
        );

        const leaderboardRes = await pool.query(
          `SELECT u.email, pr.total_score FROM player_results pr 
           JOIN users u ON pr.user_id = u.id 
           WHERE pr.session_id = $1 ORDER BY pr.total_score DESC`,
          [session.id],
        );

        io.to(roomCode.toUpperCase()).emit("game_finished", {
          leaderboard: leaderboardRes.rows,
        });
        return;
      }

      const nextQuestion = questionRes.rows[0];

      const answersRes = await pool.query(
        "SELECT id, answer_text FROM answers WHERE question_id = $1",
        [nextQuestion.id],
      );

      await pool.query(
        "UPDATE game_sessions SET status = 'active', current_question_id = $1 WHERE id = $2",
        [nextQuestion.id, session.id],
      );

      io.to(roomCode.toUpperCase()).emit("question_started", {
        question: {
          id: nextQuestion.id,
          text: nextQuestion.question_text,
          type: nextQuestion.type,
          image_url: nextQuestion.image_url,
          time_limit: session.time_limit_seconds,
        },
        answers: answersRes.rows,
      });

      let timeLeft = session.time_limit_seconds;
      activeTimers[roomCode.toUpperCase()] = {
        timeLeft,
        intervalId: setInterval(async () => {
          timeLeft--;
          activeTimers[roomCode.toUpperCase()].timeLeft = timeLeft;

          io.to(roomCode.toUpperCase()).emit("timer_tick", { timeLeft });

          if (timeLeft <= 0) {
            clearInterval(activeTimers[roomCode.toUpperCase()].intervalId);

            const correctAnswersRes = await pool.query(
              "SELECT id FROM answers WHERE question_id = $1 AND is_correct = true",
              [nextQuestion.id],
            );
            const correctIds = correctAnswersRes.rows.map((r) => r.id);

            io.to(roomCode.toUpperCase()).emit("question_ended", {
              correctAnswers: correctIds,
            });
          }
        }, 1000),
      };
    } catch (err) {
      console.error("ERROR NEXT_QUESTION:", err);
    }
  });

  socket.on(
    "submit_answer",
    async ({ roomCode, questionId, selectedAnswerIds, token }) => {
      try {
        const user = jwt.decode(token);
        if (!user) return;

        const rCode = roomCode.toUpperCase();

        if (!activeTimers[rCode] || activeTimers[rCode].timeLeft <= 0) {
          return socket.emit("error", "Time is up!");
        }

        const sessionRes = await pool.query(
          "SELECT gs.id, q.time_limit_seconds FROM game_sessions gs JOIN quizzes q ON gs.quiz_id = q.id WHERE gs.room_code = $1 AND gs.current_question_id = $2",
          [rCode, questionId],
        );
        if (sessionRes.rows.length === 0) return;
        const session = sessionRes.rows[0];

        const correctAnswersRes = await pool.query(
          "SELECT id FROM answers WHERE question_id = $1 AND is_correct = true",
          [questionId],
        );
        const correctIds = correctAnswersRes.rows.map((r) => r.id);

        const isCorrect =
          correctIds.length === selectedAnswerIds.length &&
          selectedAnswerIds.every((id) => correctIds.includes(id));

        let pointsEarned = 0;
        if (isCorrect) {
          const basePoints = 100;
          const timeTaken =
            session.time_limit_seconds - activeTimers[rCode].timeLeft;
          pointsEarned = Math.round(
            basePoints * (1 - (timeTaken / session.time_limit_seconds) * 0.5),
          );
        }

        const answerLog = {
          question_id: questionId,
          answer_ids: selectedAnswerIds,
          is_correct: isCorrect,
          points: pointsEarned,
          time_taken: session.time_limit_seconds - activeTimers[rCode].timeLeft,
        };

        await pool.query(
          `UPDATE player_results 
         SET total_score = total_score + $1, 
             answers_history = answers_history || $2::jsonb 
         WHERE session_id = $3 AND user_id = $4`,
          [pointsEarned, JSON.stringify(answerLog), session.id, user.id],
        );

        socket.emit("answer_acknowledged", { pointsEarned });
      } catch (err) {
        console.error("ERROR SUBMIT_ANSWER:", err);
      }
    },
  );

  socket.on("disconnect", () => {
    console.log(`Disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
