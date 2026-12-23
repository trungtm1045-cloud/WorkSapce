package com.modozu.phonelink;

// Times in seconds. The service never asks the OS to wake the device for a heartbeat.
final class LinkPolicy {
    static boolean staleInput(long elapsedMs){
        return elapsedMs>400;
    }
    static int pollMs(boolean socket,boolean music,boolean sharing,boolean saver){
        if(socket)return 30000;
        if(music)return 1000;
        if(sharing)return 2000;
        return saver?9000:4000;
    }
    static int interval(boolean background,boolean sleeping,boolean charging,int battery,boolean saver){
        if(!background)return 30;
        if(charging&&!saver)return sleeping?45:15;
        if(saver||(battery>=0&&battery<=20))return 90;
        return sleeping?60:30;
    }
    static int offlineDelay(int failures,boolean sleeping,boolean saver){
        int delay=retry(failures);
        if(saver)return Math.max(30,delay);
        return sleeping?Math.max(15,delay):delay;
    }
    static boolean vpnPaused(int failures){return failures>5;}
    static int retry(int failures){
        return Math.min(90,3<<Math.max(0,Math.min(5,failures-1)));
    }
    static boolean canStart(boolean explicitlyRequested,boolean stickyRestart,boolean optedIn,boolean hasPair,boolean canNotify){
        return hasPair&&canNotify&&(explicitlyRequested||(stickyRestart&&optedIn));
    }
    static boolean matches(String pin,String name){
        return pin!=null&&pin.length()==64&&name!=null&&name.startsWith("WorkSpace-"+pin.substring(0,12));
    }
}