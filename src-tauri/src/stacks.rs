//! Static detection only. Scanning must never execute a project's build tools.
use super::{first_file, read_json_file};
use std::{fs, path::Path};

fn source(dir: &Path, name: &str) -> String {
    let path = dir.join(name);
    if !path
        .metadata()
        .is_ok_and(|m| m.is_file() && m.len() <= 1024 * 1024)
    {
        return String::new();
    }
    fs::read_to_string(path).unwrap_or_default()
}

fn jvm(dir: &Path) -> Option<(&'static str, bool, bool)> {
    let name = ["build.gradle.kts", "build.gradle", "pom.xml"]
        .into_iter()
        .find(|f| first_file(dir, f))?;
    let build = source(dir, name);
    let kotlin = dir.join("src/main/kotlin").is_dir()
        || build.contains("kotlin-maven-plugin")
        || build.contains("kotlin(\"jvm\")")
        || build.contains("org.jetbrains.kotlin.jvm");
    let spring = build.contains("spring-boot")
        || build.contains("org.springframework.boot")
        || [
            "src/main/resources/application.yml",
            "src/main/resources/application.yaml",
            "src/main/resources/application.properties",
        ]
        .iter()
        .any(|f| first_file(dir, f));
    if (build.contains("<packaging>pom</packaging>")
        || first_file(dir, "settings.gradle")
        || first_file(dir, "settings.gradle.kts"))
        && !dir.join("src").is_dir()
        && !build.contains("mainClass")
    {
        return None;
    }
    Some((name, kotlin, spring))
}

fn py_entry(dir: &Path) -> Option<(&'static str, &'static str, String)> {
    for (file, module) in [
        ("main.py", "main"),
        ("app.py", "app"),
        ("app/main.py", "app.main"),
        ("src/main.py", "src.main"),
        ("src/app.py", "src.app"),
        ("server.py", "server"),
        ("api/main.py", "api.main"),
        ("run.py", "run"),
    ] {
        let code = source(dir, file);
        for line in code.lines().map(str::trim).filter(|l| !l.starts_with('#')) {
            let Some((name, expr)) = line.split_once('=') else {
                continue;
            };
            let name = name.split(':').next().unwrap_or("").trim();
            if name.is_empty() || !name.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_') {
                continue;
            }
            let expr = expr.trim_start();
            if expr.starts_with("FastAPI(") || expr.starts_with("fastapi.FastAPI(") {
                return Some(("fastapi", file, format!("{module}:{name}")));
            }
            if expr.starts_with("Flask(") || expr.starts_with("flask.Flask(") {
                return Some(("flask", file, format!("{module}:{name}")));
            }
        }
    }
    None
}

fn nx(dir: &Path) -> Option<(String, String, Option<u16>)> {
    let p = read_json_file(&dir.join("project.json"))?;
    let name = p["name"].as_str()?;
    if name.is_empty()
        || name.starts_with('-')
        || !name
            .bytes()
            .all(|v| v.is_ascii_alphanumeric() || b"@/_-.".contains(&v))
    {
        return None;
    }
    let serve = p.pointer("/targets/serve")?;
    let depth = dir
        .ancestors()
        .take(6)
        .position(|d| first_file(d, "nx.json"))?;
    let base = if depth == 0 {
        ".\\".to_string()
    } else {
        "..\\".repeat(depth)
    };
    let port = serve
        .pointer("/options/port")
        .and_then(|p| p.as_u64())
        .and_then(|p| u16::try_from(p).ok())
        .filter(|p| *p > 0);
    Some((
        format!("{base}node_modules\\.bin\\nx.cmd serve {name}"),
        serve["executor"].as_str().unwrap_or("").into(),
        port,
    ))
}

