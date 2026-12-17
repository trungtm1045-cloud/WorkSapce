package com.modozu.phonelink;

import android.app.AlertDialog;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.view.View;
import android.widget.*;
import java.security.MessageDigest;
import java.io.*;
import org.json.JSONObject;

// All installs require an explicit foreground action and Android's own confirmation.
final class PhoneUpdate {
    static final String MIME="application/vnd.android.package-archive";
    final Main app;
    final TextView status;
    final Button check;
    String available="";
    static String version(Context c){
        try{return c.getPackageManager().getPackageInfo(c.getPackageName(),0).versionName;}
        catch(Exception ignored){return "PhoneLink";}
    }
    PhoneUpdate(Main a){
        app=a;
        LinearLayout box=a.box(a.tools);
        status=a.label(box,"",14,a.muted);
        check=a.button(box,"Kiểm tra cập nhật",false,this::inspect);
        File[] old=a.getCacheDir().listFiles();
        if(old!=null)for(File f:old)if(f.getName().matches("update-[0-9a-f]{64}[.]apk")&&System.currentTimeMillis()-f.lastModified()>86400000L)f.delete();
    }
    void state(String v){
        if(!v.equals(available)||status.getText().length()==0){
            available=v;
            status.setText(v.isEmpty()?"Cập nhật qua PC đang tắt. Bật quyền Tệp và Cập nhật APK trong PhoneLink trên PC.":
                "Đã cài "+version(app)+" · WorkSpace trên PC "+v);
        }
        check.setVisibility(v.isEmpty()?View.GONE:View.VISIBLE);
    }
    boolean current(Peer p){return !app.isDestroyed()&&!app.isFinishing()&&app.peer==p&&app.online&&!available.isEmpty();}
    void result(Peer p,String message){
        app.handler.post(()->{check.setEnabled(true);if(current(p))status.setText(message);});
    }
    void inspect(){
        Peer p=app.peer;
        if(p==null||!current(p))return;
        check.setEnabled(false);status.setText("Đang kiểm tra gói đã ký trên PC…");
        app.mediaFiles.execute(()->{
            try{
                JSONObject info=p.call("apk-info",p.key,"");
                PackageInfo local=app.getPackageManager().getPackageInfo(app.getPackageName(),0);
                if(info.getLong("versionCode")<=code(local)){result(p,"Đã cài "+local.versionName+" · PC không có bản mới hơn.");return;}
                String v=info.getString("version");
                app.handler.post(()->{
                    check.setEnabled(true);
                    if(!current(p)||!app.running)return;
                    status.setText("Có bản mới "+v);
                    new AlertDialog.Builder(app).setTitle("Cập nhật PhoneLink "+v+"?")
                        .setMessage("Tải từ PC đã ghép. PhoneLink kiểm tra SHA-256, phiên bản và khóa ký trước khi mở trình cài đặt Android.")
                        .setNegativeButton("Để sau",null).setPositiveButton("Tải và kiểm tra",(d,i)->download(p,info)).show();
                });
            }catch(Exception e){result(p,"Không đọc được bản cập nhật. Kiểm tra quyền và bộ ZIP đã giải nén trên PC.");}
        });
    }
    static long code(PackageInfo i){return Build.VERSION.SDK_INT>=28?i.getLongVersionCode():i.versionCode;}
    static String signer(PackageInfo info)throws Exception{
        Signature[] all=Build.VERSION.SDK_INT>=28?info.signingInfo.getApkContentsSigners():info.signatures;
        if(all==null||all.length!=1)throw new IOException();
        return Peer.hex(MessageDigest.getInstance("SHA-256").digest(all[0].toByteArray()));
    }
    void download(Peer p,JSONObject meta){
        if(!current(p))return;
        check.setEnabled(false);status.setText("Đang tải và xác minh…");
        app.mediaFiles.execute(()->{
            File temp=null;
            try{
                temp=File.createTempFile("phone-update-",".apk",app.getCacheDir());
                MessageDigest md=MessageDigest.getInstance("SHA-256");
                try(OutputStream out=new java.security.DigestOutputStream(new FileOutputStream(temp),md)){
                    p.post("apk",p.key,null,0,"",out);
                }
                String sha=Peer.hex(md.digest());
                if(!sha.equalsIgnoreCase(meta.getString("sha256"))||temp.length()!=meta.getLong("size"))throw new IOException();
                int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
                PackageManager pm=app.getPackageManager();
                PackageInfo local=pm.getPackageInfo(app.getPackageName(),flags);
                PackageInfo next=pm.getPackageArchiveInfo(temp.getPath(),flags);
                if(next==null||!Privacy.updateAllowed(next.packageName,code(local),code(next),signer(local),signer(next),meta.getString("signer"))
                    ||code(next)!=meta.getLong("versionCode")||!meta.getString("version").equals(next.versionName))throw new IOException();
                File ready=new File(app.getCacheDir(),"update-"+sha+".apk");
                java.nio.file.Files.move(temp.toPath(),ready.toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                app.handler.post(()->{
                    check.setEnabled(true);
                    if(!current(p)||!app.running){ready.delete();return;}
                    status.setText("Đã xác minh "+next.versionName);
                    new AlertDialog.Builder(app).setTitle("Cài PhoneLink "+next.versionName+"?")
                        .setMessage("Android sẽ yêu cầu xác nhận. Nếu thiết bị không cho cài, bạn có thể hủy.")
                        .setNegativeButton("Hủy",(d,i)->ready.delete()).setPositiveButton("Tiếp tục",(d,i)->install(p,ready)).show();
                });
            }catch(Exception e){result(p,"Không tải được hoặc gói không hợp lệ. Đã hủy cập nhật.");}
            finally{if(temp!=null)temp.delete();}
        });
    }
    void install(Peer p,File file){
        if(!current(p)||!app.running)return;
        try{
            if(!app.getPackageManager().canRequestPackageInstalls()){
                status.setText("Android yêu cầu quyền cài ứng dụng. Nếu đồng ý, quay lại và bấm Kiểm tra cập nhật lần nữa.");
                app.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+app.getPackageName())));return;
            }
            Uri uri=Uri.parse("content://com.modozu.phonelink.clip/"+file.getName());
            app.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri,MIME).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        }catch(Exception denied){status.setText("Thiết bị không cho phép cài bản cập nhật.");}
    }
}
