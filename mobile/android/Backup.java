package com.modozu.phonelink;

import android.app.AlertDialog;
import android.content.*;
import android.database.Cursor;
import android.net.*;
import android.os.*;
import android.provider.DocumentsContract;
import android.widget.*;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.*;
import static android.provider.DocumentsContract.Document.*;

// Incremental, one-way, one explicit SAF tree and one pairing. Never delete source files.
final class Backup {
    final Main a;
    final SharedPreferences prefs;
    final TextView status;
    final Button start,disable;
    final Runnable tick=this::scan;
    // Scanning cloud-backed folders must never block authentication or the transfer queue.
    final java.util.concurrent.ThreadPoolExecutor worker=new java.util.concurrent.ThreadPoolExecutor(
        0,1,15,java.util.concurrent.TimeUnit.SECONDS,new java.util.concurrent.LinkedBlockingQueue<Runnable>());
    CancellationSignal cancellation;
    void cancelScan(){
        generation++;
        if(cancellation!=null)cancellation.cancel();
        cancellation=null;
        worker.getQueue().clear();
        scanning=false;
    }
    boolean scheduled,scanning,photos=true,closed;
    volatile int generation;
    String pair="";
    Uri tree;
    Backup(Main app){
        a=app;
        prefs=a.getSharedPreferences("backup70",Context.MODE_PRIVATE);
        start=a.button(a.fileBox,"Sao lưu tự động…",false,()->{
            if(tree!=null){stop();return;}
            new AlertDialog.Builder(a).setTitle("Sao lưu một chiều qua Wi-Fi không tính phí khi sạc")
                .setItems(new String[]{"Chỉ ảnh","Mọi tệp hợp lệ"},(d,i)->{
                    photos=i==0;
                    try{a.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION),75);}
                    catch(RuntimeException ex){status("Không mở được trình chọn thư mục.");}
                }).setNegativeButton("Hủy",null).show();
        });
        disable=a.button(a.page,"Tắt sao lưu và bỏ quyền đọc thư mục",false,this::stop);
        disable.setVisibility(prefs.contains("tree")?android.view.View.VISIBLE:android.view.View.GONE);
        status=a.label(a.fileBox,"",14,a.muted);
        a.button(a.fileBox,"Kiểm tra sao lưu ngay",false,()->{if(tree!=null)scan();else status("Chọn thư mục sao lưu trước.");});
    }
    void status(String msg){status.setText(msg);}
    static String hash(String s){
        try{return Peer.hex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));}
        catch(Exception e){throw new IllegalStateException(e);}
    }
    String pairing(){return a.peer==null?"":hash(a.peer.pin+"|"+a.peer.secret);}
    void choose(Uri uri){
        if(uri==null||!"content".equals(uri.getScheme())||!DocumentsContract.isTreeUri(uri)||!a.online||!a.transfers.enabled)return;
        String owner=pairing();
        new AlertDialog.Builder(a).setTitle("Cho phép tự gửi tới PC đã ghép?")
            .setMessage((photos?"Ảnh":"Mọi tệp hợp lệ")+" trực tiếp trong "+uri.getLastPathSegment()+" sẽ tự gửi tới "+a.peer.address+
                " khi dùng Wi-Fi không tính phí, tắt VPN, đang sạc và tắt tiết kiệm pin. Bao gồm tệp mới hoặc đã sửa. Không gồm thư mục con. Giữ quyền đọc đến khi tắt. Nếu đã bật truyền nền, hàng đợi có thể chạy khi rời app.")
            .setPositiveButton("Bật sao lưu",(d,i)->{
                if(!owner.equals(pairing())||!a.online||!a.transfers.enabled)return;
                try{a.getContentResolver().takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION);}
                catch(Exception e){status("Thư mục không cho giữ quyền đọc.");return;}
                pair=owner;tree=uri;generation++;disable.setVisibility(android.view.View.VISIBLE);
                prefs.edit().putString("pair",pair).putString("tree",uri.toString()).putBoolean("photos",photos).apply();
                start.setText("Dừng sao lưu tự động");scan();
            }).setNegativeButton("Hủy",null).show();
    }
    void connected(){
        if(closed)return;
        if(tree==null&&prefs.contains("tree")){
            tree=Uri.parse(prefs.getString("tree",""));pair=prefs.getString("pair","");
            photos=prefs.getBoolean("photos",true);start.setText("Dừng sao lưu tự động");
        }
        if(tree==null)return;
        if(!pair.equals(pairing())){stop();return;}
        if(!a.transfers.ready()){
            if(scanning)cancelScan();
            status("Tạm dừng · Chờ quyền tệp trên PC.");
            return;
        }
        if(!scheduled&&!scanning)later(1000);
    }
    void later(long ms){
        a.handler.removeCallbacks(tick);
        if(!closed&&tree!=null){scheduled=true;a.handler.postDelayed(tick,ms);}
    }
    void dispose(){closed=true;cancelScan();worker.shutdownNow();a.handler.removeCallbacks(tick);}
    void stop(){
        cancelScan();a.handler.removeCallbacks(tick);scheduled=false;
        Uri old=tree;tree=null;
        if(old==null&&prefs.contains("tree"))old=Uri.parse(prefs.getString("tree",""));
        for(Transfers.Job j:new ArrayList<>(a.transfers.jobs))if(!j.backupId.isEmpty())a.transfers.remove(j);
        if(old!=null)try{a.getContentResolver().releasePersistableUriPermission(old,Intent.FLAG_GRANT_READ_URI_PERMISSION);}catch(Exception ignored){}
        prefs.edit().remove("tree").remove("pair").apply();
        disable.setVisibility(android.view.View.GONE);
        start.setText("Sao lưu tự động…");status("Đã dừng sao lưu.");
    }
    boolean ready(){
        if(closed||tree==null||!a.transfers.ready()||!a.transfers.allowed()||!pair.equals(pairing()))return false;
        ConnectivityManager cm=a.getSystemService(ConnectivityManager.class);
        NetworkCapabilities network=cm.getNetworkCapabilities(cm.getActiveNetwork());
        return LibraryPolicy.backupAllowed(true,true,network!=null&&network.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
            &&network.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)
            &&network.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_VPN),
            a.getSystemService(BatteryManager.class).isCharging(),a.getSystemService(PowerManager.class).isPowerSaveMode());
    }
    static String markerScope(String owner,Uri root){
        return "backup:"+hash(owner+"|"+root)+":";
    }
    static String marker(String owner,Uri uri,String name,long size,long modified){
        return hash(owner+"|"+uri+"|"+name+"|"+size+"|"+modified);
    }
    void verify(Transfers.Job j)throws java.io.IOException{
        String[] columns={COLUMN_DISPLAY_NAME,COLUMN_MIME_TYPE,COLUMN_SIZE,COLUMN_LAST_MODIFIED};
        try(Cursor c=a.getContentResolver().query(j.uri,columns,null,null,null)){
            if(c==null||!c.moveToFirst()||!LibraryPolicy.backupFile(c.getString(0),c.getString(1),c.getLong(2),c.getLong(3),photos)
                ||!j.backupId.equals(marker(pair,j.uri,c.getString(0),c.getLong(2),c.getLong(3))))
                throw new java.io.IOException("changed");
        }
    }
    void completed(Transfers.Job j){
        if(closed||tree==null||j.owner!=a.peer)return;
        String scope=markerScope(pair,tree);
        prefs.edit().putBoolean(scope+j.backupId,true).apply();
        a.transfers.jobs.remove(j);a.transfers.queue.removeView(j.row);
        status("Đã sao lưu · "+j.name);
        if(a.transfers.jobs.stream().noneMatch(x->!x.backupId.isEmpty()))later(5000);
    }
    void scan(){
        a.handler.removeCallbacks(tick);scheduled=false;
        if(closed||tree==null||scanning)return;
        if(!ready()){
            status("Chờ Wi-Fi không tính phí, tắt VPN, cắm sạc, tắt tiết kiệm pin và cho phép truyền.");
            later(120000);return;
        }
        a.transfers.pump();
        if(!a.online||a.transfers.jobs.size()>=50||a.transfers.jobs.stream().anyMatch(j->!j.paused&&!j.backupId.isEmpty())){
            status("Chờ kết nối hoặc xử lý hàng đợi.");later(60000);return;
        }
        Set<String> queued=new HashSet<>();
        for(Transfers.Job job:a.transfers.jobs)queued.add(job.backupId);
        final int rev=generation;
        final Uri root=tree;
        final String owner=pair;
        final boolean onlyPhotos=photos;
        scanning=true;status("Đang kiểm tra thư mục…");
        final CancellationSignal signal=new CancellationSignal();
        cancellation=signal;
        worker.execute(()->{
            android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND);
            Map<String,Uri> found=new LinkedHashMap<>();
            String scope=markerScope(owner,root);
            Set<String> stale=LibraryPolicy.scopedMarkers(prefs.getAll().keySet(),scope);
            Set<String> legacy=new HashSet<>();
            boolean success=false;
            try{
                String folder=DocumentsContract.getTreeDocumentId(root);
                Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(root,folder);
                try(Cursor c=a.getContentResolver().query(children,new String[]{COLUMN_DOCUMENT_ID,COLUMN_DISPLAY_NAME,COLUMN_MIME_TYPE,COLUMN_SIZE,COLUMN_LAST_MODIFIED},null,null,null,signal)){
                    if(c==null)throw new java.io.IOException();
                    boolean complete=true;
                    while(c.moveToNext()){
                        if(found.size()>=8){complete=false;break;}
                        if(rev!=generation)return;
                        String name=c.getString(1);
                        if(c.isNull(0)||name==null||c.isNull(3)||c.isNull(4)){
                            complete=false;
                            continue;
                        }
                        Uri uri=DocumentsContract.buildDocumentUriUsingTree(root,c.getString(0));
                        String id=marker(owner,uri,name,c.getLong(3),c.getLong(4));
                        // Account for every visible document before applying the photos filter.
                        stale.remove(scope+id);
                        if(prefs.getBoolean(id,false)){legacy.add(id);continue;}
                        if(!LibraryPolicy.backupFile(name,c.getString(2),c.getLong(3),c.getLong(4),onlyPhotos))continue;
                        if(!queued.contains(id)&&!prefs.getBoolean(scope+id,false))found.put(id,uri);
                    }
                    if(!complete||c.getExtras().getBoolean(DocumentsContract.EXTRA_LOADING))stale.clear();
                    success=true;
                }
            }catch(Exception ignored){}
            final boolean ok=success;
            a.handler.post(()->{
                if(rev!=generation||closed)return;
                cancellation=null;scanning=false;later(300000);
                if(!ok){status("Không đọc được thư mục. Tắt rồi chọn lại.");return;}
                if(!ready()||!a.online){status("Chờ điều kiện sao lưu.");return;}
                if(!legacy.isEmpty()||!stale.isEmpty()){
                    SharedPreferences.Editor changes=prefs.edit();
                    for(String id:legacy)changes.putBoolean(scope+id,true).remove(id);
                    for(String key:stale)changes.remove(key);
                    changes.apply();
                }
                int count=0;
                for(Map.Entry<String,Uri> entry:found.entrySet()){
                    if(a.transfers.jobs.size()>=50)break;
                    Transfers.Job j=a.transfers.new Job(entry.getValue(),false,null);
                    j.backupId=entry.getKey();a.transfers.jobs.add(j);count++;
                }
                status(count==0?"Không có tệp mới đủ điều kiện. Kiểm tra lại sau 5 phút.":"Đang sao lưu "+count+" tệp.");
                a.transfers.pump();
            });
        });
    }
}