pub fn detect(dir: &Path, pkg: bool) -> Option<(String, String, String)> {
    let found = |s: &str, label: &str, f: &str| Some((s.into(), label.into(), f.into()));
    if first_file(dir, "artisan") && first_file(dir, "composer.json") {
        return found("laravel", "Laravel", "artisan");
    }
    if first_file(dir, "pubspec.yaml")
        && source(dir, "pubspec.yaml")
            .lines()
            .any(|l| l.trim().starts_with("sdk: flutter") || l.trim() == "flutter:")
    {
        return found("flutter", "Flutter", "pubspec.yaml");
    }
    if first_file(dir, "manage.py") {
        return found("django", "Django", "manage.py");
    }
    if let Some((manifest, kt, spring)) = jvm(dir) {
        let tool = if manifest == "pom.xml" {
            "Maven"
        } else {
            "Gradle"
        };
        let label = match (kt, spring) {
            (true, true) => "Kotlin · Spring Boot",
            (true, false) => "Kotlin",
            (false, true) => "Java · Spring Boot",
            _ => "Java",
        };
        return found(
            if kt {
                "kotlin"
            } else if spring {
                "spring"
            } else {
                "java"
            },
            &format!("{label} · {tool}"),
            manifest,
        );
    }
    let py = ["pyproject.toml", "requirements.txt", "Pipfile", "setup.py"]
        .into_iter()
        .find(|f| first_file(dir, f));
    if py.is_none() && first_file(dir, "__main__.py") && !pkg {
        return found("python", "Python", "__main__.py");
    }
    if py.is_some()
        || [
            "main.py",
            "app.py",
            "app/main.py",
            "src/main.py",
            "src/app.py",
            "server.py",
            "api/main.py",
            "run.py",
        ]
        .iter()
        .any(|f| first_file(dir, f))
    {
        if let Some((stack, file, _)) = py_entry(dir) {
            return found(
                stack,
                if stack == "fastapi" {
                    "FastAPI"
                } else {
                    "Flask"
                },
                file,
            );
        }
        let deps = format!(
            "{}\n{}",
            source(dir, "pyproject.toml"),
            source(dir, "requirements.txt")
        )
        .to_lowercase();
        if deps.contains("fastapi") {
            return found("fastapi", "FastAPI", py.unwrap_or("main.py"));
        }
        if deps.contains("flask") {
            return found("flask", "Flask", py.unwrap_or("app.py"));
        }
        if !pkg {
            if let Some(f) = [
                "main.py",
                "app.py",
                "run.py",
                "server.py",
                "src/main.py",
                "src/app.py",
                "app/main.py",
                "api/main.py",
                "__main__.py",
            ]
            .into_iter()
            .find(|f| first_file(dir, f))
            {
                return found("python", "Python", f);
            }
        }
    }
    if let Some((_, executor, _)) = nx(dir) {
        let (id, label) = if executor.contains("angular") {
            ("angular", "Angular")
        } else if executor.contains("vite") {
            ("vite", "Vite")
        } else if executor.contains("next") {
            ("next", "Next.js")
        } else {
            ("node", "Node.js")
        };
        return found(id, &format!("{label} · Nx"), "project.json");
    }
    if !pkg {
        return None;
    }
    let p = read_json_file(&dir.join("package.json"))?;
    let has = |key: &str| {
        ["dependencies", "devDependencies"]
            .iter()
            .any(|d| p[*d].get(key).is_some())
    };
    let script = selected_script(&p);
    let command = script
        .map(|k| p["scripts"][k].as_str().unwrap_or_default())
        .unwrap_or_default();
    let vite = has("vite") || command.split_whitespace().any(|s| s == "vite");
    let workspace = p.get("workspaces").is_some()
        || ["turbo.json", "nx.json", "pnpm-workspace.yaml"]
            .iter()
            .any(|n| first_file(dir, n));
    if script.is_none()
        && !first_file(dir, "index.js")
        && dir.ancestors().skip(1).take(4).any(workspace_root)
    {
        return None;
    }
    let (stack, label) = if workspace
        && (script.is_none() || command.contains("turbo ") || command.contains("nx "))
    {
        if script.is_none() {
            return None;
        }
        ("node", "Node.js · Workspace")
    } else if first_file(dir, "angular.json")
        || has("@angular/core")
        || command.contains("ng serve")
    {
        ("angular", "Angular")
    } else if first_file(dir, "nest-cli.json")
        || has("@nestjs/core")
        || command.contains("nest start")
    {
        ("nest", "NestJS")
    } else if has("nuxt")
        || ["nuxt.config.ts", "nuxt.config.js", "nuxt.config.mjs"]
            .iter()
            .any(|f| first_file(dir, f))
    {
        ("nuxt", "Nuxt")
    } else if has("next") {
        ("next", "Next.js")
    } else if has("vue") || has("@vue/cli-service") || first_file(dir, "vue.config.js") {
        ("vue", if vite { "Vue · Vite" } else { "Vue" })
    } else if has("react") {
        ("react", if vite { "React + Vite" } else { "React" })
    } else if vite {
        ("vite", "Vite")
    } else {
        ("node", "Node.js")
    };
    found(stack, label, "package.json")
}

