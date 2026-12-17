package com.modozu.phonelink;

import android.app.AlertDialog;
import android.content.*;
import android.database.*;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;
import java.util.UUID;
import org.json.JSONObject;

// One private cached image, accessible to another app only via the clipboard URI grant.
public final class ClipImage extends ContentProvider {
    static File folder(Context c){return new File(c.getCacheDir(),"phone-clipboard");}
    static void clear(Context c){
        File[] files=folder(c).listFiles();
        if(files!=null)for(File f:files)if(f.isFile())f.delete();
    }
    static void send(Main a){
        try{
            ClipData clip=a.getSystemService(ClipboardManager.class).getPrimaryClip();
            Uri u=clip==null||clip.getItemCount()==0?null:clip.getItemAt(0).getUri();
            if(u==null||!"content".equals(u.getScheme()))throw new IOException();
            String mime=a.getContentResolver().getType(u);
            if(mime==null||!mime.matches("image/(jpeg|png|webp)"))throw new IOException();
            new AlertDialog.Builder(a).setTitle("Gửi ảnh clipboard tới PC?").setMessage("Ảnh sẽ được thêm vào hàng đợi và lưu trên máy tính.")
                .setPositiveButton("Gửi",(d,i)->a.transfers.addImage(u,mime)).setNegativeButton("Hủy",null).show();
        }catch(Exception e){a.feedback.setText("Hãy sao chép ảnh PNG, JPEG hoặc WebP rồi thử lại.");}
    }
    static void copy(Main a,JSONObject offer){
        Peer peer=a.peer;
        if(peer==null||!a.transfers.enabled||!a.online)return;
        a.feedback.setText("Đang kiểm tra ảnh…");
        a.mediaFiles.execute(()->{
            File temp=null;
            try{
                File dir=folder(a);
                if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException();
                temp=File.createTempFile("clip-", ".part",dir);
                try(OutputStream out=new FileOutputStream(temp)){Standby.download(peer,offer,out);}
                BitmapFactory.Options opts=new BitmapFactory.Options();opts.inJustDecodeBounds=true;
                BitmapFactory.decodeFile(temp.getPath(),opts);
                if(opts.outWidth<=0||opts.outHeight<=0||(long)opts.outWidth*opts.outHeight>24000000L||opts.outMimeType==null||!opts.outMimeType.matches("image/(png|jpeg|webp)"))throw new IOException();
                String name=UUID.randomUUID().toString()+"."+opts.outMimeType.substring(6);
                File image=new File(dir,name);
                if(!temp.renameTo(image))throw new IOException();
                a.handler.post(()->{
                    if(a.peer!=peer||!a.running||!a.online||!a.transfers.enabled){image.delete();return;}
                    try{
                        Uri uri=Uri.parse("content://com.modozu.phonelink.clip/"+name);
                        a.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newUri(a.getContentResolver(),"PhoneLink",uri));
                        File[] files=dir.listFiles();
                        if(files!=null)for(File f:files)if(!f.equals(image)&&!f.getName().endsWith(".part")&&f.lastModified()<=image.lastModified())f.delete();
                        a.feedback.setText("Đã sao chép ảnh.");
                    }catch(Exception e){image.delete();a.feedback.setText("Không thể ghi clipboard.");}
                });
            }catch(Exception e){a.handler.post(()->a.feedback.setText("Không đọc được ảnh. Kiểm tra tệp, mạng và giới hạn 12 MiB."));}
            finally{if(temp!=null)temp.delete();}
        });
    }
    public boolean onCreate(){return true;}
    private File resolve(Uri u){
        String name=u.getLastPathSegment();
        if(name!=null&&name.matches("update-[0-9a-f]{64}[.]apk")&&u.getPathSegments().size()==1)return new File(getContext().getCacheDir(),name);
        if(name==null||!name.matches("[0-9a-f-]{36}[.](png|jpeg|webp)"))throw new IllegalArgumentException();
        return new File(folder(getContext()),name);
    }
    public String getType(Uri u){String n=resolve(u).getName();if(n.endsWith(".apk"))return PhoneUpdate.MIME;return "image/"+n.substring(n.lastIndexOf('.')+1);}
    public ParcelFileDescriptor openFile(Uri u,String mode)throws FileNotFoundException{
        if(!"r".equals(mode))throw new FileNotFoundException();
        return ParcelFileDescriptor.open(resolve(u),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    public Cursor query(Uri u,String[] columns,String selection,String[] args,String order){
        File f=resolve(u);
        if(columns==null)columns=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        MatrixCursor c=new MatrixCursor(columns);
        MatrixCursor.RowBuilder row=c.newRow();
        for(String col:columns)row.add(OpenableColumns.DISPLAY_NAME.equals(col)?f.getName():OpenableColumns.SIZE.equals(col)?Long.valueOf(f.length()):null);
        return c;
    }
    public int delete(Uri u,String s,String[] args){throw new UnsupportedOperationException();}
    public int update(Uri u,ContentValues v,String s,String[] args){throw new UnsupportedOperationException();}
    public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
}