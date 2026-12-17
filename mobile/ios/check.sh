#!/bin/sh
set -eu
cd "$(dirname "$0")"
for tool in xcodegen xcodebuild xcrun; do
  command -v "$tool" >/dev/null || { echo "Thiếu $tool. Cần Xcode và XcodeGen." >&2; exit 1; }
done
xcodegen generate
project=PhoneLink.xcodeproj
if [ "${BUILD_ONLY:-0}" = 1 ]; then
  xcodebuild -project "$project" -scheme PhoneLink -configuration Debug -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build-for-testing
  exit
fi
if [ -z "${SIMULATOR_ID:-}" ]; then
  SIMULATOR_ID=$(xcrun simctl list devices available | awk '/iPhone/ {for(i=1;i<=NF;i++)if($i ~ /^\([a-fA-F0-9-]+\)$/ && length($i)==38){print substr($i,2,36);exit}}')
fi
if [ -z "$SIMULATOR_ID" ]; then
  echo "Cần iPhone Simulator iOS 16+. Có thể dùng BUILD_ONLY=1 để chỉ biên dịch." >&2
  exit 1
fi
xcodebuild -project "$project" -scheme PhoneLink -configuration Debug -destination "platform=iOS Simulator,id=$SIMULATOR_ID" test
