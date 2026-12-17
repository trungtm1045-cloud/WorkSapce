package com.modozu.phonelink;

// Only one explicitly selected app per projection. Never persist this grant.
final class TouchGate {
    private String target;
    private boolean focused;
    private int epoch;
    TouchGate(String target){this.target=target;}
    synchronized void window(String pkg){
        if(target==null)return;
        if(target.equals(pkg)){
            if(!focused){focused=true;rotate();}
        }else if(focused)revoke();
    }
    synchronized void rotate(){
        if(++epoch>65535)revoke();
    }
    synchronized void revoke(){target=null;focused=false;}
    synchronized int grant(){return focused?epoch:0;}
    synchronized boolean accepts(int[] g,long age){
        if(!focused||age<0||age>400||g==null||g.length!=6||g[0]!=epoch||g[5]<40||g[5]>600)return false;
        for(int i=1;i<=4;i++)if(g[i]<0||g[i]>9999)return false;
        return true;
    }
}