fn selected_script(p: &serde_json::Value) -> Option<&'static str> {
    ["dev", "start:dev", "serve", "start"]
        .into_iter()
        .find(|s| p["scripts"][*s].is_string())
}

pub fn workspace_root(dir: &Path) -> bool {
    [
        "pnpm-workspace.yaml",
        "nx.json",
        "turbo.json",
        "settings.gradle",
        "settings.gradle.kts",
    ]
    .iter()
    .any(|f| first_file(dir, f))
        || read_json_file(&dir.join("package.json")).is_some_and(|p| p.get("workspaces").is_some())
}
pub(super) fn manager(dir: &Path) -> &'static str {
    for root in dir.ancestors().take(6) {
        let p = read_json_file(&root.join("package.json")).unwrap_or_default();
        if let Some(m) = p["packageManager"]
            .as_str()
            .and_then(|v| v.split('@').next())
        {
            if let Some(m) = ["npm", "pnpm", "yarn", "bun"].into_iter().find(|a| *a == m) {
                return m;
            }
        }
        for (name, m) in [
            ("pnpm-lock.yaml", "pnpm"),
            ("pnpm-workspace.yaml", "pnpm"),
            ("yarn.lock", "yarn"),
            ("bun.lockb", "bun"),
            ("bun.lock", "bun"),
            ("package-lock.json", "npm"),
        ] {
            if first_file(root, name) {
                return m;
            }
        }
        if root.join(".git").exists() {
            break;
        }
    }
    "npm"
}

fn java_command(dir: &Path) -> String {
    let Some((build, _, spring)) = jvm(dir) else {
        return "gradle run".into();
    };
    let mvn = build == "pom.xml";
    let wrapper = if mvn { "mvnw.cmd" } else { "gradlew.bat" };
    let mut exe = if mvn { "mvn" } else { "gradle" }.to_owned();
    for (depth, base) in dir.ancestors().take(5).enumerate() {
        if first_file(base, wrapper) {
            exe = format!(
                "{}{}",
                if depth == 0 {
                    ".\\".into()
                } else {
                    "..\\".repeat(depth)
                },
                wrapper
            );
            break;
        }
        if base.join(".git").exists() {
            break;
        }
    }
    let task = match (mvn, spring) {
        (true, true) => "spring-boot:run",
        (true, false) => "exec:java",
        (false, true) => "bootRun",
        _ => "run",
    };
    format!("{exe} {task}")
}

