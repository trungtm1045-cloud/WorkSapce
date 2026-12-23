package com.modozu.phonelink;
import android.content.*;
import android.os.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

// Main looper owns the scheduler. One worker sends bounded snapshots serially.
final class Live {
    static final Handler main=new Handler(Looper.getMainLooper());
    static final ExecutorService worker=Executors.newSingleThreadExecutor();
    static volatile Context app;
    static volatile Peer pc;
    static volatile boolean visible,serverAllows;
    static volatile LinkService service;
    static volatile EventChannel channel;
    static volatile boolean standby,remote;
    static Main activity;
    static long retryStreamAt;
    static int lastRtt=-1;
    static boolean streaming(){EventChannel c=channel;return c!=null&&!c.done;}
    static void closeStream(){
        EventChannel c=channel;channel=null;
        if(c!=null)c.close();
    }
    static JSONObject exchange(Peer probe,JSONObject packet,boolean active,boolean testing)throws Exception{
        if(!Peer.endpoint(probe.address)){closeStream();throw new java.io.IOException("route");}
        EventChannel c=channel;
        if(c!=null&&(c.done||!active||testing||!probe.address.equals(c.address)||!probe.secret.equals(c.secret)))closeStream();
        long now=SystemClock.elapsedRealtime();
        if(lastRtt>=0&&active)packet.put("rtt",lastRtt);
        JSONObject response=null;
        if(active&&!testing&&now>=retryStreamAt){
            try{
                if(channel==null){
                    final Peer owner=pc;
                    channel=new EventChannel(probe,msg->{
                        long received=SystemClock.elapsedRealtime();
                        main.post(()->{
                            if(pc!=owner||(!visible&&service==null))return;
                            Main a=activity;
                            if(msg.optBoolean("standby")&&remote&&visible&&a!=null&&SystemClock.elapsedRealtime()-received<3000)
                                a.standby.enter(true);
                            if(msg.optBoolean("changed")){
                                if(a!=null&&visible)a.refreshFromPC();
                                changed();
                            }
                        });
                    });
                }
                response=channel.pulse(packet);
            }catch(Exception failure){
                closeStream();retryStreamAt=SystemClock.elapsedRealtime()+60000;
            }
        }
        if(response==null){now=SystemClock.elapsedRealtime();response=probe.pulse(packet);}
        lastRtt=(int)(SystemClock.elapsedRealtime()-now);
        return response;
    }
    static boolean busy,queued,announced,scheduled;
    static int failures;
    static int vpnFailures;
    static long nextRetry;
    static String candidate;
    static void networkChanged(){
        failures=0;vpnFailures=0;nextRetry=0;candidate=null;main.removeCallbacks(task);scheduled=false;changed();
    }
    static void tryAddress(String address){
        if(visible||service==null||pc==null||Peer.overlay(pc.address)||!Peer.lan(address))return;
        candidate=address;nextRetry=0;main.removeCallbacks(task);scheduled=false;changed();
    }
    static volatile long generation;
    static final Runnable task=Live::send;
    static SharedPreferences settings(Context c){return c.getSharedPreferences("live",Context.MODE_PRIVATE);}
    static Set<String> selected(Context c){return new HashSet<>(settings(c).getStringSet("apps",Collections.emptySet()));}
    static void attach(Context context,Peer p,boolean allowed){
        app=context.getApplicationContext();
        if(pc==null||!p.address.equals(pc.address)||!p.secret.equals(pc.secret)){
            Peer copy=new Peer();copy.address=p.address;copy.pin=p.pin;copy.secret=p.secret;copy.inheritRoutes(p);pc=copy;
            serverAllows=allowed;networkChanged();
        }else if(serverAllows!=allowed){serverAllows=allowed;changed();}
    }
    static void foreground(boolean value){
        visible=value;
        if(!value){QuickReply.disable();activity=null;remote=false;standby=false;}
        if(value&&service!=null)service.cancelSearch();
        networkChanged();
    }
    static void showEvent(Context context,JSONObject e){
        if(e==null)return;
        String id=e.optString("id",""),text=e.optString("text","");
        if(id.isEmpty()||text.isEmpty()||id.equals(settings(context).getString("seenBuild","")))return;
        settings(context).edit().putString("seenBuild",id).apply();
        if(visible||service==null)return;
        android.app.NotificationManager manager=context.getSystemService(android.app.NotificationManager.class);
        if(!manager.areNotificationsEnabled())return;
        String channel="phonelink.build";
        try{
            manager.createNotificationChannel(new android.app.NotificationChannel(channel,"Trạng thái project",android.app.NotificationManager.IMPORTANCE_DEFAULT));
            android.app.PendingIntent open=android.app.PendingIntent.getActivity(context,24,new Intent(context,Main.class),android.app.PendingIntent.FLAG_IMMUTABLE);
            manager.notify(241,new android.app.Notification.Builder(context,channel)
                .setSmallIcon(android.R.drawable.stat_notify_sync)
                .setContentTitle("WorkSpace · Project").setContentText(text)
                .setVisibility(android.app.Notification.VISIBILITY_PRIVATE)
                .setContentIntent(open).setAutoCancel(true).build());
        }catch(SecurityException ignored){}
    }
    static void forget(Context context){
        QuickReply.reset();
        context.getSystemService(android.app.NotificationManager.class).cancel(241);
        worker.execute(()->{closeStream();retryStreamAt=0;lastRtt=-1;});
        Peer old=pc;pc=null;candidate=null;queued=false;scheduled=false;nextRetry=0;failures=0;vpnFailures=0;announced=false;serverAllows=false;generation++;main.removeCallbacks(task);
        settings(context).edit().clear().apply();
        context.stopService(new Intent(context,LinkService.class));
        if(old!=null)worker.execute(()->{try{old.pulse(new JSONObject());}catch(Exception ignored){}});
    }
    static void changed(){
        main.post(()->{
            if(pc==null||nextRetry==Long.MAX_VALUE)return;
            if(!visible&&service!=null&&nextRetry>SystemClock.elapsedRealtime())return;
            generation++;
            if(busy){queued=true;return;}
            if(scheduled)return;
            scheduled=true;main.removeCallbacks(task);main.postDelayed(task,300);
        });
    }
    static void send(){
        scheduled=false;
        if(pc==null||busy)return;
        Peer target=pc;long rev=generation;
        boolean active=visible||service!=null;
        if(!active&&!announced)return;
        announced=active;
        boolean bg=service!=null&&!visible;
        final Peer probe=new Peer();
        probe.address=bg&&candidate!=null?candidate:target.address;
        candidate=null;
        probe.secret=target.secret;probe.pin=target.pin;probe.inheritRoutes(target);
        final boolean testing=!probe.address.equals(target.address);
        busy=true;
        worker.execute(()->{
            Boolean permission=null;
            int interval=30;boolean rejected=false,badCertificate=false;
            try{
                LinkService current=service;
                if(current!=null&&!LinkService.allowed(current)){
                    main.post(()->{if(service==current)LinkService.disable(current);});throw new IllegalStateException();
                }
                JSONObject packet=new JSONObject();
                if(active){
                    Intent battery=app.registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
                    if(battery!=null){
                        int level=battery.getIntExtra(BatteryManager.EXTRA_LEVEL,-1),scale=battery.getIntExtra(BatteryManager.EXTRA_SCALE,0);
                        int status=battery.getIntExtra(BatteryManager.EXTRA_STATUS,0);
                        if(level>=0&&scale>0)packet.put("battery",Math.round(level*100f/scale));
                        packet.put("charging",status==BatteryManager.BATTERY_STATUS_CHARGING||status==BatteryManager.BATTERY_STATUS_FULL);
                    }
                    PowerManager power=app.getSystemService(PowerManager.class);
                    boolean sleeping=bg&&(!power.isInteractive()||app.getSystemService(android.app.KeyguardManager.class).isDeviceLocked());
                    packet.put("standby",standby).put("remote",remote&&visible&&!standby);
                    interval=LinkPolicy.interval(bg||standby,sleeping||standby,packet.optBoolean("charging"),packet.optInt("battery",-1),power.isPowerSaveMode());
                    packet.put("background",bg).put("sleeping",sleeping).put("interval",interval);
                    Alerts listener=Alerts.current;
                    Set<String> apps=selected(app);
                    boolean enabled=!testing&&serverAllows&&listener!=null&&!apps.isEmpty()&&Alerts.access(app)&&settings(app).getBoolean("on",false);
                    if(enabled){
                        try{
                            JSONArray alerts=listener.collect(apps,!standby&&!sleeping&&settings(app).getBoolean("preview",false));
                            if(listener==Alerts.current&&Alerts.access(app))packet.put("alerts",alerts).put("enabled",true);
                        }catch(Exception ignored){packet.put("enabled",false);}
                    }
                }
                if(rev==generation&&pc==target){
                    if(active)QuickReply.attachReceipt(packet);
                    long sentAt=SystemClock.elapsedRealtime();
                    JSONObject reply=exchange(probe,packet,active,testing);
                    permission=reply.optBoolean("notifications");
                    JSONObject command=reply.optJSONObject("reply");
                    if(command!=null&&permission&&!testing&&active&&!bg)
                        main.post(()->QuickReply.receive(command,target,sentAt));
                    main.post(()->{if(pc==target&&rev==generation&&active)showEvent(app,reply.optJSONObject("event"));});
                }
            }catch(Exception error){badCertificate=Peer.certificateError(error);rejected="HTTP 403".equals(error.getMessage());}
            final boolean denied=rejected,invalidCertificate=badCertificate;
            final int cadence=interval;
            final Boolean response=permission;
            main.post(()->{
                busy=false;
                if(pc==null)return;
                if(pc==target&&rev==generation&&!testing&&(invalidCertificate||Peer.overlay(target.address)&&response==null&&LinkPolicy.vpnPaused(++vpnFailures))){
                    main.removeCallbacks(task);queued=false;scheduled=false;serverAllows=false;QuickReply.disable();
                    nextRetry=Long.MAX_VALUE;
                    if(service!=null)service.status(invalidCertificate?"Kiểm tra chứng chỉ PC":"VPN · Chờ thay đổi mạng hoặc mở lại ứng dụng");
                    return;
                }
                if(pc==target&&denied&&service!=null&&!testing){
                    serverAllows=false;
                    queued=false;
                    QuickReply.disable();
                    service.status("Phiên bị từ chối · Chờ mở lại trên PC");
                    nextRetry=SystemClock.elapsedRealtime()+30000;
                    main.removeCallbacks(task);
                    main.postDelayed(task,30000);
                    return;
                }
                if(queued||pc!=target||generation!=rev){queued=false;changed();return;}
                if(service==null&&!visible)return;
                LinkService current=service;
                if(response==null){
                    QuickReply.disable();if(activity!=null)activity.live.refresh();
                    PowerManager power=app.getSystemService(PowerManager.class);
                    int seconds=LinkPolicy.offlineDelay(++failures,!visible&&!power.isInteractive(),!visible&&power.isPowerSaveMode());
                    nextRetry=SystemClock.elapsedRealtime()+seconds*1000L;
                    if(current!=null){
                        current.status("Mất liên lạc · Thử lại sau "+seconds+" giây");
                        if(!testing)current.find(target);
                    }
                    main.postDelayed(task,seconds*1000L);return;
                }
                failures=0;vpnFailures=0;nextRetry=0;
                if(testing){
                    if(current==null||visible)return;
                    // Save only after the pinned endpoint accepts this exact device secret.
                    pc=probe;
                    try{new Vault(app).save(probe);}catch(Exception ignored){}
                }
                if(current!=null){
                    current.cancelSearch();
                    current.status((streaming()?"WebSocket":"HTTPS")+" · Đồng bộ mỗi "+cadence+" giây");
                }
                if(testing||serverAllows!=response){if(!response)QuickReply.disable();serverAllows=response;changed();return;}
                main.postDelayed(task,cadence*1000L);
            });
        });
    }
}