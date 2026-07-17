-- Роли пользователей
CREATE TYPE user_role AS ENUM ('organizer', 'player');

-- Типы вопросов
CREATE TYPE question_type AS ENUM ('single', 'multiple');

-- Статусы игровой сессии (комнаты)
CREATE TYPE session_status AS ENUM ('waiting', 'active', 'finished');

