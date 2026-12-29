use super::{project_files, read_json_file};
use quick_xml::{events::Event, Reader};
use std::{
    fs,
    path::{Path, PathBuf},
    process::Command,
};

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Endpoint {
    pub port: u16,
    pub https: bool,
}

fn url_endpoint(url: &str) -> Option<Endpoint> {
    let url = reqwest::Url::parse(url.trim()).ok()?;
    let port = url.port_or_known_default().filter(|p| *p != 0)?;
    match url.scheme() {
        "https" | "http" => Some(Endpoint {
            port,
            https: url.scheme() == "https",
        }),
        _ => None,
    }
}

pub fn configured(dir: &Path) -> Option<Endpoint> {
    if let Some(settings) = read_json_file(&dir.join("Properties/launchSettings.json")) {
        let values = &settings["iisSettings"]["iisExpress"];
        if let Some(port) = values["sslPort"]
            .as_u64()
            .and_then(|v| u16::try_from(v).ok())
            .filter(|p| *p > 0)
        {
            return Some(Endpoint { port, https: true });
        }
        if let Some(endpoint) = values["applicationUrl"].as_str().and_then(|urls| {
            urls.split(';')
                .filter_map(url_endpoint)
                .max_by_key(|e| e.https)
        }) {
            return Some(endpoint);
        }
    }
    for file in project_files(dir) {
        let mut url = None;
        let mut ssl = None;
        for path in [file.with_extension("csproj.user"), file] {
            let Ok(xml) = fs::read_to_string(path) else {
                continue;
            };
            let mut reader = Reader::from_str(&xml);
            while let Ok(event) = reader.read_event() {
                match event {
                    Event::Start(tag) if tag.name().as_ref() == "IISUrl" && url.is_none() => {
                        url = reader
                            .read_text(tag.name())
                            .ok()
                            .and_then(|v| url_endpoint(&v));
                    }
                    Event::Start(tag)
                        if tag.name().as_ref() == "IISExpressSSLPort" && ssl.is_none() =>
                    {
                        ssl = reader
                            .read_text(tag.name())
                            .ok()
                            .and_then(|v| v.trim().parse::<u16>().ok());
                    }
                    Event::Eof => break,
                    _ => {}
                }
            }
        }
        if let Some(endpoint) = url
            .filter(|e| e.https)
            .or_else(|| {
                ssl.filter(|p| *p > 0)
                    .map(|port| Endpoint { port, https: true })
            })
            .or(url)
        {
            return Some(endpoint);
        }
    }
    None
}

#[derive(Default)]
struct Site {
    name: String,
    id: Option<String>,
    path: Option<PathBuf>,
    ports: Vec<u16>,
    local: Vec<Endpoint>,
}

// Use the same root application and bindings for launching and discovering IIS.
fn find_site(xml: &str, matches: impl Fn(&Site) -> bool) -> Option<Site> {
    let mut reader = Reader::from_str(xml);
    let mut site = Site::default();
    let mut root = false;
    loop {
        match reader.read_event().ok()? {
            Event::Start(tag) | Event::Empty(tag) => {
                let attr = |key: &str| {
                    let value = tag.try_get_attribute(key).ok()??;
                    Some(quick_xml::escape::unescape(&value.value).ok()?.into_owned())
                };
                match tag.name().as_ref() {
                    "site" => {
                        root = false;
                        site = Site {
                            name: attr("name").unwrap_or_default(),
                            id: attr("id"),
                            ..Site::default()
                        };
                    }
                    "application" => root = attr("path").as_deref() == Some("/"),
                    "virtualDirectory" if root && attr("path").as_deref() == Some("/") => {
                        site.path = attr("physicalPath").map(PathBuf::from);
                    }
                    "binding" => {
                        let Some(value) = attr("bindingInformation") else {
                            continue;
                        };
                        let mut fields = value.rsplitn(3, ':');
                        let host = fields.next()?;
                        let Some(port) = fields.next().and_then(|v| v.parse().ok()) else {
                            continue;
                        };
                        site.ports.push(port);
                        if (host.is_empty() || host.eq_ignore_ascii_case("localhost"))
                            && matches!(fields.next(), Some("*" | "" | "127.0.0.1" | "0.0.0.0"))
                        {
                            let protocol =
                                attr("protocol").unwrap_or_default().to_ascii_lowercase();
                            if matches!(protocol.as_str(), "https" | "http") {
                                site.local.push(Endpoint {
                                    port,
                                    https: protocol == "https",
                                });
                            }
                        }
                    }
                    _ => {}
                }
            }
            Event::End(tag) if tag.name().as_ref() == "site" && matches(&site) => {
                return Some(site)
            }
            Event::Eof => return None,
            _ => {}
        }
    }
}

pub fn parse_site(xml: &str, name: &str) -> Option<(PathBuf, Vec<u16>)> {
    let site = find_site(xml, |s| {
        s.name.eq_ignore_ascii_case(name)
            || s.id.as_ref().is_some_and(|id| name == format!("#{id}"))
    })?;
    Some((site.path?, site.ports))
}

fn site_for(dir: &Path, tls: Endpoint) -> Option<(PathBuf, Site)> {
    let target = dir.canonicalize().ok()?;
    for parent in dir.ancestors().take(7).filter(|p| p.parent().is_some()) {
        let vs = parent.join(".vs");
        let Ok(entries) = fs::read_dir(&vs) else {
            continue;
        };
        let mut folders = vec![vs];
        folders.extend(
            entries
                .flatten()
                .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
                .map(|e| e.path()),
        );
        folders.sort();
        for folder in folders {
            let config = folder.join("config").join("applicationhost.config");
            if !config
                .metadata()
                .is_ok_and(|m| m.is_file() && m.len() <= 8_388_608)
            {
                continue;
            }
            let Ok(xml) = fs::read_to_string(&config) else {
                continue;
            };
            if let Some(site) = find_site(&xml, |s| {
                !s.name.is_empty()
                    && s.local.contains(&tls)
                    && s.path.as_ref().is_some_and(|p| {
                        p.is_absolute()
                            && !p.to_string_lossy().starts_with(r"\\")
                            && p.canonicalize()
                                .is_ok_and(|v| v.as_os_str().eq_ignore_ascii_case(&target))
                    })
            }) {
                return Some((config, site));
            }
        }
    }
    None
}

pub fn configure(
    cmd: &mut Command,
    dir: &Path,
    requested: Option<u16>,
) -> Result<Endpoint, String> {
    let default = configured(dir).unwrap_or(Endpoint {
        port: 5000,
        https: false,
    });
    let port = requested.unwrap_or(default.port);
    if default.https {
        if let Some((config, site)) = site_for(dir, default) {
            if let Some(endpoint) = site
                .local
                .iter()
                .find(|e| e.port == port && (port != default.port || e.https))
            {
                cmd.arg(format!("/config:{}", config.display()))
                    .arg(format!("/site:{}", site.name));
                return Ok(*endpoint);
            }
        }
        if port == default.port {
            return Err(format!("Không tìm thấy site IIS Express khớp thư mục và cổng HTTPS trong .vs. Mở solution bằng Visual Studio để tạo lại applicationhost.config. ({port})"));
        }
    }
    cmd.arg(format!("/path:{}", dir.display()))
        .arg(format!("/port:{port}"))
        .arg("/clr:v4.0");
    Ok(Endpoint { port, https: false })
}
