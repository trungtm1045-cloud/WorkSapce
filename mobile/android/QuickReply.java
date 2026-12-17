package com.modozu.phonelink;

import android.app.*;
import android.content.*;
import android.os.*;
import android.service.notification.StatusBarNotification;
import java.security.MessageDigest;
import java.util.*;
import org.json.JSONObject;

// Explicit, foreground-only grant. Never persist a PendingIntent, message or receipt.
final class QuickReply {
    private static volatile String grant="";
    private static volatile Receipt receipt;
    private static final LinkedHashSet<String> used=new LinkedHashSet<>();
    private static final class Receipt {
        final String token;
        final boolean accepted;
        Receipt(String id,boolean ok){token=id;accepted=ok;}
    }
    static void disable(){grant="";}
    static boolean enabled(){return !grant.isEmpty();}
    static void reset(){disable();receipt=null;used.clear();}
    static void toggle(Main a){
        if(enabled()){disable();Live.changed();a.live.refresh();return;}
        new AlertDialog.Builder(a)
            .setTitle("Cho phép trả lời từ PC trong phiên này?")
            .setMessage("PC đã ghép có thể gửi câu trả lời bằng thông báo công khai của ứng dụng bạn chọn. Xác nhận từng lần gửi trên PC. Quyền tắt khi bạn rời PhoneLink hoặc khóa máy.")
            .setPositiveButton("Cho phép",(dialog,index)->{
                if(a.running&&a.online&&a.allowText&&Live.serverAllows&&Alerts.access(a)&&!ScreenService.active){
                    grant=UUID.randomUUID().toString();Live.changed();a.live.refresh();
                }else a.feedback.setText("Kiểm tra quyền văn bản, thông báo và dừng chia sẻ màn hình trước.");
            }).setNegativeButton("Hủy",null).show();
    }
    private static boolean safe(Context c){
        return enabled()&&Live.visible&&Live.serverAllows&&!Live.standby&&!ScreenService.active
            &&Live.settings(c).getBoolean("on",false)&&Live.settings(c).getBoolean("preview",false)
            &&c.getSystemService(PowerManager.class).isInteractive()
            &&!c.getSystemService(KeyguardManager.class).isDeviceLocked();
    }
    private static Notification.Action find(StatusBarNotification s){
        Notification n=s.getNotification();
        if(n.actions==null||n.visibility!=Notification.VISIBILITY_PUBLIC||s.isOngoing()||
            (n.flags&Notification.FLAG_GROUP_SUMMARY)!=0||!s.getUser().equals(android.os.Process.myUserHandle()))return null;
        for(Notification.Action action:n.actions){
            if(action==null||action.actionIntent==null||!s.getPackageName().equals(action.actionIntent.getCreatorPackage()))continue;
            if(Build.VERSION.SDK_INT>=31&&(action.isAuthenticationRequired()||action.actionIntent.isImmutable()))continue;
            if(Build.VERSION.SDK_INT>=28&&action.getSemanticAction()!=Notification.Action.SEMANTIC_ACTION_NONE&&
                action.getSemanticAction()!=Notification.Action.SEMANTIC_ACTION_REPLY)continue;
            RemoteInput[] fields=action.getRemoteInputs();
            if(fields!=null&&fields.length==1&&fields[0].getAllowFreeFormInput())return action;
        }
        return null;
    }
    static String id(StatusBarNotification s,String preview,String scope)throws Exception{
        String key=s.getKey()+"\n"+scope+"\n"+preview;
        return Peer.hex(MessageDigest.getInstance("SHA-256").digest(key.getBytes("UTF-8")));
    }
    static String scope(Alerts service,StatusBarNotification s,String preview){
        String permission=grant;
        if(!preview.isEmpty()&&safe(service)&&find(s)!=null)return permission;
        return "";
    }
    static void attachReceipt(JSONObject packet)throws Exception{
        Receipt last=receipt;
        if(last!=null)packet.put("replyAck",last.token).put("replySent",last.accepted);
    }
    // Called on the main looper after the response to our own foreground pulse.
    static void receive(JSONObject request,Peer owner,long started){
        if(Live.pc!=owner)return;
        String ticket=request.optString("ticket");
        if(!ticket.matches("[0-9a-f]{32}")||receipt!=null&&ticket.equals(receipt.token))return;
        boolean sent=false;
        Main activity=Live.activity;
        try{
            if(SystemClock.elapsedRealtime()-started<5000&&activity!=null&&activity.running&&activity.online
                &&activity.hasWindowFocus()&&activity.allowText&&activity.peer!=null&&owner.secret.equals(activity.peer.secret)
                &&Live.streaming()&&safe(activity))sent=dispatch(request);
        }catch(Exception ignored){}
        receipt=new Receipt(ticket,sent);
        if(activity!=null)activity.feedback.setText(sent?"Đã chuyển phản hồi từ PC cho ứng dụng.":"Không thể phản hồi. Kiểm tra thông báo và quyền trên điện thoại.");
        Live.changed();
    }
    private static boolean dispatch(JSONObject request)throws Exception{
        Alerts listener=Alerts.current;
        if(listener==null||!Alerts.access(listener))return false;
        String text=request.getString("text"),key=request.getString("id");
        long when=request.getLong("time");
        if(!Privacy.validReply(text)||when<=0)return false;
        Set<String> selected=Live.selected(listener);
        StatusBarNotification[] list=listener.getActiveNotifications();
        if(list==null)return false;
        for(StatusBarNotification s:list){
            if(s.getPostTime()!=when||!selected.contains(s.getPackageName())||s.getPackageName().equals(listener.getPackageName()))continue;
            Notification.Action action=find(s);
            if(action==null)continue;
            String preview=Alerts.preview(s.getNotification());
            if(preview.isEmpty()||!key.equals(id(s,preview,grant)))continue;
            String stamp=s.getKey()+"\n"+when;
            if(used.contains(stamp)||!safe(listener)||listener!=Alerts.current)return false;
            RemoteInput[] fields=action.getRemoteInputs();
            Bundle result=new Bundle();result.putCharSequence(fields[0].getResultKey(),text);
            Intent intent=new Intent();
            RemoteInput.addResultsToIntent(fields,intent,result);
            if(used.size()>=64)used.remove(used.iterator().next());
            action.actionIntent.send(listener,0,intent);
            used.add(stamp);
            return true;
        }
        return false;
    }
}