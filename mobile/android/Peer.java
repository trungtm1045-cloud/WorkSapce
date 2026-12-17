package com.modozu.phonelink;
import java.io.*;
import java.net.*;
import java.security.*;
import java.security.cert.*;
import javax.net.ssl.*;
import org.json.JSONObject;
import java.nio.charset.StandardCharsets;

final class Peer {
    volatile String address, key="";
    String pin, secret, code="";
    static final long MAX=512L*1024*1024;
    static String hex(byte[] data){
        StringBuilder b=new StringBuilder();
        for(byte x:data)b.append(Character.forDigit((x&255)>>4,16)).append(Character.forDigit(x&15,16));
        return b.toString();
    }
    static boolean lan(String a){
        try {
            if(!a.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}:[0-9]{1,5}"))return false;
            String[] v=a.split(":");
            for(String part:v[0].split("[.]")){
                if(Integer.parseInt(part)>255||(part.length()>1&&part.startsWith("0")))return false;
            }
            int port=Integer.parseInt(v[1]);
            return port>0&&port<=65535&&InetAddress.getByName(v[0]).isSiteLocalAddress();
        } catch(Exception e){return false;}
    }
    static volatile java.util.function.BooleanSupplier vpn=()->false;
    static boolean overlay(String a){
        if(a==null||!a.matches("100\\.[0-9]{2,3}\\.[0-9]{1,3}\\.[0-9]{1,3}:[0-9]{1,5}"))return false;
        String[] parts=a.split("[.:]");
        for(int i=1;i<4;i++)if((parts[i].length()>1&&parts[i].startsWith("0"))||Integer.parseInt(parts[i])>255)return false;
        int second=Integer.parseInt(parts[1]),port=Integer.parseInt(parts[4]);
        return second>=64&&second<=127&&port>0&&port<=65535;
    }
    static boolean endpoint(String a){
        return lan(a)||(overlay(a)&&vpn.getAsBoolean());
    }
    JSONObject pad(String op,String key,String token,int seq,int[] event)throws Exception{
        JSONObject payload=new JSONObject().put("id",token).put("seq",seq);
        if(event!=null)payload.put("event",new org.json.JSONArray().put(event[0]).put(event[1]).put(event[2]));
        byte[] body=payload.toString().getBytes(StandardCharsets.UTF_8);
        return post("pad/"+op,key,new ByteArrayInputStream(body),body.length,"",null);
    }
    static Peer parse(String qr)throws IOException{
        String[] parts=qr.split("\\|",-1);
        if(parts.length!=4||!parts[0].equals("PL1")||!lan(parts[1])||!parts[2].matches("[A-F0-9]{64}")||!parts[3].matches("[a-f0-9]{32}"))throw new IOException("QR");
        Peer p=new Peer();p.address=parts[1];p.pin=parts[2];
        byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);p.secret=hex(bytes);return p;
    }
    static String encode(String s)throws Exception{return URLEncoder.encode(s,"UTF-8").replace("+","%20");}
    static void copy(InputStream i,OutputStream o,long len)throws IOException{
        if(len<0||len>MAX)throw new IOException("size");
        byte[] b=new byte[65536];
        while(len>0){int n=i.read(b,0,(int)Math.min(b.length,len));if(n<1)throw new EOFException();o.write(b,0,n);len-=n;}
    }
    JSONObject post(String path,String auth,InputStream in,long len,String name,OutputStream output)throws Exception{
        return request(path,auth,in,len,name,output,null);
    }
    JSONObject request(String path,String auth,InputStream in,long len,String name,OutputStream output,String[] metadata)throws Exception{
        if(!endpoint(address)||len<0||len>MAX)throw new IOException();
        SSLContext ctx=pinnedTLS();
        return exchange(path,auth,in,len,name,output,metadata,ctx);
    }
    SSLContext pinnedTLS()throws Exception{
        SSLContext ctx=SSLContext.getInstance("TLS");
        ctx.init(null,new TrustManager[]{new X509TrustManager(){
            public void checkServerTrusted(X509Certificate[] chain,String type)throws CertificateException{
                try{
                    chain[0].checkValidity();
                    if(!hex(MessageDigest.getInstance("SHA-256").digest(chain[0].getEncoded())).equalsIgnoreCase(pin))throw new CertificateException();
                }catch(Exception e){throw new CertificateException(e);}
            }
            public void checkClientTrusted(X509Certificate[] c,String t)throws CertificateException{throw new CertificateException();}
            public X509Certificate[] getAcceptedIssuers(){return new X509Certificate[0];}
        }},null);
        return ctx;
    }
    private JSONObject exchange(String path,String auth,InputStream in,long len,String name,OutputStream output,String[] metadata,SSLContext ctx)throws Exception{
        HttpsURLConnection c=(HttpsURLConnection)new URL("https://"+address+"/"+path).openConnection(Proxy.NO_PROXY);
        c.setSSLSocketFactory(ctx.getSocketFactory());
        // The QR pins a specific certificate across LAN address changes.
        c.setHostnameVerifier((host,s)->{
            try{return hex(MessageDigest.getInstance("SHA-256").digest(s.getPeerCertificates()[0].getEncoded())).equalsIgnoreCase(pin);}
            catch(Exception ex){return false;}
        });
        c.setConnectTimeout(3000);c.setReadTimeout(path.startsWith("screen/")||path.startsWith("pad/")||path.equals("pulse")?3000:12000);c.setInstanceFollowRedirects(false);
        c.setRequestMethod("POST");c.setDoOutput(true);c.setFixedLengthStreamingMode(len);
        c.setRequestProperty("X-Phone",auth);c.setRequestProperty("Connection","close");c.setRequestProperty("Accept-Encoding","identity");
        if(path.equals("join")){c.setRequestProperty("X-Platform","android");c.setRequestProperty("X-Device",secret);c.setRequestProperty("X-Model",encode(name));}
        if(metadata!=null){
            String[] fields={"X-Id","X-Offset","X-Total","X-Sha","X-Name"};
            for(int k=0;k<fields.length;k++)c.setRequestProperty(fields[k],metadata[k]);
        }
        if(path.equals("state")&&name.matches("[a-f0-9]{32}"))c.setRequestProperty("X-Media",name);
        if(path.equals("upload"))c.setRequestProperty("X-Name",encode(name));
        try{
            try(OutputStream o=c.getOutputStream()){if(len>0)copy(in,o,len);}
            if(c.getResponseCode()!=200)throw new IOException("HTTP "+c.getResponseCode());
            try(InputStream i=c.getInputStream()){
                long n=c.getContentLengthLong();
                if(output!=null){
                    if(path.equals("get")&&(n<0||n>MAX))throw new IOException("size");
                    if(path.equals("apk")&&(n<1||n>32L*1024*1024))throw new IOException("APK size");
                    if(metadata!=null&&n!=Math.min(2097152L,Long.parseLong(metadata[2])-Long.parseLong(metadata[1])))throw new IOException("part");
                    copy(i,output,n);return null;
                }
                if(n>512*1024)throw new IOException();
                ByteArrayOutputStream bytes=new ByteArrayOutputStream();
                copy(i,bytes,n);return new JSONObject(bytes.toString("UTF-8"));
            }
        }finally{c.disconnect();}
    }
    JSONObject call(String path,String token,String model)throws Exception{return post(path,token,null,0,model,null);}
    void screenFrame(String ticket,byte[] packet)throws Exception{screenFrame(ticket,packet,0);}
    int[] screenFrame(String ticket,byte[] packet,int grant)throws Exception{
        JSONObject response=post(grant>0?"screen/control/"+grant:"screen/frame",ticket,new ByteArrayInputStream(packet),packet.length,"",null);
        return gesture(response,grant);
    }
    static int[] gesture(JSONObject response,int grant)throws Exception{
        org.json.JSONArray a=response.optJSONArray("gesture");
        if(grant==0||a==null||a.length()!=6)return null;
        int[] g=new int[6];
        for(int i=0;i<6;i++)g[i]=a.getInt(i);
        return g[0]==grant?g:null;
    }
    JSONObject pulse(JSONObject status)throws Exception{
        byte[] body=status.toString().getBytes(StandardCharsets.UTF_8);
        return post("pulse",secret,new ByteArrayInputStream(body),body.length,"",null);
    }
    void text(String text)throws Exception{
        byte[] b=text.getBytes(StandardCharsets.UTF_8);if(b.length>65536)throw new IOException("size");
        post("text",key,new ByteArrayInputStream(b),b.length,"",null);
    }
}