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
    assert!(Command::new(&csc).current_dir(&out).args(["/nologo","/codepage:65001","/platform:x64","/optimize+","/r:System.Windows.Forms.dll,System.Drawing.dll,System.Web.Extensions.dll,System.Core.dll,Microsoft.CSharp.dll,System.Xml.dll","/out:Tools.exe","tools.cs"]).status().unwrap().success());
    println!("cargo:rerun-if-changed=src/desktop_lab.cs");
    println!("cargo:rerun-if-changed=src/desktop_dock.cs");
    println!("cargo:rerun-if-changed=src/desktop_devices.cs");
    println!("cargo:rerun-if-changed=src/desktop_panels.cs");

    println!("cargo:rerun-if-changed=src/desktop_glass.cs");
    println!("cargo:rerun-if-changed=src/desktop_taskbar.cs");
    let kits = PathBuf::from(env::var_os("ProgramFiles(x86)").unwrap())
        .join(r"Windows Kits\10\UnionMetadata");
    let metadata = fs::read_dir(kits).expect("Windows 11 SDK").flatten()
        .filter(|entry| entry.file_name().to_string_lossy().starts_with("10."))
        .map(|entry| entry.path().join("Windows.winmd"))
        .filter(|path| path.is_file()).max().expect("Windows.winmd");
    assert!(Command::new(&csc).arg(format!("/lib:{}",csc.parent().unwrap().join("WPF").display())).args(["/nologo","/target:winexe","/codepage:65001","/platform:x64","/optimize+","/r:System.Windows.Forms.dll,System.Drawing.dll,System.Web.Extensions.dll,System.Core.dll,System.Runtime.WindowsRuntime.dll,System.Numerics.dll,System.Numerics.Vectors.dll,System.Runtime.dll,Microsoft.CSharp.dll,UIAutomationClient.dll,UIAutomationTypes.dll,WindowsBase.dll",r"/win32icon:icons\icon.ico"])
        .arg(format!("/r:{}",metadata.display()))
        .arg(format!("/out:{}",out.join("Desktop.exe").display())).args([r"src\desktop_lab.cs",r"src\desktop_glass.cs",r"src\desktop_taskbar.cs",r"src\desktop_dock.cs",r"src\desktop_panels.cs",r"src\desktop_devices.cs"]).status().unwrap().success());
    println!("cargo:rerun-if-changed=../ui");
    println!("cargo:rerun-if-changed=icons");
    tauri_build::build()
}
