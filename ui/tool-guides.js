window.toolGuides = {
  dotnet:["https://dotnet.microsoft.com/en-us/download","Chọn .NET SDK đúng phiên bản global.json hoặc TargetFramework, rồi chạy bộ cài Windows. Cài nhanh dùng SDK 8.","dotnet --list-sdks"],
  node:["https://nodejs.org/en/download","Chọn Node.js LTS cho Windows, giữ tùy chọn npm và PATH. Nếu dùng NVM, hãy chọn phiên bản bằng nvm use trước khi cài thêm.","node --version"],
  go:["https://go.dev/dl/","Tải bộ cài MSI cho Windows đúng kiến trúc máy. Sau khi cài, mở terminal mới.","go version"],
  cargo:["https://rustup.rs/","Chạy rustup-init.exe và làm theo hướng dẫn cài C++ Build Tools nếu được yêu cầu. Rustup cài kèm Cargo.","cargo --version"],
  git:["https://git-scm.com/downloads/win","Chạy Git for Windows, chọn sử dụng Git từ dòng lệnh và ứng dụng bên thứ ba.","git --version"],
  java:["https://adoptium.net/temurin/releases/","Chọn JDK đúng phiên bản dự án. Bật tùy chọn thêm vào PATH và đặt JAVA_HOME. Cài nhanh dùng Temurin JDK 21.","java -version"],
  mvn:["https://maven.apache.org/install.html","Cài JDK trước. Nếu dự án có mvnw.cmd, có thể dùng wrapper. Nếu cần Maven toàn máy, giải nén bản Binary và thêm thư mục bin vào PATH.","mvn -version"],
  gradle:["https://gradle.org/install/","Cài JDK. Ưu tiên gradlew.bat đi kèm dự án. Nếu cần Gradle toàn máy, giải nén bản Binary và thêm thư mục bin vào PATH.","gradle --version"],
  python:["https://www.python.org/downloads/windows/","Chọn Python phù hợp dự án. Bật Add Python to PATH khi cài bằng bộ cài truyền thống. Cài nhanh dùng Python 3.12.","python --version"],
  php:["https://windows.php.net/download/","Giải nén PHP cho Windows, thêm thư mục chứa php.exe vào PATH. Tạo php.ini từ php.ini-development cho máy phát triển.","php --version"],
  flutter:["https://docs.flutter.dev/install","Cài Git, giải nén Flutter SDK vào thư mục có quyền ghi và thêm flutter\\bin vào PATH. Kiểm tra các thành phần còn thiếu bằng Flutter Doctor.","flutter doctor"],
  uv:["https://docs.astral.sh/uv/getting-started/installation/","Dùng WinGet hoặc bộ cài Windows của Astral. Mở terminal mới để nhận đường dẫn uv.","uv --version"],
  poetry:["https://python-poetry.org/docs/","Cài Python trước. Dùng trình cài chính thức cho Windows hoặc pipx install poetry nếu đã có pipx. Thêm đường dẫn mà trình cài thông báo vào PATH.","poetry --version"],
  pnpm:["https://pnpm.io/installation","Kiểm tra phiên bản packageManager trong package.json. Nếu đã có Node.js và npm, có thể dùng npm install -g pnpm hoặc Corepack theo hướng dẫn.","pnpm --version"],
  yarn:["https://yarnpkg.com/getting-started/install","Cài Node.js. Nếu chưa có Corepack, chạy npm install -g corepack, sau đó chạy corepack enable. Mở terminal tại thư mục dự án.","yarn --version"],
  bun:["https://bun.sh/docs/installation","Dùng WinGet hoặc hướng dẫn Windows của Bun. Mở terminal mới để kiểm tra PATH.","bun --version"],
  npm:["https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/","npm đi kèm Node.js. Chọn phiên bản Node.js trong NVM hoặc chạy lại bộ cài Node.js và bật npm package manager.","npm --version"]
};
