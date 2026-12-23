fn main() {
    use std::{env,fs,path::PathBuf,process::Command};
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    let mut code=String::new();
    for f in ["powertoy","powerextras","powerwindows","powerocr","powerscroll","powerdesk","powerentry"] {
        let file=format!("src/{f}.cs");
        println!("cargo:rerun-if-changed={file}");
        code.push_str(&fs::read_to_string(file).unwrap());
        code.push('\n');
    }
    fs::write(out.join("tools.cs"),code).unwrap();
    let csc=PathBuf::from(env::var_os("WINDIR").unwrap()).join(r"Microsoft.NET\Framework64\v4.0.30319\csc.exe");
    assert!(Command::new(csc).current_dir(&out).args(["/nologo","/codepage:65001","/platform:x64","/optimize+","/r:System.Windows.Forms.dll,System.Drawing.dll,System.Web.Extensions.dll,System.Core.dll,Microsoft.CSharp.dll,System.Xml.dll","/out:Tools.exe","tools.cs"]).status().unwrap().success());
    println!("cargo:rerun-if-changed=../ui");
    tauri_build::build()
}
