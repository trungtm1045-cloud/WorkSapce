package com.modozu.phonelink;

import android.app.AlertDialog;
import android.graphics.*;
import android.hardware.Camera;
import android.media.*;
import android.os.SystemClock;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.nio.*;
import java.util.*;
import org.json.JSONObject;

// Capture is owned by a visible dialog. No capture service or storage permission.
final class Studio {
    final Main a;
    Session current;
    Studio(Main a,LinearLayout parent){
        this.a=a;
        a.button(parent,"Camera & mic cho PC",false,()->{
            if(!a.online||a.peer==null||ScreenService.active)return;
            new AlertDialog.Builder(a).setTitle("Mở studio trên PC trước khi chọn")
                .setItems(new String[]{"Camera trước","Camera sau","Camera trước + mic","Camera sau + mic","Chỉ mic"},
                    (d,i)->select(i)).setNegativeButton("Hủy",null).show();
        });
    }
    void select(int option){
        if(current!=null||!a.online||!a.running||a.peer==null)return;
        ArrayList<String> needs=new ArrayList<>();
        if(option!=4&&a.checkSelfPermission(android.Manifest.permission.CAMERA)!=0)needs.add(android.Manifest.permission.CAMERA);
        if(option>=2&&a.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)!=0)needs.add(android.Manifest.permission.RECORD_AUDIO);
        if(!needs.isEmpty()){a.requestPermissions(needs.toArray(new String[0]),81);return;}
        Peer p=a.peer;
        String mode=option==4?"micro":option>=2?"camera và micro":"camera";
        new AlertDialog.Builder(a).setTitle("Chia sẻ "+mode+"?")
            .setMessage("Truyền trực tiếp tới "+p.address+". Rời PhoneLink hoặc chọn Dừng để kết thúc.")
            .setNegativeButton("Hủy",null).setPositiveButton("Truyền ngay",(d,i)->{
                if(a.peer!=p||!a.running||!a.online||current!=null)return;
                current=new Session(option,p);current.show();
            }).show();
    }
    void stop(){if(current!=null)current.close();}
    final class Session {
        final int option;
        final Peer peer=new Peer();
        volatile boolean closed;
        AlertDialog dialog;
        TextView status;
        Camera cam;
        AudioRecord mic;
        synchronized void openMic()throws IOException{
            if(closed)return;
            int mono=AudioFormat.CHANNEL_IN_MONO,format=AudioFormat.ENCODING_PCM_16BIT;
            mic=new AudioRecord(MediaRecorder.AudioSource.MIC,16000,mono,format,
                Math.max(32000,AudioRecord.getMinBufferSize(16000,mono,format)));
            mic.startRecording();
            if(mic.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING)throw new IOException();
        }
        synchronized int readMic(){
            return mic==null?0:mic.read(pcm,0,pcm.length,AudioRecord.READ_NON_BLOCKING);
        }
        synchronized void releaseMic(){
            if(mic!=null){mic.release();mic=null;}
        }
        String ticket;
        int width,height,rotation,elapsed;
        byte[] placeholder;
        final byte[] pcm=new byte[16000];
        final Runnable tick=this::capture;
        Session(int option,Peer p){
            this.option=option;peer.address=p.address;peer.pin=p.pin;peer.secret=p.secret;
        }
        void show(){
            LinearLayout content=new LinearLayout(a);content.setOrientation(LinearLayout.VERTICAL);
            content.setPadding(a.dp(12),0,a.dp(12),0);
            status=a.label(content,"Đang kết nối studio…",15,a.mint);
            dialog=new AlertDialog.Builder(a).setTitle(option==4?"● Micro":option>=2?"● Camera và micro":"● Camera")
                .setView(content).setOnCancelListener(d->close()).setNegativeButton("Dừng",(d,i)->close()).show();
            dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            if(option!=4){
                SurfaceView preview=new SurfaceView(a);
                content.addView(preview,new LinearLayout.LayoutParams(-1,a.dp(255)));
                preview.getHolder().addCallback(new SurfaceHolder.Callback(){
                    public void surfaceCreated(SurfaceHolder holder){if(!closed)a.frames.execute(()->openCamera(holder));}
                    public void surfaceChanged(SurfaceHolder h,int f,int w,int height){}
                    public void surfaceDestroyed(SurfaceHolder holder){close();}
                });
            }else connect();
        }
        void openCamera(SurfaceHolder holder){
            try{
                Camera.CameraInfo ci=new Camera.CameraInfo();
                for(int i=0;i<Camera.getNumberOfCameras();i++){
                    Camera.getCameraInfo(i,ci);
                    if(ci.facing==(option%2==0?Camera.CameraInfo.CAMERA_FACING_FRONT:Camera.CameraInfo.CAMERA_FACING_BACK)){
                        Camera opened=Camera.open(i);
                        a.handler.post(()->{
                            if(closed||!holder.getSurface().isValid()){
                                opened.release();
                                return;
                            }
                            cam=opened;
                            configureCamera(holder,ci);
                        });
                        return;
                    }
                }
                a.handler.post(this::fail);
            }catch(Exception e){a.handler.post(this::fail);}
        }
        void configureCamera(SurfaceHolder holder,Camera.CameraInfo ci){
            try{
                Camera.Parameters params=cam.getParameters();
                Camera.Size size=null;
                for(Camera.Size s:params.getSupportedPreviewSizes()){
                    if((s.width|s.height)%2!=0||s.width>1280||s.height>960)continue;
                    if(size==null||Math.abs(s.width-640)<Math.abs(size.width-640))size=s;
                }
                if(size==null)throw new IOException();
                width=size.width;height=size.height;
                params.setPreviewSize(width,height);params.setPreviewFormat(ImageFormat.NV21);
                cam.setParameters(params);
                int screen=a.getWindowManager().getDefaultDisplay().getRotation()*90;
                boolean front=ci.facing==Camera.CameraInfo.CAMERA_FACING_FRONT;
                rotation=(ci.orientation+(front?screen:360-screen))%360;
                cam.setDisplayOrientation(front?(360-rotation)%360:rotation);
                cam.setPreviewDisplay(holder);cam.setErrorCallback((e,c)->fail());cam.startPreview();
                connect();
            }catch(Exception e){fail();}
        }
        void connect(){
            a.frames.execute(()->{
                try{
                    if(closed)return;
                    ticket=peer.call("screen/camera",peer.secret,"").getString("ticket");
                    if(closed)return;
                    if(option>=2)openMic();
                    if(option==4){
                        Bitmap b=Bitmap.createBitmap(320,180,Bitmap.Config.ARGB_8888);
                        Canvas c=new Canvas(b);c.drawColor(a.panel);Paint p=new Paint(1);p.setTextSize(24);p.setColor(a.mint);
                        c.drawText("PhoneLink  •  Mic",60,96,p);
                        ByteArrayOutputStream out=new ByteArrayOutputStream();
                        b.compress(Bitmap.CompressFormat.JPEG,80,out);b.recycle();placeholder=out.toByteArray();
                    }
                    a.handler.post(tick);
                }catch(Exception e){a.handler.post(this::fail);}
            });
        }
        void capture(){
            if(closed)return;
            if(!a.online||!a.running){close();return;}
            try{
                if(option==4)submit(null);
                else cam.setOneShotPreviewCallback((bytes,c)->{if(!closed&&cam==c)submit(bytes);});
            }catch(Exception e){fail();}
        }
        void submit(byte[] nv21){
            a.frames.execute(()->{
                if(closed)return;
                long begin=SystemClock.elapsedRealtime();
                try{
                    byte[] jpeg=placeholder;
                    if(option!=4){
                        if(nv21==null)throw new IOException();
                        boolean swap=rotation%180!=0;
                        int w=swap?height:width,h=swap?width:height;
                        byte[] rotated=AvcPolicy.rotateCamera(nv21,width,height,rotation);
                        YuvImage img=new YuvImage(rotated,ImageFormat.NV21,w,h,null);
                        ByteArrayOutputStream out=new ByteArrayOutputStream();
                        if(!img.compressToJpeg(new Rect(0,0,w,h),72,out)||out.size()>500000)throw new IOException();
                        jpeg=out.toByteArray();
                    }
                    int n=readMic();
                    if(n<0)throw new IOException();
                    n&=~1;
                    byte[] packet=ByteBuffer.allocate(8+n+jpeg.length).order(ByteOrder.LITTLE_ENDIAN)
                        .putInt(n).putInt(elapsed).put(pcm,0,n).put(jpeg).array();
                    if(closed)return;
                    peer.screenFrame(ticket,packet);
                    elapsed=(int)(SystemClock.elapsedRealtime()-begin);
                    a.handler.post(()->{
                        if(closed)return;
                        status.setText("Đang truyền · "+peer.address+" · "+elapsed+" ms");
                        a.handler.postDelayed(tick,Math.max(0,90-elapsed));
                    });
                }catch(Exception e){a.handler.post(this::fail);}
            });
        }
        void fail(){
            if(!closed){close();a.feedback.setText("Không truyền được. Mở studio trên PC, kiểm tra kết nối và quyền camera/mic.");}
        }
        void close(){
            if(closed)return;
            closed=true;if(current==this)current=null;
            a.handler.removeCallbacks(tick);
            releaseMic();
            if(cam!=null){cam.release();cam=null;}
            if(dialog!=null)dialog.dismiss();
            if(!a.frames.isShutdown())a.frames.execute(()->{

                if(ticket!=null)try{peer.call("screen/end",ticket,"");}catch(Exception ignored){}
            });
        }
    }
}
