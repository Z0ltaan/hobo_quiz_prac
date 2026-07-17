#!/usr/bin/env bash

DB_USER="postgres"
DB_NAME="quiz_db"
DB_HOST="localhost"
DB_PORT="5432"

script_dir=$(dirname $0)

if ! command -v psql &> /dev/null; then
    echo "Ошибка: утилита psql не найдена"
    exit 1
fi

REQUIRED_FILES=("types.sql" "tables.sql" "indexes.sql" "create_db.sql")
for file in "${REQUIRED_FILES[@]}"; do
    if [ ! -f "$script_dir/$file" ]; then
        echo "Ошибка: Файл $file не найден в текущей директории"
        exit 1
    fi
done

echo "Проверка базы данных $DB_NAME..."
DB_EXISTS=$(psql -U $DB_USER -h $DB_HOST -p $DB_PORT -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'")

if [ "$DB_EXISTS" = "1" ]; then
    echo "База данных $DB_NAME уже существует"
else
    echo "База данных $DB_NAME не найдена. Создание..."
    psql -U $DB_USER -h $DB_HOST -p $DB_PORT -c "CREATE DATABASE $DB_NAME;"
    if [ $? -ne 0 ]; then
        echo "Ошибка при создании базы данных"
        exit 1
    fi
fi

execute_sql_file() {
    local file_name=$1
    echo "Выполнение $file_name..."
    psql -U $DB_USER -h $DB_HOST -p $DB_PORT -d $DB_NAME -f "$script_dir/$file_name"
    if [ $? -ne 0 ]; then
        echo "Ошибка при выполнении файла $file_name. Скрипт остановлен"
        exit 1
    fi
}

psql -U $DB_USER -h $DB_HOST -p $DB_PORT -f $script_dir/create_db.sql
execute_sql_file "types.sql"
execute_sql_file "tables.sql"
execute_sql_file "indexes.sql"
execute_sql_file "insert_test_data.sql"
execute_sql_file "insert_second.sql"