pub fn command(dir: &Path, stack: &str) -> String {
    let python = if first_file(dir, ".venv/Scripts/python.exe") {
        r".venv\Scripts\python.exe"
    } else if first_file(dir, "venv/Scripts/python.exe") {
        r"venv\Scripts\python.exe"
    } else if first_file(dir, "uv.lock") {
        "uv run python"
    } else if first_file(dir, "poetry.lock") {
        "poetry run python"
    } else {
        "python"
    };
    match stack {
        "java" | "kotlin" | "spring" => java_command(dir),
        "laravel" => "php artisan serve".into(),
        "flutter" => "flutter run".into(),
        "django" => format!("{python} manage.py runserver"),
        "fastapi" => format!(
            "{python} -m uvicorn {} --reload",
            py_entry(dir).map(|t| t.2).unwrap_or("main:app".into())
        ),
        "flask" => format!(
            "{python} -m flask --app {} run",
            py_entry(dir).map(|t| t.2).unwrap_or("app".into())
        ),
        "python" => {
            let file = [
                "main.py",
                "app.py",
                "src/main.py",
                "run.py",
                "server.py",
                "src/app.py",
                "app/main.py",
                "api/main.py",
                "__main__.py",
            ]
            .into_iter()
            .find(|f| first_file(dir, f))
            .unwrap_or("main.py");
            format!("{python} {file}")
        }
        _ => {
            if let Some((cmd, _, _)) = nx(dir) {
                return cmd;
            }
            let pkg = read_json_file(&dir.join("package.json")).unwrap_or_default();
            let mgr = manager(dir);
            if let Some(script) = selected_script(&pkg) {
                if mgr == "npm" && script == "start" {
                    return "npm start".into();
                }
                return format!("{mgr} run {script}");
            }
            match stack {
                "angular" => r".\node_modules\.bin\ng.cmd serve".into(),
                "nest" => r".\node_modules\.bin\nest.cmd start --watch".into(),
                "nuxt" => r".\node_modules\.bin\nuxt.cmd dev".into(),
                "vite" => r".\node_modules\.bin\vite.cmd".into(),
                _ if first_file(dir, "index.js") => "node index.js".into(),
                _ => format!("{mgr} start"),
            }
        }
    }
}

