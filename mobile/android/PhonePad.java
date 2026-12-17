package com.modozu.phonelink;

import android.app.AlertDialog;
import android.view.*;
import android.widget.*;
import android.os.SystemClock;
import org.json.JSONObject;

// At most one request in flight. Merge moves, never queue stale clicks.
final class PhonePad {
    final Main app;
    AlertDialog dialog;
    TextView label;
    Peer owner;
    String id="",key="";
    int seq;
    volatile int revision;
    boolean active,sending,touched;
    float x,y,dx,dy;
    long down;
    PhonePad(Main a,LinearLayout box){
        app=a;
        a.button(box,"Bàn di chuột PC",false,this::ask);
    }
    void ask(){
        if(!app.online||!app.running||dialog!=null||app.peer==null)return;
        owner=app.peer;key=owner.key;
        final Peer p=owner;final String auth=key;
        final int rev=++revision;
        LinearLayout content=new LinearLayout(app);content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(app.dp(14),0,app.dp(14),0);
        label=app.label(content,"Đang xin quyền · mở PhoneLink trên PC để duyệt",15,app.mint);
        TextView area=app.label(content,"Vuốt để di chuột\nChạm nhanh để nhấp trái",16,app.muted);
        area.setGravity(Gravity.CENTER);area.setBackground(app.bg(app.panel));area.setHeight(app.dp(210));
        area.setOnTouchListener((v,e)->touch(e));
        LinearLayout buttons=new LinearLayout(app);content.addView(buttons);
        for(int dir:new int[]{1,-1}){
            Button b=app.button(buttons,dir>0?"Cuộn lên":"Cuộn xuống",false,()->send(2,0,dir));
            b.setLayoutParams(new LinearLayout.LayoutParams(0,-2,1));
        }
        dialog=new AlertDialog.Builder(app).setTitle("Chuột PC · "+p.address).setView(content)
            .setNegativeButton("Dừng",(d,i)->stop()).setOnCancelListener(d->stop()).show();
        app.controls.execute(()->{
            try{
                final String token=p.call("pad/request",auth,"").getString("id");
                app.handler.post(()->{
                    if(revision!=rev||!app.running||app.peer!=p||!p.key.equals(auth)){
                        if(!app.controls.isShutdown())app.controls.execute(()->cancel(p,auth,token));
                        return;
                    }
                    id=token;app.refreshFromPC();
                });
            }catch(Exception e){app.handler.post(()->{if(rev==revision)fail();});}
        });
    }
    void state(JSONObject pad){
        if(id.isEmpty())return;
        if(owner!=app.peer||!key.equals(owner.key)||pad==null||!id.equals(pad.optString("id"))){stop();return;}
        int seconds=pad.optInt("seconds");
        active=seconds>0;
        if(active)label.setText("PC đã cho phép · tối đa "+seconds+" giây");
    }
    boolean touch(MotionEvent e){
        if(!active)return true;
        switch(e.getActionMasked()){
            case MotionEvent.ACTION_DOWN:
                touched=true;down=SystemClock.elapsedRealtime();x=e.getX();y=e.getY();break;
            case MotionEvent.ACTION_MOVE:
                if(!touched)break;
                if(down!=0&&Math.hypot(e.getX()-x,e.getY()-y)<app.dp(4))break;
                down=0;dx+=e.getX()-x;dy+=e.getY()-y;x=e.getX();y=e.getY();flush();break;
            case MotionEvent.ACTION_UP:
                if(touched&&down>0&&SystemClock.elapsedRealtime()-down<300)send(1,0,0);
                touched=false;break;
            default:touched=false;
        }
        return true;
    }
    void flush(){
        if(sending||!active)return;
        int a=Math.max(-240,Math.min(240,Math.round(dx))),b=Math.max(-240,Math.min(240,Math.round(dy)));
        if(a!=0||b!=0){dx=dy=0;send(0,a,b);}
    }
    void send(int kind,int a,int b){
        if(!active||!app.running||sending||owner!=app.peer||!key.equals(owner.key))return;
        final int rev=revision,n=++seq;
        final String token=id,auth=key;
        final Peer p=owner;
        sending=true;
        long created=android.os.SystemClock.elapsedRealtime();
        app.controls.execute(()->{
            try{
                if(revision!=rev)return;
                if(LinkPolicy.staleInput(android.os.SystemClock.elapsedRealtime()-created)){
                    app.handler.post(()->{
                        if(revision!=rev)return;
                        sending=false;
                        dx=dy=0;
                        app.feedback.setText("Đã bỏ thao tác trễ. Có thể tiếp tục điều khiển.");
                    });
                    return;
                }
                p.pad("input",auth,token,n,new int[]{kind,a,b});
                app.handler.postDelayed(()->{if(revision==rev){sending=false;flush();}},18);
            }catch(Exception e){app.handler.post(()->{if(revision==rev)fail();});}
        });
    }
    void fail(){stop();app.feedback.setText("Không điều khiển được. Kiểm tra quyền trên PC và thử lại.");}
    static void cancel(Peer p,String auth,String token){
        try{p.pad("stop",auth,token,0,null);}catch(Exception ignored){}
    }
    void stop(){
        if(dialog==null)return;
        revision++;active=sending=touched=false;dx=dy=0;
        dialog.dismiss();dialog=null;
        Peer p=owner;String auth=key,token=id;
        owner=null;id=key="";
        if(!token.isEmpty()&&!app.controls.isShutdown())app.controls.execute(()->cancel(p,auth,token));
    }
}
