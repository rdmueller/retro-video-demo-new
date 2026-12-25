#!/bin/sh
# Builds talk/crash/crash-demo.jar. Needs a JDK, version 21 or later.
set -e
cd "$(dirname "$0")"
rm -rf classes && mkdir classes
javac --release 21 -d classes $(find src -name '*.java')
jar --create --file crash-demo.jar --main-class crash.CrashDemo -C classes .
rm -rf classes
