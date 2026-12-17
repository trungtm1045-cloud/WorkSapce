package com.modozu.phonelink;
final class StandbyPolicy {
    static boolean low(int level,boolean charging){return !charging&&level>=0&&level<20;}
    static int brightness(int percent){return Math.max(1,Math.min(30,percent));}
    static int minutes(int value){return value==5||value==10||value==30?value:0;}
    static boolean eligible(boolean running,boolean connected,boolean projecting,boolean unlocked,boolean busy){
        return running&&connected&&!projecting&&unlocked&&!busy;
    }
    static int index(long elapsed,int minutes,int count){
        if(count<=1||minutes(minutes)==0)return 0;
        return (int)(Math.max(0L,elapsed)/(60000L*minutes)%count);
    }
}