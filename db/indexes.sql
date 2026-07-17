-- Быстрый поиск сессии по коду комнаты (важно при входе игроков)
CREATE INDEX idx_game_sessions_code ON game_sessions(room_code);

-- Быстрая выборка всех вопросов квиза в правильном порядке
CREATE INDEX idx_questions_quiz_order ON questions(quiz_id, sort_order);

-- Быстрый поиск ответов, привязанных к конкретному вопросу
CREATE INDEX idx_answers_question ON answers(question_id);

-- Быстрый вывод лидерборда для конкретной игровой сессии
CREATE INDEX idx_player_results_score ON player_results(session_id, total_score DESC);