fn num(v: &str) -> Option<u16> {
    let v = v.trim().trim_matches(['\'', '"']);
    let v = if v.starts_with("\u{24}{") {
        v.split_once(':')?.1
    } else {
        v
    };
    v.chars()
        .take_while(char::is_ascii_digit)
        .collect::<String>()
        .parse()
        .ok()
        .filter(|n| *n > 0)
}
fn property(text: &str, key: &str) -> Option<u16> {
    text.lines().find_map(|line| {
        let (name, val) = line.trim().split_once(['=', ':'])?;
        if name.trim() != key {
            return None;
        }
        num(val)
    })
}
fn script_port(text: &str) -> Option<u16> {
    let mut words = text.split_whitespace();
    while let Some(word) = words.next() {
        let val = match word {
            "--port" | "-p" => words.next(),
            _ => word
                .strip_prefix("--port=")
                .or_else(|| word.strip_prefix("PORT=")),
        };
        if let Some(p) = val.and_then(num) {
            return Some(p);
        }
    }
    None
}
pub fn port(dir: &Path, stack: &str) -> Option<u16> {
    let env = source(dir, ".env");
    let setting = |key| property(&env, key);
    match stack {
        "spring" | "java" | "kotlin" => {
            if let Some(p) = setting("SERVER_PORT") {
                return Some(p);
            }
            for file in [
                "src/main/resources/application.properties",
                "src/main/resources/application.yml",
                "src/main/resources/application.yaml",
                "application.properties",
                "application.yml",
                "application.yaml",
            ] {
                let conf = source(dir, file);
                if let Some(p) = property(&conf, "server.port") {
                    return Some(p);
                }
                let mut server = false;
                for line in conf.lines() {
                    if line.trim().is_empty() || line.trim().starts_with('#') {
                        continue;
                    }
                    if !line.starts_with(char::is_whitespace) {
                        server = line.trim() == "server:"
                    }
                    if server {
                        if let Some(p) = property(line, "port") {
                            return Some(p);
                        }
                    }
                }
            }
            return if stack == "spring" || jvm(dir).is_some_and(|t| t.2) {
                Some(8080)
            } else {
                None
            };
        }
        "django" | "fastapi" | "laravel" => {
            return setting("SERVER_PORT")
                .or_else(|| setting("PORT"))
                .or(Some(8000))
        }
        "flask" => {
            return setting("FLASK_RUN_PORT")
                .or_else(|| setting("PORT"))
                .or(Some(5000))
        }
        "flutter" | "python" => return None,
        _ => {}
    }
    if let Some((_, _, Some(port))) = nx(dir) {
        return Some(port);
    }
    let pkg = read_json_file(&dir.join("package.json")).unwrap_or_default();
    let script = selected_script(&pkg)
        .and_then(|s| pkg["scripts"][s].as_str())
        .unwrap_or("");
    if let Some(p) = script_port(script) {
        return Some(p);
    }
    if stack == "angular" {
        if let Some(angular) = read_json_file(&dir.join("angular.json")) {
            if let Some(projects) = angular["projects"].as_object() {
                let project = angular["defaultProject"]
                    .as_str()
                    .and_then(|n| projects.get(n))
                    .or_else(|| {
                        projects
                            .values()
                            .find(|v| v["projectType"] == "application")
                    })
                    .or_else(|| projects.values().next());
                if let Some(p) = project
                    .and_then(|p| {
                        p.pointer("/architect/serve/options/port")
                            .or_else(|| p.pointer("/targets/serve/options/port"))
                    })
                    .and_then(|v| v.as_u64())
                    .and_then(|v| u16::try_from(v).ok())
                    .filter(|n| *n > 0)
                {
                    return Some(p);
                }
            }
        }
    }
    if stack == "nuxt" {
        if let Some(p) = setting("NUXT_PORT").or_else(|| setting("NITRO_PORT")) {
            return Some(p);
        }
    }
    for file in [
        "vite.config.ts",
        "vite.config.js",
        "vite.config.mjs",
        "vite.config.mts",
        "nuxt.config.ts",
        "nuxt.config.js",
        "vue.config.js",
    ] {
        let conf = source(dir, file);
        for line in conf.lines().filter(|l| !l.trim().starts_with("//")) {
            for part in line.split(['{', ',']) {
                if let Some(p) = part
                    .trim_start()
                    .strip_prefix("port")
                    .and_then(|s| s.trim_start().strip_prefix(':'))
                    .and_then(num)
                {
                    return Some(p);
                }
            }
        }
    }
    if let Some(p) = setting("PORT") {
        return Some(p);
    }
    if stack == "nest" {
        let code = source(dir, "src/main.ts");
        if let Some(args) = code.split(".listen(").nth(1) {
            if let Some(p) = num(args).or_else(|| {
                args.split_once("??")
                    .or_else(|| args.split_once("||"))
                    .and_then(|x| num(x.1))
            }) {
                return Some(p);
            }
        }
    }
    if script.contains("turbo ") || script.contains("nx run-many") {
        return None;
    }
    if script.split_whitespace().any(|s| s == "vite")
        || pkg["devDependencies"].get("vite").is_some()
    {
        return Some(5173);
    }
    match stack {
        "angular" => Some(4200),
        "vue" => Some(8080),
        "vite" => Some(5173),
        "nest" | "next" | "nuxt" | "react" | "node" => Some(3000),
        _ => None,
    }
}

