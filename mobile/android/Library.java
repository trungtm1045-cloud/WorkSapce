package com.modozu.phonelink;

import android.app.AlertDialog;
import android.content.*;
import android.database.Cursor;
import android.graphics.*;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import android.util.Size;
import android.widget.*;
import java.io.*;
import java.util.*;
import org.json.*;
import static android.provider.DocumentsContract.Document.*;

// The SAF grant stays on this phone. PC requests reference random IDs in one page.
final class Library {
    static final int PAGE=16;
    final Main a;
    final Button button;
    final TextView status;
    volatile Share share;
    AlertDialog prompt;
    boolean busy;
    String seen="";
    Library(Main a){
        this.a=a;
        button=a.button(a.fileBox,"Chia sẻ thư mục để duyệt",false,()->{
            if(share!=null){stop();return;}
            new AlertDialog.Builder(a).setTitle("Cho PC xem thư mục?")
                .setMessage("PC đã ghép có thể duyệt tên tệp, kích thước, ngày sửa, ảnh thu nhỏ và bản xem trước ảnh (tối đa 960 px) trong thư mục cùng các thư mục con. Bạn xác nhận từng lần gửi, tạo thư mục, đổi tên hoặc chuyển tệp. Rời PhoneLink để dừng duyệt.")
                .setPositiveButton("Chọn thư mục",(d,i)->{
                    try{a.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE),74);}
                    catch(ActivityNotFoundException e){statusText("Thiếu ứng dụng chọn thư mục.");}
                }).setNegativeButton("Hủy",null).show();
        });
        status=a.label(a.fileBox,"",14,a.muted);
    }
    void statusText(String s){status.setText(s);}
    static String token(){return UUID.randomUUID().toString().replace("-","");}
    final class Doc{
        String id;
        long modified;
        final String doc,name,type;
        final boolean dir,video,media;
        final long size;
        Doc(String d,String n,String t,long bytes){
            doc=d;name=n;type=t;size=bytes;dir=MIME_TYPE_DIR.equals(t);
            video=t.startsWith("video/");media=video||t.startsWith("image/");
        }
    }
    final class Share{
        final String scope=token();
        final Peer owner=a.peer;
        final String key=owner.key;
        final Uri tree;
        final ArrayList<Doc> stack=new ArrayList<>();
        final Map<String,Doc> entries=new HashMap<>();
        int page;
        boolean gallery;
        String query="",kind="any",sort="name",previewId;
        JSONObject lastPage;
        void resetSearch(){query="";page=0;}
        int compare(Doc a,Doc b){
            if(a.dir!=b.dir)return a.dir?-1:1;
            int cmp=0;
            switch(sort){
                case "size":cmp=Long.compare(b.size,a.size);break;
                case "recent":cmp=Long.compare(b.modified,a.modified);break;
                case "type":cmp=a.type.compareToIgnoreCase(b.type);break;
            }
            if(cmp==0)cmp=a.name.compareToIgnoreCase(b.name);
            return cmp!=0?cmp:a.doc.compareTo(b.doc);
        }
        Share(Uri uri){
            tree=uri;stack.add(new Doc(DocumentsContract.getTreeDocumentId(uri),"Thư mục đã chọn",MIME_TYPE_DIR,0));
        }
        Uri uri(Doc doc){return DocumentsContract.buildDocumentUriUsingTree(tree,doc.doc);}
        boolean valid(){return this==share&&key.equals(owner.key);}
        JSONObject list(String message)throws Exception{
            if(previewId!=null){
                Doc doc=entries.get(previewId);previewId=null;
                JSONObject result=new JSONObject(lastPage.toString());
                String jpeg=thumbnail(uri(doc),false,960);
                if(jpeg==null)return result.put("message","Không thể xem trước ảnh này.");
                return result.put("message","").put("preview",new JSONObject().put("id",doc.id).put("jpeg",jpeg));
            }
            Doc current=stack.get(stack.size()-1);
            Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(tree,current.doc);
            ArrayList<Doc> docs=new ArrayList<>();
            boolean limited=false;
            try(Cursor c=a.getContentResolver().query(children,new String[]{COLUMN_DOCUMENT_ID,COLUMN_DISPLAY_NAME,COLUMN_MIME_TYPE,COLUMN_SIZE,COLUMN_LAST_MODIFIED},null,null,null)){
                if(c==null)throw new IOException();
                while(c.moveToNext()){
                    if(!valid())throw new InterruptedIOException();
                    String name=c.getString(1),type=c.getString(2);
                    if(c.isNull(0)||type==null||!LibraryPolicy.visible(name))continue;
                    if(MIME_TYPE_DIR.equals(type)){
                        if(!name.toLowerCase(Locale.ROOT).contains(query.toLowerCase(Locale.ROOT)))continue;
                    }else if(!LibraryPolicy.matches(name,type,query,kind,gallery))continue;
                    if(docs.size()==5000){limited=true;break;}
                    Doc file=new Doc(c.getString(0),name,type,c.isNull(3)?-1:c.getLong(3));
                    file.modified=c.isNull(4)?0:c.getLong(4);
                    docs.add(file);
                }
            }
            JSONArray items=new JSONArray();entries.clear();
            docs.sort(this::compare);
            page=Math.min(page,Math.max(0,docs.size()-1)/PAGE);
            int end=Math.min(docs.size(),(page+1)*PAGE);
            boolean next=end<docs.size();
            for(Doc doc:docs.subList(page*PAGE,end)){
                doc.id=token();
                if(!valid())throw new InterruptedIOException();
                entries.put(doc.id,doc);
                JSONObject item=new JSONObject().put("dir",doc.dir).put("id",doc.id).put("name",doc.name)
                    .put("image",doc.type.startsWith("image/")).put("modified",doc.modified).put("video",doc.video).put("size",doc.size);
                if(doc.media)item.put("thumb",thumbnail(uri(doc),doc.video,144));
                items.put(item);
            }
            JSONArray trail=new JSONArray();
            for(Doc folder:stack)trail.put(folder.name);
            return lastPage=new JSONObject().put("manage",true).put("trash",TRASH.equalsIgnoreCase(current.name)).put("browser",2).put("trail",trail)
                .put("total",docs.size()).put("limited",limited).put("query",query).put("kind",kind).put("sort",sort)
                .put("title",current.name).put("scope",scope).put("items",items)
                .put("page",page).put("gallery",gallery).put("up",stack.size()>1)
                .put("prev",page>0).put("next",next).put("message",message);
        }
    }
    String thumbnail(Uri uri,boolean video,int side){
        ContentResolver cr=a.getContentResolver();
        Bitmap bitmap=null;
        try{
            if(Build.VERSION.SDK_INT>=29)bitmap=cr.loadThumbnail(uri,new Size(side,side),null);
            else if(!video){
                BitmapFactory.Options opt=new BitmapFactory.Options();opt.inJustDecodeBounds=true;
                try(InputStream in=cr.openInputStream(uri)){BitmapFactory.decodeStream(in,null,opt);}
                if(opt.outWidth<1||opt.outHeight<1||Math.max(opt.outWidth,opt.outHeight)>20000)return null;
                opt.inSampleSize=1;opt.inJustDecodeBounds=false;
                while(Math.max(opt.outWidth,opt.outHeight)/opt.inSampleSize>side)opt.inSampleSize*=2;
                try(InputStream in=cr.openInputStream(uri)){bitmap=BitmapFactory.decodeStream(in,null,opt);}
            }
            if(bitmap==null)return null;
            ByteArrayOutputStream stream=new ByteArrayOutputStream();
            int max=Math.max(bitmap.getWidth(),bitmap.getHeight());
            if(max>side){
                Bitmap small=Bitmap.createScaledBitmap(bitmap,Math.max(1,bitmap.getWidth()*side/max),Math.max(1,bitmap.getHeight()*side/max),true);
                if(small!=bitmap)bitmap.recycle();
                bitmap=small;
            }
            for(int quality=side==144?65:82;quality>=32;quality-=16){
                stream.reset();
                if(bitmap.compress(Bitmap.CompressFormat.JPEG,quality,stream)&&stream.size()<=(side==144?12000:260000))
                    return Base64.getEncoder().encodeToString(stream.toByteArray());
            }
        }catch(Exception ignored){}finally{if(bitmap!=null)bitmap.recycle();}
        return null;
    }
    void start(Uri uri){
        if(uri==null||a.peer==null||!a.transfers.enabled||!a.online||!"content".equals(uri.getScheme()))return;
        try{share=new Share(uri);}catch(Exception e){statusText("Không đọc được thư mục.");return;}
        button.setText("Dừng chia sẻ thư mục");publish(share,null,"");
    }
    void stop(){
        Share old=share;if(old==null)return;
        share=null;busy=false;seen="";
        if(prompt!=null){prompt.dismiss();prompt=null;}
        button.setText("Chia sẻ thư mục để duyệt");statusText("");
        if(!a.mediaFiles.isShutdown())a.mediaFiles.execute(()->{
            try{old.owner.post("catalog",old.key,new ByteArrayInputStream(new byte[]{110,117,108,108}),4,"",null);}catch(Exception ignored){}
        });
    }
    void publish(Share s,String reply,String message){
        if(!s.valid())return;
        busy=true;statusText("Đang chuẩn bị thư viện…");
        a.mediaFiles.execute(()->{
            try{
                JSONObject page=s.list(message);
                if(reply!=null)page.put("reply",reply);
                byte[] body=page.toString().getBytes("UTF-8");
                if(!s.valid())return;
                s.owner.post("catalog",s.key,new ByteArrayInputStream(body),body.length,"",null);
                a.handler.post(()->{if(s.valid()){busy=false;statusText("Đang chia sẻ · "+page.optString("title")+" · trang "+(s.page+1));a.refreshFromPC();}});
            }catch(Exception e){
                a.handler.post(()->{if(share==s){stop();statusText("Đã dừng. Kiểm tra mạng và quyền thư mục rồi chọn lại.");}});
            }
        });
    }
    static final String TRASH="PhoneLink Trash";
    Uri child(Uri tree,String parent,String name)throws IOException{
        Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(tree,parent);
        try(Cursor c=a.getContentResolver().query(children,new String[]{COLUMN_DOCUMENT_ID,COLUMN_DISPLAY_NAME},null,null,null)){
            if(c==null)throw new IOException();
            while(c.moveToNext()){
                if(name.equalsIgnoreCase(c.getString(1)))return DocumentsContract.buildDocumentUriUsingTree(tree,c.getString(0));
            }
            return null;
        }
    }
    void manage(Share s,String op,String reply,JSONArray ids,JSONObject cmd){
        String name=cmd.optString("name","");
        Doc file=ids!=null&&ids.length()==1?s.entries.get(ids.optString(0)):null;
        int index=s.stack.size()-1;
        Doc parent=s.stack.get(index);
        boolean up="parent".equals(cmd.optString("target"));
        Doc dest=up?(index>0?s.stack.get(index-1):null):s.entries.get(cmd.optString("target"));
        boolean create=op.equals("mkdir"),rename=op.equals("rename"),trash=op.equals("trash");
        if((create&&(ids==null||ids.length()!=0))||(!create&&(file==null||file.dir))
            ||((create||rename)&&!LibraryPolicy.validName(name))||(trash&&TRASH.equalsIgnoreCase(parent.name))
            ||(op.equals("move")&&(dest==null||!dest.dir))){
            publish(s,reply,"Tên hoặc mục không hợp lệ.");return;
        }
        String target=trash?TRASH:dest==null?"":(up?"Thư mục cha · ":"")+dest.name;
        String question=create?"Tạo thư mục “"+name+"”":rename?"Đổi tên “"+file.name+"” thành “"+name+"”":
            "Chuyển “"+file.name+"” vào “"+target+"”";
        busy=true;
        if(a.standby!=null)a.standby.exit();
        prompt=new AlertDialog.Builder(a).setTitle("Yêu cầu từ PC")
            .setMessage(question+"?\nVị trí hiện tại · "+parent.name+(trash?"\nCó thể chuyển lại từ thư mục này. Không xóa vĩnh viễn.":""))
            .setNegativeButton("Từ chối",(d,i)->publish(s,reply,"Điện thoại đã từ chối."))
            .setOnCancelListener(d->publish(s,reply,"Đã hủy."))
            .setPositiveButton("Xác nhận",(d,i)->{
                if(!s.valid()||!a.running||!a.online||!a.transfers.enabled)return;
                a.mediaFiles.execute(()->{
                    String result="Đã cập nhật thư mục.";
                    try{
                        ContentResolver cr=a.getContentResolver();
                        Uri from=s.uri(parent),out;
                        if(file!=null){
                            try(Cursor c=cr.query(s.uri(file),new String[]{COLUMN_DISPLAY_NAME,COLUMN_SIZE,COLUMN_LAST_MODIFIED},null,null,null)){
                                if(c==null||!c.moveToFirst()||!file.name.equals(c.getString(0))
                                    ||file.size!=(c.isNull(1)?-1:c.getLong(1))||file.modified!=(c.isNull(2)?0:c.getLong(2)))throw new IOException();
                            }
                        }
                        if(create||rename){
                            if(child(s.tree,parent.doc,name)!=null||!s.valid())throw new IOException();
                            out=create?DocumentsContract.createDocument(cr,from,MIME_TYPE_DIR,name):DocumentsContract.renameDocument(cr,s.uri(file),name);
                        }else{
                            Uri to=trash?child(s.tree,parent.doc,TRASH):s.uri(dest);
                            if(!s.valid())return;
                            if(to==null&&trash)to=DocumentsContract.createDocument(cr,from,MIME_TYPE_DIR,TRASH);
                            if(to==null||!MIME_TYPE_DIR.equals(cr.getType(to))||child(s.tree,DocumentsContract.getDocumentId(to),file.name)!=null||!s.valid())throw new IOException();
                            out=DocumentsContract.moveDocument(cr,s.uri(file),from,to);
                        }
                        if(out==null)throw new IOException();
                    }catch(Exception e){result="Không thực hiện được. Kiểm tra trùng tên, thay đổi tệp hoặc quyền ghi của thư mục.";}
                    final String status=result;
                    a.handler.post(()->publish(s,reply,status));
                });
            }).show();
    }
    void state(JSONObject state){
        Share s=share;
        if(s==null)return;
        if(!s.valid()||!state.optBoolean("allowFiles")||!a.running){stop();return;}
        JSONObject cmd=state.optJSONObject("library");
        if(busy||cmd==null||!s.scope.equals(cmd.optString("scope"))||seen.equals(cmd.optString("id")))return;
        String op=cmd.optString("op"),reply=cmd.optString("id");
        seen=reply;
        JSONArray ids=cmd.optJSONArray("ids");
        switch(op){
            case "prev":s.page=Math.max(0,s.page-1);break;
            case "next":s.page++;break;
            case "rename":case "mkdir":case "move":case "trash":manage(s,op,reply,ids,cmd);return;
            case "query":{
                String q=cmd.optString("query"),sort=cmd.optString("sort"),kind=cmd.optString("kind");
                if(!LibraryPolicy.validQuery(q,sort,kind)){publish(s,reply,"Bộ lọc không hợp lệ.");return;}
                s.query=q;s.sort=sort;s.kind=kind;s.page=0;
                if(kind.equals("doc"))s.gallery=false;
                break;
            }
            case "preview":{
                Doc doc=ids!=null&&ids.length()==1?s.entries.get(ids.optString(0)):null;
                if(doc==null||!doc.type.startsWith("image/")){publish(s,reply,"Ảnh không khả dụng.");return;}
                s.previewId=doc.id;break;
            }
            case "ancestor":case "up":{
                int depth=op.equals("up")?s.stack.size()-2:cmd.optInt("depth",-1);
                if(depth<0||depth>=s.stack.size()-1){publish(s,reply,"Đường dẫn không hợp lệ.");return;}
                s.stack.subList(depth+1,s.stack.size()).clear();s.resetSearch();break;
            }
            case "gallery":case "all":s.gallery=op.equals("gallery");s.kind="any";s.resetSearch();break;
            case "open":{
                Doc doc=ids==null?null:s.entries.get(ids.optString(0));
                if(doc!=null&&doc.dir&&s.stack.size()<33){s.stack.add(doc);s.resetSearch();}
                else{publish(s,reply,"Không mở được thư mục.");return;}
                break;
            }
            case "get":{
                if(ids==null||ids.length()==0||ids.length()>PAGE||a.transfers.jobs.size()+ids.length()>50){
                    publish(s,reply,"Hàng đợi đã đầy hoặc yêu cầu không hợp lệ.");return;
                }
                ArrayList<Doc> selected=new ArrayList<>();StringBuilder names=new StringBuilder();
                for(int i=0;i<ids.length();i++){
                    Doc doc=s.entries.get(ids.optString(i));
                    if(doc==null||doc.dir||selected.contains(doc)||doc.size>Peer.MAX){publish(s,reply,"Kiểm tra tệp và giới hạn 512 MiB.");return;}
                    selected.add(doc);names.append(doc.name).append("\n");
                }
                if(a.standby!=null)a.standby.exit();
                busy=true;
                prompt=new AlertDialog.Builder(a).setTitle("Gửi "+selected.size()+" tệp đến PC?").setMessage(names.toString())
                    .setPositiveButton("Gửi",(d,i)->{
                        if(!s.valid()||!a.running||!a.online)return;
                        for(Doc doc:selected)a.transfers.add(s.uri(doc),false,null);
                        publish(s,reply,"Đã thêm vào hàng đợi Android.");
                    }).setNegativeButton("Từ chối",(d,i)->publish(s,reply,"Điện thoại đã từ chối."))
                    .setOnCancelListener(d->publish(s,reply,"Đã hủy.")).show();return;
            }
            case "refresh":break;
            default:stop();return;
        }
        publish(s,reply,"");
    }
}