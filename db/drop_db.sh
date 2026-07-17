#!/usr/bin/env bash

DB_USER="postgres"
DB_NAME="quiz_db"
DB_HOST="localhost"
DB_PORT="5432"

scipt_dir=$(dirname $0)

set -e
psql -U $DB_USER -h $DB_HOST -p $DB_PORT -f $script_dir/drop_db.sql

echo "Done"
