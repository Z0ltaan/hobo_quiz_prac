-- Добавляем тестового игрока с id = 2
INSERT INTO users (id, email, password_hash, role) 
VALUES (2, 'player@test.com', 'dummy_hash', 'player')
ON CONFLICT (id) DO NOTHING;

-- Обновляем счетчик автоинкремента, чтобы база знала, что ID 2 уже занят
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));

