use super::*;
use libloading::Library;
use sha2::{Digest, Sha256};
use std::{
    ffi::{c_char, c_void, CStr, CString},
    sync::OnceLock,
};

const URL: &str =
    "https://github.com/duckdb/duckdb/releases/download/v1.4.4/libduckdb-windows-amd64.zip";
const ARCHIVE: &str = "18184f2d73bf962cb78eeefb17196d112fcd18b9411b16a3b47cd718693e004c";
const DLL: &str = "bc68fcd80f618374fa6f2b4fb7215fdde2977b620a8d2324713c68e26b2f54f0";
const MISSING: &str = "Thiếu driver DuckDB 1.4.4 x64. Chọn Cài driver DuckDB trong Database.";
static PATH: OnceLock<std::path::PathBuf> = OnceLock::new();
static LIB: OnceLock<Api> = OnceLock::new();
pub(in crate::database) fn configure(dir: &Path) {
    PATH.get_or_init(|| dir.join("duckdb-1.4.4-x64.dll"));
}
fn digest(b: &[u8]) -> String {
    Sha256::digest(b)
        .iter()
        .map(|v| format!("{v:02x}"))
        .collect()
}
pub(in crate::database) fn install(dir: &Path) -> Result<Value, String> {
    let path = PATH.get().ok_or(MISSING)?;
    if path.exists() {
        api()?;
        return Ok(json!("Driver đã sẵn sàng."));
    }
    let mut bytes = vec![];
    reqwest::blocking::Client::builder()
        .https_only(true)
        .timeout(Duration::from_secs(120))
        .build()
        .map_err(|e| e.to_string())?
        .get(URL)
        .send()
        .and_then(|r| r.error_for_status())
        .map_err(|_| "Không tải được DuckDB từ GitHub.")?
        .take(16000000)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    if digest(&bytes) != ARCHIVE {
        return Err("SHA-256 gói DuckDB không khớp.".into());
    }
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(bytes)).map_err(|e| e.to_string())?;
    let mut dll = vec![];
    zip.by_name("duckdb.dll")
        .map_err(|e| e.to_string())?
        .take(100000000)
        .read_to_end(&mut dll)
        .map_err(|e| e.to_string())?;
    if digest(&dll) != DLL {
        return Err("SHA-256 driver DuckDB không khớp.".into());
    }
    let mut temp = tempfile::NamedTempFile::new_in(dir).map_err(|e| e.to_string())?;
    temp.write_all(&dll).map_err(|e| e.to_string())?;
    temp.persist_noclobber(path).map_err(|e| e.to_string())?;
    api()?;
    Ok(json!("Đã cài DuckDB 1.4.4 x64."))
}

