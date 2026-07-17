import { defineStore } from "pinia";
import { io } from "socket.io-client";

export const useGameStore = defineStore("game", {
  state: () => ({
    socket: null,
    roomCode: "",
    role: "",
    players: [],
    currentQuestion: null,
    answers: [],
    timeLeft: 0,
    isQuestionActive: false,
    isAnswerSubmitted: false,
    correctAnswers: [],
    leaderboard: [],
    scoreEarned: 0,
  }),

  actions: {
    initSocket() {
      if (this.socket) return;

      this.socket = io("http://localhost:3000");

      this.socket.on("room_created", ({ roomCode }) => {
        this.roomCode = roomCode;
        this.role = "organizer";
      });

      this.socket.on("player_joined", ({ userId }) => {
        this.players.push(userId);
      });

      this.socket.on("question_started", ({ question, answers }) => {
        this.currentQuestion = question;
        this.answers = answers;
        this.timeLeft = question.time_limit;
        this.isQuestionActive = true;
        this.isAnswerSubmitted = false;
        this.correctAnswers = [];
        this.scoreEarned = 0;
      });

      this.socket.on("timer_tick", ({ timeLeft }) => {
        this.timeLeft = timeLeft;
      });

      this.socket.on("question_ended", ({ correctAnswers }) => {
        this.isQuestionActive = false;
        this.correctAnswers = correctAnswers;
      });

      this.socket.on("answer_acknowledged", ({ pointsEarned }) => {
        this.scoreEarned = pointsEarned;
      });

      this.socket.on("game_finished", ({ leaderboard }) => {
        this.leaderboard = leaderboard;
        this.currentQuestion = null;
      });

      this.socket.on("error", (msg) => {
        alert(`Ошибка: ${msg}`);
      });
    },

    createRoom(quizId, token) {
      this.initSocket();
      this.socket.emit("create_room", { quizId, token });
    },

    nextQuestion(token) {
      if (this.socket) {
        this.socket.emit("next_question", { roomCode: this.roomCode, token });
      }
    },

    joinRoom(roomCode, token) {
      this.initSocket();
      this.roomCode = roomCode.toUpperCase();
      this.role = "player";
      this.socket.emit("join_room", { roomCode: this.roomCode, token });
    },

    submitAnswer(questionId, selectedAnswerIds, token) {
      if (this.socket && this.timeLeft > 0) {
        this.socket.emit("submit_answer", {
          roomCode: this.roomCode,
          questionId,
          selectedAnswerIds,
          token,
        });
      }
    },
  },
});
