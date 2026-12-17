package com.modozu.phonelink;

import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.widget.*;
import android.view.*;
import java.io.*;
import java.security.*;
import java.util.*;
import java.util.zip.*;
import org.json.*;
import static android.provider.DocumentsContract.Document.*;

final class Transfers {
    final Main app;
    final ContentResolver cr;
    final ArrayList<Job> jobs=new ArrayList<>();
    final LinearLayout incoming,queue;
    String last="";
    JSONObject selected;
    private Job picking;
    private static final int DEST_FLAGS=Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    void selectDestination(Job job){
        if(!job.down||job.done||job.cancel||!job.paused||picking!=null)return;
        picking=job;
        try{
            app.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream")
                .putExtra(Intent.EXTRA_TITLE,job.name),76);
        }catch(RuntimeException e){
            picking=null;
            app.feedback.setText("Không mở được trình chọn tệp.");
        }
    }
    void destinationResult(Uri target){
        Job job=picking;
        picking=null;
        if(target==null||!"content".equals(target.getScheme())||job==null||!jobs.contains(job)
            ||!job.paused||job.owner!=app.peer||!ready())return;
        if(job.grant&&!target.equals(job.uri))release(job.uri);
        job.uri=target;
        job.grant=retain(target);
        job.error="";
        saveQueue();
        job.toggle();
    }
    boolean retain(Uri uri){
        try{
            cr.takePersistableUriPermission(uri,DEST_FLAGS);
            return true;
        }catch(SecurityException denied){
            app.feedback.setText("Cần chọn lại nơi lưu nếu mở lại ứng dụng.");
            return false;
        }
    }
    boolean working,background;
    volatile boolean enabled;
    // Shared across activity recreation so the old writer finishes before a new job.
    static final java.util.concurrent.ExecutorService files =
        java.util.concurrent.Executors.newSingleThreadExecutor();
    int retries;
    final Runnable retry=this::pump;
    boolean allowed(){
        if(app.running)return true;
        Peer p=app.peer,sync=Live.pc;
        return LibraryPolicy.canTransfer(false,background,Live.service!=null,
            p!=null&&sync!=null&&p.secret.equals(sync.secret)&&p.pin.equals(sync.pin),
            Live.settings(app).getBoolean("background",false)&&LinkService.allowed(app));
    }
    void notice(int progress){
        LinkService service=Live.service;
        if(service!=null)service.progress(this,progress);
    }
    void minimized(){pump();}
    void foreground(){
        retries=0;app.handler.removeCallbacks(retry);notice(-1);
        for(Job j:jobs)if(!j.down)j.checked=false;
    }
    void pauseAll(){
        for(Job j:jobs)if(!j.done&&!j.cancel){
            j.paused=true;j.began=0;j.render();
        }
        saveQueue();app.handler.removeCallbacks(retry);notice(-1);
    }
    void resumeAll(){
        for(Job j:jobs)if(j.paused&&!j.done&&!j.cancel){
            j.paused=false;j.checked=false;j.error="";j.render();
        }
        pump();
    }
    void reconnect(Job j){
        if(app.running){app.schedule(300);return;}
        Peer sync=Live.pc;
        if(!allowed()||sync==null||working)return;
        working=true;
        app.io.execute(()->{
            Peer probe=new Peer();probe.pin=sync.pin;probe.secret=sync.secret;probe.address=sync.address;
            JSONObject state=null;
            try{
                probe.key=probe.call("resume",probe.secret,"").getString("key");
                state=probe.call("state",probe.key,"");
            }catch(Exception ignored){}
            final JSONObject result=state;
            app.handler.post(()->{
                working=false;
                if(disposed||app.isDestroyed()||app.peer!=j.owner||!enabled)return;
                if(app.running){app.schedule(0);return;}
                if(!allowed()){notice(-1);return;}
                if(result!=null&&result.optBoolean("approved")&&Live.pc==sync){
                    j.owner.address=probe.address;j.owner.key=probe.key;
                    app.online=true;
                    for(Job item:jobs)item.checked=false;
                    state(result);return;
                }
                retryLater();
            });
        });
    }
    void retryLater(){
        app.handler.removeCallbacks(retry);
        notice(-1);
        if(app.running){app.schedule(300);return;}
        if(allowed())app.handler.postDelayed(retry,LinkPolicy.retry(++retries)*1000L);
    }
    static final int PART=2097152;
    private final SharedPreferences journal;
    private final File staging;
    boolean ready(){return enabled&&restored&&!disposed;}
    private boolean restored;
    private boolean restoring;
    private boolean disposed;
    private void release(Uri u){
        try{cr.releasePersistableUriPermission(u,DEST_FLAGS);}catch(Exception ignored){}
    }
    private void saveQueue(){
        if(!restored||app.peer==null)return;
        JSONArray list=new JSONArray();
        for(Job j:jobs){
            File cache=j.cache;
            if(!j.backupId.isEmpty()||j.owner!=app.peer||j.done||j.cancel||cache==null||j.hash.isEmpty())continue;
            try{
                list.put(new JSONObject().put("uri",j.uri.toString()).put("id",j.id).put("down",j.down)
                    .put("sha",j.hash).put("name",j.name).put("file",cache.getName())
                    .put("size",j.size).put("offset",j.offset).put("grant",j.grant));
            }catch(Exception ignored){}
        }
        journal.edit().putString("owner",app.peer.pin).putString("items",list.toString()).apply();
    }
    private void restoreQueue(){
        if(restored||restoring||disposed)return;
        restoring=true;
        Peer owner=app.peer;
        // Wait for the previous activity's last write before inspecting its journal.
        files.execute(()->app.handler.post(()->{
            restoring=false;
            if(disposed||!enabled||owner!=app.peer)return;
            loadQueue();
            app.refreshFromPC();
        }));
    }
    private void loadQueue(){
        restored=true;
        Set<String> keep=new HashSet<>();
        int skipped=0;
        if(app.peer.pin.equals(journal.getString("owner",""))){
            try{
                JSONArray list=new JSONArray(journal.getString("items","[]"));
                for(int i=0;i<list.length()&&jobs.size()<50;i++){
                    try{
                        JSONObject o=list.getJSONObject(i);
                        String file=o.getString("file");
                        if(!file.matches("phone-[a-zA-Z0-9_-]+[.]part")||keep.contains(file))throw new IOException();
                        File cache=new File(staging,file);
                        long size=o.getLong("size"),offset=o.getLong("offset");
                        boolean down=o.getBoolean("down");
                        Uri uri=Uri.parse(o.getString("uri"));
                        if(!"content".equals(uri.getScheme())||!cache.isFile()||
                            !LibraryPolicy.validPartial(size,offset,cache.length(),down)||
                            !o.getString("id").matches("[0-9a-f]{32}")||!o.getString("sha").matches("[0-9a-f]{64}"))throw new IOException();
                        if(down&&cache.length()!=offset)try(RandomAccessFile f=new RandomAccessFile(cache,"rw")){f.setLength(offset);}
                        Job j=new Job(uri,false,down?o:null);
                        j.cache=cache;j.size=size;j.offset=offset;j.hash=o.getString("sha");j.name=o.getString("name");
                        j.id=o.getString("id");j.paused=true;j.grant=o.optBoolean("grant");j.attempted=!down;
                        j.error="· Khôi phục "+offset/1024+" KiB";j.render();
                        keep.add(file);jobs.add(j);
                    }catch(Exception e){skipped++;}
                }
            }catch(Exception e){skipped++;}
        }
        cleanCache(keep);saveQueue();
        if(skipped>0)app.feedback.setText("Không thể khôi phục "+skipped+" mục. Chọn lại tệp.");
        else if(!jobs.isEmpty())app.feedback.setText("Đã khôi phục hàng đợi. Chọn Tiếp tục để truyền.");
    }
    void cleanCache(Set<String> keep){
        File[] files=staging.listFiles();
        if(files!=null)for(File f:files)if(f.getName().startsWith("phone-")&&!keep.contains(f.getName()))f.delete();
    }
    void matchOffers(JSONArray offers){
        for(Job j:jobs)if(j.down&&!j.done&&j.paused){
            boolean found=false;
            for(int i=0;i<offers.length();i++){
                JSONObject o=offers.optJSONObject(i);
                if(o!=null&&LibraryPolicy.sameOffer(j.name,j.size,j.hash,o.optString("name"),o.optLong("size"),o.optString("sha"))){
                    j.id=o.optString("id");found=true;break;
                }
            }
            if(!found&&j.offset<j.size)j.error="· Chia sẻ lại đúng tệp trên PC";
            else if(j.error.contains("Chia sẻ lại")||j.error.contains("PC đã gỡ"))j.error="· Đã tìm lại tệp";
            j.render();
        }
    }
    void addImage(Uri uri,String mime){
        if(!ready()||app.peer==null||jobs.size()>=50){app.feedback.setText("Kiểm tra quyền tệp hoặc hàng đợi.");return;}
        Job job=new Job(uri,false,null);
        job.imageName="Clipboard."+mime.substring(6);jobs.add(job);pump();
    }
    Transfers(Main a){
        app=a;cr=a.getContentResolver();
        journal=a.getSharedPreferences("pending-files",Context.MODE_PRIVATE);
        staging=new File(a.getNoBackupFilesDir(),"transfers");
        incoming=a.box(a.fileBox);
        a.label(a.fileBox,"Hàng đợi · 512 MiB / phiên",15,a.muted);
        a.label(a.fileBox,"Tệp đang truyền được giữ tạm để tiếp tục khi mở lại. Gỡ mục để xóa bản tạm.",13,a.muted);
        android.widget.CheckBox bg=new android.widget.CheckBox(a);
        bg.setText("Tiếp tục truyền khi thu nhỏ · cần bật Chạy nền");
        background=journal.getBoolean("transfer-background",false);
        bg.setChecked(background);a.add(a.fileBox,bg);
        bg.setOnCheckedChangeListener((button,checked)->{
            background=checked;journal.edit().putBoolean("transfer-background",checked).apply();
            if(checked&&Live.service==null)a.live.toggle();
        });
        a.button(a.fileBox,"Tạm dừng tất cả",false,this::pauseAll);
        a.button(a.fileBox,"Tiếp tục tất cả",false,this::resumeAll);
        queue=a.box(a.fileBox);
        a.button(a.fileBox,"Xóa mục đã xong",false,()->{
            for(Job j:new ArrayList<>(jobs))if(j.done){jobs.remove(j);queue.removeView(j.row);}
        });
    }
    void requireSpace(long additional)throws IOException{
        long used=0;
        File[] entries=staging.listFiles();
        if(entries==null)throw new IOException("storage");
        for(File entry:entries)used+=entry.length();
        if(additional>Peer.MAX-used||staging.getUsableSpace()<additional+16L*1024*1024)
            throw new IOException("storage");
    }
    void receiveLegacy(Uri destination){
        Peer peer=app.peer;
        if(!ready()||peer==null||!app.online)return;
        files.execute(()->{
            File tmp=null;
            String result="Đã lưu tệp.";
            TransferCheck check=()->{
                if(!enabled||app.peer!=peer||!app.online||disposed)throw new InterruptedIOException();
            };
            try{
                check.check();
                if(!staging.isDirectory()&&!staging.mkdirs())throw new IOException("storage");
                tmp=File.createTempFile("phone-legacy-", ".part",staging);
                try(OutputStream out=new FilterOutputStream(new FileOutputStream(tmp)){
                    long allowance;
                    @Override public void write(byte[] buffer,int start,int length)throws IOException{
                        check.check();
                        if(allowance<length){
                            allowance=Math.max(1048576,length);
                            try{requireSpace(allowance);}catch(IOException low){requireSpace(length);allowance=length;}
                        }
                        out.write(buffer,start,length);
                        allowance-=length;
                    }
                }){
                    peer.post("get",peer.key,null,0,"",out);
                }
                writeDestination(destination,tmp,check);
            }catch(Exception e){
                result="storage".equals(e.getMessage())?"Thiếu chỗ trống hoặc vượt 512 MiB.":"Kiểm tra mạng và chọn tài liệu mới, trống.";
            }finally{if(tmp!=null)tmp.delete();}
            final String message=result;
            app.handler.post(()->{if(!disposed&&app.peer==peer)app.feedback.setText(message);});
        });
    }
    final class Job{
        final Peer owner=app.peer;
        String backupId="";
        volatile Uri uri;
        boolean grant;
        String imageName="";
        long began,initial;
        String rate(){
            long elapsed=android.os.SystemClock.elapsedRealtime()-began;
            if(began==0||elapsed<500||offset<=initial)return "";
            double speed=(offset-initial)*1000.0/elapsed;
            return String.format(Locale.ROOT," · %.1f MiB/s · ~%d s",speed/1048576.0,(long)Math.ceil((size-offset)/speed));
        }
        final boolean down,folder;
        final LinearLayout row=app.box(queue);
        final TextView description=app.label(row,"Chờ xử lý",15,app.muted);
        final ProgressBar bar=new ProgressBar(app,null,android.R.attr.progressBarStyleHorizontal);
        final Button pause,changeDestination;
        String id=UUID.randomUUID().toString().replace("-",""),hash="";
        volatile String name;
        volatile boolean paused,cancel,done;
        volatile boolean checked,attempted;
        volatile long size,offset;
        volatile File cache;
        String error="";
        Job(Uri uri,boolean folder,JSONObject offer){
            this.uri=uri;this.folder=folder;down=offer!=null;
            name=folder?"Thư mục ZIP":uri.getLastPathSegment();
            if(down){id=offer.optString("id");hash=offer.optString("sha");size=offer.optLong("size");name=offer.optString("name");}
            app.add(row,bar);
            pause=app.button(row,"Tạm dừng",false,this::toggle);
            changeDestination=down?app.button(row,"Chọn lại nơi lưu",false,()->selectDestination(this)):null;
            app.button(row,"Gỡ / Hủy",false,()->remove(this));
            render();
        }
        void toggle(){
            if(done)return;
            paused=!paused;checked=false;began=0;error="";render();pump();
        }
        void render(){
            int percent=done?100:(int)(offset*100/Math.max(1,size));
            bar.setProgress(percent);
            description.setText((down?"↓ ":"↑ ")+name+"\n"+(done?"Đã kiểm tra SHA-256":paused?"Đã dừng "+error:percent+"% · "+offset/1024+" / "+size/1024+" KiB"+rate()));
            if(down)changeDestination.setVisibility(paused&&!done?View.VISIBLE:View.GONE);
            pause.setText(paused?"Tiếp tục":"Tạm dừng");pause.setVisibility(done?View.GONE:View.VISIBLE);
        }
        String[] info()throws Exception{return new String[]{id,""+offset,""+size,hash,Peer.encode(name)};}
        void resetFile(){if(cache!=null)cache.delete();cache=null;}
        void running()throws IOException{if(!enabled||cancel||paused||Thread.currentThread().isInterrupted())throw new InterruptedIOException();}
        String checksum()throws Exception{
            MessageDigest md=MessageDigest.getInstance("SHA-256");
            try(InputStream in=new FileInputStream(cache)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1){running();md.update(b,0,n);}}
            return Peer.hex(md.digest());
        }
        long consumed;int entries;
        void writeUri(Uri u,OutputStream out)throws IOException{
            try(InputStream in=cr.openInputStream(u)){
                if(in==null)throw new IOException();
                byte[] b=new byte[65536];int n;
                while((n=in.read(b))!=-1){running();
                    if(consumed/1048576!=(consumed+n)/1048576||consumed==0)requireSpace(n);
                    consumed+=n;if(consumed>Peer.MAX)throw new IOException("size");out.write(b,0,n);}
            }
        }
        void zipTree(ZipOutputStream z,String doc,String prefix,int depth)throws IOException{
            if(depth>32)throw new IOException("size");
            Uri list=DocumentsContract.buildChildDocumentsUriUsingTree(uri,doc);
            try(Cursor c=cr.query(list,new String[]{COLUMN_DOCUMENT_ID,COLUMN_DISPLAY_NAME,COLUMN_MIME_TYPE},null,null,null)){
                if(c==null)throw new IOException();
                while(c.moveToNext()){
                    running();if(++entries>5000)throw new IOException("size");
                    String child=c.getString(0),part=c.getString(1);
                    if(part==null||part.equals(".")||part.equals("..")||part.contains("/")||part.contains("\\")||part.contains(":"))continue;
                    if(!LibraryPolicy.visible(part))continue;
                    boolean dir=MIME_TYPE_DIR.equals(c.getString(2));
                    String path=prefix+part+(dir?"/":"");
                    z.putNextEntry(new ZipEntry(path));
                    if(!dir)writeUri(DocumentsContract.buildDocumentUriUsingTree(uri,child),z);
                    z.closeEntry();
                    if(dir)zipTree(z,child,path,depth+1);
                }
            }
        }
        void prepare()throws Exception{
            if(!staging.isDirectory()&&!staging.mkdirs())throw new IOException();
            requireSpace(down?size:0);
            cache=File.createTempFile("phone-", ".part",staging);
            if(down)return;
            consumed=0;entries=0;
            try{
                if(!backupId.isEmpty())app.backup.verify(this);
                if(folder){
                    String root=DocumentsContract.getTreeDocumentId(uri);
                    name="PhoneLink-"+id.substring(0,6)+".zip";
                    try(ZipOutputStream out=new ZipOutputStream(new BufferedOutputStream(new FileOutputStream(cache)))){zipTree(out,root,"",0);}
                }else{
                    name="file";
                    try(Cursor c=cr.query(uri,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
                        if(c!=null&&c.moveToFirst()&&!c.isNull(0))name=c.getString(0);
                    }
                    if(!imageName.isEmpty())name=imageName;
                    try(OutputStream out=new FileOutputStream(cache)){writeUri(uri,out);}
                }
                if(!backupId.isEmpty())app.backup.verify(this);
                size=cache.length();requireSpace(0);if(size>Peer.MAX)throw new IOException("size");
                hash=checksum();
            }catch(Exception e){resetFile();throw e;}
        }
        boolean step()throws Exception{
            if(cache==null){prepare();app.handler.post(()->{if(!app.isDestroyed()&&owner==app.peer)saveQueue();});}
            if(began==0){began=android.os.SystemClock.elapsedRealtime();initial=offset;}
            running();
            if(!down){
                if(!checked){
                    attempted=true;
                    JSONObject result=owner.request("check",owner.key,null,0,"",null,info());
                    long verified=result.getLong("offset");
                    if(!LibraryPolicy.validReceipt(size,verified,result.getBoolean("done")))throw new IOException("part");
                    offset=verified;checked=true;
                }else{
                    int n=(int)Math.min(PART,size-offset);
                    byte[] bytes=new byte[n];
                    try(RandomAccessFile in=new RandomAccessFile(cache,"r")){in.seek(offset);in.readFully(bytes);}
                    JSONObject result=owner.request("push",owner.key,new ByteArrayInputStream(bytes),n,"",null,info());
                    if(result.getLong("offset")!=offset+n||!LibraryPolicy.validReceipt(size,offset+n,result.getBoolean("done")))throw new IOException("part");
                    offset+=n;
                }
                return offset==size;
            }
            if(offset<size){
                requireSpace(Math.min(PART,size-offset));
                try(FileOutputStream out=new FileOutputStream(cache,true)){
                    owner.request("pull",owner.key,null,0,"",out,info());
                }catch(Exception e){try(RandomAccessFile f=new RandomAccessFile(cache,"rw")){f.setLength(offset);}throw e;}
                offset=cache.length();
            }
            if(offset!=size)return false;
            if(!checksum().equals(hash)){resetFile();offset=0;throw new IOException("sha");}
            running();
            writeDestination(uri,cache,this::running);
            return true;
        }
    }
    interface TransferCheck { void check() throws IOException; }

    // ACTION_CREATE_DOCUMENT returns a new document. Avoid truncating a destination
    // that acquired data while the transfer was waiting or paused.
    void writeDestination(Uri uri,File source,TransferCheck check)throws IOException{
        check.check();
        android.os.ParcelFileDescriptor fd=cr.openFileDescriptor(uri,"rw");
        if(fd==null)throw new IOException("destination");
        try(FileOutputStream out=new android.os.ParcelFileDescriptor.AutoCloseOutputStream(fd);
            InputStream in=new FileInputStream(source)){
            long length=fd.getStatSize();
            if(length<0){
                try{
                    length=android.system.Os.lseek(fd.getFileDescriptor(),0,android.system.OsConstants.SEEK_END);
                }catch(android.system.ErrnoException unsupported){
                    throw new IOException("destination",unsupported);
                }
            }
            if(length!=0)throw new IOException("destination");
            try{
                byte[] buffer=new byte[65536];
                int n;
                while((n=in.read(buffer))!=-1){
                    check.check();
                    out.write(buffer,0,n);
                }
                check.check();
                out.getChannel().force(true);
            }catch(IOException failure){
                try{out.getChannel().truncate(0);}catch(IOException cleanup){failure.addSuppressed(cleanup);}
                throw failure;
            }
        }
    }
    void remove(Job j){
        j.cancel=true;jobs.remove(j);queue.removeView(j.row);if(j.grant)release(j.uri);saveQueue();
        files.execute(j::resetFile);
        if(!j.down&&j.attempted&&!j.done&&!app.mediaFiles.isShutdown()){
            app.mediaFiles.execute(()->{
                try{j.owner.request("cancel",j.owner.key,null,0,"",null,j.info());}
                catch(Exception e){
                    app.handler.post(()->{
                        if(!disposed&&app.peer==j.owner)app.feedback.setText("Đã hủy trên điện thoại. PC chưa xác nhận dọn phần dở.");
                    });
                }
            });
        }
    }
    void dispose(){
        app.handler.removeCallbacks(retry);notice(-1);
        enabled=false;
        disposed=true;
        saveQueue();
    }
    void clear(){
        app.handler.removeCallbacks(retry);notice(-1);
        enabled=false;last="";selected=null;incoming.removeAllViews();
        for(Job j:new ArrayList<>(jobs))remove(j);
        restored=false;
        try{
            JSONArray pending=new JSONArray(journal.getString("items","[]"));
            for(int i=0;i<pending.length();i++){
                JSONObject record=pending.getJSONObject(i);
                if(record.optBoolean("grant"))release(Uri.parse(record.getString("uri")));
            }
        }catch(Exception ignored){}
        journal.edit().clear().apply();files.execute(()->cleanCache(Collections.emptySet()));
    }
    void add(Uri uri,boolean folder,JSONObject offer){
        if(!ready()||app.peer==null||uri==null||!"content".equals(uri.getScheme()))return;
        if(jobs.size()>=50){app.feedback.setText("Tối đa 50 mục. Hãy xóa các mục đã xong.");return;}
        Job job=new Job(uri,folder,offer);
        if(job.down)job.grant=retain(uri);
        jobs.add(job);pump();
    }
    void state(JSONObject data){
        boolean enabledBefore=enabled;
        enabled=data.optBoolean("allowFiles");
        JSONArray offers=data.optJSONArray("offers");
        if(!enabled||offers==null){
            if(restored && enabledBefore) pauseAll();
            enabled=false;
            incoming.removeAllViews();
            last="";
            selected=null;
            return;
        }
        if(!restored){
            restoreQueue();
            return;
        }
        matchOffers(offers);
        StringBuilder ids=new StringBuilder();
        for(int i=0;i<offers.length();i++)ids.append(offers.optJSONObject(i).optString("id"));
        if(!last.equals(ids.toString())){
            incoming.removeAllViews();last=ids.toString();
            for(int i=0;i<offers.length();i++){
                JSONObject offer=offers.optJSONObject(i);
                String name=offer.optString("name");
                if(Standby.isImage(name)&&offer.optLong("size")<=Standby.MAX)
                    app.button(incoming,"Sao chép ảnh · "+name,false,()->ClipImage.copy(app,offer));
                if(Standby.isImage(name)&&offer.optLong("size")<=Standby.MAX)
                    app.button(incoming,"Dùng làm ảnh nền · "+name,false,()->app.standby.fromPC(offer));
                app.button(incoming,"↓  Lưu "+name,false,()->{
                    selected=offer;
                    app.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,name),5);
                });
            }
        }
        pump();
    }
    void pump(){
        if(working||!restored||disposed)return;
        if(!enabled||app.isDestroyed()||!allowed()){notice(-1);return;}
        app.handler.removeCallbacks(retry);
        for(Job j:jobs){
            if(j.cancel||j.done||j.paused||j.owner!=app.peer)continue;
            if(!j.backupId.isEmpty()&&!app.backup.ready())continue;
            if(!app.online){reconnect(j);return;}
            if(!app.running)notice((int)(100*j.offset/Math.max(1,j.size)));
            working=true;
            files.execute(()->{
                boolean retry=false;
                try{
                    j.done=j.step();if(j.done)j.resetFile();
                }catch(Exception e){
                    j.checked=false;
                    String msg=String.valueOf(e.getMessage());
                    if(!j.cancel&&!j.paused){
                        if(msg.equals("HTTP 503")||msg.equals("HTTP 403")||e instanceof javax.net.ssl.SSLException||e instanceof java.net.SocketException||e instanceof java.net.SocketTimeoutException||e instanceof java.net.UnknownHostException||e instanceof EOFException){
                            retry=true;
                        }else{
                            j.paused=true;
                            j.error=msg.equals("destination")?"· Hãy chọn tài liệu mới, trống và cho phép đọc ghi":msg.equals("storage")?"· Thiếu chỗ trống hoặc cache vượt 512 MiB":msg.equals("changed")?"· Tệp đã thay đổi. Gỡ khỏi hàng đợi để quét lại":msg.equals("sha")||msg.equals("HTTP 422")?"· SHA-256 sai":msg.equals("HTTP 410")||msg.equals("HTTP 404")?"· PC đã gỡ":msg.equals("size")||msg.equals("HTTP 413")?"· Vượt giới hạn":msg.equals("HTTP 507")?"· Kiểm tra bộ nhớ PC":"· Kiểm tra mạng, bộ nhớ hoặc quyền file";
                        }
                    }
                }
                if(j.cancel)j.resetFile();
                boolean reconnect=retry;
                app.handler.post(()->{
                    working=false;if(app.isDestroyed())return;
                    if(j.done&&j.grant){release(j.uri);j.grant=false;}
                    if(j.done&&!j.cancel&&!j.backupId.isEmpty())app.backup.completed(j);
                    saveQueue();j.render();
                    if(reconnect&&j.owner==app.peer){app.online=false;retryLater();}
                    else{retries=0;pump();}
                });
            });
            return;
        }
        notice(-1);
    }
}