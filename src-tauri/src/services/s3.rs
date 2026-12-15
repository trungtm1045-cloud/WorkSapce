use super::*;
use hmac::{Hmac, KeyInit, Mac};
use sha2::{Digest, Sha256};
use time::OffsetDateTime;

fn mac(key: &[u8], data: &str) -> Vec<u8> {
    let mut m = Hmac::<Sha256>::new_from_slice(key).unwrap();
    m.update(data.as_bytes());
    m.finalize().into_bytes().to_vec()
}
fn hex(b: &[u8]) -> String {
    b.iter().map(|v| format!("{v:02x}")).collect()
}
fn encode(s: &str) -> String {
    s.bytes()
        .map(|b| {
            if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) {
                (b as char).to_string()
            } else {
                format!("%{b:02X}")
            }
        })
        .collect()
}
fn signed(p: &Profile, url: &Url, stamp: &str) -> Result<(String, String)> {
    let region = if p.region.is_empty() {
        "us-east-1"
    } else {
        &p.region
    };
    if !region
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || b == b'-')
        || p.user.contains([',', '/'])
    {
        return Err("Access key hoặc region không hợp lệ.".into());
    }
    let date = &stamp[..8];
    let host = &url[url::Position::BeforeHost..url::Position::AfterPort];
    let hash = hex(&Sha256::digest([]));
    let headers = "host;x-amz-content-sha256;x-amz-date";
    let request=format!("GET\n{}\n{}\nhost:{host}\nx-amz-content-sha256:{hash}\nx-amz-date:{stamp}\n\n{headers}\n{hash}",url.path(),url.query().unwrap_or(""));
    let scope = format!("{date}/{region}/s3/aws4_request");
    let sign = format!(
        "AWS4-HMAC-SHA256\n{stamp}\n{scope}\n{}",
        hex(&Sha256::digest(request.as_bytes()))
    );
    let key = mac(format!("AWS4{}", p.secret).as_bytes(), date);
    let key = mac(&mac(&mac(&key, region), "s3"), "aws4_request");
    Ok((
        hash,
        format!(
            "AWS4-HMAC-SHA256 Credential={}/{scope}, SignedHeaders={headers}, Signature={}",
            p.user,
            hex(&mac(&key, &sign))
        ),
    ))
}
#[derive(Deserialize, Default)]
#[serde(rename_all = "PascalCase", default)]
struct Listing {
    buckets: Option<Buckets>,
    contents: Vec<Object>,
    next_continuation_token: String,
    name: String,
}
#[derive(Deserialize, Default)]
struct Buckets {
    #[serde(default, rename = "Bucket")]
    entries: Vec<Bucket>,
}
#[derive(Deserialize, Serialize)]
#[serde(rename_all = "PascalCase")]
struct Bucket {
    name: String,
    creation_date: Option<String>,
}
#[derive(Deserialize, Serialize)]
#[serde(rename_all = "PascalCase")]
struct Object {
    key: String,
    size: u64,
    last_modified: Option<String>,
    #[serde(rename = "ETag")]
    etag: Option<String>,
}
pub(super) fn list(client: &Client, p: &Profile, r: &Request, mut url: Url) -> Result<Value> {
    let bucket = if !p.scope.is_empty() {
        &p.scope
    } else {
        &r.resource
    };
    if !bucket.is_empty() {
        safe(bucket)?;
        url.set_path(&format!("/{bucket}"));
        let mut args = vec!["list-type=2".to_owned(), "max-keys=100".to_owned()];
        if !r.query.is_empty() {
            args.push(format!("prefix={}", encode(&r.query)))
        }
        if !r.cursor.is_empty() {
            args.push(format!("continuation-token={}", encode(&r.cursor)))
        }
        args.sort();
        url.set_query(Some(&args.join("&")));
    }
    let mut request = client.get(url.clone());
    if !p.user.is_empty() {
        let t = OffsetDateTime::now_utc();
        let stamp = format!(
            "{:04}{:02}{:02}T{:02}{:02}{:02}Z",
            t.year(),
            t.month() as u8,
            t.day(),
            t.hour(),
            t.minute(),
            t.second()
        );
        let (hash, auth) = signed(p, &url, &stamp)?;
        request = request
            .header("x-amz-content-sha256", hash)
            .header("x-amz-date", stamp)
            .header("authorization", auth);
    }
    let bytes = read(request)?;
    let listing: Listing = quick_xml::de::from_reader(bytes.as_slice())
        .map_err(|_| "Không nhận được XML S3. Dùng cổng API MinIO thay vì cổng Console.")?;
    if bucket.is_empty() {
        let filter = r.query.to_lowercase();
        let rows = listing
            .buckets
            .ok_or("Không nhận được danh sách bucket S3.")?
            .entries
            .into_iter()
            .filter(|b| b.name.to_lowercase().contains(&filter))
            .map(|b| {
                row(
                    &b.name,
                    b.creation_date.clone().unwrap_or_default(),
                    json!(b),
                )
            })
            .collect();
        Ok(page(rows, String::new()))
    } else {
        if listing.name != *bucket {
            return Err("Phản hồi S3 không khớp bucket.".into());
        }
        let rows = listing
            .contents
            .iter()
            .map(|o| {
                row(
                    &o.key,
                    format!(
                        "{} B · {}",
                        o.size,
                        o.last_modified.as_deref().unwrap_or("")
                    ),
                    json!(o),
                )
            })
            .collect();
        Ok(page(rows, listing.next_continuation_token))
    }
}
