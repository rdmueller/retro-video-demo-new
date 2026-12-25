#!/bin/sh
# Builds talk/crash/crash-demo.jar. Needs a JDK, version 21 or later. Run it after every change in src and commit the file:
# the sources go into it, too, and a test compares them with src.
set -e
cd "$(dirname "$0")"
rm -rf classes && mkdir classes
javac --release 21 -d classes $(find src -name '*.java')
jar --create --file crash-demo.jar --main-class crash.CrashDemo -C classes . -C . src
rm -rf classes
