use std::io::{BufRead, BufReader, Write};
use std::process::{Child, Stdio};
use std::sync::Mutex;

#[derive(Default)]
pub struct PowerToy(Mutex<Option<Child>>);

#[tauri::command]
pub async fn powertoy_config(
    app: tauri::AppHandle,
    state: tauri::State<'_, PowerToy>,
    config: serde_json::Value,
) -> Result<(), String> {
    let mut worker = state.0.lock().map_err(|e| e.to_string())?;
    let enabled = config["enabled"].as_bool().unwrap_or(false);
    if enabled {
        if let Some(child) = worker.as_mut() {
            if child.try_wait().map_err(|e| e.to_string())?.is_none() {
                if let Some(pipe) = child.stdin.as_mut() {
                    if writeln!(pipe, "{config}").is_ok() {
                        return Ok(());
                    }
                }
            }
        }
    }
    if let Some(mut old) = worker.take() {
        drop(old.stdin.take());
        for _ in 0..50 {
            if old.try_wait().map_err(|e| e.to_string())?.is_some() {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
        if old.try_wait().map_err(|e| e.to_string())?.is_none() {
            let _ = old.kill();
            let _ = old.wait();
        }
    }
    if !enabled {
        return Ok(());
    }
    let mut child = crate::hidden_command("powershell.exe");
    let mut child = child.args(["-NoProfile", "-NonInteractive", "-Sta", "-Command",
        "$ErrorActionPreference='Stop'; [Console]::InputEncoding=[Text.UTF8Encoding]::new($false); try { $packet=[Console]::ReadLine() | ConvertFrom-Json; Add-Type -TypeDefinition $packet.source -ReferencedAssemblies System.Windows.Forms,System.Drawing,System.Web.Extensions,System.Core,Microsoft.CSharp; [WorkSpace.PowerTools]::Run($packet.config) } catch { [Console]::WriteLine($_.Exception.Message -replace '[\r\n]+',' ') }"])
        .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
        .spawn().map_err(|e| e.to_string())?;
    let packet = serde_json::json!({"source":concat!(include_str!("powertoy.cs"),"\n",include_str!("powerextras.cs")),"config":config.to_string()});
    let mut output = BufReader::new(child.stdout.take().ok_or("Không mở được stdout")?);
    let result = (|| -> Result<(), String> {
        writeln!(
            child.stdin.as_mut().ok_or("Không mở được stdin")?,
            "{packet}"
        )
        .map_err(|e| e.to_string())?;
        let mut line = String::new();
        output.read_line(&mut line).map_err(|e| e.to_string())?;
        match line.trim() {
            "READY" => Ok(()),
            "" => Err("PowerToy không khởi động được.".into()),
            message => Err(message.into()),
        }
    })();
    if result.is_ok() {
        std::thread::spawn(move || {
            use tauri::Emitter;
            for message in output.lines().map_while(Result::ok) {
                if matches!(
                    message.as_str(),
                    "ports" | "logs" | "launcher" | "restart-watch"
                ) {
                    if message != "restart-watch" {
                        crate::tray::restore_workspace(app.clone());
                    }
                    let _ = app.emit_to("main", "power-page", message);
                }
            }
        });
        *worker = Some(child);
    } else {
        drop(child.stdin.take());
        let _ = child.kill();
        let _ = child.wait();
    }
    result
}