pub fn with_port(dir: &Path, line: &mut String, port: u16) {
    if line.contains("nx.cmd serve ") {
        line.push_str(&format!(" --port={port}"))
    } else if line.ends_with(" manage.py runserver") {
        line.push_str(&format!(" 127.0.0.1:{port}"))
    } else if line.contains(" -m uvicorn ")
        || line.contains(" -m flask ")
        || line == "php artisan serve"
    {
        if !line.contains("--port") {
            line.push_str(&format!(" --port {port}"))
        }
    } else if line == "flutter run" {
        line.push_str(&format!(
            " -d web-server --web-hostname=127.0.0.1 --web-port={port}"
        ))
    } else if line.ends_with(" spring-boot:run") {
        line.push_str(&format!(
            " -Dspring-boot.run.arguments=--server.port={port}"
        ))
    } else if line.ends_with(" bootRun") {
        line.push_str(&format!(" --args=--server.port={port}"))
    } else if line.starts_with(".\\node_modules\\.bin\\") && !line.contains("nest.cmd") {
        line.push_str(&format!(" --port {port}"))
    } else if let Some(pkg) = read_json_file(&dir.join("package.json")) {
        let Some(key) = selected_script(&pkg) else {
            return;
        };
        if *line != command(dir, "node") {
            return;
        }
        let script = pkg["scripts"][key].as_str().unwrap_or("");
        if script.split_whitespace().any(|s| {
            matches!(
                s,
                "vite" | "next" | "ng" | "nuxt" | "nuxi" | "vue-cli-service"
            )
        }) {
            if line.starts_with("npm ") {
                line.push_str(" --")
            }
            line.push_str(&format!(" --port {port}"))
        }
    }
}

