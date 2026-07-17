<template>
  <div class="min-h-screen bg-gray-100 py-10 px-4 font-sans">
    <header class="max-w-2xl mx-auto text-center mb-8">
      <h1 class="text-4xl font-extrabold text-gray-900 tracking-tight mb-2">
        ⚡ Real-Time Quiz MVP
      </h1>
      <p class="text-gray-600">
        Тестирование системы квизов в реальном времени через WebSocket
      </p>
    </header>

    <main v-if="!isGameStarted" class="max-w-md mx-auto bg-white p-6 rounded-xl shadow-md border border-gray-200">
      <h2 class="text-xl font-bold text-gray-800 mb-6 text-center">Выбор тестового режима</h2>
      
      <div class="space-y-6">
        <div class="p-4 bg-blue-50 rounded-lg border border-blue-200 text-center">
          <p class="text-sm text-blue-800 font-medium mb-3">Запуск новой игры для участников</p>
          <button 
            @click="startAsOrganizer" 
            class="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow transition-colors"
          >
            Создать комнату (Организатор)
          </button>
        </div>

        <div class="relative flex py-2 items-center">
          <div class="flex-grow border-t border-gray-300"></div>
          <span class="flex-shrink mx-4 text-gray-400 text-sm font-medium">ИЛИ</span>
          <div class="flex-grow border-t border-gray-300"></div>
        </div>

        <div class="p-4 bg-green-50 rounded-lg border border-green-200">
          <p class="text-sm text-green-800 font-medium mb-3 text-center">Вход в уже созданную игру по коду</p>
          <div class="flex gap-2">
            <input 
              v-model="roomCodeInput" 
              placeholder="Код комнаты (напр. XYZ123)" 
              class="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 uppercase font-mono font-bold text-center tracking-wider text-gray-800"
              maxlength="10"
            />
            <button 
              @click="startAsPlayer" 
              :disabled="!roomCodeInput.trim()"
              class="py-2.5 px-5 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white font-semibold rounded-lg shadow transition-colors"
            >
              Войти (Игрок)
            </button>
          </div>
        </div>
      </div>
    </main>

    <QuizRoom v-else />
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useGameStore } from './stores/gameStore';
import QuizRoom from './components/QuizRoom.vue';

const gameStore = useGameStore();
const roomCodeInput = ref('');
const isGameStarted = ref(false);

const TEST_ORGANIZER_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MSwicm9sZSI6Im9yZ2FuaXplciIsImlhdCI6MTcxOTk5OTk5OX0.m7YqOaA6C_DAnuL84r2wR-O_k8zZ08FhD7UaR2vE_fM"; 
const TEST_PLAYER_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6Miwicm9sZSI6InBsYXllciIsImlhdCI6MTcxOTk5OTk5OX0.8N8_hDq2R-vE_fMm7YqOaA6C_DAnuL84r2wR-O_k8zZ0";

const startAsOrganizer = () => {
  localStorage.setItem('token', TEST_ORGANIZER_TOKEN);
  
  gameStore.createRoom(1, TEST_ORGANIZER_TOKEN);
  isGameStarted.value = true;
};

const startAsPlayer = () => {
  if (!roomCodeInput.value.trim()) return;
  
  localStorage.setItem('token', TEST_PLAYER_TOKEN);
  gameStore.joinRoom(roomCodeInput.value.trim(), TEST_PLAYER_TOKEN);
  isGameStarted.value = true;
};
</script>

