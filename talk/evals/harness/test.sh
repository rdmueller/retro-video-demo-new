#!/bin/sh
cd "$(dirname "$0")" && mkdir -p out && javac -d out src/*.java test/*.java && java -cp out ItemTest
