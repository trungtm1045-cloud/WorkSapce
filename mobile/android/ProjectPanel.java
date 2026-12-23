package com.modozu.phonelink;

import android.app.AlertDialog;
import android.view.View;
import android.widget.*;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;

final class ProjectPanel {
    final Main app;
    final LinearLayout card,rows;
    String last="";
    boolean sending;
    AlertDialog confirm;
    ProjectPanel(Main a,LinearLayout tools){
        app=a;card=a.box(tools);
        a.label(card,"Project trên PC",18,0xffffffff);
        rows=new LinearLayout(a);rows.setOrientation(LinearLayout.VERTICAL);a.add(card,rows);
        card.setVisibility(View.GONE);
    }
    void draw(JSONObject data){
        JSONArray items=data==null?null:data.optJSONArray("items");
        if(items==null||items.length()==0||!app.running){
            if(confirm!=null)confirm.dismiss();
            last="";rows.removeAllViews();card.setVisibility(View.GONE);return;
        }
        String next=data.toString();if(next.equals(last))return;
        last=next;rows.removeAllViews();card.setVisibility(View.VISIBLE);
        String waiting=data.optString("pending","");
        for(int i=0;i<items.length();i++){
            JSONObject p=items.optJSONObject(i);if(p==null)continue;
            String id=p.optString("id"),name=p.optString("name"),st=p.optString("state");
            String status="running".equals(st)?"Đang chạy":"starting".equals(st)?"Đang khởi động":"crashed".equals(st)?"Lỗi":"stopped".equals(st)?"Đã dừng":"Chưa rõ";
            app.label(rows,name+" · "+status+(p.optBoolean("external")?" · Phiên ngoài":""),16,0xffffffff);
            JSONObject git=p.optJSONObject("git");
            app.label(rows,git==null?"Git · Chưa có dữ liệu":"Git · "+git.optString("dirty","—")+" file thay đổi · ↓ "+git.optString("behind","—")+" ↑ "+git.optString("ahead","—"),13,app.muted);
            JSONArray logs=p.optJSONArray("logs");
            if(logs!=null&&logs.length()>0)app.label(rows,summary(logs),12,app.muted);
            if(id.equals(waiting))app.label(rows,"Chờ duyệt trên PC",14,app.muted);
            JSONArray ops=p.optJSONArray("actions");
            if(ops==null||!data.isNull("pending"))continue;
            for(int j=0;j<ops.length();j++){
                String op=ops.optString(j);
                if(!op.matches("start|stop|restart"))continue;
                String title=op.equals("start")?"Chạy":op.equals("stop")?"Dừng":"Khởi động lại";
                app.button(rows,title,false,()->ask(id,op,title,name));
            }
        }
    }
    String summary(JSONArray logs){
        StringBuilder text=new StringBuilder();
        SimpleDateFormat time=new SimpleDateFormat("HH:mm:ss",Locale.ROOT);
        for(int i=0;i<logs.length();i++){
            JSONObject z=logs.optJSONObject(i);if(z==null)continue;
            String e=z.optString("event");
            String label=e.equals("port")?"Cổng đang được dùng":e.equals("connection")?"Kết nối bị từ chối":e.equals("listen")?"Đang lắng nghe":e.equals("exit")?"Tiến trình đã thoát":e.equals("build")?"Build lỗi":"Đã ẩn nội dung";
            if(text.length()>0)text.append("\n");
            text.append(time.format(new Date(z.optLong("ts")))).append(" · ").append(z.optString("level")).append(" · ").append(label);
        }
        return text.toString();
    }
    void ask(String id,String op,String title,String name){
        if(sending||app.peer==null||!app.online)return;
        Peer p=app.peer;String key=p.key;
        confirm=new AlertDialog.Builder(app).setTitle(title+" · "+name+"?")
            .setMessage("Gửi yêu cầu để người dùng PC duyệt trong 30 giây.")
            .setNegativeButton("Hủy",null).setPositiveButton("Gửi yêu cầu",(dlg,which)->{
                if(sending||!app.running||app.peer!=p||!app.online||!p.key.equals(key)||!last.contains(id))return;
                sending=true;
                app.io.execute(()->{
                    String result;
                    try{p.callProject(key,id,op);result="Đã gửi yêu cầu. Chờ duyệt trên PC.";}
                    catch(Exception e){result="Không xác nhận được yêu cầu. Kiểm tra trạng thái trên PC.";}
                    String message=result;
                    app.handler.post(()->{
                        sending=false;
                        if(app.running&&app.peer==p){Toast.makeText(app,message,Toast.LENGTH_SHORT).show();app.refreshFromPC();}
                    });
                });
            }).show();
    }
}