// ABI from the pinned DuckDB 1.4.4 duckdb.h. Each opaque handle has one owner.
type Ptr = *mut c_void;
type Str = *const c_char;
type Release = unsafe extern "C" fn(*mut Ptr);
#[repr(C)]
#[derive(Default)]
struct RawResult {
    columns: u64,
    rows: u64,
    changed: u64,
    old_columns: Ptr,
    error: Ptr,
    internal: Ptr,
}
macro_rules! api_functions {
 ($($field:ident:fn($($arg:ty),*) $(->$out:ty)?),+ $(,)?)=>{
 struct Api{_lib:Library,$($field:unsafe extern "C" fn($($arg),*) $(->$out)?,)+}
 impl Api{
 unsafe fn load(lib:Library)->Result<Self,String>{
 Ok(Self{$($field:*lib.get(concat!("duckdb_",stringify!($field),"\0").as_bytes()).map_err(|e|e.to_string())?,)+_lib:lib})
 }
 }
 }
}
api_functions! {
 open_ext:fn(Str,*mut Ptr,Ptr,*mut *mut c_char)->i32,close:fn(*mut Ptr),
 create_config:fn(*mut Ptr)->i32,set_config:fn(Ptr,Str,Str)->i32,destroy_config:fn(*mut Ptr),
 connect:fn(Ptr,*mut Ptr)->i32,disconnect:fn(*mut Ptr),
 prepare:fn(Ptr,Str,*mut Ptr)->i32,prepare_error:fn(Ptr)->Str,destroy_prepare:fn(*mut Ptr),
 bind_varchar:fn(Ptr,u64,Str)->i32,execute_prepared:fn(Ptr,*mut RawResult)->i32,
 destroy_result:fn(*mut RawResult),result_error:fn(*mut RawResult)->Str,
 column_count:fn(*mut RawResult)->u64,row_count:fn(*mut RawResult)->u64,
 column_name:fn(*mut RawResult,u64)->Str,value_is_null:fn(*mut RawResult,u64,u64)->bool,
 value_varchar:fn(*mut RawResult,u64,u64)->*mut c_char,free:fn(Ptr)
}
fn api() -> Result<&'static Api, String> {
    if let Some(a) = LIB.get() {
        return Ok(a);
    }
    let path = PATH.get().ok_or(MISSING)?;
    let bytes = fs::read(path).map_err(|_| MISSING)?;
    if digest(&bytes) != DLL {
        return Err(
            "Driver DuckDB không đúng SHA-256. Hãy kiểm tra file trong thư mục dữ liệu WorkSpace."
                .into(),
        );
    }
    // Only load an absolute, verified library. Function pointers live for the process lifetime.
    let a = unsafe { Api::load(Library::new(path).map_err(|e| e.to_string())?)? };
    let _ = LIB.set(a);
    LIB.get().ok_or(MISSING.into())
}
struct Handle(Ptr, Release);
impl Handle {
    fn new(r: Release) -> Self {
        Self(std::ptr::null_mut(), r)
    }
}
impl Drop for Handle {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe { (self.1)(&mut self.0) }
        }
    }
}
pub(super) struct Duck {
    conn: Handle,
    _db: Handle,
    api: &'static Api,
}
// DuckDB allows transferring an idle connection. Pool serializes calls under its mutex.
unsafe impl Send for Duck {}
struct Rows(RawResult, &'static Api);
impl Drop for Rows {
    fn drop(&mut self) {
        unsafe { (self.1.destroy_result)(&mut self.0) }
    }
}
unsafe fn text(p: Str) -> String {
    if p.is_null() {
        "DuckDB không trả dữ liệu.".into()
    } else {
        CStr::from_ptr(p).to_string_lossy().into_owned()
    }
}
fn c(s: &str) -> Result<CString, String> {
    CString::new(s).map_err(|_| "Ký tự NUL không hợp lệ.".into())
}
impl Duck {
    pub(super) fn open(path: &str) -> Result<Self, String> {
        let a = api()?;
        let mut db = Handle::new(a.close);
        let mut conn = Handle::new(a.disconnect);
        let mut conf = Handle::new(a.destroy_config);
        unsafe {
            if (a.create_config)(&mut conf.0) != 0 {
                return Err("Lỗi tạo cấu hình DuckDB.".into());
            }
            for (k, v) in [
                ("enable_external_access", "false"),
                ("threads", "2"),
                ("memory_limit", "512MB"),
            ] {
                if (a.set_config)(conf.0, c(k)?.as_ptr(), c(v)?.as_ptr()) != 0 {
                    return Err(format!("Lỗi cấu hình {k}"));
                }
            }
            let mut error = std::ptr::null_mut();
            if (a.open_ext)(c(path)?.as_ptr(), &mut db.0, conf.0, &mut error) != 0 {
                let msg = text(error);
                if !error.is_null() {
                    (a.free)(error.cast())
                }
                return Err(msg);
            }
            if (a.connect)(db.0, &mut conn.0) != 0 {
                return Err("Không mở được DuckDB.".into());
            }
        }
        Ok(Self {
            conn,
            _db: db,
            api: a,
        })
    }
    pub(super) fn run(
        &mut self,
        sql: &str,
        args: &[String],
        limit: usize,
    ) -> Result<Value, String> {
        let a = self.api;
        let mut stmt = Handle::new(a.destroy_prepare);
        let mut result = Rows(RawResult::default(), a);
        let r = &mut result.0;
        unsafe {
            if (a.prepare)(self.conn.0, c(sql)?.as_ptr(), &mut stmt.0) != 0 {
                return Err(text((a.prepare_error)(stmt.0)));
            }
            for (j, arg) in args.iter().enumerate() {
                if (a.bind_varchar)(stmt.0, j as u64 + 1, c(arg)?.as_ptr()) != 0 {
                    return Err("Lỗi tham số DuckDB.".into());
                }
            }
            if (a.execute_prepared)(stmt.0, r) != 0 {
                return Err(text((a.result_error)(r)));
            }
            let n = (a.column_count)(r);
            let count = (a.row_count)(r);
            let columns = (0..n).map(|j| text((a.column_name)(r, j))).collect();
            let mut out = extra::Grid::new(columns, limit);
            for i in 0..count {
                let mut data = vec![];
                for j in 0..n {
                    if (a.value_is_null)(r, j, i) {
                        data.push(Value::Null);
                        continue;
                    }
                    let cell = (a.value_varchar)(r, j, i);
                    if cell.is_null() {
                        return Err(
                            "Không chuyển được kiểu dữ liệu DuckDB. Thử CAST sang VARCHAR.".into(),
                        );
                    }
                    let value = text(cell);
                    (a.free)(cell.cast());
                    data.push(Value::String(value));
                }
                if !out.add(data) {
                    break;
                }
            }
            out.finish()
        }
    }
}
pub(in crate::database) fn create(path: &Path) -> Result<(), String> {
    if path.exists() {
        return Err("File đã tồn tại.".into());
    }
    let dir =
        tempfile::tempdir_in(path.parent().ok_or("Thiếu thư mục.")?).map_err(|e| e.to_string())?;
    let temp = dir.path().join("new.duckdb");
    drop(Duck::open(temp.to_str().ok_or("Sai đường dẫn.")?)?);
    fs::hard_link(temp, path).map_err(|e| format!("Không tạo được file DuckDB: {e}"))
}
