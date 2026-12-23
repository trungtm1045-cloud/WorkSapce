package com.modozu.phonelink;

import android.app.*;
import android.content.*;
import android.net.*;
import android.os.*;

public final class LinkService extends Service {
    static final String CHANNEL="phonelink.connected";
    private static final int ID=231;
    private boolean registered,watching;
    private PeerDiscovery search;
    private String title="";
    private Transfers transferOwner;
    private int progress=-1;
    private long lastProgress;
    void progress(Transfers owner,int percent){
        if(Live.service!=this||percent<0&&transferOwner!=owner)return;
        long now=SystemClock.elapsedRealtime();
        if(percent>=0&&transferOwner==owner&&now-lastProgress<800)return;
        lastProgress=now;
        transferOwner=percent<0?null:owner;
        progress=percent;
        updateNotification();
    }
    void updateNotification(){
        try{getSystemService(NotificationManager.class).notify(ID,notification(title));}
        catch(SecurityException e){stopSelf();}
    }
    private long nextSearch;
    private final BroadcastReceiver changes=new BroadcastReceiver(){
        public void onReceive(Context c,Intent i){Live.changed();}
    };
    private final ConnectivityManager.NetworkCallback callback=new ConnectivityManager.NetworkCallback(){
        public void onAvailable(Network n){networkChanged();}
        public void onLost(Network n){networkChanged();}
    };
    private final Runnable settle=()->{
        if(Live.service!=this)return;
        nextSearch=0;
        search.stop();
        Live.worker.execute(()->{Live.closeStream();Live.retryStreamAt=0;Live.lastRtt=-1;});
        Live.networkChanged();
        if(Live.visible&&Live.activity!=null)Live.activity.refreshFromPC();
        else if(Live.pc!=null)find(Live.pc);
    };
    private void networkChanged(){
        Live.main.removeCallbacks(settle);
        Live.main.postDelayed(settle,1200);
    }
    void cancelSearch(){if(search!=null)search.stop();}
    void find(Peer target){
        if(Live.visible||Live.service!=this||SystemClock.elapsedRealtime()<nextSearch)return;
        nextSearch=SystemClock.elapsedRealtime()+45000;
        search.find(target,address->{
            if(Live.service==this&&!Live.visible&&Live.pc==target)Live.tryAddress(address);
        });
    }
    static boolean allowed(Context c){
        NotificationManager manager=c.getSystemService(NotificationManager.class);
        NotificationChannel channel=manager.getNotificationChannel(CHANNEL);
        return manager.areNotificationsEnabled()&&(channel==null||channel.getImportance()!=NotificationManager.IMPORTANCE_NONE);
    }
    static void disable(Context c){
        Live.settings(c).edit().putBoolean("background",false).commit();
        c.stopService(new Intent(c,LinkService.class));
    }
    private Notification notification(String line){
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,Main.class),PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,LinkService.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder=new Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.stat_notify_sync)
            .setContentTitle("PhoneLink · Chạy nền").setContentText(line)
            .setContentIntent(open).setOngoing(true).setOnlyAlertOnce(true)
            .addAction(new Notification.Action.Builder(null,"Dừng",stop).build());
        if(progress>=0){
            PendingIntent pause=PendingIntent.getService(this,2,new Intent(this,LinkService.class).setAction("pause-files"),PendingIntent.FLAG_IMMUTABLE);
            builder.setContentTitle("PhoneLink · Truyền tệp "+progress+"%").setProgress(100,progress,false)
                .setContentText("Mở PhoneLink để xem hàng đợi")
                .addAction(new Notification.Action.Builder(null,"Tạm dừng tệp",pause).build());
        }
        return builder.build();
    }
    void status(String line){
        if(!line.equals(title)&&Live.service==this){
            title=line;
            if(progress<0)updateNotification();
        }
    }
    public IBinder onBind(Intent intent){return null;}
    private int end(){
        // Only an explicit stop or forgetting the peer clears the user's choice.
        stopSelf();
        return START_NOT_STICKY;
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        Main.installNetworkCheck(this);
        if(intent!=null&&"pause-files".equals(intent.getAction())){
            if(transferOwner!=null)transferOwner.pauseAll();
            if(Live.service!=this){stopSelf();return START_NOT_STICKY;}
            return START_STICKY;
        }
        boolean requested=intent!=null&&"start".equals(intent.getAction());
        if(intent!=null&&!requested){
            if("stop".equals(intent.getAction()))disable(this);
            return end();
        }
        try{
            NotificationManager manager=getSystemService(NotificationManager.class);
            manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Kết nối máy tính",NotificationManager.IMPORTANCE_LOW));
            boolean opted=Live.settings(this).getBoolean("background",false);
            title="Đang kết nối tới máy tính…";
            startForeground(ID,notification(title));
            if(!LinkPolicy.canStart(requested,intent==null,opted,Live.pc!=null||intent==null,allowed(this)))return end();
            if(Live.pc==null){
                Peer saved=new Vault(this).load();
                if(saved==null||(!Peer.lan(saved.address)&&!Peer.overlay(saved.address)))return end();
                Live.attach(this,saved,false);
            }
            if(!Live.settings(this).edit().putBoolean("background",true).commit())return end();
            if(!registered){
                search=new PeerDiscovery(this);
                IntentFilter f=new IntentFilter(Intent.ACTION_SCREEN_OFF);
                f.addAction(Intent.ACTION_SCREEN_ON);f.addAction(Intent.ACTION_USER_PRESENT);
                f.addAction(Intent.ACTION_POWER_CONNECTED);f.addAction(Intent.ACTION_POWER_DISCONNECTED);
                f.addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED);
                f.addAction(PowerManager.ACTION_DEVICE_IDLE_MODE_CHANGED);
                if(Build.VERSION.SDK_INT>=33)registerReceiver(changes,f,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(changes,f);
                registered=true;
            }
            if(!watching){
                try{getSystemService(ConnectivityManager.class).registerDefaultNetworkCallback(callback);watching=true;}
                catch(RuntimeException ignored){} // Scheduled retries remain available.
            }
            Live.service=this;Live.networkChanged();
            return START_STICKY;
        }catch(Exception error){
            android.widget.Toast.makeText(this,"Không khôi phục được chạy nền. Mở lại PhoneLink để kết nối.",android.widget.Toast.LENGTH_LONG).show();
            return end();
        }
    }
    @Override public void onDestroy(){
        transferOwner=null;
        cancelSearch();
        Live.main.removeCallbacks(settle);
        if(registered)unregisterReceiver(changes);
        if(watching)try{getSystemService(ConnectivityManager.class).unregisterNetworkCallback(callback);}catch(RuntimeException ignored){}
        if(Live.service==this){Live.service=null;Live.networkChanged();}
        stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
    }
}