pub fn runtime_path(program: &str) -> Option<String> {
    let paths = std::env::var_os("PATH")?;
    for dir in std::env::split_paths(&paths) {
        if !dir.is_absolute() || dir.ends_with("WindowsApps") {
            continue;
        }
        for ext in ["exe", "bat", "cmd"] {
            let path = dir.join(format!("{program}.{ext}"));
            if path.is_file() {
                return Some(path.display().to_string());
            }
        }
    }
    None
}
#[cfg(test)]
mod tests {
    use super::*;
    use crate::{detect_port, detect_stack, launch_command, run_command_for, scan_root};
    fn put(dir: &Path, file: &str, data: &str) {
        let path = dir.join(file);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, data).unwrap();
    }
    fn check(d: &Path, id: &str, cmd: &str, port: Option<u16>) {
        let t = detect_stack(d).unwrap().0;
        assert_eq!(t, id);
        assert_eq!(run_command_for(d, &t), cmd);
        assert_eq!(detect_port(d, &t), port);
    }
    #[test]
    fn nx_targets() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "nx.json", "{}");
        let site = tmp.path().join("apps/front");
        put(
            &site,
            "project.json",
            r#"{"name":"web","targets":{"serve":{"executor":"@nx/angular:dev-server","options":{"port":4400}}}}"#,
        );
        check(
            &site,
            "angular",
            r"..\..\node_modules\.bin\nx.cmd serve web",
            Some(4400),
        );
    }
    #[test]
    fn web_projects() {
        let tmp = tempfile::tempdir().unwrap();
        let d = tmp.path();
        put(
            d,
            "package.json",
            r#"{"scripts":{"start":"ng serve"},"dependencies":{"@angular/core":"17"}}"#,
        );
        put(
            d,
            "angular.json",
            r#"{"projects":{"frontend":{"architect":{"serve":{"options":{"port":4401}}}}}}"#,
        );
        check(d, "angular", "npm start", Some(4401));
        for (key, script, id, port) in [
            ("vue", "vite", "vue", 5173),
            ("nuxt", "nuxt dev", "nuxt", 3000),
            ("next", "next dev", "next", 3000),
            ("vite", "vite", "vite", 5173),
            ("react", "react-scripts start", "react", 3000),
            ("@nestjs/core", "nest start", "nest", 3000),
        ] {
            let t = tempfile::tempdir().unwrap();
            put(
                t.path(),
                "package.json",
                &serde_json::json!({"scripts":{"dev":script},"dependencies":{(key):"1"}})
                    .to_string(),
            );
            check(t.path(), id, "npm run dev", Some(port));
            let mut line = command(t.path(), id);
            with_port(t.path(), &mut line, 4321);
            if !matches!(id, "nest" | "react") {
                assert!(line.ends_with(" -- --port 4321"));
            }
        }
    }
    #[test]
    fn monorepo_and_locks() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let api = root.join("apps/backend");
        put(
            root,
            "package.json",
            r#"{"workspaces":["apps/*"],"packageManager":"pnpm@10.1"}"#,
        );
        put(
            &api,
            "package.json",
            r#"{"scripts":{"start:dev":"nest start --watch"},"dependencies":{"@nestjs/core":"11"}}"#,
        );
        put(
            &api,
            "src/main.ts",
            "await app.listen(process.env.PORT ?? 3123)",
        );
        put(root, ".venv/pkg/manage.py", "");
        put(root, "node_modules/vue/package.json", "{}");
        check(&api, "nest", "pnpm run start:dev", Some(3123));
        assert_eq!(scan_root(root.display().to_string()).unwrap().len(), 1);
        put(&api, "yarn.lock", "");
        assert_eq!(manager(&api), "yarn");
        put(
            &api,
            "package.json",
            r#"{"packageManager":"bun@1","scripts":{"dev":"vite --port=5179"}}"#,
        );
        check(&api, "vite", "bun run dev", Some(5179));
    }
    #[test]
    fn java_and_kotlin() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        put(root, "mvnw.cmd", "");
        put(
            root,
            "api/pom.xml",
            "<artifactId>spring-boot-starter-web</artifactId>",
        );
        put(
            root,
            "api/src/main/resources/application.yml",
            "management:\n  port: 9999\nserver:\n  port: \u{24}{PORT:8123}",
        );
        check(
            &root.join("api"),
            "spring",
            r"..\mvnw.cmd spring-boot:run",
            Some(8123),
        );
        put(root, "gradlew.bat", "");
        put(
            root,
            "build.gradle.kts",
            r#"plugins { kotlin("jvm"); id("org.springframework.boot") }"#,
        );
        put(
            root,
            "src/main/resources/application.properties",
            "server.port = 9123",
        );
        check(root, "kotlin", r".\gradlew.bat bootRun", Some(9123));
        let mut line = command(root, "kotlin");
        with_port(root, &mut line, 9124);
        assert!(line.ends_with("--args=--server.port=9124"));
    }
    #[test]
    fn python_php_flutter() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        put(root, "app/main.py", "api = FastAPI()");
        put(root, ".venv/Scripts/python.exe", "");
        check(
            root,
            "fastapi",
            r".venv\Scripts\python.exe -m uvicorn app.main:api --reload",
            Some(8000),
        );
        assert_eq!(scan_root(root.display().to_string()).unwrap().len(), 1);
        put(root, "manage.py", "");
        check(
            root,
            "django",
            r".venv\Scripts\python.exe manage.py runserver",
            Some(8000),
        );
        put(root, "flask/app.py", "app=Flask(__name__)");
        put(root, "flask/.env", "FLASK_RUN_PORT=5100");
        check(
            &root.join("flask"),
            "flask",
            "python -m flask --app app:app run",
            Some(5100),
        );
        put(root, "site/package.json", "{}");
        put(root, "site/artisan", "");
        put(root, "site/composer.json", "{}");
        check(
            &root.join("site"),
            "laravel",
            "php artisan serve",
            Some(8000),
        );
        put(
            root,
            "mobile/pubspec.yaml",
            "dependencies:\n  flutter:\n    sdk: flutter",
        );
        check(&root.join("mobile"), "flutter", "flutter run", None);
        for cmd in [
            "php artisan serve",
            "python manage.py runserver",
            "flutter run",
            "python -m uvicorn main:app --reload",
            "python -m flask --app app run",
        ] {
            let mut line = cmd.to_string();
            with_port(root, &mut line, 9021);
            assert!(line.ends_with("9021"));
        }
        assert!(launch_command(root, "flutter run", Some(0)).is_err());
    }
}
