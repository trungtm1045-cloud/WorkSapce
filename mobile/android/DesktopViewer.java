package com.modozu.phonelink;

import android.app.Dialog;
import android.content.Context;
import android.graphics.*;
import android.view.*;
import android.widget.*;
import android.os.SystemClock;
import java.io.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;

// A separate user grant and a stamped video frame are required for input.
final class DesktopViewer {
    final Main app;
    final LinearLayout card;
    final Spinner quality;
    final TextView status;
    final ExecutorService reader=Executors.newSingleThreadExecutor();
    final ExecutorService commands=Executors.newSingleThreadExecutor();
    volatile Session current;
    final AwayAccess away;
    final Button manual;
    boolean enhanced;
    static final class Session {
        final Peer pc=new Peer();
        final Viewport view;
        final Dialog dialog;
        final TextView label;
        DesktopControls controls;
        boolean enhanced;
        volatile String id="";
        volatile HttpsURLConnection stream;
        Session(Main app){
            Peer p=app.peer;
            pc.address=p.address;pc.pin=p.pin;pc.secret=p.secret;pc.key=p.key;
            view=new Viewport(app);dialog=new Dialog(app,android.R.style.Theme_Material_NoActionBar_Fullscreen);
            label=new TextView(app);label.setTextColor(Color.WHITE);label.setPadding(18,16,12,12);
        }
    }
    DesktopViewer(Main a,LinearLayout parent){
        app=a;card=a.box(parent);card.setVisibility(View.GONE);
        a.label(card,"Remote Desktop",18,Color.WHITE);
        status=a.label(card,"Chỉ xem • Cần duyệt trên PC",14,a.muted);
        quality=new Spinner(a);
        String[] levels={"Tự động","Tối thiểu · 360p / 15 fps","Tiết kiệm · 720p / 15 fps","Cân bằng · 720p / 30 fps","Chất lượng cao · 1080p / 30 fps","Siêu cao · 1080p / 60 fps"};
        quality.setAdapter(new ArrayAdapter<String>(a,android.R.layout.simple_spinner_dropdown_item,levels));
        a.add(card,quality);
        away=new AwayAccess(this);
        manual=a.button(card,"Xem màn hình PC",true,this::start);
    }
    void state(boolean enabled,boolean v2,org.json.JSONObject lease){
        away.state(enabled&&v2?lease:null);
        manual.setVisibility(away.armed?View.GONE:View.VISIBLE);
        enhanced=v2;
        card.setVisibility(enabled?View.VISIBLE:View.GONE);
        if(!enabled)stop();
    }
    void start(){if(!away.armed)start("");}
    void start(String authorized){
        if(!app.running||!app.online||app.peer==null||current!=null)return;
        final Session s=current=new Session(app);
        s.id=authorized;
        LinearLayout page=new LinearLayout(app);page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(0xff101318);page.setPadding(12,24,12,24);
        s.label.setText(authorized.isEmpty()?"Chờ chọn màn hình trên PC · 45 giây":"Đang kết nối…");
        page.addView(s.label);
        page.addView(s.view,new LinearLayout.LayoutParams(-1,0,1));
        s.enhanced=enhanced;
        s.controls=new DesktopControls(this,s,page);
        s.view.controls=s.controls;
        LinearLayout controls=new LinearLayout(app);page.addView(controls);
        String[] buttons={"Xoay","Vừa","Mức","Dừng"};
        for(int i=0;i<buttons.length;i++){
            final int action=i;
            Button b=new Button(app);b.setAllCaps(false);b.setText(buttons[i]);
            b.setOnClickListener(v->{
                if(action==0){s.view.rotated=!s.view.rotated;s.view.reset();}
                if(action==1)s.view.reset();
                if(action==2)choose(s);
                if(action==3)stop();
            });
            controls.addView(b,new LinearLayout.LayoutParams(0,-2,1));
        }
        s.dialog.setContentView(page);
        s.dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE|WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        s.dialog.setOnDismissListener(d->{if(current==s)stop();});
        s.dialog.show();
        int q=quality.getSelectedItemPosition();
        reader.execute(()->receive(s,q));
    }
    void choose(Session s){
        if(s.id.isEmpty())return;
        String[] choices=new String[quality.getCount()];
        for(int i=0;i<choices.length;i++)choices[i]=quality.getItemAtPosition(i).toString();
        new android.app.AlertDialog.Builder(app).setTitle("Chất lượng mục tiêu").setItems(choices,(d,i)->{
            if(current!=s)return;
            commands.execute(()->{
                try{
                    s.pc.desktopAction("quality",s.pc.key,s.id+":"+i);
                    app.handler.post(()->{if(current==s)quality.setSelection(i);});
                }catch(Exception e){app.handler.post(()->{if(current==s)stop();});}
            });
        }).show();
    }
    void receive(Session s,int level){
        String reason="Đã dừng chia sẻ hoặc mất kết nối.";
        try{
            if(s.id.isEmpty())s.id=s.pc.desktopAction("request",s.pc.key,Integer.toString(level)).getString("id");
            if(current!=s){s.pc.desktopAction("stop",s.pc.key,s.id);return;}
            HttpsURLConnection c=s.stream=s.pc.desktop(s.id,s.pc.key,s.enhanced);
            long last=SystemClock.elapsedRealtime(),start=last;
            int count=0;boolean started=false;
            AtomicBoolean posted=new AtomicBoolean();
            Peer.DesktopBuffer buffer=new Peer.DesktopBuffer();
            BitmapFactory.Options options=new BitmapFactory.Options();
            long received=0;int skipped=0;
            String rate="";
            try(DataInputStream input=new DataInputStream(new BufferedInputStream(c.getInputStream()))){
                while(current==s&&Peer.endpoint(s.pc.address)){
                    long[] meta=s.enhanced?new long[2]:null;
                    int n=buffer.read(input,meta);
                    if(n==0){
                        if(SystemClock.elapsedRealtime()-last>(started?4500:46000))break;
                        continue;
                    }
                    received+=n;
                    if(!posted.compareAndSet(false,true)){skipped++;continue;}
                    byte[] data=buffer.data;
                    options.inJustDecodeBounds=true;
                    BitmapFactory.decodeByteArray(data,0,n,options);
                    if(options.outWidth<1||options.outHeight<1||options.outWidth>1920||options.outHeight>1080||!"image/jpeg".equals(options.outMimeType))throw new IOException();
                    options.inJustDecodeBounds=false;options.inPreferredConfig=Bitmap.Config.RGB_565;
                    Bitmap bitmap=BitmapFactory.decodeByteArray(data,0,n,options);
                    if(bitmap==null){posted.set(false);if(SystemClock.elapsedRealtime()-last>4500)break;continue;}
                    last=SystemClock.elapsedRealtime();count++;
                    final boolean update=!started||last-start>=1000;
                    if(update){
                        long elapsed=Math.max(1,last-start);
                        rate=bitmap.getWidth()+" × "+bitmap.getHeight()+(started?String.format(java.util.Locale.ROOT," · %.0f FPS · %.2f Mbps · Bỏ %d",count*1000.0/elapsed,received*.008/elapsed,skipped):"");
                        start=last;count=0;received=0;skipped=0;
                    }
                    final String stats=rate;
                    started=true;
                    app.handler.post(()->{
                        if(current==s&&app.running){s.view.image=bitmap;s.view.invalidate();
                            boolean changed=s.controls.frame(meta);
                            if(update||changed)s.label.setText(s.controls.title()+" · "+stats);}
                        else bitmap.recycle();
                        posted.set(false);
                    });
                }
            }
        }catch(Exception e){
            if(s.id.isEmpty())reason="Không thể xin quyền. Kiểm tra phiên và quyền Màn hình trên PC.";
        }finally{
            if(s.stream!=null)s.stream.disconnect();
            final String message=reason;
            app.handler.post(()->{if(current==s){stop();status.setText(message);}});
        }
    }
    void stop(){
        away.cancel();
        Session s=current;if(s==null)return;
        current=null;s.controls.close();s.view.image=null;s.dialog.dismiss();status.setText("Đã dừng · Chỉ xem");
        commands.execute(()->{
            if(s.stream!=null)s.stream.disconnect();
            if(!s.id.isEmpty())try{s.pc.desktopAction("stop",s.pc.key,s.id);}catch(Exception ignored){}
        });
    }
    void dispose(){stop();reader.shutdownNow();commands.shutdown();}
    static final class Viewport extends View {
        DesktopControls controls;
        Bitmap image;float scale=1,x,y,px,py;boolean rotated;
        final Paint paint=new Paint(Paint.FILTER_BITMAP_FLAG);
        final ScaleGestureDetector zoom;
        Viewport(Context c){
            super(c);
            zoom=new ScaleGestureDetector(c,new ScaleGestureDetector.SimpleOnScaleGestureListener(){
                public boolean onScale(ScaleGestureDetector d){
                    scale=Math.max(1,Math.min(5,scale*d.getScaleFactor()));invalidate();return true;
                }
            });
        }
        void reset(){controls.cancel();scale=1;x=y=0;invalidate();}
        public boolean onTouchEvent(MotionEvent e){
            zoom.onTouchEvent(e);
            if(controls.touch(e))return true;
            if(e.getActionMasked()==MotionEvent.ACTION_MOVE&&e.getPointerCount()==1){
                x+=e.getX()-px;y+=e.getY()-py;invalidate();
            }
            px=e.getX();py=e.getY();return true;
        }
        protected void onDraw(Canvas c){
            if(image==null)return;
            int w=rotated?image.getHeight():image.getWidth(),h=rotated?image.getWidth():image.getHeight();
            float k=scale*Math.min((float)getWidth()/w,(float)getHeight()/h);
            float dx=Math.max(0,(w*k-getWidth())/2),dy=Math.max(0,(h*k-getHeight())/2);
            x=Math.max(-dx,Math.min(dx,x));y=Math.max(-dy,Math.min(dy,y));
            c.save();c.translate(getWidth()/2f+x,getHeight()/2f+y);if(rotated)c.rotate(90);
            c.scale(k,k);c.drawBitmap(image,-image.getWidth()/2f,-image.getHeight()/2f,paint);controls.draw(c,k);c.restore();
        }
    }
}
