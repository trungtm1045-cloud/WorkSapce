package com.modozu.phonelink;

import android.app.AlertDialog;
import android.graphics.*;
import android.os.SystemClock;
import android.view.*;
import android.widget.*;
import org.json.*;

final class DesktopControls {
    final DesktopViewer owner;
    final DesktopViewer.Session session;
    final Main app;
    final DesktopViewer.Viewport view;
    final Button permit,mode,keys;
    final int slop;
    int state=3,tool=0,epoch;
    long serial,seq;
    volatile boolean busy;
    AlertDialog keyboard;
    int[] origin,cursor={5000,5000};
    float sx,sy,scrollStart,startSpan;
    boolean multi,zoomed;
    final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
    DesktopControls(DesktopViewer o,DesktopViewer.Session s,LinearLayout page){
        owner=o;session=s;app=o.app;view=s.view;
        slop=ViewConfiguration.get(app).getScaledTouchSlop();
        LinearLayout bar=new LinearLayout(app);page.addView(bar);
        permit=button(bar,"Xin điều khiển",()->change(state==0?"control":"release"));
        mode=button(bar,"Chạm",()->{cancel();tool=(tool+1)%3;modeTitle();view.invalidate();});
        keys=button(bar,"Gõ",this::keyboard);
        if(!owner.away.armed)button(bar,"Đổi màn",()->{
            if(owner.current!=session)return;
            owner.stop();
            owner.commands.execute(()->app.handler.post(()->{
                if(app.running&&app.online&&app.peer!=null&&app.peer.address.equals(session.pc.address)
                   &&app.peer.key.equals(session.pc.key)&&owner.current==null)owner.start();
            }));
        });
        permit.setVisibility(View.GONE);mode.setVisibility(View.GONE);keys.setVisibility(View.GONE);
    }
    Button button(LinearLayout bar,String name,Runnable action){
        Button b=new Button(app);b.setText(name);b.setAllCaps(false);b.setTextSize(12);b.setPadding(4,4,4,4);
        b.setOnClickListener(v->action.run());
        bar.addView(b,new LinearLayout.LayoutParams(0,-2,1));return b;
    }
    void modeTitle(){mode.setText(new String[]{"Chạm","Touchpad","Kéo ảnh"}[tool]);}
    String title(){return state==2?"Điều khiển":state==1?"Chờ PC duyệt":"Chỉ xem";}
    boolean frame(long[] meta){
        if(meta==null)return false;
        serial=meta[1];
        if(state==meta[0])return false;
        state=(int)meta[0];epoch++;cancel();
        permit.setVisibility(state==3?View.GONE:View.VISIBLE);
        permit.setText(state==2?"Trả quyền":state==1?"Hủy":"Xin điều khiển");
        mode.setVisibility(state==2?View.VISIBLE:View.GONE);
        keys.setVisibility(state==2?View.VISIBLE:View.GONE);
        if(state!=2)close();
        return true;
    }
    void close(){cancel();if(keyboard!=null){keyboard.dismiss();keyboard=null;}}
    void cancel(){origin=null;multi=false;zoomed=false;}
    void toast(String t){Toast.makeText(app,t,Toast.LENGTH_SHORT).show();}
    void change(String action){
        if(owner.current!=session||session.id.isEmpty())return;
        permit.setEnabled(false);
        if(action.equals("release")){epoch++;close();}
        owner.commands.execute(()->{
            try{session.pc.desktopAction(action,session.pc.key,session.id);}
            catch(Exception e){app.handler.post(()->{if(owner.current==session){toast("Không thể đổi quyền");owner.stop();}});}
            finally{app.handler.post(()->permit.setEnabled(true));}
        });
    }
    void send(String kind,int[] p,int[] end,int step,String text){
        if(state!=2||owner.current!=session||!app.running||!permit.isEnabled())return;
        if(busy){if(!kind.equals("move"))toast("Đang gửi thao tác trước");return;}
        final long id=++seq,frame=serial,at=SystemClock.elapsedRealtime();
        final int grant=epoch;
        busy=true;
        owner.commands.execute(()->{
            try{
                if(owner.current!=session||epoch!=grant||SystemClock.elapsedRealtime()-at>400)return;
                JSONObject body=new JSONObject().put("id",session.id).put("seq",id).put("frame",frame).put("kind",kind);
                if(p!=null)body.put("p",new JSONArray().put(p[0]).put(p[1]));
                if(end!=null)body.put("end",new JSONArray().put(end[0]).put(end[1]));
                body.put("step",step);
                if(text!=null)body.put("text",text);
                session.pc.desktopAction("input",session.pc.key,body.toString());
            }catch(Exception error){
                app.handler.post(()->{if(owner.current==session&&epoch==grant&&!kind.equals("move"))toast("Thao tác chưa được xác nhận. Kiểm tra màn hình PC.");});
            }finally{busy=false;}
        });
    }
    void keyboard(){
        if(state!=2||owner.current!=session)return;
        LinearLayout panel=new LinearLayout(app);panel.setOrientation(LinearLayout.VERTICAL);
        EditText text=new EditText(app);text.setSingleLine();text.setHint("Nhập tiếng Việt · tối đa 512 ký tự");
        text.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(512)});
        panel.addView(text);
        for(String[] row:new String[][]{{"Enter","Esc","Tab","Backspace"},{"←","↑","↓","→"},{"Ctrl+A","Ctrl+C","Ctrl+V","Ctrl+Z"},{"Ctrl+S","Shift+Tab","Alt+Tab"}}){
            LinearLayout bar=new LinearLayout(app);panel.addView(bar);
            for(String key:row)button(bar,key,()->send("key",null,null,0,key));
        }
        keyboard=new AlertDialog.Builder(app).setTitle("Bàn phím PC").setView(panel)
            .setPositiveButton("Gửi chữ",(d,i)->{if(text.length()>0)send("text",null,null,0,text.getText().toString());})
            .setNegativeButton("Đóng",null).create();
        keyboard.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);keyboard.show();
    }
    int[] point(float x,float y){
        return DesktopGeometry.point(x,y,view.getWidth(),view.getHeight(),view.image.getWidth(),view.image.getHeight(),view.x,view.y,view.scale,view.rotated);
    }
    boolean touch(MotionEvent e){
        if(state!=2||tool==2||view.image==null)return false;
        float x=e.getX(),y=e.getY();
        switch(e.getActionMasked()){
            case MotionEvent.ACTION_DOWN:
                cancel();sx=x;sy=y;origin=tool==1?cursor.clone():point(x,y);break;
            case MotionEvent.ACTION_POINTER_DOWN:
                multi=true;
                if(e.getPointerCount()!=2){zoomed=true;break;}
                scrollStart=(y+e.getY(1))/2;
                startSpan=(float)Math.hypot(x-e.getX(1),y-e.getY(1));break;
            case MotionEvent.ACTION_MOVE:
                if(e.getPointerCount()==2&&Math.abs(Math.hypot(x-e.getX(1),y-e.getY(1))-startSpan)>slop*2)zoomed=true;
                if(tool==1&&origin!=null&&!multi){
                    float dx=x-sx,dy=y-sy;
                    cursor=new int[]{DesktopGeometry.clamp(origin[0]+Math.round((view.rotated?dy:dx)*10000/view.getWidth())),
                        DesktopGeometry.clamp(origin[1]+Math.round((view.rotated?-dx:dy)*10000/view.getHeight()))};
                    view.invalidate();
                }
                break;
            case MotionEvent.ACTION_POINTER_UP:
                if(!zoomed&&origin!=null&&e.getPointerCount()==2){
                    float delta=(y+e.getY(1))/2-scrollStart;
                    if(Math.abs(delta)>2*slop)send("wheel",origin,null,Math.max(-6,Math.min(6,Math.round(delta/app.dp(32)))),null);
                }
                zoomed=true;break;
            case MotionEvent.ACTION_UP:
                int[] dest=tool==1?cursor.clone():point(x,y);
                if(!multi&&origin!=null&&dest!=null){
                    if(Math.hypot(x-sx,y-sy)>slop)send(tool==1?"move":"drag",tool==1?dest:origin,dest,0,null);
                    else send(e.getEventTime()-e.getDownTime()>=500?"right":"tap",dest,null,0,null);
                }
                cancel();break;
            case MotionEvent.ACTION_CANCEL:cancel();break;
        }
        return true;
    }
    void draw(Canvas canvas,float scale){
        if(state!=2||tool!=1)return;
        paint.setColor(Color.rgb(255,181,111));paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(app.dp(2)/scale);
        canvas.drawCircle((cursor[0]/10000f-.5f)*view.image.getWidth(),(cursor[1]/10000f-.5f)*view.image.getHeight(),app.dp(9)/scale,paint);
    }
}
