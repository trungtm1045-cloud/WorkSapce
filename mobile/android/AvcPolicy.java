package com.modozu.phonelink;

import java.nio.ByteBuffer;

final class AvcPolicy {
    static byte[] rotateCamera(byte[] src,int w,int h,int degrees){
        if(w<=0||h<=0||w>1280||h>1280||((w|h)&1)!=0||src.length<w*h*3/2
            ||degrees<0||degrees>=360||degrees%90!=0)throw new IllegalArgumentException();
        if(degrees==0)return src;
        byte[] dst=new byte[w*h*3/2];
        // Rotate luma pixels and interleaved VU pairs on their respective grids.
        for(int plane=0;plane<2;plane++){
            int stride=plane+1,cols=w/stride,rows=h/stride,base=plane*w*h;
            for(int y=0;y<rows;y++)for(int x=0;x<cols;x++){
                int from=base+(y*cols+x)*stride;
                int dest=degrees==90?x*rows+rows-1-y:degrees==180?(rows-1-y)*cols+cols-1-x:(cols-1-x)*rows+y;
                int to=base+dest*stride;
                dst[to]=src[from];
                if(plane==1)dst[to+1]=src[from+1];
            }
        }
        return dst;
    }
    static int[] size(int w,int h,boolean full){
        return fit(w,h,full?1080:720);
    }
    static int[] fit(int w,int h,int height){
        double factor=Math.min(1,Math.min((height*16./9)/Math.max(w,h),(double)height/Math.min(w,h)));
        return new int[]{(int)(w*factor)&~1,(int)(h*factor)&~1};
    }
    static byte[] annexB(ByteBuffer input){
        ByteBuffer data=input.duplicate();
        int n=data.remaining();
        if(n<2||n>1048576)throw new IllegalArgumentException();
        byte[] b=new byte[n];data.get(b);
        if(n>=4&&b[0]==0&&b[1]==0&&(b[2]==1||(b[2]==0&&b[3]==1)))return b;
        if(b[0]!=0)return join(new byte[]{0,0,0,1},b);
        ByteBuffer lengths=ByteBuffer.wrap(b);
        while(lengths.hasRemaining()){
            int pos=lengths.position(),len=lengths.getInt();
            if(len<=0||len>lengths.remaining())throw new IllegalArgumentException();
            lengths.putInt(pos,1);lengths.position(pos+4+len);
        }
        return b;
    }
    static byte[] join(byte[] a,byte[] b){
        return ByteBuffer.allocate(a.length+b.length).put(a).put(b).array();
    }
    final int max;
    int rate,slow,fast,level,pressure,stable;
    int fps(){return level==0?30:level==1?22:15;}
    int[] dimensions(int w,int h){
        int height=max==4500000?(level==0?1080:level==1?720:540):(level==0?720:level==1?540:360);
        return fit(w,h,height);
    }
    // Change Surface much less frequently than bitrate, to avoid oscillation.
    boolean tune(int ms,boolean congested,boolean batterySaver){
        if(congested||ms>55||(batterySaver&&level==0)){
            stable=0;
            if(++pressure>=24){
                pressure=0;
                if(level<2){level++;return true;}
            }
        }else{
            pressure=Math.max(0,pressure-1);
            if(ms>32||batterySaver)stable=0;
            else if(++stable>=240){
                stable=0;
                if(level>0){level--;return true;}
            }
        }
        return false;
    }
    AvcPolicy(boolean full){max=rate=full?4500000:2400000;}
    boolean adjust(int ms,boolean congested){
        int old=rate;
        if(congested||ms>55){
            fast=0;
            if(++slow>=3){rate=Math.max(600000,rate*3/4);slow=0;}
        }else{
            slow=0;
            if(++fast>=60){rate=Math.min(max,rate+200000);fast=0;}
        }
        return old!=rate;
    }
}
