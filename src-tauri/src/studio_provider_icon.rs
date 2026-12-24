//! Extract locally installed official app icons. No bundled vendor artwork.
use serde_json::{json, Value};

pub fn info(vendor: &str, root: &std::path::Path) -> Result<Value, String> {
    if !matches!(vendor, "codex" | "anti" | "claude" | "deepseek" | "grok") {
        return Err("invalid".into());
    }
    #[cfg(windows)]
    let data = native::provider_png(vendor).or_else(||native::local_png(vendor,root)).map(|png| {
        use base64::Engine;
        format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(png))
    });
    #[cfg(not(windows))]
    let data: Option<String> = None;
    Ok(json!({"dataUrl":data}))
}

#[cfg(windows)]
mod native {
    use std::{env, io::{Read, Write}, path::{Path, PathBuf}, os::windows::ffi::OsStrExt, ptr::null_mut};
    use windows_sys::Win32::{Graphics::Gdi::*, UI::WindowsAndMessaging::*};
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};

    const SIZE: usize = 64;
    fn roots() -> Vec<(String, PathBuf)> {
        ["LOCALAPPDATA","ProgramFiles","ProgramFiles(x86)","ProgramW6432"].iter()
            .filter_map(|k| env::var_os(k).map(PathBuf::from).filter(|p| p.is_absolute()).map(|p| (k.to_string(),p)))
            .collect()
    }
    fn app_candidates(vendor: &str) -> Vec<PathBuf> {
        let mut out = Vec::new();
        for (key, root) in roots() {
            let names: &[&str] = match (vendor, key.as_str()) {
                ("anti","LOCALAPPDATA") => &[r"Programs\antigravity\Antigravity.exe"],
                ("anti",_) => &[r"antigravity\Antigravity.exe"],
                ("codex","LOCALAPPDATA") => &[r"Programs\OpenAI\Codex\Codex.exe"],
                ("codex",_) => &[r"OpenAI\Codex\Codex.exe"],
                ("claude","LOCALAPPDATA") => &[r"AnthropicClaude\claude.exe",r"Programs\Claude\Claude.exe"],
                ("claude",_) => &[r"AnthropicClaude\claude.exe",r"Claude\Claude.exe"],
                ("deepseek","LOCALAPPDATA") => &[r"Programs\DeepSeek Harness\DeepSeek Harness.exe",r"DeepSeek Harness\DeepSeek Harness.exe"],
                ("deepseek",_) => &[r"DeepSeek Harness\DeepSeek Harness.exe"],
                ("grok","LOCALAPPDATA") => &[r"Programs\Grok Build\Grok Build.exe"],
                ("grok",_) => &[r"Grok Build\Grok Build.exe"],
                _ => &[]
            };
            out.extend(names.iter().map(|name|root.join(name)));
        }
        out
    }
    fn safe_file(p: &Path) -> Option<PathBuf> {
        use std::path::{Component,Prefix};
        if !p.is_file() {return None;}
        let resolved=p.canonicalize().ok()?;
        if !matches!(resolved.components().next(),Some(Component::Prefix(prefix)) if matches!(prefix.kind(),Prefix::Disk(_)|Prefix::VerbatimDisk(_))) {
            return None;
        }
        if resolved.ancestors().any(|d|d.join(".git").exists()) {return None;}
        Some(resolved)
    }
    fn read_png(path:&Path)->Option<Vec<u8>> {
        let path=safe_file(path)?;
        let mut png=Vec::new();
        std::fs::File::open(path).ok()?.take(256*1024+1).read_to_end(&mut png).ok()?;
        if png.len()>256*1024 || png.len()<24 || !png.starts_with(b"\x89PNG\r\n\x1a\n") {return None;}
        let w=u32::from_be_bytes(png[16..20].try_into().ok()?);
        let h=u32::from_be_bytes(png[20..24].try_into().ok()?);
        (w>0 && h>0 && w<=512 && h<=512).then_some(png)
    }
    // Personal icon files are optional runtime data, never source or a frontend path.
    pub(super) fn local_png(vendor:&str,root:&Path)->Option<Vec<u8>> {
        use std::os::windows::fs::MetadataExt;
        let filename=match vendor {
            "claude"=>"claude.png","deepseek"=>"deepseek.png","grok"=>"grok.png",_=>return None
        };
        let root=root.canonicalize().ok()?;
        let directory=root.join("provider-icons");
        let dm=std::fs::symlink_metadata(&directory).ok()?;
        if !dm.is_dir() || dm.file_type().is_symlink() || dm.file_attributes()&0x400!=0 {return None;}
        let directory=directory.canonicalize().ok()?;
        if directory.parent()!=Some(root.as_path()){return None;}
        let file=directory.join(filename);
        let fm=std::fs::symlink_metadata(&file).ok()?;
        if !fm.is_file() || fm.file_type().is_symlink() || fm.file_attributes()&0x400!=0 || fm.len()>256*1024 {return None;}
        let file=file.canonicalize().ok()?;
        if file.parent()!=Some(directory.as_path()){return None;}
        let png=read_png(&file)?;
        valid_png_structure(&png).then_some(png)
    }
    // Check actual PNG chunk boundaries, CRC values, required chunks and size.
    fn valid_png_structure(png:&[u8])->bool {
        if png.len()<45 || !png.starts_with(b"\x89PNG\r\n\x1a\n"){return false;}
        let mut at=8usize;
        let mut seen_idat=false;
        while at+12<=png.len(){
            let len=u32::from_be_bytes(png[at..at+4].try_into().unwrap()) as usize;
            if len>png.len()-at-12{return false;}
            let typ=&png[at+4..at+8];
            let data=&png[at+8..at+8+len];
            let expected=u32::from_be_bytes(png[at+8+len..at+12+len].try_into().unwrap());
            let mut crc=0xffff_ffffu32;
            for &byte in typ.iter().chain(data){
                crc^=byte as u32;
                for _ in 0..8{crc=if crc&1==0 {crc>>1}else{(crc>>1)^0xedb8_8320};}
            }
            if !crc!=expected{return false;}
            if at==8{
                if typ!=b"IHDR" || len!=13{return false;}
            } else if typ==b"IHDR"{return false;}
            if typ==b"IDAT"{seen_idat=true;}
            at+=12+len;
            if typ==b"IEND"{return len==0 && seen_idat && at==png.len();}
        }
        false
    }
    // Read only registered app package assets; exact known Store package family.
    fn codex_packaged_png()->Option<Vec<u8>> {
        let repo=RegKey::predef(HKEY_CURRENT_USER).open_subkey(
            r"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages").ok()?;
        let mut names=repo.enum_keys().filter_map(Result::ok).filter(|name|name.starts_with("OpenAI.Codex_") && name.ends_with("__2p2nqsd0c76g0")).collect::<Vec<_>>();
        names.sort();
        names.reverse();
        for name in names {
            let package=repo.open_subkey(&name).ok();
            let root=package.and_then(|p|p.get_value::<String,_>("PackageRootFolder").ok()).map(PathBuf::from);
            let Some(root)=root else {continue;};
            if root.file_name().and_then(|s|s.to_str())!=Some(name.as_str()) {continue;}
            for rel in [r"assets\Square44x44Logo.targetsize-64_altform-unplated.png",r"assets\Square44x44Logo.png",r"assets\icon.png"] {
                if let Some(png)=read_png(&root.join(rel)){return Some(png);}
            }
        }
        None
    }
    pub(super) fn provider_png(vendor:&str)->Option<Vec<u8>> {
        if vendor=="codex" {
            if let Some(png)=codex_packaged_png(){return Some(png);}
        }
        app_candidates(vendor).iter().filter_map(|p|safe_file(p)).find_map(|p|extract_png(&p))
    }

    // Draw on black and white to recover transparency even for legacy mask icons.
    // All handles are released, including on errors.
    fn extract_png(path:&Path)->Option<Vec<u8>> {
        let wide:Vec<u16>=path.as_os_str().encode_wide().chain(Some(0)).collect();
        unsafe {
            let mut icon=null_mut();
            let count=PrivateExtractIconsW(wide.as_ptr(),0,SIZE as i32,SIZE as i32,&mut icon,null_mut(),1,0);
            if count!=1 || icon.is_null(){return None;}
            let dc=CreateCompatibleDC(null_mut());
            if dc.is_null(){DestroyIcon(icon);return None;}
            let mut info:BITMAPINFO=std::mem::zeroed();
            info.bmiHeader.biSize=std::mem::size_of::<BITMAPINFOHEADER>() as u32;
            info.bmiHeader.biWidth=SIZE as i32;
            info.bmiHeader.biHeight=-(SIZE as i32);
            info.bmiHeader.biPlanes=1;
            info.bmiHeader.biBitCount=32;
            info.bmiHeader.biCompression=BI_RGB;
            let mut pixels=null_mut();
            let bmp=CreateDIBSection(dc,&info,DIB_RGB_COLORS,&mut pixels,null_mut(),0);
            if bmp.is_null() || pixels.is_null() {
                if !bmp.is_null(){DeleteObject(bmp);}
                DeleteDC(dc);DestroyIcon(icon);return None;
            }
            let old=SelectObject(dc,bmp);
            let draw=|background:u8|->Option<Vec<u8>> {
                let buf=std::slice::from_raw_parts_mut(pixels.cast::<u8>(),SIZE*SIZE*4);
                buf.fill(background);
                if DrawIconEx(dc,0,0,icon,SIZE as i32,SIZE as i32,0,null_mut(),DI_NORMAL)==0{return None;}
                GdiFlush();
                Some(buf.to_vec())
            };
            let black=draw(0);
            let white=draw(255);
            if !old.is_null(){SelectObject(dc,old);}
            DeleteObject(bmp);DeleteDC(dc);DestroyIcon(icon);
            let (black,white)=(black?,white?);
            let mut rgba=Vec::with_capacity(SIZE*SIZE*4);
            for (a,b) in black.chunks_exact(4).zip(white.chunks_exact(4)) {
                let delta=(0..3).map(|i| b[i].saturating_sub(a[i]) as u16).sum::<u16>()/3;
                let alpha=255-delta;
                for i in [2,1,0] { rgba.push(if alpha==0 {0} else {((a[i] as u16*255+alpha/2)/alpha).min(255) as u8}); }
                rgba.push(alpha as u8);
            }
            if rgba.chunks_exact(4).all(|p|p[3]==0){return None;}
            encode_png(&rgba)
        }
    }
    fn encode_png(rgba:&[u8])->Option<Vec<u8>> {
        let mut png=b"\x89PNG\r\n\x1a\n".to_vec();
        let mut ihdr=Vec::new();
        ihdr.extend_from_slice(&(SIZE as u32).to_be_bytes());ihdr.extend_from_slice(&(SIZE as u32).to_be_bytes());
        ihdr.extend_from_slice(&[8,6,0,0,0]);
        chunk(&mut png,b"IHDR",&ihdr);
        let mut z=flate2::write::ZlibEncoder::new(Vec::new(),flate2::Compression::default());
        for row in rgba.chunks_exact(SIZE*4){z.write_all(&[0]).ok()?;z.write_all(row).ok()?;}
        chunk(&mut png,b"IDAT",&z.finish().ok()?);
        chunk(&mut png,b"IEND",&[]);
        Some(png)
    }
    fn chunk(png:&mut Vec<u8>, typ:&[u8;4], data:&[u8]){
        png.extend_from_slice(&(data.len() as u32).to_be_bytes());
        png.extend_from_slice(typ);png.extend_from_slice(data);
        let mut crc=0xffff_ffffu32;
        for &b in typ.iter().chain(data) {
            crc^=b as u32;
            for _ in 0..8 {crc=if crc&1==0 {crc>>1} else {(crc>>1)^0xedb8_8320};}
        }
        png.extend_from_slice(&(!crc).to_be_bytes());
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        #[test]
        fn studio_provider_icon_png_format(){
            let p=encode_png(&vec![255;SIZE*SIZE*4]).unwrap();
            assert!(p.starts_with(b"\x89PNG\r\n\x1a\n"));
            assert_eq!(u32::from_be_bytes(p[16..20].try_into().unwrap()),SIZE as u32);
            let tmp=tempfile::NamedTempFile::new().unwrap();
            std::fs::write(tmp.path(),p).unwrap();
            assert!(read_png(tmp.path()).is_some());
            assert!(read_png(&tmp.path().with_extension("missing")).is_none());
        }
        #[test]
        fn studio_provider_icon_personal_fallback(){
            let t=tempfile::tempdir().unwrap();
            let root=t.path();
            let dir=root.join("provider-icons");
            std::fs::create_dir(&dir).unwrap();
            let png=encode_png(&vec![255;SIZE*SIZE*4]).unwrap();
            let file=dir.join("claude.png");
            std::fs::write(&file,&png).unwrap();
            assert_eq!(local_png("claude",root),Some(png.clone()));
            assert!(local_png("grok",root).is_none());
            assert!(local_png("../claude",root).is_none());
            let mut broken=png;
            broken[40]^=1;
            std::fs::write(&file,broken).unwrap();
            assert!(local_png("claude",root).is_none());
            std::fs::write(&file,vec![0;256*1024+1]).unwrap();
            assert!(local_png("claude",root).is_none());
        }
        #[test]
        #[ignore = "manual owner-local icon smoke; not part of regular tests"]
        fn studio_provider_icon_local_smoke(){
            let root=PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap()).join("com.modozu.workspace");
            for vendor in ["claude","deepseek","grok"]{
                let value=super::super::info(vendor,&root).unwrap();
                assert!(value["dataUrl"].as_str().is_some_and(|s|s.starts_with("data:image/png;base64,")),"{vendor}: missing icon");
                println!("{vendor}: valid providerIcon response");
            }
        }
        #[test]
        fn studio_provider_icon_installed_apps(){
            for vendor in ["codex","anti","claude","deepseek","grok"] {
                let data=provider_png(vendor);
                println!("{vendor}: {}", if data.is_some() {"icon"} else {"none"});
                if let Some(p)=data{assert!(p.starts_with(b"\x89PNG\r\n\x1a\n"));}
            }
            assert!(super::super::info("../x",Path::new(".")).is_err());
        }
    }
}
