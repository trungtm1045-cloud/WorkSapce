use base64::Engine;
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, Stdio};
use std::sync::Mutex;

#[derive(Default)]
pub struct PowerToy(Mutex<Option<Child>>, Mutex<Option<tempfile::TempDir>>, Mutex<Option<tempfile::TempDir>>);

fn stop_worker(worker: &mut Option<Child>) {
    if let Some(mut old) = worker.take() {
        drop(old.stdin.take());
        for _ in 0..50 {
            if matches!(old.try_wait(), Ok(Some(_))) {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
        if !matches!(old.try_wait(), Ok(Some(_))) {
            let _ = old.kill();
            let _ = old.wait();
        }
    }
}

impl PowerToy {
    pub fn shutdown(&self) {
        if let Ok(mut worker) = self.0.lock() {
            stop_worker(&mut worker);
            if let Ok(mut folder) = self.1.lock() {
                folder.take();
                if let Ok(mut helper) = self.2.lock() { helper.take(); }
            }
        }
    }
}

// Native libraries must come from the build, never from a WebView-provided path.
fn unpack_ocr() -> std::io::Result<tempfile::TempDir> {
    let dir = tempfile::Builder::new()
        .prefix("workspace-ocr-")
        .tempdir()?;
    let files: &[(&str, &[u8])] = &[
        (
            "leptonica-1.82.0.dll",
            include_bytes!("../ocr/leptonica-1.82.0.dll.gz"),
        ),
        (
            "tesseract50.dll",
            include_bytes!("../ocr/tesseract50.dll.gz"),
        ),
        (
            "vie.traineddata",
            include_bytes!("../ocr/vie.traineddata.gz"),
        ),
        (
            "eng.traineddata",
            include_bytes!("../ocr/eng.traineddata.gz"),
        ),
    ];
    for &(name, bytes) in files {
        let mut file = std::fs::File::create_new(dir.path().join(name))?;
        std::io::copy(&mut flate2::read::GzDecoder::new(bytes), &mut file)?;
    }
    std::fs::write(dir.path().join("LICENSE"), include_bytes!("../ocr/LICENSE"))?;
    std::fs::write(
        dir.path().join("leptonica-license.txt"),
        include_bytes!("../ocr/leptonica-license.txt"),
    )?;
    Ok(dir)
}

#[tauri::command]
pub async fn powertoy_config(
    app: tauri::AppHandle,
    state: tauri::State<'_, PowerToy>,
    mut config: serde_json::Value,
) -> Result<(), String> {
    let mut worker = state.0.lock().map_err(|e| e.to_string())?;
    let enabled = config["enabled"].as_bool().unwrap_or(false);
    let obj = config
        .as_object_mut()
        .ok_or("Invalid PowerToy configuration")?;
    obj.retain(|name, _| !name.eq_ignore_ascii_case("ocrDir"));
    let mut ocr = state.1.lock().map_err(|e| e.to_string())?;
    if enabled && config["tools"][9]["on"] == true && ocr.is_none() {
        *ocr = Some(unpack_ocr().map_err(|e|format!("OCR vie + eng: {e}"))?);
    }
    config["ocrDir"] = serde_json::json!(ocr.as_ref().map(|dir| dir.path()));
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
    stop_worker(&mut worker);
    if !enabled {
        *ocr = None;
        state.2.lock().map_err(|e|e.to_string())?.take();
        return Ok(());
    }
    let dir = tempfile::Builder::new().prefix("workspace-tools-").tempdir().map_err(|e|e.to_string())?;
    let path=dir.path().join("Tools.exe");
    std::fs::write(&path, include_bytes!(concat!(env!("OUT_DIR"),"/Tools.exe"))).map_err(|e|e.to_string())?;
    let mut child=crate::hidden_command(path.to_str().ok_or("Invalid helper path")?)
        .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
        .spawn().map_err(|e| e.to_string())?;
    let packet = serde_json::json!({
        "appPid": std::process::id(),
        "logo": base64::engine::general_purpose::STANDARD.encode(include_bytes!("../icons/icon.ico")),
        "config": config.to_string()
    });
    let mut output = BufReader::new(child.stdout.take().ok_or("Không mở được stdout")?);
    let result = (|| -> Result<_, String> {
        writeln!(
            child.stdin.as_mut().ok_or("Không mở được stdin")?,
            "{packet}"
        )
        .map_err(|e| e.to_string())?;
        let (tx,rx)=std::sync::mpsc::channel();
        std::thread::spawn(move||{
            let mut line=String::new();
            let read=output.read_line(&mut line);
            let _=tx.send((read,line,output));
        });
        let (read,line,output)=rx.recv_timeout(std::time::Duration::from_secs(8)).map_err(|_|"PowerToy timeout (8s)")?;
        read.map_err(|e|e.to_string())?;
        match line.trim() {
            "READY" => Ok(output),
            "" => Err("PowerToy không khởi động được.".into()),
            message => Err(message.into()),
        }
    })();
    if let Ok(output) = result {
        *state.2.lock().map_err(|e|e.to_string())?=Some(dir);
        std::thread::spawn(move || {
            use tauri::Emitter;
            for message in output.lines().map_while(Result::ok) {
                if matches!(message.as_str(),"ocr-windows"|"ocr-local"){let _=app.emit_to("main","power-ocr",message);continue}
                if matches!(message.as_str(), "ports" | "logs" | "launcher") {
                    crate::tray::restore_workspace(app.clone());
                    let _ = app.emit_to("main", "power-page", message);
                }
            }
        });
        *worker = Some(child);
        Ok(())
    } else {
        drop(child.stdin.take());
        let _ = child.kill();
        let _ = child.wait();
        result.map(|_|())
    }
}
