package com.modozu.phonelink;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import org.json.JSONObject;

// A foreground view, never an overlay on the lock screen or on another app.
final class Standby {
    static final int MAX=12*1024*1024;
    private Main a;
    private final SharedPreferences prefs;
    private final LinearLayout panel;
    private final TextView summary;
    private final Button start;
    private final ExecutorService images=Executors.newSingleThreadExecutor();
    private final File folder;
    private FrameLayout cover;
    private ImageView wallpaper;
    private LinearLayout content;
    private TextView battery,connection;
    private float original;
    private long opened;
    private int index=-1;
    private boolean remote,loading,connected;
    private int version;
    private final Runnable auto=()->{if(!a.message.hasFocus()||a.message.length()==0)enter(false);};
    private final Runnable tick=this::render;
    private final BroadcastReceiver power=new BroadcastReceiver(){
        public void onReceive(Context c,Intent intent){
            if(Intent.ACTION_SCREEN_OFF.equals(intent.getAction())){exit();return;}
            if(cover!=null)render();
        }
    };

    Standby(Main owner){
        a=owner;prefs=a.getSharedPreferences("standby",Context.MODE_PRIVATE);
        folder=new File(a.getNoBackupFilesDir(),"standby");
        panel=a.box(a.page);panel.setVisibility(View.GONE);
        a.label(panel,"Màn hình chờ",18,a.mint);
        summary=a.label(panel,"",14,a.muted);
        start=a.button(panel,"Hiển thị đồng hồ",true,()->enter(false));
        a.button(panel,"Ảnh nền và tùy chọn",false,this::settings);
        update();
    }
    private int count(){return prefs.getInt("count",0);}
    private int brightness(){return StandbyPolicy.brightness(prefs.getInt("light",8));}
    private void update(){
        summary.setText((count()>0?count()+" ảnh":"Nền đen")+" · Sáng "+brightness()+"%"+
            (prefs.getBoolean("auto",false)?" · Tự bật sau 30 giây":"")+(remote?" · PC được bật":""));
    }
    void resume(){arm();publish();}
    void connected(){
        panel.setVisibility(View.VISIBLE);
        if(!connected){connected=true;arm();publish();}
    }
    void disconnected(){
        connected=false;remote=false;exit();panel.setVisibility(View.GONE);publish();
    }
    void pause(){a.handler.removeCallbacks(auto);exit();}
    void reset(){disconnected();version++;loading=false;}
    void dispose(){pause();version++;images.shutdownNow();}
    private void publish(){
        update();
        boolean allow=remote&&a.running&&a.online&&cover==null&&!ScreenService.active;
        if(allow!=Live.remote||Live.standby!=(cover!=null)){
            Live.remote=allow;Live.standby=cover!=null;Live.changed();
        }
    }
    void arm(){
        a.handler.removeCallbacks(auto);
        if(a.running&&connected&&cover==null&&prefs.getBoolean("auto",false))a.handler.postDelayed(auto,30000);
    }
    private void notice(String text){Toast.makeText(a,text,Toast.LENGTH_LONG).show();}
    private void settings(){
        LinearLayout options=new LinearLayout(a);options.setOrientation(1);
        options.setPadding(a.dp(20),0,a.dp(20),0);
        TextView light=new TextView(a);options.addView(light);
        SeekBar bar=new SeekBar(a);bar.setMax(29);
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            public void onProgressChanged(SeekBar s,int n,boolean user){light.setText("Độ sáng trong màn hình chờ · "+(n+1)+"%");}
            public void onStartTrackingTouch(SeekBar s){}
            public void onStopTrackingTouch(SeekBar s){}
        });
        light.setText("Độ sáng trong màn hình chờ · "+brightness()+"%");
        bar.setProgress(brightness()-1);options.addView(bar);
        CheckBox automatic=new CheckBox(a);automatic.setText("Tự bật sau 30 giây trong PhoneLink");
        automatic.setChecked(prefs.getBoolean("auto",false));options.addView(automatic);
        CheckBox allow=new CheckBox(a);allow.setText("Cho PC đã ghép bật khi đang mở app, chỉ phiên này");
        allow.setChecked(remote);options.addView(allow);
        TextView hint=new TextView(a);hint.setText("Đổi ảnh tự động");options.addView(hint);
        Spinner slide=new Spinner(a);
        slide.setAdapter(new ArrayAdapter<String>(a,android.R.layout.simple_spinner_dropdown_item,new String[]{"Ảnh đầu tiên","5 phút","10 phút","30 phút"}));
        int[] minutes={0,5,10,30};
        for(int i=0;i<minutes.length;i++)if(minutes[i]==prefs.getInt("minutes",0))slide.setSelection(i);
        options.addView(slide);
        TextView info=new TextView(a);info.setText("Chọn tối đa 8 ảnh, mỗi ảnh 12 MiB. Ảnh mới thay bộ ảnh cũ. Dưới 20% pin khi không sạc, màn hình chờ sẽ tắt. Khóa máy tiết kiệm pin hơn.");options.addView(info);
        ScrollView scroll=new ScrollView(a);scroll.addView(options);
        Runnable save=()->{
            prefs.edit().putInt("light",bar.getProgress()+1).putInt("minutes",minutes[slide.getSelectedItemPosition()])
                .putBoolean("auto",automatic.isChecked()).apply();
            remote=allow.isChecked();publish();arm();
        };
        new AlertDialog.Builder(a).setTitle("Màn hình chờ").setView(scroll)
            .setPositiveButton("Lưu",(d,i)->save.run())
            .setNegativeButton("Nền đen",(d,i)->{
                save.run();version++;loading=false;
                prefs.edit().putInt("count",0).apply();update();
                images.execute(()->clean(null));
            })
            .setNeutralButton("Chọn ảnh",(d,i)->{
                save.run();
                try{a.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true),72);}
                catch(ActivityNotFoundException e){notice("Không có ứng dụng chọn ảnh.");}
            }).show();
    }
    private boolean low(Intent state){
        if(state==null)return false;
        int n=state.getIntExtra(BatteryManager.EXTRA_LEVEL,-1),scale=state.getIntExtra(BatteryManager.EXTRA_SCALE,0);
        int pct=n<0||scale<=0?-1:Math.round(n*100f/scale);
        boolean plugged=state.getIntExtra(BatteryManager.EXTRA_PLUGGED,0)!=0;
        if(battery!=null)battery.setText((pct<0?"":pct+"%")+(plugged?"  ·  Đang sạc":""));
        return StandbyPolicy.low(pct,plugged);
    }
    void enter(boolean requested){
        if(cover!=null||requested&&!remote)return;
        boolean unlocked=a.hasWindowFocus()&&a.getSystemService(PowerManager.class).isInteractive()
            &&!a.getSystemService(KeyguardManager.class).isKeyguardLocked();
        if(!StandbyPolicy.eligible(a.running,a.online,ScreenService.active,unlocked,loading||a.scanner!=null&&a.scanner.isShowing())){
            if(a.running&&a.hasWindowFocus()&&!a.message.hasFocus())notice("Đóng hộp thoại hoặc dừng chia sẻ màn hình trước.");
            arm();return;
        }
        if(low(a.registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED)))){
            notice("Pin dưới 20%. Hãy cắm sạc để bật màn hình chờ.");
            return;
        }
        a.handler.removeCallbacks(auto);
        cover=new FrameLayout(a);cover.setBackgroundColor(Color.BLACK);
        wallpaper=new ImageView(a);wallpaper.setScaleType(ImageView.ScaleType.CENTER_CROP);wallpaper.setAlpha(.50f);
        cover.addView(wallpaper,new FrameLayout.LayoutParams(-1,-1));
        content=new LinearLayout(a);content.setOrientation(1);content.setGravity(Gravity.CENTER);
        cover.addView(content,new FrameLayout.LayoutParams(-1,-2,Gravity.CENTER));
        TextClock clock=new TextClock(a);clock.setTextColor(Color.WHITE);clock.setTextSize(68);
        clock.setFormat24Hour("HH:mm");clock.setFormat12Hour("h:mm a");content.addView(clock);
        TextClock date=new TextClock(a);date.setFormat12Hour("EEEE, dd MMMM");date.setFormat24Hour("EEEE, dd MMMM");
        date.setTextColor(Color.WHITE);date.setTextSize(19);content.addView(date);
        battery=new TextView(a);battery.setTextColor(a.mint);battery.setPadding(0,a.dp(24),0,0);content.addView(battery);
        connection=new TextView(a);connection.setTextColor(Color.WHITE);content.addView(connection);
        TextView exit=new TextView(a);exit.setText("Chạm hai lần để thoát");exit.setGravity(Gravity.CENTER);
        exit.setTextColor(0xffbfcada);exit.setPadding(0,0,0,a.dp(56));
        cover.addView(exit,new FrameLayout.LayoutParams(-1,-2,Gravity.BOTTOM));
        GestureDetector gestures=new GestureDetector(a,new GestureDetector.SimpleOnGestureListener(){
            public boolean onDown(MotionEvent e){return true;}
            public boolean onDoubleTap(MotionEvent e){a.handler.post(Standby.this::exit);return true;}
        });
        cover.setOnTouchListener((v,e)->{gestures.onTouchEvent(e);return true;});
        Window w=a.getWindow();WindowManager.LayoutParams params=w.getAttributes();
        original=params.screenBrightness;params.screenBrightness=brightness()/100f;w.setAttributes(params);
        a.addContentView(cover,new ViewGroup.LayoutParams(-1,-1));
        cover.setKeepScreenOn(true);
        IntentFilter f=new IntentFilter(Intent.ACTION_SCREEN_OFF);f.addAction(Intent.ACTION_BATTERY_CHANGED);
        if(Build.VERSION.SDK_INT>=33)a.registerReceiver(power,f,Context.RECEIVER_NOT_EXPORTED);else a.registerReceiver(power,f);
        opened=SystemClock.elapsedRealtime();index=-1;publish();render();
    }
    boolean exit(){
        if(cover==null)return false;
        a.handler.removeCallbacks(tick);a.unregisterReceiver(power);
        cover.setKeepScreenOn(false);
        ((ViewGroup)cover.getParent()).removeView(cover);
        cover=null;wallpaper=null;content=null;connection=null;battery=null;
        Window w=a.getWindow();WindowManager.LayoutParams p=w.getAttributes();p.screenBrightness=original;w.setAttributes(p);
        publish();arm();return true;
    }
    private void render(){
        if(cover==null)return;
        a.handler.removeCallbacks(tick);
        if(ScreenService.active){exit();return;}
        if(low(a.registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED)))){
            exit();
            if(Live.service!=null&&a.running)a.moveTaskToBack(true);
            else notice("Đã thoát màn hình chờ. Bật chạy nền nếu cần đồng bộ khi khóa máy.");return;
        }
        long elapsed=SystemClock.elapsedRealtime()-opened;
        int shift=(int)(elapsed/60000%5)-2;
        content.setTranslationX(a.dp(shift*3));content.setTranslationY(a.dp(shift*9));
        connection.setText("PhoneLink  ·  "+(Live.failures>0?"Đang nối lại":Live.streaming()?"WebSocket":"HTTPS"));
        int next=StandbyPolicy.index(elapsed,prefs.getInt("minutes",0),count());
        if(count()>0&&next!=index){
            index=next;
            ImageView dest=wallpaper;
            File file=new File(folder,prefs.getString("set","")+"-"+next+".jpg");
            images.execute(()->{
                Bitmap b=BitmapFactory.decodeFile(file.getPath());
                a.handler.post(()->{if(dest==wallpaper&&index==next)dest.setImageBitmap(b);else if(b!=null)b.recycle();});
            });
        }
        a.handler.postDelayed(tick,60000-elapsed%60000);
    }
    static boolean isImage(String name){
        return name!=null&&name.toLowerCase(Locale.ROOT).matches(".*\\.(jpg|jpeg|png|webp)");
    }
    void photos(Intent data){
        ArrayList<Uri> list=new ArrayList<>();
        ClipData clips=data.getClipData();
        if(clips!=null){
            if(clips.getItemCount()>8){notice("Chọn tối đa 8 ảnh.");return;}
            for(int i=0;i<clips.getItemCount();i++)list.add(clips.getItemAt(i).getUri());
        }else list.add(data.getData());
        for(Uri u:list)if(u==null||!"content".equals(u.getScheme())){notice("Không đọc được ảnh.");return;}
        importSet(list,null);
    }
    void fromPC(JSONObject offer){
        if(!a.online||a.peer==null)return;
        new AlertDialog.Builder(a).setTitle("Thay bộ ảnh chờ?")
            .setMessage(offer.optString("name")+" · Ảnh sẽ được kiểm tra và lưu riêng trên điện thoại.")
            .setPositiveButton("Nhận ảnh",(d,i)->importSet(Collections.emptyList(),offer))
            .setNegativeButton("Hủy",null).show();
    }
    private void clean(String keep){
        File[] files=folder.listFiles();
        if(files!=null)for(File f:files)if(f.isFile()&&(keep==null||!f.getName().startsWith(keep+"-")))f.delete();
    }
    private void importSet(List<Uri> list,JSONObject offer){
        if(loading||a.peer==null)return;
        loading=true;
        final int request=++version;
        final String id=UUID.randomUUID().toString();
        final Peer peer=a.peer;
        final int total=offer==null?list.size():1;
        notice("Đang chuẩn bị ảnh…");
        images.execute(()->{
            try{
                if(!folder.isDirectory()&&!folder.mkdirs())throw new IOException();
                for(int k=0;k<total;k++){
                    File source=File.createTempFile("picture-",".part",a.getCacheDir());
                    try{
                        try(FileOutputStream out=new FileOutputStream(source)){
                            if(offer!=null)download(peer,offer,out);
                            else try(InputStream in=a.getContentResolver().openInputStream(list.get(k))){
                                if(in==null)throw new IOException();
                                byte[] b=new byte[32768];int n,bytes=0;
                                while((n=in.read(b))!=-1){
                                    bytes+=n;if(bytes>MAX||Thread.currentThread().isInterrupted())throw new IOException();
                                    out.write(b,0,n);
                                }
                            }
                        }
                        convert(source,new File(folder,id+"-"+k+".jpg"));
                    }finally{source.delete();}
                }
                a.handler.post(()->{
                    if(a.isDestroyed()||version!=request)return;
                    loading=false;
                    prefs.edit().putString("set",id).putInt("count",total).apply();
                    images.execute(()->clean(id));
                    update();arm();notice("Đã lưu "+total+" ảnh chờ.");
                });
            }catch(Exception e){
                for(int i=0;i<total;i++)new File(folder,id+"-"+i+".jpg").delete();
                a.handler.post(()->{
                    if(a.isDestroyed()||version!=request)return;
                    loading=false;notice("Không nhận được ảnh. Kiểm tra kết nối, định dạng và giới hạn 12 MiB.");
                });
            }
        });
    }
    static void download(Peer peer,JSONObject offer,OutputStream out)throws Exception{
        long size=offer.getLong("size");if(size<=0||size>MAX)throw new IOException();
        MessageDigest digest=MessageDigest.getInstance("SHA-256");
        java.security.DigestOutputStream checked=new java.security.DigestOutputStream(out,digest);
        for(long offset=0;offset<size;offset+=2097152){
            if(Thread.currentThread().isInterrupted())throw new IOException();
            String[] meta={offer.getString("id"),""+offset,""+size,offer.getString("sha"),Peer.encode(offer.getString("name"))};
            peer.request("pull",peer.key,null,0,"",checked,meta);
        }
        if(!Peer.hex(digest.digest()).equals(offer.getString("sha")))throw new IOException();
    }
    private static void convert(File source,File dest)throws IOException{
        BitmapFactory.Options o=new BitmapFactory.Options();
        o.inJustDecodeBounds=true;BitmapFactory.decodeFile(source.getPath(),o);
        if(o.outWidth<=0||o.outHeight<=0||o.outWidth>20000||o.outHeight>20000||
           (long)o.outWidth*o.outHeight>80000000L)throw new IOException();
        o.inJustDecodeBounds=false;o.inSampleSize=1;
        while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>1600)o.inSampleSize*=2;
        Bitmap decoded=BitmapFactory.decodeFile(source.getPath(),o);
        if(decoded==null)throw new IOException();
        try(FileOutputStream out=new FileOutputStream(dest)){
            int orientation=1;
            try{orientation=new android.media.ExifInterface(source.getPath()).getAttributeInt("Orientation",1);}
            catch(IOException ignored){/* The image decoded but has no readable EXIF. */}
            Matrix matrix=new Matrix();
            if(orientation==6||orientation==5)matrix.setRotate(90);
            if(orientation==8||orientation==7)matrix.setRotate(-90);
            if(orientation==3||orientation==4)matrix.setRotate(180);
            if(orientation==2||orientation==4||orientation==5||orientation==7)matrix.postScale(-1,1);
            Bitmap b=Bitmap.createBitmap(decoded,0,0,decoded.getWidth(),decoded.getHeight(),matrix,true);
            try{if(!b.compress(Bitmap.CompressFormat.JPEG,86,out))throw new IOException();}
            finally{if(b!=decoded)b.recycle();}
        }finally{decoded.recycle();}
    }
}
