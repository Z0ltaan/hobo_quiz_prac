-- 1. Добавляем тестового организатора (обязательно id = 1)
INSERT INTO users (id, email, password_hash, role) 
VALUES (1, 'org@test.com', 'dummy_hash', 'organizer')
ON CONFLICT (id) DO NOTHING;

-- 2. Добавляем сам квиз (обязательно id = 1, на него ссылается Vue-приложение)
INSERT INTO quizzes (id, creator_id, title, category, time_limit_seconds) 
VALUES (1, 1, 'Кино и Музыка: MVP Квиз', 'Развлечения', 15)
ON CONFLICT (id) DO NOTHING;

-- 3. Добавляем вопросы (связываем их с quiz_id = 1)
INSERT INTO questions (id, quiz_id, type, question_text, image_url, points, sort_order) VALUES
(1, 1, 'single', 'Какой актер сыграл главную роль в фильме "Интерстеллар"?', 'https://unsplash.com', 100, 0),
(2, 1, 'multiple', 'Какие из этих фильмов срежиссировал Кристофер Нолан?', NULL, 150, 1),
(3, 1, 'single', 'Какая планета изображена на заставке?', 'https://unsplash.com', 100, 2)
ON CONFLICT (id) DO NOTHING;

-- 4. Добавляем варианты ответов к вопросам
-- Для вопроса 1 (одиночный выбор)
INSERT INTO answers (question_id, answer_text, is_correct) VALUES
(1, 'Леонардо Ди Каприо', false),
(1, 'Мэттью Макконахи', true),
(1, 'Брэд Питт', false),
(1, 'Киану Ривз', false);

-- Для вопроса 2 (множественный выбор)
INSERT INTO answers (question_id, answer_text, is_correct) VALUES
(2, 'Начало (Inception)', true),
(2, 'Аватар', false),
(2, 'Темный рыцарь', true),
(2, 'Криминальное чтиво', false);

-- Для вопроса 3 (одиночный выбор с картинкой)
INSERT INTO answers (question_id, answer_text, is_correct) VALUES
(3, 'Марс', false),
(3, 'Юпитер', false),
(3, 'Земля', true),
(3, 'Сатурн', false);

-- 5. Синхронизируем счетчики ID в PostgreSQL (чтобы база знала, что id 1 уже занят)
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));
SELECT setval('quizzes_id_seq', (SELECT MAX(id) FROM quizzes));
SELECT setval('questions_id_seq', (SELECT MAX(id) FROM questions));

