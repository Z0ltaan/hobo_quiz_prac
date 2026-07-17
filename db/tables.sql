-- 1. Таблица пользователей
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL DEFAULT 'player',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Таблица квизов (шаблонов)
CREATE TABLE quizzes (
    id SERIAL PRIMARY KEY,
    creator_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    time_limit_seconds INT NOT NULL DEFAULT 30, -- время на один вопрос
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Таблица вопросов
CREATE TABLE questions (
    id SERIAL PRIMARY KEY,
    quiz_id INT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    type question_type NOT NULL DEFAULT 'single',
    question_text TEXT NOT NULL,
    image_url VARCHAR(512), -- путь к картинке, если есть
    points INT NOT NULL DEFAULT 100,
    sort_order INT NOT NULL DEFAULT 0 -- порядок отображения вопросов
);

-- 4. Таблица вариантов ответов
CREATE TABLE answers (
    id SERIAL PRIMARY KEY,
    question_id INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    answer_text TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL DEFAULT FALSE
);

-- 5. Таблица игровых сессий (активные комнаты)
CREATE TABLE game_sessions (
    id SERIAL PRIMARY KEY,
    quiz_id INT NOT NULL REFERENCES quizzes(id) ON DELETE RESTRICT,
    room_code VARCHAR(10) UNIQUE NOT NULL, -- код для подключения (например, 'XYZ123')
    status session_status NOT NULL DEFAULT 'waiting',
    current_question_id INT REFERENCES questions(id) ON DELETE SET NULL,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Таблица результатов игроков в рамках сессии
CREATE TABLE player_results (
    id SERIAL PRIMARY KEY,
    session_id INT NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    total_score INT NOT NULL DEFAULT 0,
    -- JSONB для хранения истории ответов игрока в этой сессии:
    -- [{"question_id": 1, "answer_ids":, "is_correct": true, "time_taken": 4.5}]
    answers_history JSONB DEFAULT '[]'::jsonb, 
    CONSTRAINT unique_player_session UNIQUE (session_id, user_id)
);

