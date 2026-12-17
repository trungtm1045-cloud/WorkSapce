package com.modozu.phonelink;
import android.app.*;
import android.content.*;
import android.os.*;
import android.service.notification.*;
import java.util.*;
import java.security.MessageDigest;
import org.json.*;

public final class Alerts extends NotificationListenerService {
    static volatile Alerts current;
    @Override public void onListenerConnected(){current=this;Live.changed();}
    @Override public void onListenerDisconnected(){disconnect();}
    @Override public void onDestroy(){disconnect();super.onDestroy();}
    void disconnect(){if(current==this){QuickReply.disable();current=null;Live.changed();}}
    void changed(StatusBarNotification n){
        if(n!=null&&Live.selected(this).contains(n.getPackageName()))Live.changed();
    }
    @Override public void onNotificationPosted(StatusBarNotification n){changed(n);}
    @Override public void onNotificationRemoved(StatusBarNotification n){changed(n);}
    static boolean access(Context c){
        if(Build.VERSION.SDK_INT>=27)return c.getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(new ComponentName(c,Alerts.class));
        String list=android.provider.Settings.Secure.getString(c.getContentResolver(),"enabled_notification_listeners");
        if(list!=null)for(String entry:list.split(":"))if(new ComponentName(c,Alerts.class).equals(ComponentName.unflattenFromString(entry)))return true;
        return false;
    }
    static String preview(Notification n){
        try{
            String title=n.extras.getCharSequence(Notification.EXTRA_TITLE,"").toString();
            String body=n.extras.getCharSequence(Notification.EXTRA_TEXT,"").toString();
            return Privacy.preview(title,body,true,true,false);
        }catch(RuntimeException ignored){return "";}
    }
    JSONArray collect(Set<String> allowed,boolean previews)throws Exception{
        JSONArray out=new JSONArray();
        if(current!=this||allowed.isEmpty()||!access(this))return out;
        boolean locked=getSystemService(KeyguardManager.class).isDeviceLocked();
        StatusBarNotification[] list=getActiveNotifications();
        if(list==null)return out;
        Arrays.sort(list,(a,b)->Long.compare(b.getPostTime(),a.getPostTime()));
        for(StatusBarNotification s:list){
            String pkg=s.getPackageName();
            if(pkg.equals(getPackageName())||!allowed.contains(pkg)||!s.getUser().equals(android.os.Process.myUserHandle()))continue;
            Notification n=s.getNotification();
            if(n.visibility==Notification.VISIBILITY_SECRET||s.isOngoing()||(n.flags&Notification.FLAG_GROUP_SUMMARY)!=0)continue;
            String label=pkg;
            try{label=getPackageManager().getApplicationLabel(getPackageManager().getApplicationInfo(pkg,0)).toString();}catch(Exception ignored){}
            String preview=previews&&!locked&&n.visibility==Notification.VISIBILITY_PUBLIC?preview(n):"";
            String scope=QuickReply.scope(this,s,preview);
            String id=scope.isEmpty()?Peer.hex(MessageDigest.getInstance("SHA-256").digest(s.getKey().getBytes("UTF-8"))):QuickReply.id(s,preview,scope);
            out.put(new JSONObject().put("id",id).put("time",s.getPostTime()).put("app",Privacy.limit(label,50)).put("preview",preview).put("reply",!scope.isEmpty()));
            if(out.length()==30)break;
        }
        return out;
    }
}