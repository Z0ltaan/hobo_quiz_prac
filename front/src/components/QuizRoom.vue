<template>
  <div class="max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-md mt-10 font-sans">
    <div class="flex justify-between items-center border-b pb-4 mb-6">
      <h2 class="text-xl font-bold text-gray-800">Комната: <span class="text-indigo-600">{{ gameStore.roomCode }}</span></h2>
      <span class="px-3 py-1 bg-gray-200 text-sm font-semibold rounded-full uppercase text-gray-700">
        Роль: {{ gameStore.role === 'organizer' ? 'Организатор' : 'Игрок' }}
      </span>
    </div>

    <div v-if="gameStore.role === 'organizer' && !gameStore.currentQuestion && gameStore.leaderboard.length === 0" class="text-center py-8">
      <p class="text-lg text-gray-600 mb-4">Подключено участников: <strong class="text-gray-900">{{ gameStore.players.length }}</strong></p>
      <button @click="handleNextQuestion" class="px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors shadow">
        Запустить первый вопрос
      </button>
    </div>

    <div v-if="gameStore.currentQuestion">
      <div class="mb-6">
        <div class="flex justify-between text-sm font-semibold text-gray-600 mb-1">
          <span>Осталось времени</span>
          <span :class="{'text-red-500 font-bold': gameStore.timeLeft <= 5}">{{ gameStore.timeLeft }} сек</span>
        </div>
        <div class="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
          <div class="bg-indigo-600 h-3 transition-all duration-1000" :style="{ width: (gameStore.timeLeft / gameStore.currentQuestion.time_limit) * 100 + '%' }"></div>
        </div>
      </div>

      <div class="bg-gray-50 p-4 rounded-lg mb-6 text-center border">
        <img v-if="gameStore.currentQuestion.image_url" :src="gameStore.currentQuestion.image_url" alt="Вопрос" class="max-h-48 mx-auto mb-4 rounded shadow-sm" />
        <h3 class="text-xl font-semibold text-gray-800">{{ gameStore.currentQuestion.text }}</h3>
        <p class="text-xs text-gray-400 mt-2 uppercase tracking-wider">
          Тип: {{ gameStore.currentQuestion.type === 'multiple' ? 'Несколько вариантов' : 'Один вариант' }}
        </p>
      </div>

      <div class="grid grid-cols-1 gap-3">
        <button 
          v-for="answer in gameStore.answers" 
          :key="answer.id"
          @click="toggleSelectAnswer(answer.id)"
          :disabled="!gameStore.isQuestionActive || gameStore.role === 'organizer'"
          :class="[
            'p-4 text-left border-2 rounded-lg font-medium transition-all flex justify-between items-center',
            getAnswerClass(answer.id)
          ]"
        >
          <span>{{ answer.answer_text }}</span>
          <span v-if="selectedAnswers.includes(answer.id) && gameStore.isQuestionActive" class="w-3 h-3 bg-indigo-600 rounded-full"></span>
        </button>
      </div>

      <div v-if="gameStore.isAnswerSubmitted && gameStore.timeLeft > 0" class="mt-4 p-3 bg-blue-50 border border-blue-200 text-blue-700 text-center rounded-lg font-medium animate-pulse">
        ⏳ Ответ отправлен! Ожидайте завершения таймера...
      </div>


      <div v-if="gameStore.role === 'player' && gameStore.isQuestionActive" class="mt-5 text-right">
          <button 
            @click="submitPlayerAnswer" 
            :disabled="selectedAnswers.length === 0 || gameStore.isAnswerSubmitted"
            class="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 text-white font-medium rounded-md shadow transition-colors"
          >
            {{ gameStore.isAnswerSubmitted ? 'Ответ принят' : 'Отправить ответ' }}
          </button>
          <p v-if="gameStore.scoreEarned > 0" class="text-sm font-semibold text-green-600 mt-2">Вы заработали баллы!</p>
      </div>

      <div v-if="gameStore.role === 'organizer' && !gameStore.isQuestionActive" class="mt-6 text-center">
        <button @click="handleNextQuestion" class="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow transition-colors">
          Следующий вопрос / Результаты
        </button>
      </div>
    </div>

    <div v-if="gameStore.leaderboard.length > 0" class="py-4">
      <h3 class="text-2xl font-bold text-center text-gray-800 mb-6">🏆 Финальный лидерборд</h3>
      <div class="bg-gray-50 rounded-lg border overflow-hidden">
        <div v-for="(player, index) in gameStore.leaderboard" :key="index" class="flex justify-between items-center p-4 border-b last:border-0">
          <div class="flex items-center gap-3">
            <span class="w-6 font-bold text-gray-500">{{ index + 1 }}.</span>
            <span class="font-medium text-gray-800">{{ player.email }}</span>
          </div>
          <span class="px-3 py-1 bg-indigo-100 text-indigo-700 font-bold rounded">{{ player.total_score }} б.</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useGameStore } from '../stores/gameStore';

const gameStore = useGameStore();
const selectedAnswers = ref([]);
const mockToken = localStorage.getItem('token') || 'YOUR_JWT_TOKEN';

const isAnswerSubmitted = ref(false);

const toggleSelectAnswer = (id) => {
  if (gameStore.timeLeft <= 0 || gameStore.isAnswerSubmitted) return;

  if (gameStore.currentQuestion.type === 'single') {
    selectedAnswers.value = [id];
    submitPlayerAnswer();
  } else {
    const index = selectedAnswers.value.indexOf(id);
    if (index > -1) {
      selectedAnswers.value.splice(index, 1);
    } else {
      selectedAnswers.value.push(id);
    }
  }
};

const submitPlayerAnswer = () => {
  if (selectedAnswers.value.length === 0) return;
  
  gameStore.submitAnswer(gameStore.currentQuestion.id, selectedAnswers.value, mockToken);
  gameStore.isAnswerSubmitted = true;
};

const handleNextQuestion = () => {
  selectedAnswers.value = [];
  gameStore.nextQuestion(mockToken);
};

const getAnswerClass = (id) => {
  if (gameStore.isQuestionActive) {
    if (selectedAnswers.value.includes(id)) return 'border-indigo-600 bg-indigo-50 text-indigo-900';
    return 'border-gray-200 hover:border-gray-300 text-gray-700';
  }
  
  const isCorrect = gameStore.correctAnswers.includes(id);
  const isSelected = selectedAnswers.value.includes(id);

  if (isCorrect) return 'border-green-500 bg-green-50 text-green-900 font-bold';
  if (isSelected && !isCorrect) return 'border-red-500 bg-red-50 text-red-900 line-through';
  return 'border-gray-100 text-gray-400 bg-gray-50';
};
</script>

