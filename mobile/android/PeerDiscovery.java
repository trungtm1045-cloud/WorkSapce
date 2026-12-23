package com.modozu.phonelink;

import android.content.Context;
import android.net.nsd.*;
import android.os.*;
import java.util.function.Consumer;

// One bounded search per owner. The advertised prefix is a hint, never a credential.
final class PeerDiscovery {
    private final Handler main=new Handler(Looper.getMainLooper());
    private final NsdManager nsd;
    private volatile NsdManager.DiscoveryListener current;
    private final Runnable timeout=this::stop;
    PeerDiscovery(Context context){nsd=context.getSystemService(NsdManager.class);}
    void stop(){
        main.removeCallbacks(timeout);
        NsdManager.DiscoveryListener active=current;current=null;
        if(active!=null)try{nsd.stopServiceDiscovery(active);}catch(RuntimeException ignored){}
    }
    void find(Peer peer,Consumer<String> found){
        if(current!=null||nsd==null||Peer.overlay(peer.address))return;
        current=new NsdManager.DiscoveryListener(){
            public void onDiscoveryStarted(String type){}
            public void onDiscoveryStopped(String type){}
            public void onStartDiscoveryFailed(String type,int error){main.post(()->{if(current==this)stop();});}
            public void onStopDiscoveryFailed(String type,int error){}
            public void onServiceLost(NsdServiceInfo info){}
            public void onServiceFound(NsdServiceInfo info){
                if(current!=this||!LinkPolicy.matches(peer.pin,info.getServiceName()))return;
                NsdManager.DiscoveryListener owner=this;
                try{nsd.resolveService(info,new NsdManager.ResolveListener(){
                    public void onResolveFailed(NsdServiceInfo i,int e){}
                    public void onServiceResolved(NsdServiceInfo i){
                        if(i.getHost()==null)return;
                        String value=i.getHost().getHostAddress()+":"+i.getPort();
                        main.post(()->{
                            if(current!=owner||!Peer.lan(value)||value.equals(peer.address))return;
                            stop();found.accept(value);
                        });
                    }
                });}catch(RuntimeException ignored){}
            }
        };
        try{
            nsd.discoverServices("_phonelink._tcp.",NsdManager.PROTOCOL_DNS_SD,current);
            main.postDelayed(timeout,6500);
        }catch(RuntimeException e){stop();}
    }
}