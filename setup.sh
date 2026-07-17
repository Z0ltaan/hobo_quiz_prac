#!/usr/bin/env bash

script_dir="$(dirname $0)"

echo ""
echo "Installing backend modules..."
echo ""

echo "$script_dir"

npm --prefix $script_dir/back install

echo ""
echo "Installing frontend modules..."
echo ""

npm --prefix $script_dir/front install

echo ""
echo "Creating database..."
echo ""

$script_dir/db/setup_db.sh
