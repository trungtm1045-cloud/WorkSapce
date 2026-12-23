package com.modozu.phonelink;

// Inverse of Viewport.onDraw. Coordinates use ten-thousandths of the display.
final class DesktopGeometry {
    static int[] point(float px,float py,int width,int height,int iw,int ih,float x,float y,float scale,boolean rotated){
        if(width<=0||height<=0||iw<=0||ih<=0||scale<1)return null;
        float k=scale*Math.min((float)width/(rotated?ih:iw),(float)height/(rotated?iw:ih));
        float dx=(px-width/2f-x)/k,dy=(py-height/2f-y)/k;
        float u=.5f+(rotated?dy:dx)/iw,v=.5f+(rotated?-dx:dy)/ih;
        if(!(u>=0&&u<=1&&v>=0&&v<=1))return null;
        return new int[]{Math.round(u*10000),Math.round(v*10000)};
    }
    static int clamp(int p){return Math.min(10000,Math.max(0,p));}
}
