//! Native client launcher. Credentials remain entirely with the provider.
use serde_json::{json, Value};
use std::{env, path::{Path, PathBuf}, process::Command};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Vendor { Grok, DeepSeek }
impl Vendor {
    fn parse(v: &str) -> Result<Self, String> {
        match v { "grok" => Ok(Self::Grok), "deepseek" => Ok(Self::DeepSeek), _ => Err("invalid".into()) }
    }
    fn name(self) -> &'static str { match self { Self::Grok => "grok", Self::DeepSeek => "deepseek" } }
    fn auth(self) -> &'static str { match self { Self::Grok => "oauth", Self::DeepSeek => "apiKey" } }
    fn docs(self) -> &'static str {
        match self {
            Self::Grok => "https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/docs/user-guide/01-getting-started.md",
            Self::DeepSeek => "https://github.com/deepseek-ai/deepseek-harness/releases",
        }
    }
}
#[derive(Clone, Debug)]
struct Client { exe: PathBuf, args: Vec<String>, kind: &'static str }
fn env_path(key: &str) -> Option<PathBuf> {
    env::var_os(key).map(PathBuf::from).filter(|p| p.is_absolute())
}
fn repository_root(p: &Path) -> Option<PathBuf> {
    p.ancestors().find(|d| d.join(".git").exists()).and_then(|d| d.canonicalize().ok())
}
// Only local absolute paths, never cwd-relative commands or repo-local executables.
fn local_path(p: &Path) -> bool {
    if !p.is_absolute() { return false; }
    #[cfg(windows)]
    {
        use std::path::{Component, Prefix};
        return matches!(p.components().next(), Some(Component::Prefix(x)) if matches!(x.kind(),Prefix::Disk(_) | Prefix::VerbatimDisk(_)));
    }
    #[cfg(not(windows))]
    true
}
fn safe_file(p: &Path, blocked: &[PathBuf]) -> Option<PathBuf> {
    if !local_path(p) || !p.is_file() { return None; }
    let resolved = p.canonicalize().ok()?;
    if !local_path(&resolved) || blocked.iter().any(|root| resolved.starts_with(root)) {
        return None;
    }
    Some(resolved)
}
fn candidates(roots: &[Option<PathBuf>], suffixes: &[&str]) -> Vec<PathBuf> {
    roots.iter().flatten().filter(|root| local_path(root))
        .flat_map(|root| suffixes.iter().map(move |suffix| root.join(suffix))).collect()
}
fn first_file(paths: &[PathBuf], blocked: &[PathBuf]) -> Option<PathBuf> {
    paths.iter().find_map(|p| safe_file(p, blocked))
}
struct Search {
    home: Option<PathBuf>, local: Option<PathBuf>, roaming: Option<PathBuf>,
    program_files: Vec<Option<PathBuf>>, path: Vec<PathBuf>, blocked: Vec<PathBuf>,
}
impl Search {
    fn system() -> Self {
        let cwd = env::current_dir().ok();
        let exe = env::current_exe().ok();
        let blocked = cwd.iter().chain(exe.iter()).filter_map(|p| repository_root(p)).collect();
        let path = env::var_os("PATH").map(|p| env::split_paths(&p)
            .filter(|p| local_path(p) && Some(p.as_path()) != cwd.as_deref() &&
                Some(p.as_path()) != exe.as_deref().and_then(Path::parent)).collect()).unwrap_or_default();
        Self { home: env_path("USERPROFILE"), local: env_path("LOCALAPPDATA"), roaming: env_path("APPDATA"),
            program_files: vec![env_path("ProgramFiles"),env_path("ProgramFiles(x86)"),env_path("ProgramW6432")], path, blocked }
    }
    fn find(&self, vendor: Vendor) -> Option<Client> {
        let mut paths = vec![];
        match vendor {
            Vendor::Grok => {
                paths.extend(candidates(&[self.home.clone()], &[r".grok\bin\grok.exe"]));
                paths.extend(candidates(&[self.local.clone()], &[r"Microsoft\WinGet\Links\grok.exe"]));
                paths.extend(candidates(&self.program_files, &[r"Grok Build\grok.exe",r"Grok Build\bin\grok.exe",r"xAI\Grok Build\grok.exe"]));
                paths.extend(self.path.iter().filter(|p| local_path(p)).map(|p| p.join("grok.exe")));
                first_file(&paths,&self.blocked).map(|exe| Client { exe, args:vec![], kind:"cli" })
            }
            Vendor::DeepSeek => {
                paths.extend(candidates(&[self.local.clone()], &[r"Programs\DeepSeek Harness\DeepSeek Harness.exe",r"DeepSeek Harness\DeepSeek Harness.exe"]));
                paths.extend(candidates(&self.program_files, &[r"DeepSeek Harness\DeepSeek Harness.exe"]));
                paths.extend(self.path.iter().filter(|p| local_path(p)).map(|p| p.join("DeepSeek Harness.exe")));
                if let Some(exe) = first_file(&paths,&self.blocked) {
                    return Some(Client { exe, args:vec![], kind:"desktop" });
                }
                let mut bins = self.path.clone();
                if let Some(roaming)=&self.roaming { bins.insert(0,roaming.join("npm")); }
                if let Some(exe)=first_file(&bins.iter().filter(|p|local_path(p)).map(|p|p.join("dsh.exe")).collect::<Vec<_>>(),&self.blocked) {
                    return Some(Client {exe,args:vec!["web".into()],kind:"cli"});
                }
                // Resolve documented npm entrypoint, not an executable shell shim.
                let script=first_file(&bins.iter().filter(|p|local_path(p)).map(|p|p.join(r"node_modules\@deepseek-ai\dsh\lib\bin.js")).collect::<Vec<_>>(),&self.blocked)?;
                let mut nodes=candidates(&self.program_files,&[r"nodejs\node.exe"]);
                nodes.extend(self.path.iter().filter(|p|local_path(p)).map(|p|p.join("node.exe")));
                let exe=first_file(&nodes,&self.blocked)?;
                Some(Client {exe,args:vec![script.to_str()?.into(),"web".into()],kind:"cli"})
            }
        }
    }
}
fn response(vendor: Vendor, status: &str, client: Option<&Client>) -> Value {
    json!({"vendor":vendor.name(),"status":status,"kind":client.map(|c|c.kind),
        "installUrl":vendor.docs(),"authentication":vendor.auth(),"chatInStudio":false})
}
pub fn info(name: &str) -> Result<Value,String> {
    let vendor=Vendor::parse(name)?;
    let client=Search::system().find(vendor);
    Ok(response(vendor,if client.is_some() {"installed"} else {"missing"},client.as_ref()))
}
pub fn launch(name: &str, root: &Path) -> Result<Value,String> {
    let vendor=Vendor::parse(name)?;
    let client=Search::system().find(vendor).ok_or("missing")?;
    let dir=root.join("external-clients").join(vendor.name());
    std::fs::create_dir_all(&dir).map_err(|_|"storage")?;
    let mut command=Command::new(&client.exe);
    command.args(&client.args).current_dir(dir).env_remove("NODE_OPTIONS")
        .env_remove("ELECTRON_RUN_AS_NODE").env_remove("XAI_API_KEY").env_remove("DEEPSEEK_API_KEY");
    #[cfg(windows)]
    if client.kind=="cli" {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0000_0010); // Deliberate interactive CLI window
    }
    if vendor==Vendor::Grok { command.env("GROK_HOME", root.join("external-clients").join("grok-home")); }
    command.spawn().map_err(|_|"launch")?;
    Ok(response(vendor,"launched",Some(&client)))
}
#[cfg(test)]
mod tests {
    use super::*;
    fn fixture()->(tempfile::TempDir,Search) {
        let dir=tempfile::tempdir().unwrap();
        let base=dir.path();
        let blocked=base.join("checkout");
        std::fs::create_dir_all(&blocked).unwrap();
        let search=Search {home:Some(base.join("User Different")),local:Some(base.join("local")),
            roaming:Some(base.join("roaming")),program_files:vec![Some(base.join("PF"))],
            path:vec![PathBuf::from("."),blocked.clone(),base.join("custom bin")],blocked:vec![blocked.canonicalize().unwrap()]};
        (dir,search)
    }
    fn touch(p:&Path) {
        std::fs::create_dir_all(p.parent().unwrap()).unwrap();
        std::fs::write(p,b"fixture only").unwrap();
    }
    #[test]
    fn studio_external_known_install_and_custom_path() {
        let (_dir,s)=fixture();
        assert!(s.find(Vendor::Grok).is_none());
        touch(&s.path[1].join("grok.exe"));
        assert!(s.find(Vendor::Grok).is_none());
        touch(&s.path[2].join("grok.exe"));
        assert!(s.find(Vendor::Grok).unwrap().args.is_empty());
        let preferred=s.home.as_ref().unwrap().join(r".grok\bin\grok.exe");
        touch(&preferred);
        assert_eq!(s.find(Vendor::Grok).unwrap().exe,preferred.canonicalize().unwrap());
    }
    #[test]
    fn studio_external_deepseek_app_or_cli() {
        let (_dir,s)=fixture();
        touch(&s.roaming.as_ref().unwrap().join(r"npm\node_modules\@deepseek-ai\dsh\lib\bin.js"));
        touch(&s.path[2].join("node.exe"));
        assert_eq!(s.find(Vendor::DeepSeek).unwrap().kind,"cli");
        let app=s.local.as_ref().unwrap().join(r"Programs\DeepSeek Harness\DeepSeek Harness.exe");
        touch(&app);
        assert_eq!(s.find(Vendor::DeepSeek).unwrap().exe,app.canonicalize().unwrap());
        assert_eq!(response(Vendor::DeepSeek,"installed",s.find(Vendor::DeepSeek).as_ref())["chatInStudio"],false);
        assert!(Vendor::parse("../grok").is_err());
    }
}
