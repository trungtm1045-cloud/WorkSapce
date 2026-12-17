package com.modozu.phonelink;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.hardware.display.*;
import android.media.*;
import android.media.projection.*;
import android.os.*;
import android.util.DisplayMetrics;
import android.view.WindowManager;
import android.widget.Toast;
import java.io.*;
import java.nio.*;

// This service never restores a projection. Each start needs a new system consent result.
public final class ScreenService extends Service {
    final Handler main=new Handler(Looper.getMainLooper());
    final HandlerThread thread=new HandlerThread("PhoneLink screen");
    Handler worker;
    static volatile boolean active;
    volatile boolean stopped;
    volatile long progress;
    volatile boolean firstFrameSent;
    Peer peer;
    volatile String ticket;
    MediaProjection projection;
    TouchGate gate;
    int rotation=-1, imageGrant;
    int currentRotation(){return getSystemService(WindowManager.class).getDefaultDisplay().getRotation();}
    void checkRotation(){
        int now=currentRotation();
        if(now==rotation)return;
        rotation=now;
        if(gate!=null)gate.rotate();
        DisplayMetrics m=new DisplayMetrics();
        getSystemService(WindowManager.class).getDefaultDisplay().getRealMetrics(m);
        if(Build.VERSION.SDK_INT<34||gate!=null)resize(m.widthPixels,m.heightPixels);
    }
    AvcEncoder encoder;
    EventChannel video;
    int quality,sourceWidth,sourceHeight,encoderGrant;
    AvcPolicy policy;
    boolean saver;
    long samplePower;
    ImageReader reader;
    VirtualDisplay display;
    AudioRecord audio;
    Bitmap padded;
    byte[] jpeg;
    final byte[] pcm=new byte[16000];
    int upload,width,height,density;
    long first;
    final Runnable watchdog=new Runnable(){
        public void run(){
            if(stopped)return;
            if(getSystemService(KeyguardManager.class).isKeyguardLocked()||
               !getSystemService(PowerManager.class).isInteractive()||
               SystemClock.elapsedRealtime()-progress>(firstFrameSent?4500:10000)){stopSelf();return;}
            main.postDelayed(this,350);
        }
    };
    public IBinder onBind(Intent i){return null;}
    public int onStartCommand(Intent i,int flags,int id){
        if(i==null||"stop".equals(i.getAction())){stopSelf();return START_NOT_STICKY;}
        if(worker!=null)return START_NOT_STICKY;
        Intent consent=i.getParcelableExtra("consent");
        if(consent==null){stopSelf();return START_NOT_STICKY;}
        peer=new Peer();peer.address=i.getStringExtra("address");peer.pin=i.getStringExtra("pin");peer.secret=i.getStringExtra("secret");
        quality=i.getIntExtra("quality",2);
        policy=new AvcPolicy(quality==1);
        String target=i.getStringExtra("target");
        TouchService touch=TouchService.instance;
        if(target!=null&&touch!=null){
            gate=new TouchGate(target);
            touch.gate=gate;
        }
        String channel="pl_screen";
        getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel(channel,"Chia sẻ màn hình",NotificationManager.IMPORTANCE_LOW));
        PendingIntent end=PendingIntent.getService(this,63,new Intent(this,ScreenService.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
        try{startForeground(630,new Notification.Builder(this,channel).setSmallIcon(android.R.drawable.ic_menu_view)
            .setContentTitle(gate==null?"PhoneLink đang chia sẻ màn hình":"PhoneLink · Phiên có quyền chuột").setContentText(peer.address+(gate==null?"":" · "+target))
            .addAction(new Notification.Action.Builder(null,"Dừng",end).build()).setOngoing(true).build());}
        catch(RuntimeException e){fail();return START_NOT_STICKY;}
        active=true;
        thread.start();worker=new Handler(thread.getLooper());
        progress=SystemClock.elapsedRealtime();main.post(watchdog);
        try{
            projection=getSystemService(MediaProjectionManager.class).getMediaProjection(Activity.RESULT_OK,consent);
            projection.registerCallback(new MediaProjection.Callback(){
                public void onStop(){
                    if(gate!=null)gate.revoke();
                    stopped=true;stopSelf();
                }
                public void onCapturedContentResize(int w,int h){
                    worker.post(()->{
                        if(!stopped&&display!=null)try{
                            if(gate!=null)gate.rotate();
                            resize(w,h);
                        }catch(Exception e){fail();}
                    });
                }
            },main);
            worker.post(()->begin(i.getBooleanExtra("audio",false)));
        }catch(Exception e){fail();}
        return START_NOT_STICKY;
    }
    void begin(boolean sound){
        try{
            if(stopped)return;
            org.json.JSONObject start=peer.call("screen/start",peer.secret,"");
            ticket=start.getString("ticket");
            if(gate!=null&&!start.optBoolean("control",true)){gate.revoke();throw new IOException("Control disabled");}
            if(!stopped&&quality!=2&&start.optBoolean("avc")&&(gate==null||start.optBoolean("hdControl"))){
                progress=SystemClock.elapsedRealtime();
                try{video=new EventChannel(peer,msg->{},ticket);}catch(Exception ignored){fallback();}
            }
            if(stopped){endSession();return;}
            DisplayMetrics m=new DisplayMetrics();
            getSystemService(WindowManager.class).getDefaultDisplay().getRealMetrics(m);
            rotation=currentRotation();
            density=m.densityDpi;
            resize(m.widthPixels,m.heightPixels);
            display=projection.createVirtualDisplay("PhoneLink",width,height,density,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,encoder!=null?encoder.surface:reader.getSurface(),null,worker);
            if(display==null)throw new IOException();
            if(sound&&Build.VERSION.SDK_INT>=29)startAudio();
            first=SystemClock.elapsedRealtime();send();
        }catch(Exception e){fail();}
    }
    void resize(int w,int h){
        if(w<=0||h<=0)return;
        sourceWidth=w;sourceHeight=h;
        if(video!=null){
            int[] size=policy.dimensions(w,h);
            if(encoder!=null&&width==size[0]&&height==size[1])return;
            try{
                if(display!=null)display.setSurface(null);
                if(encoder!=null){encoder.close();encoder=null;}
                width=size[0];height=size[1];
                encoderGrant=gate==null?0:gate.grant();
                encoder=new AvcEncoder(width,height,policy);
                if(display!=null){
                    display.resize(width,height,density);
                    display.setSurface(encoder.surface);
                }
                return;
            }catch(Exception unavailable){fallback();}
        }
        double scale=Math.min(1,960.0/Math.max(w,h));
        int x=Math.max(1,(int)(w*scale)),y=Math.max(1,(int)(h*scale));
        if(width==x&&height==y)return;
        width=x;height=y;
        ImageReader old=reader;
        reader=ImageReader.newInstance(width,height,PixelFormat.RGBA_8888,2);
        if(display!=null){
            display.resize(width,height,density);
            display.setSurface(reader.getSurface());
        }
        if(old!=null)old.close();
        jpeg=null;first=SystemClock.elapsedRealtime();
    }
    void startAudio(){
        try{
            AudioPlaybackCaptureConfiguration cfg=new AudioPlaybackCaptureConfiguration.Builder(projection)
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA).addMatchingUsage(AudioAttributes.USAGE_GAME).build();
            audio=new AudioRecord.Builder().setAudioPlaybackCaptureConfig(cfg)
                .setAudioFormat(new AudioFormat.Builder().setSampleRate(16000).setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setChannelMask(AudioFormat.CHANNEL_IN_MONO).build()).setBufferSizeInBytes(32000).build();
            audio.startRecording();
        }catch(Exception e){
            if(audio!=null)audio.release();
            audio=null;
            main.post(()->Toast.makeText(this,"Không lấy được âm thanh. Chỉ gửi hình ảnh.",Toast.LENGTH_LONG).show());
        }
    }
    void encode(Image image)throws IOException{
        Image.Plane plane=image.getPlanes()[0];
        int stride=plane.getRowStride()/4;
        ByteBuffer pixels=plane.getBuffer();
        if(padded==null||padded.getWidth()!=stride||padded.getHeight()!=height){
            if(padded!=null)padded.recycle();
            padded=Bitmap.createBitmap(stride,height,Bitmap.Config.ARGB_8888);
        }
        if(pixels.remaining()<padded.getByteCount()){
            ByteBuffer full=ByteBuffer.allocate(padded.getByteCount());
            full.put(pixels);full.rewind();pixels=full;
        }
        padded.copyPixelsFromBuffer(pixels);
        Bitmap crop=Bitmap.createBitmap(padded,0,0,width,height);
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        try{
            if(!crop.compress(Bitmap.CompressFormat.JPEG,65,bytes))throw new IOException();
            if(bytes.size()>508000){bytes.reset();if(!crop.compress(Bitmap.CompressFormat.JPEG,35,bytes))throw new IOException();}
            jpeg=bytes.toByteArray();
        }finally{if(crop!=padded)crop.recycle();}
    }
    void closeVideo(){
        if(video!=null){video.close();video=null;}
        if(encoder!=null){encoder.close();encoder=null;}
    }
    void fallback(){
        if(gate!=null)gate.rotate();
        closeVideo();width=0;
        main.post(()->{if(!stopped)Toast.makeText(this,"Đã chuyển sang JPEG tương thích.",Toast.LENGTH_SHORT).show();});
    }
    void sendAvc(long now)throws Exception{
        // Discard queued frames captured before this app gained focus or rotated.
        if(gate!=null&&encoderGrant!=gate.grant()){
            width=0;resize(sourceWidth,sourceHeight);
            worker.post(this::send);return;
        }
        byte[] frame=encoder.next();
        if(frame==null&&(encoder.waiting!=0||now-progress<(audio==null?350:50))){
            worker.postDelayed(this::send,7);return;
        }
        int kind=frame==null?3:encoder.key?1:2;
        int n=audio==null?0:Math.max(0,audio.read(pcm,0,pcm.length,AudioRecord.READ_NON_BLOCKING));
        int grant=0;
        if(gate!=null&&encoderGrant!=0&&encoderGrant==gate.grant()){
            DisplayMetrics m=new DisplayMetrics();
            getSystemService(WindowManager.class).getDefaultDisplay().getRealMetrics(m);
            if(Math.abs(width*(double)m.heightPixels/height-m.widthPixels)<8)grant=encoderGrant;
        }
        ByteBuffer packet=ByteBuffer.allocate((gate==null?8:10)+n+(frame==null?0:frame.length)).order(ByteOrder.LITTLE_ENDIAN);
        packet.putInt(0x80000000|n).putShort((short)upload).put((byte)kind).put((byte)((encoder.hardware?1:0)|(gate==null?0:2))).put(pcm,0,n);
        if(gate!=null)packet.putShort((short)grant);
        if(frame!=null)packet.put(frame);
        if(stopped)return;
        long before=SystemClock.elapsedRealtime();
        int angle=rotation;
        org.json.JSONObject reply=video.videoReply(packet.array());
        String status=reply.getString("video");
        firstFrameSent=true;
        progress=SystemClock.elapsedRealtime();upload=(int)(progress-before);
        if("jpeg".equals(status))throw new IOException("JPEG requested");
        if(stopped)return;
        if(kind!=3&&!"key".equals(status)){
            int[] gesture=Peer.gesture(reply,grant);
            if(gesture!=null)main.post(()->{
                TouchService touch=TouchService.instance;
                if(!stopped&&touch!=null&&gate!=null)touch.apply(gate,gesture,before,angle);
            });
        }
        if(now>=samplePower){
            saver=getSystemService(PowerManager.class).isPowerSaveMode();
            samplePower=now+5000;
        }
        if(kind!=3&&policy.tune(upload,!"ok".equals(status),saver)){
            if(gate!=null)gate.rotate();
            width=0;resize(sourceWidth,sourceHeight);
        }else encoder.feedback(status,upload);
        if(!stopped)worker.postDelayed(this::send,Math.max(0,1000/policy.fps()-(progress-now)));
    }
    void send(){
        if(stopped)return;
        long now=SystemClock.elapsedRealtime();
        try{
            checkRotation();
            if(encoder!=null){
                try{sendAvc(now);}
                catch(Exception e){
                    if(stopped)return;
                    fallback();resize(sourceWidth,sourceHeight);
                    worker.post(this::send);
                }
                return;
            }
            int frameGrant=gate==null?0:gate.grant();
            try(Image image=reader.acquireLatestImage()){
                if(image!=null){encode(image);imageGrant=frameGrant;}
            }
            if(jpeg==null){
                if(now-first>3000)throw new IOException();
                worker.postDelayed(this::send,40);return;
            }
            int n=audio==null?0:Math.max(0,audio.read(pcm,0,pcm.length,AudioRecord.READ_NON_BLOCKING));
            byte[] packet=ByteBuffer.allocate(8+n+jpeg.length).order(ByteOrder.LITTLE_ENDIAN)
                .putInt(n).putInt(upload).put(pcm,0,n).put(jpeg).array();
            if(stopped)return;
            long before=SystemClock.elapsedRealtime();
            int angle=rotation;
            int grant=0;
            if(gate!=null){
                DisplayMetrics m=new DisplayMetrics();
                getSystemService(WindowManager.class).getDefaultDisplay().getRealMetrics(m);
                if(imageGrant==gate.grant()&&Math.abs(width*(double)m.heightPixels/height-m.widthPixels)<5)
                    grant=imageGrant;
            }
            int[] gesture=peer.screenFrame(ticket,packet,grant);
            if(gesture!=null)main.post(()->{
                TouchService touch=TouchService.instance;
                if(!stopped&&touch!=null&&gate!=null)touch.apply(gate,gesture,before,angle);
            });
            firstFrameSent=true;
            progress=SystemClock.elapsedRealtime();upload=(int)(progress-before);
            if(!stopped)worker.postDelayed(this::send,Math.max(0,125-(progress-now)));
        }catch(Exception e){fail();}
    }
    void fail(){
        main.post(()->{
            if(stopped)return;
            Toast.makeText(this,"Đã ngắt chia sẻ. Kiểm tra mạng và mở lại cửa sổ ghim trên PC.",Toast.LENGTH_LONG).show();
            stopSelf();
        });
    }
    void endSession(){
        if(ticket!=null)try{peer.call("screen/end",ticket,"");}catch(Exception ignored){}
    }
    public void onDestroy(){
        active=false;stopped=true;
        if(gate!=null){
            gate.revoke();
            TouchService touch=TouchService.instance;
            if(touch!=null&&touch.gate==gate)touch.gate=null;
        }
        main.removeCallbacks(watchdog);
        if(projection!=null)try{projection.stop();}catch(RuntimeException ignored){}
        if(ticket!=null)new Thread(this::endSession).start();
        if(worker!=null){
            worker.removeCallbacksAndMessages(null);
            worker.post(()->{
                if(audio!=null)audio.release();
                if(display!=null)display.release();
                closeVideo();
                if(reader!=null)reader.close();
                if(padded!=null)padded.recycle();
                jpeg=null;thread.quitSafely();
            });
        }
        super.onDestroy();
    }
}